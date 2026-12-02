CREATE OR REPLACE FUNCTION public.public_venue_id(p_slug text)
RETURNS uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT id FROM public.venues WHERE slug = p_slug AND p_slug ~ '^[a-z0-9][a-z0-9-]{1,39}$' LIMIT 1;
$$;
REVOKE ALL ON FUNCTION public.public_venue_id(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.public_venue_id(text) TO anon, authenticated, service_role;
DROP POLICY IF EXISTS "Venues are public" ON public.venues;
REVOKE SELECT ON public.venues FROM anon, authenticated;
REVOKE SELECT (id, slug, name) ON public.venues FROM anon, authenticated;