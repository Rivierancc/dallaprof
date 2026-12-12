ALTER TABLE public.venue_ddt_documents ADD COLUMN custom_number integer CHECK (custom_number IS NULL OR (custom_number > 0 AND custom_number <= 999999));

CREATE OR REPLACE FUNCTION public.protect_ddt_document() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$ BEGIN
IF TG_OP = 'UPDATE' THEN
 IF NEW.venue_id <> OLD.venue_id THEN RAISE EXCEPTION 'Locale non modificabile'; END IF;
 IF OLD.status <> 'draft' AND (NEW.payload IS DISTINCT FROM OLD.payload OR NEW.document_date <> OLD.document_date OR NEW.year IS DISTINCT FROM OLD.year OR NEW.status NOT IN ('issued','cancelled') OR (OLD.status='cancelled' AND NEW.status<>'cancelled')) THEN RAISE EXCEPTION 'DDT confermato non modificabile'; END IF;
 IF OLD.status <> 'draft' AND NEW.number IS DISTINCT FROM OLD.number AND (OLD.status <> 'issued' OR NEW.status <> 'issued' OR NEW.number IS NULL OR NEW.number < 1 OR NEW.number > 999999) THEN RAISE EXCEPTION 'Numero DDT non modificabile'; END IF;
 NEW.revision := OLD.revision + 1;
END IF;
IF NEW.status = 'issued' AND (TG_OP = 'INSERT' OR OLD.status = 'draft') THEN
 PERFORM 1 FROM public.license WHERE venue_id=NEW.venue_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Locale non abilitato'; END IF;
 NEW.year := extract(year FROM NEW.document_date)::integer;
 IF NEW.custom_number IS NOT NULL THEN NEW.number := NEW.custom_number;
 ELSE SELECT coalesce(max(number),0)+1 INTO NEW.number FROM public.venue_ddt_documents WHERE venue_id=NEW.venue_id AND year=NEW.year;
 END IF;
ELSIF NEW.status = 'draft' THEN NEW.number := NULL; NEW.year := NULL;
ELSIF TG_OP = 'INSERT' OR OLD.status='draft' THEN RAISE EXCEPTION 'Confermare prima il DDT';
ELSIF NEW.number IS DISTINCT FROM OLD.number THEN
 PERFORM 1 FROM public.license WHERE venue_id=NEW.venue_id FOR UPDATE;
 NEW.custom_number := NEW.number;
END IF;
NEW.updated_at := now(); RETURN NEW; END $$;
REVOKE ALL ON FUNCTION public.protect_ddt_document() FROM PUBLIC;