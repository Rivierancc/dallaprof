ALTER TABLE public.license ADD COLUMN invoice_start_year integer;
UPDATE public.license l SET invoice_start_year=coalesce((SELECT min(year) FROM public.invoice_documents d WHERE d.venue_id=l.venue_id),extract(year FROM timezone('Europe/Rome',now()))::integer) WHERE coalesce(invoice_profile->>'startNumber','') ~ '^[1-9][0-9]{0,5}$';
CREATE FUNCTION public.set_invoice_start_year() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
 IF TG_OP='UPDATE' AND OLD.invoice_start_year IS NOT NULL THEN
  NEW.invoice_start_year:=OLD.invoice_start_year;
 ELSE
  NEW.invoice_start_year:=NULL;
  IF coalesce(NEW.invoice_profile->>'startNumber','') ~ '^[1-9][0-9]{0,5}$' THEN
   NEW.invoice_start_year:=extract(year FROM timezone('Europe/Rome',now()))::integer;
  END IF;
 END IF;
 RETURN NEW;
END; $$;
CREATE TRIGGER license_invoice_start_year BEFORE INSERT OR UPDATE ON public.license FOR EACH ROW EXECUTE FUNCTION public.set_invoice_start_year();
CREATE FUNCTION public.invoice_next_number(initial_number integer, initial_year integer, target_year integer, last_number integer) RETURNS integer LANGUAGE sql IMMUTABLE SET search_path=public AS $$
 SELECT CASE WHEN initial_year IS NULL OR initial_number IS NULL OR initial_number<1 OR initial_number>999999 OR target_year<initial_year THEN NULL WHEN last_number IS NOT NULL THEN last_number+1 WHEN target_year=initial_year THEN initial_number ELSE 1 END;
$$;
REVOKE ALL ON FUNCTION public.invoice_next_number(integer,integer,integer,integer) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.invoice_next_number(integer,integer,integer,integer) TO service_role;
CREATE OR REPLACE FUNCTION public.save_invoice_document(v uuid, doc_id uuid, expected_revision integer, doc_payload jsonb, xml_template text DEFAULT '') RETURNS jsonb
LANGUAGE plpgsql SET search_path = public AS $$
DECLARE lic public.license; doc public.invoice_documents; y integer; n integer; tax text; initial_n integer;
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
  IF coalesce(lic.invoice_profile->>'startNumber','') ~ '^[1-9][0-9]{0,5}$' THEN initial_n:=(lic.invoice_profile->>'startNumber')::integer; END IF;
  SELECT public.invoice_next_number(initial_n,lic.invoice_start_year,y,max(number)) INTO n FROM public.invoice_documents WHERE venue_id=v AND year=y;
  IF n IS NULL THEN RAISE EXCEPTION 'Controlla e salva il primo numero della serie RF nei Dati fiscali prima di preparare la fattura'; END IF;
  IF n>999999 THEN RAISE EXCEPTION 'Numerazione annuale esaurita'; END IF;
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