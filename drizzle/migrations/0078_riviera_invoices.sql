ALTER TABLE public.license ADD COLUMN invoice_mode text NOT NULL DEFAULT 'off' CHECK (invoice_mode IN ('off','enabled','standalone'));
ALTER TABLE public.license ADD COLUMN invoice_profile jsonb NOT NULL DEFAULT '{}'::jsonb;
CREATE TABLE public.invoice_clients (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), venue_id uuid NOT NULL REFERENCES public.venues(id) ON DELETE CASCADE,
 tax_key text NOT NULL, profile jsonb NOT NULL, updated_at timestamptz NOT NULL DEFAULT now(), UNIQUE(venue_id,tax_key)
);
GRANT ALL ON public.invoice_clients TO service_role;
ALTER TABLE public.invoice_clients ENABLE ROW LEVEL SECURITY;
CREATE TABLE public.invoice_documents (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), venue_id uuid NOT NULL REFERENCES public.venues(id) ON DELETE CASCADE,
 status text NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','prepared','submitted','rejected')),
 revision integer NOT NULL DEFAULT 1, year integer, number integer, payload jsonb NOT NULL,
 xml text NOT NULL DEFAULT '', sdi_receipt text NOT NULL DEFAULT '', created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(venue_id,year,number)
);
GRANT ALL ON public.invoice_documents TO service_role;
ALTER TABLE public.invoice_documents ENABLE ROW LEVEL SECURITY;
CREATE INDEX invoice_documents_venue_date ON public.invoice_documents(venue_id,created_at DESC);
CREATE OR REPLACE FUNCTION public.save_invoice_document(v uuid, doc_id uuid, expected_revision integer, doc_payload jsonb, xml_template text DEFAULT '') RETURNS jsonb
LANGUAGE plpgsql SET search_path = public AS $$
DECLARE lic public.license; doc public.invoice_documents; y integer; n integer; tax text;
BEGIN
 SELECT * INTO lic FROM public.license WHERE venue_id=v FOR UPDATE;
 IF NOT FOUND OR lic.invoice_mode='off' OR lic.status='expired' OR (lic.expires_at IS NOT NULL AND lic.expires_at<current_date) THEN RAISE EXCEPTION 'Fatturazione non abilitata'; END IF;
 SELECT * INTO doc FROM public.invoice_documents WHERE venue_id=v AND id=doc_id FOR UPDATE;
 IF FOUND THEN
  IF doc.status<>'draft' THEN
   IF xml_template<>'' THEN RETURN to_jsonb(doc); END IF;
   RAISE EXCEPTION 'Documento già preparato: non modificabile';
  END IF;
  IF doc.revision<>expected_revision THEN RAISE EXCEPTION 'Documento aggiornato da un’altra postazione: riaprilo'; END IF;
  UPDATE public.invoice_documents SET payload=doc_payload, revision=revision+1,updated_at=now() WHERE venue_id=v AND id=doc_id RETURNING * INTO doc;
 ELSE
  IF expected_revision<>0 THEN RAISE EXCEPTION 'Documento non trovato'; END IF;
  INSERT INTO public.invoice_documents(id,venue_id,payload) VALUES(doc_id,v,doc_payload) RETURNING * INTO doc;
 END IF;
 IF xml_template<>'' THEN
  y:=extract(year FROM (doc_payload->>'date')::date);
  SELECT coalesce(max(number),0)+1 INTO n FROM public.invoice_documents WHERE venue_id=v AND year=y;
  UPDATE public.invoice_documents SET status='prepared',year=y,number=n,xml=replace(replace(xml_template,'__RIVIERA_NUMBER__',n::text),'__RIVIERA_YEAR__',y::text),updated_at=now() WHERE venue_id=v AND id=doc_id RETURNING * INTO doc;
 END IF;
 tax:=coalesce(nullif(doc_payload->'buyer'->>'vat',''),doc_payload->'buyer'->>'taxCode');
 IF coalesce(tax,'')<>'' THEN
  INSERT INTO public.invoice_clients(venue_id,tax_key,profile) VALUES(v,tax,doc_payload->'buyer') ON CONFLICT(venue_id,tax_key) DO UPDATE SET profile=excluded.profile,updated_at=now();
 END IF;
 RETURN to_jsonb(doc);
END; $$;
REVOKE ALL ON FUNCTION public.save_invoice_document(uuid,uuid,integer,jsonb,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.save_invoice_document(uuid,uuid,integer,jsonb,text) TO service_role;
CREATE OR REPLACE FUNCTION public.license_state_v(v uuid) RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
SELECT COALESCE((SELECT jsonb_build_object('state',CASE WHEN status='expired' OR (expires_at IS NOT NULL AND expires_at<current_date) THEN 'expired' WHEN status='demo' THEN 'demo' ELSE 'active' END,'plan',plan,'expires_at',expires_at,'demo',demo,'business_name',business_name,'cash_mode',cash_mode,'cash_totem_sync',cash_totem_sync,'cash_is_open',cash_is_open,'invoice_mode',invoice_mode) FROM public.license WHERE venue_id=v),'{"state":"expired","demo":{}}'::jsonb)
$$;