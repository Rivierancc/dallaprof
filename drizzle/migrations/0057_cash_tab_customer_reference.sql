ALTER TABLE public.cash_tabs ADD COLUMN people integer CHECK (people IS NULL OR people > 0);
ALTER TABLE public.cash_tabs ADD COLUMN customer_number bigint;
WITH numbered AS (SELECT id, row_number() OVER (PARTITION BY venue_id ORDER BY created_at,id) AS n FROM public.cash_tabs) UPDATE public.cash_tabs t SET customer_number=n.n FROM numbered n WHERE n.id=t.id;
CREATE UNIQUE INDEX cash_tabs_customer_number_idx ON public.cash_tabs(venue_id,customer_number);
CREATE FUNCTION public.assign_cash_customer_number() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
 PERFORM pg_advisory_xact_lock(hashtextextended(NEW.venue_id::text || ':cash-customer',0));
 SELECT COALESCE(MAX(customer_number),0)+1 INTO NEW.customer_number FROM public.cash_tabs WHERE venue_id=NEW.venue_id;
 IF btrim(NEW.label)='' THEN NEW.label := 'Cliente ' || NEW.customer_number; END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.assign_cash_customer_number() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER cash_tabs_customer_number BEFORE INSERT ON public.cash_tabs FOR EACH ROW EXECUTE FUNCTION public.assign_cash_customer_number();