CREATE OR REPLACE FUNCTION public.release_cash_customer_number() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE today date := public.cash_business_day(); nxt integer;
BEGIN
  IF OLD.customer_number IS NULL OR ((OLD.created_at AT TIME ZONE 'Europe/Rome') - interval '5 hours')::date <> today THEN RETURN OLD; END IF;
  SELECT cash_customer_next INTO nxt FROM public.venues
   WHERE id = OLD.venue_id AND cash_customer_day IS NOT DISTINCT FROM today FOR UPDATE;
  IF nxt IS NULL OR OLD.customer_number <> nxt - 1 THEN RETURN OLD; END IF;
  WHILE nxt > 1 AND NOT EXISTS (
    SELECT 1 FROM public.cash_tabs
     WHERE venue_id = OLD.venue_id AND customer_number = nxt - 1
       AND ((created_at AT TIME ZONE 'Europe/Rome') - interval '5 hours')::date = today
  ) LOOP
    nxt := nxt - 1;
  END LOOP;
  UPDATE public.venues SET cash_customer_next = nxt WHERE id = OLD.venue_id;
  RETURN OLD;
END $$;
REVOKE ALL ON FUNCTION public.release_cash_customer_number() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS cash_tabs_customer_number_release ON public.cash_tabs;
CREATE TRIGGER cash_tabs_customer_number_release AFTER DELETE ON public.cash_tabs FOR EACH ROW EXECUTE FUNCTION public.release_cash_customer_number();

-- Controllo della regola sul locale demo: il contatore viene rimesso com'era.
DO $$
DECLARE v uuid := '96b086ca-5430-4494-9e47-f6fa229b192e'; n0 integer; d0 date; a uuid := gen_random_uuid(); b uuid := gen_random_uuid(); c uuid := gen_random_uuid(); n integer;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.venues WHERE id = v) THEN RETURN; END IF;
  SELECT cash_customer_next, cash_customer_day INTO n0, d0 FROM public.venues WHERE id = v;
  INSERT INTO public.cash_tabs (id, venue_id, label, dine_option, items, total, revision) VALUES (a, v, '', 'qui', '[]', 0, 1), (b, v, '', 'qui', '[]', 0, 1), (c, v, '', 'qui', '[]', 0, 1);
  SELECT cash_customer_next INTO n FROM public.venues WHERE id = v;
  DELETE FROM public.cash_tabs WHERE id = b;
  IF (SELECT cash_customer_next FROM public.venues WHERE id = v) <> n THEN RAISE EXCEPTION 'un numero intermedio non deve liberare il contatore'; END IF;
  DELETE FROM public.cash_tabs WHERE id = c;
  IF (SELECT cash_customer_next FROM public.venues WHERE id = v) <> n - 2 THEN RAISE EXCEPTION 'eliminando l''ultimo si recuperano anche i numeri eliminati sotto'; END IF;
  DELETE FROM public.cash_tabs WHERE id = a;
  IF (SELECT cash_customer_next FROM public.venues WHERE id = v) <> n - 3 THEN RAISE EXCEPTION 'il contatore deve tornare al punto di partenza'; END IF;
  UPDATE public.venues SET cash_customer_next = n0, cash_customer_day = d0 WHERE id = v;
END $$;