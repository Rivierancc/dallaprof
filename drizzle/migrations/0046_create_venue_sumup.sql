CREATE TABLE public.venue_sumup (
  venue_id uuid PRIMARY KEY REFERENCES public.venues(id) ON DELETE CASCADE,
  api_key text NOT NULL,
  merchant_code text,
  merchant_name text,
  currency text,
  selected_reader_id text,
  updated_at timestamptz NOT NULL DEFAULT now()
);

REVOKE ALL ON public.venue_sumup FROM anon, authenticated;
GRANT ALL ON public.venue_sumup TO service_role;

ALTER TABLE public.venue_sumup ENABLE ROW LEVEL SECURITY;

COMMENT ON TABLE public.venue_sumup IS 'Private per-venue SumUp API credentials and verified merchant metadata; only PIN-verified staff server functions may access it.';