ALTER TABLE public.orders ADD COLUMN cash_tab_id uuid REFERENCES public.cash_tabs(id) ON DELETE SET NULL;
CREATE INDEX orders_cash_tab_idx ON public.orders(cash_tab_id) WHERE cash_tab_id IS NOT NULL;
COMMENT ON COLUMN public.orders.cash_tab_id IS 'Conto Cassa a cui la comanda è agganciata come aggiunta o comanda adottata da un conto unito; il denaro resta sui pagamenti del conto.';

ALTER POLICY "kiosk insert" ON public.orders
  WITH CHECK ((status = 'awaiting_payment'::text) AND (paid_at IS NULL) AND (dine_option = ANY (ARRAY['qui'::text, 'asporto'::text])) AND (customer_id IS NULL) AND (discount >= (0)::numeric) AND (discount <= (1000)::numeric) AND (cash_tab_id IS NULL) AND license_allows_orders_v(venue_id));

UPDATE public.cash_tabs c
   SET items = (
     SELECT coalesce(jsonb_agg(l || jsonb_build_object('sent', greatest(1, coalesce((l->>'qty')::integer, 1)), 'kb', 1) ORDER BY ord), '[]'::jsonb)
       FROM jsonb_array_elements(c.items) WITH ORDINALITY AS x(l, ord)
   )
 WHERE c.closed_at IS NULL AND c.kitchen_sent_at IS NOT NULL AND jsonb_typeof(c.items) = 'array';

CREATE OR REPLACE FUNCTION public.merge_cash_tabs(p_venue uuid, p_source uuid, p_source_revision integer, p_target uuid, p_target_revision integer)
RETURNS jsonb LANGUAGE plpgsql SET search_path = public AS $$
DECLARE
  s public.cash_tabs%ROWTYPE;
  t public.cash_tabs%ROWTYPE;
  v_line jsonb;
  v_keep jsonb := '[]'::jsonb;
  v_move jsonb := '[]'::jsonb;
  v_items jsonb;
  v_qty integer;
  v_sent integer;
  v_batch integer;
  v_from text;
  v_target_ref text;
  v_any_sent boolean := false;
  v_status text;
  v_moved integer := 0;
BEGIN
  IF p_source = p_target THEN RAISE EXCEPTION 'Scegli un conto diverso da quello aperto'; END IF;
  PERFORM 1 FROM public.cash_tabs WHERE id IN (p_source, p_target) AND venue_id = p_venue ORDER BY id FOR UPDATE;
  SELECT * INTO s FROM public.cash_tabs WHERE id = p_source AND venue_id = p_venue AND closed_at IS NULL;
  IF NOT FOUND THEN RAISE EXCEPTION 'Conto non disponibile'; END IF;
  SELECT * INTO t FROM public.cash_tabs WHERE id = p_target AND venue_id = p_venue AND closed_at IS NULL;
  IF NOT FOUND THEN RAISE EXCEPTION 'Conto di destinazione non disponibile'; END IF;
  IF s.revision <> p_source_revision OR t.revision <> p_target_revision THEN RAISE EXCEPTION 'Conto modificato altrove'; END IF;
  IF s.discount_type <> 'none' OR coalesce(s.fee, 0) > 0 OR t.discount_type <> 'none' OR coalesce(t.fee, 0) > 0 THEN
    RAISE EXCEPTION 'I conti con sconto o commissione non si possono unire';
  END IF;
  IF EXISTS (
    SELECT 1 FROM jsonb_array_elements(s.items || t.items) l
      JOIN public.cash_delivery_products d ON d.id::text = l->>'productId' AND d.venue_id = p_venue
  ) THEN
    RAISE EXCEPTION 'I conti Deliveroo e Just Eat non si possono unire';
  END IF;

  SELECT greatest(1, coalesce(max((l->>'kb')::integer), 1)) + 1 INTO v_batch
    FROM jsonb_array_elements(t.items) l WHERE l->>'kb' ~ '^\d+$';
  v_from := left(coalesce(nullif(btrim(s.label), ''), 'Cliente ' || s.customer_number), 40);
  v_target_ref := left(coalesce(nullif(btrim(t.label), ''), 'Cliente ' || t.customer_number), 30);

  FOR v_line IN SELECT * FROM jsonb_array_elements(s.items) LOOP
    IF coalesce(v_line->>'paid', 'false') = 'true' THEN
      v_keep := v_keep || v_line;
    ELSE
      v_qty := greatest(1, coalesce((v_line->>'qty')::integer, 1));
      v_sent := CASE WHEN v_line->>'sent' ~ '^\d+$' THEN least(v_qty, (v_line->>'sent')::integer) ELSE 0 END;
      v_line := (v_line - 'kb' - 'sent') || jsonb_build_object('id', gen_random_uuid()::text, 'from', v_from);
      IF v_sent > 0 THEN
        v_line := v_line || jsonb_build_object('sent', v_sent, 'kb', v_batch);
        v_any_sent := true;
      END IF;
      v_move := v_move || v_line;
      v_moved := v_moved + 1;
    END IF;
  END LOOP;
  IF v_moved = 0 THEN RAISE EXCEPTION 'Nessuna voce da pagare da spostare'; END IF;

  IF s.order_id IS NOT NULL THEN
    SELECT status INTO v_status FROM public.orders WHERE id = s.order_id AND venue_id = p_venue FOR UPDATE;
    IF v_status = 'awaiting_payment' THEN
      UPDATE public.orders SET status = 'cancelled' WHERE id = s.order_id AND venue_id = p_venue;
    ELSIF v_status IS NOT NULL AND v_status <> 'cancelled' THEN
      UPDATE public.orders SET cash_tab_id = t.id WHERE id = s.order_id AND venue_id = p_venue AND paid_at IS NULL;
    END IF;
  END IF;
  UPDATE public.orders SET cash_tab_id = t.id WHERE cash_tab_id = s.id AND venue_id = p_venue;

  v_items := t.items || v_move;
  UPDATE public.cash_tabs
     SET items = v_items,
         total = (SELECT coalesce(sum(round(coalesce((l->>'price')::numeric, 0) * coalesce((l->>'qty')::numeric, 0), 2)), 0) FROM jsonb_array_elements(v_items) l),
         paid_partial = round(coalesce(t.paid_partial, 0) + coalesce(s.paid_partial, 0), 2),
         people = CASE WHEN t.people IS NULL AND s.people IS NULL THEN NULL ELSE coalesce(t.people, 0) + coalesce(s.people, 0) END,
         kitchen_sent_at = coalesce(t.kitchen_sent_at, CASE WHEN v_any_sent THEN now() END),
         updated_at = now(),
         revision = t.revision + 1
   WHERE id = t.id;

  UPDATE public.cash_tabs
     SET items = v_keep,
         total = (SELECT coalesce(sum(round(coalesce((l->>'price')::numeric, 0) * coalesce((l->>'qty')::numeric, 0), 2)), 0) FROM jsonb_array_elements(v_keep) l),
         paid_partial = 0,
         label = left(v_from || ' → unito a ' || v_target_ref, 80),
         closed_at = now(),
         updated_at = now(),
         revision = s.revision + 1
   WHERE id = s.id;

  RETURN jsonb_build_object('targetId', t.id, 'revision', t.revision + 1, 'moved', v_moved, 'from', v_from, 'orderId', t.order_id);
END $$;

REVOKE ALL ON FUNCTION public.merge_cash_tabs(uuid, uuid, integer, uuid, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.merge_cash_tabs(uuid, uuid, integer, uuid, integer) TO service_role;