CREATE TABLE public.venue_reservations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  venue_id uuid NOT NULL REFERENCES public.venues(id) ON DELETE CASCADE,
  kind text NOT NULL DEFAULT 'table' CHECK (kind IN ('table', 'product')),
  reservation_date date NOT NULL,
  reservation_time text NOT NULL,
  customer_name text NOT NULL,
  customer_phone text NOT NULL DEFAULT '',
  guests integer NOT NULL DEFAULT 2 CHECK (guests >= 1 AND guests <= 200),
  items jsonb NOT NULL DEFAULT '[]'::jsonb,
  deposit numeric(10,2) NOT NULL DEFAULT 0 CHECK (deposit >= 0),
  total_estimate numeric(10,2) NOT NULL DEFAULT 0 CHECK (total_estimate >= 0),
  notes text NOT NULL DEFAULT '',
  remind_mode text NOT NULL DEFAULT 'opening' CHECK (remind_mode IN ('opening', 'before_30', 'before_60', 'before_120', 'none')),
  status text NOT NULL DEFAULT 'confirmed' CHECK (status IN ('confirmed', 'seated', 'completed', 'cancelled')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX venue_reservations_venue_date_idx
  ON public.venue_reservations (venue_id, reservation_date, reservation_time);

GRANT ALL ON public.venue_reservations TO service_role;
REVOKE ALL ON public.venue_reservations FROM anon, authenticated;

ALTER TABLE public.venue_reservations ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.kiosk_banner
  ADD COLUMN IF NOT EXISTS reservation_lead_days integer NOT NULL DEFAULT 2
  CHECK (reservation_lead_days >= 0 AND reservation_lead_days <= 60);