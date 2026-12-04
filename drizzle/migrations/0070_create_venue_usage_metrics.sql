CREATE TABLE public.venue_usage_hourly (
  venue_id uuid NOT NULL REFERENCES public.venues(id) ON DELETE CASCADE,
  hour_bucket timestamptz NOT NULL,
  surface text NOT NULL,
  touches integer NOT NULL DEFAULT 0 CHECK (touches >= 0),
  app_opens integer NOT NULL DEFAULT 0 CHECK (app_opens >= 0),
  app_closes integer NOT NULL DEFAULT 0 CHECK (app_closes >= 0),
  tab_opens integer NOT NULL DEFAULT 0 CHECK (tab_opens >= 0),
  tab_closes integer NOT NULL DEFAULT 0 CHECK (tab_closes >= 0),
  z_closes integer NOT NULL DEFAULT 0 CHECK (z_closes >= 0),
  last_seen_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (venue_id, hour_bucket, surface)
);

CREATE INDEX venue_usage_hourly_venue_last_seen_idx
  ON public.venue_usage_hourly (venue_id, last_seen_at DESC);

CREATE INDEX venue_usage_hourly_venue_bucket_idx
  ON public.venue_usage_hourly (venue_id, hour_bucket DESC);

GRANT ALL ON public.venue_usage_hourly TO service_role;

ALTER TABLE public.venue_usage_hourly ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.increment_venue_usage(
  p_venue_id uuid,
  p_surface text,
  p_touches integer DEFAULT 0,
  p_app_opens integer DEFAULT 0,
  p_app_closes integer DEFAULT 0,
  p_tab_opens integer DEFAULT 0,
  p_tab_closes integer DEFAULT 0,
  p_z_closes integer DEFAULT 0
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_surface text := CASE
    WHEN p_surface IN ('cassa_banco', 'cassa', 'totem', 'cucina', 'sala', 'back_office', 'menu', 'admin', 'display')
      THEN p_surface
    ELSE 'altro'
  END;
  v_touches integer := LEAST(GREATEST(COALESCE(p_touches, 0), 0), 5000);
  v_app_opens integer := LEAST(GREATEST(COALESCE(p_app_opens, 0), 0), 100);
  v_app_closes integer := LEAST(GREATEST(COALESCE(p_app_closes, 0), 0), 100);
  v_tab_opens integer := LEAST(GREATEST(COALESCE(p_tab_opens, 0), 0), 100);
  v_tab_closes integer := LEAST(GREATEST(COALESCE(p_tab_closes, 0), 0), 100);
  v_z_closes integer := LEAST(GREATEST(COALESCE(p_z_closes, 0), 0), 20);
BEGIN
  IF p_venue_id IS NULL THEN
    RETURN;
  END IF;
  IF (v_touches + v_app_opens + v_app_closes + v_tab_opens + v_tab_closes + v_z_closes) = 0 THEN
    RETURN;
  END IF;

  INSERT INTO public.venue_usage_hourly (
    venue_id, hour_bucket, surface,
    touches, app_opens, app_closes, tab_opens, tab_closes, z_closes, last_seen_at
  )
  VALUES (
    p_venue_id, date_trunc('hour', now()), v_surface,
    v_touches, v_app_opens, v_app_closes, v_tab_opens, v_tab_closes, v_z_closes, now()
  )
  ON CONFLICT (venue_id, hour_bucket, surface) DO UPDATE
  SET
    touches = public.venue_usage_hourly.touches + EXCLUDED.touches,
    app_opens = public.venue_usage_hourly.app_opens + EXCLUDED.app_opens,
    app_closes = public.venue_usage_hourly.app_closes + EXCLUDED.app_closes,
    tab_opens = public.venue_usage_hourly.tab_opens + EXCLUDED.tab_opens,
    tab_closes = public.venue_usage_hourly.tab_closes + EXCLUDED.tab_closes,
    z_closes = public.venue_usage_hourly.z_closes + EXCLUDED.z_closes,
    last_seen_at = GREATEST(public.venue_usage_hourly.last_seen_at, now());
END;
$$;

REVOKE ALL ON FUNCTION public.increment_venue_usage(uuid, text, integer, integer, integer, integer, integer, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.increment_venue_usage(uuid, text, integer, integer, integer, integer, integer, integer) TO service_role;