CREATE TABLE public.venue_ddt_documents (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), venue_id uuid NOT NULL REFERENCES public.venues(id) ON DELETE CASCADE, document_date date NOT NULL, status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','issued','cancelled')), year integer, number integer, payload jsonb NOT NULL DEFAULT '{}', revision integer NOT NULL DEFAULT 1, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(), CHECK ((status = 'draft' AND number IS NULL AND year IS NULL) OR (status <> 'draft' AND number > 0 AND year IS NOT NULL)), UNIQUE (venue_id,year,number));
GRANT ALL ON public.venue_ddt_documents TO service_role;
ALTER TABLE public.venue_ddt_documents ENABLE ROW LEVEL SECURITY;
CREATE INDEX venue_ddt_documents_date_idx ON public.venue_ddt_documents(venue_id,document_date DESC,created_at DESC);
CREATE FUNCTION public.protect_ddt_document() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$ BEGIN
IF TG_OP = 'UPDATE' THEN
 IF NEW.venue_id <> OLD.venue_id THEN RAISE EXCEPTION 'Locale non modificabile'; END IF;
 IF OLD.status <> 'draft' AND (NEW.payload IS DISTINCT FROM OLD.payload OR NEW.document_date <> OLD.document_date OR NEW.year IS DISTINCT FROM OLD.year OR NEW.number IS DISTINCT FROM OLD.number OR NEW.status NOT IN ('issued','cancelled') OR (OLD.status='cancelled' AND NEW.status<>'cancelled')) THEN RAISE EXCEPTION 'DDT confermato non modificabile'; END IF;
 NEW.revision := OLD.revision + 1;
END IF;
IF NEW.status = 'issued' AND (TG_OP = 'INSERT' OR OLD.status = 'draft') THEN
 PERFORM 1 FROM public.license WHERE venue_id=NEW.venue_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Locale non abilitato'; END IF;
 NEW.year := extract(year FROM NEW.document_date)::integer;
 SELECT coalesce(max(number),0)+1 INTO NEW.number FROM public.venue_ddt_documents WHERE venue_id=NEW.venue_id AND year=NEW.year;
ELSIF NEW.status = 'draft' THEN NEW.number := NULL; NEW.year := NULL;
ELSIF TG_OP = 'INSERT' OR OLD.status='draft' THEN RAISE EXCEPTION 'Confermare prima il DDT';
END IF;
NEW.updated_at := now(); RETURN NEW; END $$;
REVOKE ALL ON FUNCTION public.protect_ddt_document() FROM PUBLIC;
CREATE TRIGGER protect_ddt_document BEFORE INSERT OR UPDATE ON public.venue_ddt_documents FOR EACH ROW EXECUTE FUNCTION public.protect_ddt_document();