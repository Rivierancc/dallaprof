CREATE OR REPLACE FUNCTION public.assign_order_number() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE n integer;
BEGIN
  UPDATE public.venues
     SET next_order = (next_order % 999) + 1
   WHERE id = NEW.venue_id
  RETURNING CASE WHEN next_order = 1 THEN 999 ELSE next_order - 1 END INTO n;
  IF n IS NOT NULL THEN
    NEW.order_number := n;
  END IF;
  RETURN NEW;
END $$;

CREATE OR REPLACE FUNCTION public.staff_set_order_number_v(v uuid, next_number integer) RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF next_number IS NULL OR next_number < 1 OR next_number > 999 THEN
    RAISE EXCEPTION 'Il numero deve essere compreso tra 1 e 999';
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.orders
     WHERE venue_id = v
       AND order_number = next_number
       AND status IN ('awaiting_payment','preparing','ready')
  ) THEN
    RAISE EXCEPTION 'Questo numero appartiene a un ordine ancora aperto: scegli un altro numero o attendi la consegna';
  END IF;
  UPDATE public.venues SET next_order = next_number WHERE id = v;
  RETURN next_number;
END $$;

REVOKE EXECUTE ON FUNCTION public.staff_next_order_number_v(uuid), public.staff_set_order_number_v(uuid, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.staff_next_order_number_v(uuid), public.staff_set_order_number_v(uuid, integer) TO service_role;