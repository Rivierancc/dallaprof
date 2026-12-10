ALTER TABLE public.venues ADD COLUMN IF NOT EXISTS cash_customer_next integer NOT NULL DEFAULT 1;
ALTER TABLE public.venues ADD COLUMN IF NOT EXISTS cash_customer_day date;

DROP INDEX IF EXISTS public.cash_tabs_customer_number_idx;

CREATE OR REPLACE FUNCTION public.cash_business_day() RETURNS date LANGUAGE sql STABLE SET search_path = public AS $$
  SELECT ((now() AT TIME ZONE 'Europe/Rome') - interval '5 hours')::date $$;

CREATE OR REPLACE FUNCTION public.assign_cash_customer_number() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE n integer; today date := public.cash_business_day();
BEGIN
  UPDATE public.venues
     SET cash_customer_next = CASE WHEN cash_customer_day IS NOT DISTINCT FROM today THEN cash_customer_next ELSE 1 END + 1,
         cash_customer_day = today
   WHERE id = NEW.venue_id
  RETURNING cash_customer_next - 1 INTO n;
  IF n IS NULL THEN
    SELECT COALESCE(MAX(customer_number),0)+1 INTO n FROM public.cash_tabs WHERE venue_id = NEW.venue_id;
  END IF;
  NEW.customer_number := n;
  IF btrim(NEW.label)='' THEN NEW.label := 'Cliente ' || NEW.customer_number; END IF;
  RETURN NEW;
END $$;

CREATE OR REPLACE FUNCTION public.cash_next_customer_number_v(v uuid) RETURNS integer LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT COALESCE((SELECT CASE WHEN cash_customer_day IS NOT DISTINCT FROM public.cash_business_day() THEN cash_customer_next ELSE 1 END FROM public.venues WHERE id = v), 1) $$;

CREATE OR REPLACE FUNCTION public.cash_reset_customer_number_v(v uuid) RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  UPDATE public.venues SET cash_customer_next = 1, cash_customer_day = public.cash_business_day() WHERE id = v;
  RETURN 1;
END $$;

REVOKE ALL ON FUNCTION public.assign_cash_customer_number(), public.cash_business_day(), public.cash_next_customer_number_v(uuid), public.cash_reset_customer_number_v(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.cash_business_day(), public.cash_next_customer_number_v(uuid), public.cash_reset_customer_number_v(uuid) TO service_role;