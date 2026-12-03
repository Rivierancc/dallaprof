CREATE OR REPLACE FUNCTION public.provision_restaurant_waiter()
RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path = public
AS $fn$
BEGIN
  IF NEW.mode NOT IN ('restaurant', 'both') THEN RETURN NEW; END IF;
  IF TG_OP = 'UPDATE' THEN
    IF OLD.mode IN ('restaurant', 'both') THEN RETURN NEW; END IF;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.restaurant_tablets WHERE venue_id = NEW.venue_id) THEN
    INSERT INTO public.restaurant_tablets (venue_id, label, pin_hash, position)
    VALUES (NEW.venue_id, 'Cameriere 1', '992fb3a5-9ca2-4227-9bd9-efa96d2bf505:d534d2bb313b0e2c47c7b1ba0dee2bb3151635c7504e6c4f238e041a146ddebf', 0);
  END IF;
  RETURN NEW;
END;
$fn$;
REVOKE ALL ON FUNCTION public.provision_restaurant_waiter() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.provision_restaurant_waiter() TO service_role;
CREATE TRIGGER license_provision_restaurant_waiter
AFTER INSERT OR UPDATE OF mode ON public.license
FOR EACH ROW EXECUTE FUNCTION public.provision_restaurant_waiter();

-- Transactional regression checks: all test rows are rolled back by the caught exception.
DO $test$
DECLARE v uuid; r uuid; b uuid;
BEGIN
  BEGIN
    INSERT INTO public.venues (slug, name) VALUES ('waiter-test-' || gen_random_uuid(), 'Waiter test') RETURNING id INTO v;
    INSERT INTO public.license (venue_id, mode) VALUES (v, 'fast_food');
    IF EXISTS (SELECT 1 FROM public.restaurant_tablets WHERE venue_id = v) THEN RAISE EXCEPTION 'Fast Food must not provision a tablet'; END IF;
    UPDATE public.license SET mode = 'restaurant' WHERE venue_id = v;
    IF (SELECT count(*) FROM public.restaurant_tablets WHERE venue_id = v AND label = 'Cameriere 1') <> 1 THEN RAISE EXCEPTION 'Restaurant must provision exactly one Cameriere 1'; END IF;
    UPDATE public.restaurant_tablets SET label = 'Renamed', pin_hash = 'changed' WHERE venue_id = v;
    UPDATE public.license SET mode = 'both' WHERE venue_id = v;
    UPDATE public.license SET mode = 'fast_food' WHERE venue_id = v;
    UPDATE public.license SET mode = 'restaurant' WHERE venue_id = v;
    IF (SELECT count(*) FROM public.restaurant_tablets WHERE venue_id = v) <> 1 OR NOT EXISTS (SELECT 1 FROM public.restaurant_tablets WHERE venue_id = v AND label = 'Renamed' AND pin_hash = 'changed') THEN RAISE EXCEPTION 'Existing tablet names and PINs must be preserved'; END IF;
    DELETE FROM public.restaurant_tablets WHERE venue_id = v;
    UPDATE public.license SET mode = 'restaurant' WHERE venue_id = v;
    IF EXISTS (SELECT 1 FROM public.restaurant_tablets WHERE venue_id = v) THEN RAISE EXCEPTION 'Saving unchanged mode must not recreate deleted tablets'; END IF;
    INSERT INTO public.venues (slug, name) VALUES ('waiter-test-' || gen_random_uuid(), 'Restaurant test') RETURNING id INTO r;
    INSERT INTO public.license (venue_id, mode) VALUES (r, 'restaurant');
    IF (SELECT count(*) FROM public.restaurant_tablets WHERE venue_id = r AND label = 'Cameriere 1') <> 1 THEN RAISE EXCEPTION 'New Restaurant must provision Cameriere 1'; END IF;
    INSERT INTO public.venues (slug, name) VALUES ('waiter-test-' || gen_random_uuid(), 'Both test') RETURNING id INTO b;
    INSERT INTO public.license (venue_id, mode) VALUES (b, 'both');
    IF (SELECT count(*) FROM public.restaurant_tablets WHERE venue_id = b AND label = 'Cameriere 1') <> 1 THEN RAISE EXCEPTION 'New mixed venue must provision Cameriere 1'; END IF;
    RAISE EXCEPTION USING ERRCODE = 'P9001', MESSAGE = 'Rollback successful regression checks';
  EXCEPTION WHEN SQLSTATE 'P9001' THEN NULL;
  END;
END;
$test$;