CREATE TABLE public.cash_payments (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 venue_id uuid NOT NULL REFERENCES public.venues(id) ON DELETE CASCADE,
 tab_id uuid NOT NULL REFERENCES public.cash_tabs(id) ON DELETE CASCADE,
 amount numeric(10,2) NOT NULL CHECK (amount > 0 AND amount < 100000),
 method text NOT NULL CHECK (method IN ('contanti','carta')),
 created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.cash_payments TO service_role;
REVOKE ALL ON public.cash_payments FROM anon, authenticated;
ALTER TABLE public.cash_payments ENABLE ROW LEVEL SECURITY;
CREATE INDEX cash_payments_venue_tab_idx ON public.cash_payments(venue_id, tab_id, created_at);

CREATE OR REPLACE FUNCTION public.record_cash_payment(p_venue uuid, p_tab uuid, p_revision integer, p_method text, p_line_ids text[])
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  t public.cash_tabs%ROWTYPE;
  v_amount numeric := 0;
  v_remaining numeric := 0;
  v_items jsonb := '[]'::jsonb;
  v_lines jsonb := '[]'::jsonb;
  v_line jsonb;
  v_id text;
  v_paid boolean;
  v_payment_id uuid;
  v_created timestamptz;
BEGIN
  IF p_method NOT IN ('contanti','carta') THEN RAISE EXCEPTION 'Metodo di pagamento non valido'; END IF;
  IF p_line_ids IS NULL OR cardinality(p_line_ids) = 0 THEN RAISE EXCEPTION 'Seleziona le righe da incassare'; END IF;

  SELECT * INTO t FROM public.cash_tabs
   WHERE id = p_tab AND venue_id = p_venue AND closed_at IS NULL FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Conto non disponibile'; END IF;
  IF t.revision <> p_revision THEN RAISE EXCEPTION 'Conto modificato altrove'; END IF;

  FOR v_line IN SELECT * FROM jsonb_array_elements(t.items) LOOP
    v_id := coalesce(v_line->>'id','');
    v_paid := CASE WHEN v_line->>'paid' IN ('true','false') THEN (v_line->>'paid')::boolean ELSE false END;
    IF NOT v_paid AND v_id = ANY(p_line_ids) THEN
      v_amount := v_amount + round(coalesce((v_line->>'price')::numeric,0) * coalesce((v_line->>'qty')::numeric,0), 2);
      v_items := v_items + jsonb_set(v_line, '{paid}', 'true'::jsonb);
      v_lines := v_lines + v_line;
    ELSE
      IF NOT v_paid THEN
        v_remaining := v_remaining + round(coalesce((v_line->>'price')::numeric,0) * coalesce((v_line->>'qty')::numeric,0), 2);
      END IF;
      v_items := v_items + v_line;
    END IF;
  END LOOP;

  IF v_amount <= 0 THEN RAISE EXCEPTION 'Nessuna riga da incassare'; END IF;

  UPDATE public.cash_tabs SET items = v_items, updated_at = now(), revision = revision + 1 WHERE id = t.id;
  INSERT INTO public.cash_payments (venue_id, tab_id, amount, method)
    VALUES (p_venue, p_tab, v_amount, p_method)
    RETURNING id, created_at INTO v_payment_id, v_created;

  RETURN jsonb_build_object(
    'amount', v_amount, 'method', p_method, 'revision', t.revision + 1,
    'paymentId', v_payment_id, 'createdAt', v_created,
    'remaining', v_remaining, 'lines', v_lines);
END $$;

REVOKE ALL ON FUNCTION public.record_cash_payment(uuid, uuid, integer, text, text[]) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_cash_payment(uuid, uuid, integer, text, text[]) TO service_role;