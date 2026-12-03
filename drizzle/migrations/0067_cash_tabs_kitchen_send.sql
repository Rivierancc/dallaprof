ALTER TABLE public.cash_tabs
  ADD COLUMN IF NOT EXISTS source text NOT NULL DEFAULT 'banco';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'cash_tabs_source_check'
  ) THEN
    ALTER TABLE public.cash_tabs
      ADD CONSTRAINT cash_tabs_source_check CHECK (source IN ('banco', 'totem'));
  END IF;
END $$;

ALTER TABLE public.cash_tabs
  ADD COLUMN IF NOT EXISTS kitchen_sent_at timestamptz NULL,
  ADD COLUMN IF NOT EXISTS kitchen_order_number integer NULL;

UPDATE public.cash_tabs
   SET source = 'totem'
 WHERE order_id IS NOT NULL
   AND source = 'banco';

UPDATE public.cash_tabs ct
   SET kitchen_order_number = o.order_number,
       kitchen_sent_at = CASE
         WHEN o.status IN ('preparing', 'ready', 'done') THEN coalesce(ct.kitchen_sent_at, o.paid_at, ct.updated_at)
         ELSE ct.kitchen_sent_at
       END
  FROM public.orders o
 WHERE ct.order_id = o.id;

CREATE OR REPLACE FUNCTION public.record_cash_payment_v2(
  p_venue uuid,
  p_tab uuid,
  p_revision integer,
  p_method text,
  p_split_mode text,
  p_selections jsonb,
  p_romana_people integer,
  p_romana_shares integer,
  p_discount_type text,
  p_discount_value numeric,
  p_fee numeric,
  p_note text
)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  t public.cash_tabs%ROWTYPE;
  v_order_status text;
  v_order_paid_at timestamptz;
  v_order_paid_total numeric := 0;
  v_order_discount numeric := 0;
  v_sent_to_kitchen boolean := false;
  v_subtotal numeric := 0;
  v_discount numeric := 0;
  v_fee numeric := 0;
  v_amount numeric := 0;
  v_remaining numeric := 0;
  v_unpaid_lines_total numeric := 0;
  v_unpaid_lines_remaining numeric := 0;
  v_open_remaining numeric := 0;
  v_new_paid_partial numeric := 0;
  v_items jsonb := '[]'::jsonb;
  v_lines jsonb := '[]'::jsonb;
  v_line jsonb;
  v_sel jsonb;
  v_paid_line jsonb;
  v_rem_line jsonb;
  v_id text;
  v_paid boolean;
  v_line_qty integer;
  v_sel_qty integer;
  v_is_free boolean;
  v_unit_price numeric;
  v_eff_price numeric;
  v_payment_id uuid;
  v_created timestamptz;
  v_clean_note text := left(coalesce(btrim(p_note), ''), 160);
BEGIN
  IF p_method NOT IN ('contanti','carta','deliveroo','justeat') THEN
    RAISE EXCEPTION 'Metodo di pagamento non valido';
  END IF;
  IF p_split_mode NOT IN ('full','genovese','romana') THEN
    RAISE EXCEPTION 'Modalità di divisione non valida';
  END IF;
  IF p_discount_type NOT IN ('none','percent','amount','ten_for_one') THEN
    RAISE EXCEPTION 'Tipo di sconto non valido';
  END IF;

  SELECT * INTO t FROM public.cash_tabs
   WHERE id = p_tab AND venue_id = p_venue AND closed_at IS NULL FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Conto non disponibile'; END IF;
  IF t.revision <> p_revision THEN RAISE EXCEPTION 'Conto modificato altrove'; END IF;

  IF t.order_id IS NOT NULL THEN
    IF t.source = 'totem' AND p_method IN ('deliveroo','justeat') THEN
      RAISE EXCEPTION 'Per gli ordini del Totem usa Contanti o Carta';
    END IF;
    SELECT status, paid_at INTO v_order_status, v_order_paid_at
      FROM public.orders
     WHERE id = t.order_id AND venue_id = p_venue
     FOR UPDATE;
    IF NOT FOUND OR v_order_status = 'cancelled' OR v_order_paid_at IS NOT NULL THEN
      RAISE EXCEPTION 'Ordine già pagato o annullato altrove';
    END IF;
  END IF;

  IF p_split_mode = 'romana' THEN
    IF p_method IN ('deliveroo','justeat') THEN
      RAISE EXCEPTION 'La divisione alla romana non è disponibile per gli ordini delivery';
    END IF;
    IF p_romana_people IS NULL OR p_romana_people < 1 OR p_romana_people > 99 THEN
      RAISE EXCEPTION 'Numero di persone non valido';
    END IF;
    IF p_romana_shares IS NULL OR p_romana_shares < 1 OR p_romana_shares > p_romana_people THEN
      RAISE EXCEPTION 'Numero di quote non valido';
    END IF;

    FOR v_line IN SELECT * FROM jsonb_array_elements(t.items) LOOP
      v_paid := CASE WHEN v_line->>'paid' IN ('true','false') THEN (v_line->>'paid')::boolean ELSE false END;
      IF NOT v_paid THEN
        IF EXISTS(SELECT 1 FROM public.cash_delivery_products WHERE id::text = v_line->>'productId' AND venue_id = p_venue) THEN
          RAISE EXCEPTION 'Usa il metodo di pagamento dedicato per gli ordini delivery';
        END IF;
        v_unpaid_lines_total := v_unpaid_lines_total + round(coalesce((v_line->>'price')::numeric, 0) * coalesce((v_line->>'qty')::numeric, 0), 2);
      END IF;
    END LOOP;

    v_open_remaining := greatest(0, round(v_unpaid_lines_total - coalesce(t.paid_partial, 0), 2));
    IF v_open_remaining <= 0 THEN RAISE EXCEPTION 'Nessun importo residuo da incassare'; END IF;

    IF p_romana_shares = p_romana_people THEN
      v_subtotal := v_open_remaining;
    ELSE
      v_subtotal := least(v_open_remaining, round(v_open_remaining * p_romana_shares / p_romana_people::numeric, 2));
    END IF;

    IF p_discount_type = 'percent' THEN
      v_discount := round(v_subtotal * least(100, greatest(0, coalesce(p_discount_value, 0))) / 100.0, 2);
    ELSIF p_discount_type = 'amount' THEN
      v_discount := least(v_subtotal, greatest(0, round(coalesce(p_discount_value, 0), 2)));
    ELSIF p_discount_type = 'ten_for_one' THEN
      v_discount := least(v_subtotal, floor(v_subtotal / 10.0)::numeric);
    END IF;

    v_amount := greatest(0, round(v_subtotal - v_discount, 2));
    v_new_paid_partial := round(coalesce(t.paid_partial, 0) + v_subtotal, 2);

    IF v_new_paid_partial >= v_unpaid_lines_total - 0.005 THEN
      v_new_paid_partial := 0;
      v_remaining := 0;
      FOR v_line IN SELECT * FROM jsonb_array_elements(t.items) LOOP
        v_paid := CASE WHEN v_line->>'paid' IN ('true','false') THEN (v_line->>'paid')::boolean ELSE false END;
        IF NOT v_paid THEN
          v_items := v_items || jsonb_set(v_line, '{paid}', 'true'::jsonb);
        ELSE
          v_items := v_items || v_line;
        END IF;
      END LOOP;
    ELSE
      v_items := t.items;
      v_remaining := greatest(0, round(v_unpaid_lines_total - v_new_paid_partial, 2));
    END IF;

    v_lines := jsonb_build_array(jsonb_build_object(
      'id', gen_random_uuid()::text,
      'productId', '',
      'name', CASE WHEN p_romana_shares = 1 THEN format('Quota alla romana (1/%s)', p_romana_people) ELSE format('Quote alla romana (%s/%s)', p_romana_shares, p_romana_people) END,
      'qty', 1,
      'price', v_subtotal,
      'note', '',
      'paid', true
    ));
  ELSE
    IF p_selections IS NULL OR jsonb_typeof(p_selections) <> 'array' OR jsonb_array_length(p_selections) = 0 THEN
      RAISE EXCEPTION 'Seleziona almeno un prodotto da incassare';
    END IF;

    FOR v_line IN SELECT * FROM jsonb_array_elements(t.items) LOOP
      v_id := coalesce(v_line->>'id', '');
      v_paid := CASE WHEN v_line->>'paid' IN ('true','false') THEN (v_line->>'paid')::boolean ELSE false END;
      v_line_qty := greatest(1, coalesce((v_line->>'qty')::integer, 1));
      v_unit_price := coalesce((v_line->>'price')::numeric, 0);

      IF NOT v_paid THEN
        SELECT s INTO v_sel FROM jsonb_array_elements(p_selections) s WHERE s->>'id' = v_id LIMIT 1;
      ELSE
        v_sel := NULL;
      END IF;

      IF NOT v_paid AND v_sel IS NOT NULL THEN
        IF p_method = 'deliveroo' AND NOT EXISTS(SELECT 1 FROM public.cash_delivery_products WHERE id::text = v_line->>'productId' AND venue_id = p_venue AND platform = 'deliveroo') THEN
          RAISE EXCEPTION 'Pagamento Deliveroo solo per prodotti Deliveroo';
        END IF;
        IF p_method = 'justeat' AND NOT EXISTS(SELECT 1 FROM public.cash_delivery_products WHERE id::text = v_line->>'productId' AND venue_id = p_venue AND platform = 'justeat') THEN
          RAISE EXCEPTION 'Pagamento Just Eat solo per prodotti Just Eat';
        END IF;

        v_sel_qty := least(v_line_qty, greatest(1, coalesce((v_sel->>'qty')::integer, v_line_qty)));
        v_is_free := CASE WHEN v_sel->>'free' IN ('true','false') THEN (v_sel->>'free')::boolean ELSE false END;
        v_eff_price := CASE WHEN v_is_free THEN 0 ELSE v_unit_price END;
        v_subtotal := v_subtotal + round(v_eff_price * v_sel_qty, 2);

        v_paid_line := jsonb_set(jsonb_set(v_line, '{qty}', to_jsonb(v_sel_qty)), '{paid}', 'true'::jsonb);
        IF v_is_free THEN
          v_paid_line := jsonb_set(jsonb_set(v_paid_line, '{price}', '0'::jsonb), '{free}', 'true'::jsonb);
        END IF;

        IF v_sel_qty < v_line_qty THEN
          v_paid_line := jsonb_set(v_paid_line, '{id}', to_jsonb(gen_random_uuid()::text));
          v_rem_line := jsonb_set(v_line, '{qty}', to_jsonb(v_line_qty - v_sel_qty));
          v_unpaid_lines_remaining := v_unpaid_lines_remaining + round(v_unit_price * (v_line_qty - v_sel_qty), 2);
          v_items := v_items || v_rem_line || v_paid_line;
        ELSE
          v_items := v_items || v_paid_line;
        END IF;
        v_lines := v_lines || v_paid_line;
      ELSE
        IF NOT v_paid THEN
          v_unpaid_lines_remaining := v_unpaid_lines_remaining + round(v_unit_price * v_line_qty, 2);
        END IF;
        v_items := v_items || v_line;
      END IF;
    END LOOP;

    IF jsonb_array_length(v_lines) = 0 THEN
      RAISE EXCEPTION 'Nessuna riga da incassare';
    END IF;

    IF v_unpaid_lines_remaining = 0 AND coalesce(t.paid_partial, 0) > 0 THEN
      v_subtotal := greatest(0, round(v_subtotal - coalesce(t.paid_partial, 0), 2));
      v_new_paid_partial := 0;
    ELSE
      v_new_paid_partial := coalesce(t.paid_partial, 0);
    END IF;

    v_remaining := greatest(0, round(v_unpaid_lines_remaining - v_new_paid_partial, 2));

    IF p_discount_type = 'percent' THEN
      v_discount := round(v_subtotal * least(100, greatest(0, coalesce(p_discount_value, 0))) / 100.0, 2);
    ELSIF p_discount_type = 'amount' THEN
      v_discount := least(v_subtotal, greatest(0, round(coalesce(p_discount_value, 0), 2)));
    ELSIF p_discount_type = 'ten_for_one' THEN
      v_discount := least(v_subtotal, floor(v_subtotal / 10.0)::numeric);
    END IF;

    IF p_method = 'justeat' AND v_remaining = 0 THEN
      v_fee := greatest(0, round(coalesce(p_fee, t.fee, 0), 2));
    END IF;

    v_amount := greatest(0, round(v_subtotal - v_discount, 2)) + v_fee;
  END IF;

  UPDATE public.cash_tabs
     SET items = v_items,
         paid_partial = v_new_paid_partial,
         updated_at = now(),
         revision = revision + 1
   WHERE id = t.id;

  INSERT INTO public.cash_payments(venue_id, tab_id, amount, subtotal, discount, fee, method, split_mode, note, lines)
  VALUES (p_venue, p_tab, v_amount, v_subtotal, v_discount, v_fee, p_method, p_split_mode, v_clean_note, v_lines)
  RETURNING id, created_at INTO v_payment_id, v_created;

  IF t.order_id IS NOT NULL AND v_remaining <= 0 THEN
    SELECT coalesce(sum(amount), 0), coalesce(sum(discount), 0)
      INTO v_order_paid_total, v_order_discount
      FROM public.cash_payments
     WHERE tab_id = t.id AND venue_id = p_venue;

    IF v_order_status = 'awaiting_payment' THEN
      UPDATE public.orders
         SET status = 'preparing',
             paid_at = now(),
             payment_method = CASE WHEN p_method = 'carta' THEN 'card' ELSE 'cash' END,
             dine_option = t.dine_option,
             total = v_order_paid_total,
             discount = v_order_discount
       WHERE id = t.order_id
         AND venue_id = p_venue
         AND status = 'awaiting_payment';

      UPDATE public.cash_tabs
         SET kitchen_sent_at = coalesce(kitchen_sent_at, now())
       WHERE id = t.id;

      v_sent_to_kitchen := true;
    ELSE
      UPDATE public.orders
         SET paid_at = coalesce(paid_at, now()),
             payment_method = CASE WHEN p_method = 'carta' THEN 'card' ELSE 'cash' END,
             total = v_order_paid_total,
             discount = v_order_discount
       WHERE id = t.order_id
         AND venue_id = p_venue
         AND paid_at IS NULL
         AND status <> 'cancelled';
    END IF;
  END IF;

  RETURN jsonb_build_object(
    'amount', v_amount,
    'subtotal', v_subtotal,
    'discount', v_discount,
    'fee', v_fee,
    'method', p_method,
    'splitMode', p_split_mode,
    'note', v_clean_note,
    'revision', t.revision + 1,
    'paymentId', v_payment_id,
    'createdAt', v_created,
    'remaining', v_remaining,
    'paidPartial', v_new_paid_partial,
    'lines', v_lines,
    'items', v_items,
    'sentToKitchen', v_sent_to_kitchen
  );
END $$;

REVOKE ALL ON FUNCTION public.record_cash_payment_v2(uuid,uuid,integer,text,text,jsonb,integer,integer,text,numeric,numeric,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_cash_payment_v2(uuid,uuid,integer,text,text,jsonb,integer,integer,text,numeric,numeric,text) TO service_role;