ALTER TABLE public.venue_customers
  ADD COLUMN IF NOT EXISTS pin_hash TEXT,
  ADD COLUMN IF NOT EXISTS birthday_verified BOOLEAN NOT NULL DEFAULT false;