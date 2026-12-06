DROP POLICY IF EXISTS "Banner is public" ON public.kiosk_banner;
DROP POLICY IF EXISTS "Themes are public" ON public.kiosk_themes;
DROP POLICY IF EXISTS "kiosk read categories" ON public.menu_categories;
DROP POLICY IF EXISTS "kiosk read ingredients" ON public.menu_ingredients;
DROP POLICY IF EXISTS "kiosk read products" ON public.menu_products;

REVOKE SELECT ON public.kiosk_banner FROM anon, authenticated;
REVOKE SELECT ON public.kiosk_themes FROM anon, authenticated;
REVOKE SELECT ON public.menu_categories FROM anon, authenticated;
REVOKE SELECT ON public.menu_ingredients FROM anon, authenticated;
REVOKE SELECT ON public.menu_products FROM anon, authenticated;

ALTER TABLE public.staff_credentials
  ADD COLUMN IF NOT EXISTS manager_pin_hash TEXT,
  ADD COLUMN IF NOT EXISTS manager_version UUID NOT NULL DEFAULT gen_random_uuid();

CREATE OR REPLACE FUNCTION public.reserve_cash_receipt_void(
  v uuid,
  target_id uuid,
  target_kind text,
  void_mode text,
  fiscal_reference jsonb,
  void_reason text,
  refund_verified boolean,
  original_verified boolean
)
RETURNS jsonb
LANGUAGE plpgsql
SET search_path TO 'public'
AS $function$
DECLARE
  original_amount numeric;
  original_method text;
  existing public.cash_receipt_voids;
  result public.cash_receipt_voids;
BEGIN
  IF NOT EXISTS(
    SELECT 1 FROM public.license
    WHERE venue_id = v AND cash_mode <> 'off' AND status <> 'expired' AND (expires_at IS NULL OR expires_at >= current_date)
  ) THEN
    RAISE EXCEPTION 'Cassa non abilitata';
  END IF;
  IF target_kind = 'payment' THEN
    SELECT p.amount, p.method INTO original_amount, original_method
    FROM public.cash_payments p WHERE p.venue_id = v AND p.id = target_id FOR UPDATE;
  ELSIF target_kind = 'order' THEN
    SELECT o.total, o.payment_method INTO original_amount, original_method
    FROM public.orders o
    WHERE o.venue_id = v AND o.id = target_id AND o.paid_at IS NOT NULL AND o.tab_id IS NULL
      AND NOT EXISTS(SELECT 1 FROM public.cash_tabs t WHERE t.venue_id = v AND t.order_id = o.id)
    FOR UPDATE;
  ELSE
    RAISE EXCEPTION 'Pagamento non valido';
  END IF;
  IF original_amount IS NULL OR original_amount <= 0 THEN
    RAISE EXCEPTION 'Pagamento non disponibile per annullo';
  END IF;
  SELECT * INTO existing FROM public.cash_receipt_voids
  WHERE venue_id = v AND ((target_kind = 'payment' AND payment_id = target_id) OR (target_kind = 'order' AND order_id = target_id));
  IF existing.id IS NOT NULL THEN
    RETURN jsonb_build_object('record', to_jsonb(existing), 'sendAllowed', false);
  END IF;
  IF void_mode NOT IN ('fiscal', 'demo') OR length(trim(void_reason)) < 3 OR refund_verified IS NOT TRUE OR original_verified IS NOT TRUE THEN
    RAISE EXCEPTION 'Conferma documento e restituzione importo';
  END IF;
  IF void_mode = 'fiscal' AND (fiscal_reference IS NULL OR NOT (fiscal_reference ?& ARRAY['date', 'zNumber', 'documentNumber', 'serial'])) THEN
    RAISE EXCEPTION 'Riferimenti fiscali mancanti';
  END IF;
  INSERT INTO public.cash_receipt_voids(
    venue_id, payment_id, order_id, mode, amount, method, reason, reference, refund_verified, original_verified
  )
  VALUES (
    v,
    CASE WHEN target_kind = 'payment' THEN target_id END,
    CASE WHEN target_kind = 'order' THEN target_id END,
    void_mode,
    original_amount,
    coalesce(original_method, 'contanti'),
    trim(void_reason),
    CASE WHEN void_mode = 'fiscal' THEN fiscal_reference END,
    true,
    true
  )
  RETURNING * INTO result;
  RETURN jsonb_build_object('record', to_jsonb(result), 'sendAllowed', true);
END
$function$;

CREATE OR REPLACE FUNCTION public.confirm_cash_receipt_void(
  v uuid,
  void_id uuid,
  confirmation_evidence text
)
RETURNS jsonb
LANGUAGE plpgsql
SET search_path TO 'public'
AS $function$
DECLARE
  result public.cash_receipt_voids;
  clean_ev text := trim(coalesce(confirmation_evidence, ''));
BEGIN
  SELECT * INTO result FROM public.cash_receipt_voids WHERE venue_id = v AND id = void_id FOR UPDATE;
  IF result.id IS NULL THEN
    RAISE EXCEPTION 'Annullo non trovato';
  END IF;
  IF result.status = 'confirmed' THEN
    RETURN to_jsonb(result);
  END IF;
  IF length(clean_ev) < 8 OR length(clean_ev) > 240 THEN
    RAISE EXCEPTION 'Conferma documento di annullo mancante o incompleta';
  END IF;
  UPDATE public.cash_receipt_voids
  SET status = 'confirmed', confirmed_at = now(), evidence = clean_ev
  WHERE id = result.id AND venue_id = v
  RETURNING * INTO result;
  RETURN to_jsonb(result);
END
$function$;