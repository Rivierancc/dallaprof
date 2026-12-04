CREATE TABLE public.cash_receipt_voids (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  venue_id uuid NOT NULL REFERENCES public.venues(id) ON DELETE CASCADE,
  payment_id uuid REFERENCES public.cash_payments(id) ON DELETE RESTRICT,
  order_id uuid REFERENCES public.orders(id) ON DELETE RESTRICT,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','confirmed')),
  mode text NOT NULL CHECK (mode IN ('fiscal','demo')),
  amount numeric(10,2) NOT NULL CHECK (amount > 0),
  method text NOT NULL,
  reason text NOT NULL,
  reference jsonb,
  refund_verified boolean NOT NULL DEFAULT false,
  original_verified boolean NOT NULL DEFAULT false,
  evidence text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  confirmed_at timestamptz,
  CHECK ((payment_id IS NOT NULL)::integer + (order_id IS NOT NULL)::integer = 1),
  CHECK (mode = 'demo' OR reference IS NOT NULL),
  CHECK (status <> 'confirmed' OR (confirmed_at IS NOT NULL AND refund_verified AND original_verified))
);
GRANT ALL ON public.cash_receipt_voids TO service_role;
ALTER TABLE public.cash_receipt_voids ENABLE ROW LEVEL SECURITY;
CREATE INDEX cash_receipt_voids_venue_confirmed_idx ON public.cash_receipt_voids(venue_id,confirmed_at DESC);
CREATE UNIQUE INDEX cash_receipt_voids_payment_idx ON public.cash_receipt_voids(venue_id,payment_id) WHERE payment_id IS NOT NULL;
CREATE UNIQUE INDEX cash_receipt_voids_order_idx ON public.cash_receipt_voids(venue_id,order_id) WHERE order_id IS NOT NULL;
CREATE UNIQUE INDEX cash_receipt_voids_fiscal_reference_idx ON public.cash_receipt_voids(venue_id,(reference->>'date'),(reference->>'zNumber'),(reference->>'documentNumber'),(reference->>'serial')) WHERE mode='fiscal';

CREATE FUNCTION public.reserve_cash_receipt_void(v uuid, target_id uuid, target_kind text, void_mode text, fiscal_reference jsonb, void_reason text, refund_verified boolean, original_verified boolean)
RETURNS jsonb LANGUAGE plpgsql SET search_path = public AS $$
DECLARE original_amount numeric; original_method text; existing public.cash_receipt_voids; result public.cash_receipt_voids;
BEGIN
  IF NOT EXISTS(SELECT 1 FROM public.license WHERE venue_id=v AND cash_mode<>'off' AND status<>'expired' AND (expires_at IS NULL OR expires_at >= current_date)) THEN
    RAISE EXCEPTION 'Cassa Banco non abilitata';
  END IF;
  IF target_kind='payment' THEN
    SELECT p.amount,p.method INTO original_amount,original_method FROM public.cash_payments p WHERE p.venue_id=v AND p.id=target_id FOR UPDATE;
  ELSIF target_kind='order' THEN
    SELECT o.total,o.payment_method INTO original_amount,original_method FROM public.orders o WHERE o.venue_id=v AND o.id=target_id AND o.paid_at IS NOT NULL AND o.tab_id IS NULL AND NOT EXISTS(SELECT 1 FROM public.cash_tabs t WHERE t.venue_id=v AND t.order_id=o.id) FOR UPDATE;
  ELSE RAISE EXCEPTION 'Pagamento non valido'; END IF;
  IF original_amount IS NULL OR original_amount<=0 THEN RAISE EXCEPTION 'Pagamento non disponibile per annullo'; END IF;
  SELECT * INTO existing FROM public.cash_receipt_voids WHERE venue_id=v AND ((target_kind='payment' AND payment_id=target_id) OR (target_kind='order' AND order_id=target_id));
  IF existing.id IS NOT NULL THEN RETURN jsonb_build_object('record',to_jsonb(existing),'sendAllowed',false); END IF;
  IF void_mode NOT IN ('fiscal','demo') OR length(trim(void_reason))<3 OR refund_verified IS NOT TRUE OR original_verified IS NOT TRUE THEN RAISE EXCEPTION 'Conferma documento e restituzione importo'; END IF;
  IF void_mode='fiscal' AND (fiscal_reference IS NULL OR NOT (fiscal_reference ?& ARRAY['date','zNumber','documentNumber','serial'])) THEN RAISE EXCEPTION 'Riferimenti fiscali mancanti'; END IF;
  INSERT INTO public.cash_receipt_voids(venue_id,payment_id,order_id,mode,amount,method,reason,reference,refund_verified,original_verified)
    VALUES(v,CASE WHEN target_kind='payment' THEN target_id END,CASE WHEN target_kind='order' THEN target_id END,void_mode,original_amount,coalesce(original_method,'contanti'),trim(void_reason),CASE WHEN void_mode='fiscal' THEN fiscal_reference END,true,true) RETURNING * INTO result;
  RETURN jsonb_build_object('record',to_jsonb(result),'sendAllowed',true);
END $$;
REVOKE ALL ON FUNCTION public.reserve_cash_receipt_void(uuid,uuid,text,text,jsonb,text,boolean,boolean) FROM public,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.reserve_cash_receipt_void(uuid,uuid,text,text,jsonb,text,boolean,boolean) TO service_role;

CREATE FUNCTION public.confirm_cash_receipt_void(v uuid, void_id uuid, confirmation_evidence text)
RETURNS jsonb LANGUAGE plpgsql SET search_path = public AS $$
DECLARE result public.cash_receipt_voids;
BEGIN
  SELECT * INTO result FROM public.cash_receipt_voids WHERE venue_id=v AND id=void_id FOR UPDATE;
  IF result.id IS NULL THEN RAISE EXCEPTION 'Annullo non trovato'; END IF;
  IF result.status='confirmed' THEN RETURN to_jsonb(result); END IF;
  IF length(trim(confirmation_evidence))<3 OR length(confirmation_evidence)>240 THEN RAISE EXCEPTION 'Conferma documento di annullo mancante'; END IF;
  UPDATE public.cash_receipt_voids SET status='confirmed',confirmed_at=now(),evidence=trim(confirmation_evidence) WHERE id=result.id AND venue_id=v RETURNING * INTO result;
  RETURN to_jsonb(result);
END $$;
REVOKE ALL ON FUNCTION public.confirm_cash_receipt_void(uuid,uuid,text) FROM public,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.confirm_cash_receipt_void(uuid,uuid,text) TO service_role;