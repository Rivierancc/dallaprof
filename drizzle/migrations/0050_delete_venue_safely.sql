CREATE OR REPLACE FUNCTION public.delete_venue_safely(p_venue_id uuid, p_confirmation_name text)
RETURNS boolean LANGUAGE plpgsql SET search_path = public AS $$
DECLARE target_name text;
BEGIN
  SELECT name INTO target_name FROM public.venues WHERE id = p_venue_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Locale non trovato'; END IF;
  IF p_venue_id = '00000000-0000-0000-0000-000000000001'::uuid OR EXISTS (SELECT 1 FROM public.license WHERE id = 1 AND venue_id = p_venue_id) THEN
    RAISE EXCEPTION 'Il locale principale custodisce l’accesso Super Admin e non può essere eliminato';
  END IF;
  IF p_confirmation_name IS NULL OR btrim(p_confirmation_name) <> target_name THEN RAISE EXCEPTION 'Scrivi esattamente il nome del locale per confermare'; END IF;
  DELETE FROM public.venues WHERE id = p_venue_id;
  RETURN true;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.delete_venue_safely(uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.delete_venue_safely(uuid, text) TO service_role;