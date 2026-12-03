ALTER TABLE public.license ADD COLUMN cash_mode text NOT NULL DEFAULT 'off' CHECK (cash_mode IN ('off','alongside','standalone'));
UPDATE public.license SET cash_mode = 'alongside' WHERE venue_id = '00000000-0000-0000-0000-000000000001';
ALTER TABLE public.menu_products ADD COLUMN cash_color text NOT NULL DEFAULT '';
CREATE TABLE public.cash_tabs (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 venue_id uuid NOT NULL REFERENCES public.venues(id) ON DELETE CASCADE,
 label text NOT NULL DEFAULT '',
 dine_option text NOT NULL DEFAULT 'qui' CHECK (dine_option IN ('qui','asporto')),
 items jsonb NOT NULL DEFAULT '[]'::jsonb,
 total numeric NOT NULL DEFAULT 0,
 revision integer NOT NULL DEFAULT 1,
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now(),
 closed_at timestamptz
);
GRANT ALL ON public.cash_tabs TO service_role;
REVOKE ALL ON public.cash_tabs FROM anon, authenticated;
ALTER TABLE public.cash_tabs ENABLE ROW LEVEL SECURITY;
CREATE INDEX cash_tabs_venue_open_idx ON public.cash_tabs(venue_id, closed_at, updated_at DESC);
CREATE OR REPLACE FUNCTION public.license_state_v(v uuid) RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
 SELECT COALESCE((SELECT jsonb_build_object(
 'state', CASE WHEN status = 'expired' OR (expires_at IS NOT NULL AND expires_at < current_date) THEN 'expired' WHEN status = 'demo' THEN 'demo' ELSE 'active' END,
 'plan', plan, 'expires_at', expires_at, 'demo', demo, 'business_name', business_name, 'cash_mode', cash_mode)
 FROM public.license WHERE venue_id = v), '{"state":"expired","demo":{}}'::jsonb)
$$;
