ALTER TABLE public.venue_product_expiries
  ADD COLUMN IF NOT EXISTS alert_lead_days integer NOT NULL DEFAULT 3
  CHECK (alert_lead_days >= 1 AND alert_lead_days <= 365);