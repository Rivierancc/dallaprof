ALTER TABLE public.license
ADD COLUMN IF NOT EXISTS cash_totem_sync BOOLEAN NOT NULL DEFAULT FALSE,
ADD COLUMN IF NOT EXISTS cash_is_open BOOLEAN NOT NULL DEFAULT TRUE;

CREATE OR REPLACE FUNCTION public.license_state_v(v uuid) RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT COALESCE((SELECT jsonb_build_object(
    'state', CASE WHEN status = 'expired' OR (expires_at IS NOT NULL AND expires_at < current_date) THEN 'expired' WHEN status = 'demo' THEN 'demo' ELSE 'active' END,
    'plan', plan,
    'expires_at', expires_at,
    'demo', demo,
    'business_name', business_name,
    'cash_mode', cash_mode,
    'cash_totem_sync', cash_totem_sync,
    'cash_is_open', cash_is_open
  )
  FROM public.license WHERE venue_id = v), '{"state":"expired","demo":{}}'::jsonb)
$$;

GRANT EXECUTE ON FUNCTION public.license_state_v(uuid) TO anon, authenticated, service_role;