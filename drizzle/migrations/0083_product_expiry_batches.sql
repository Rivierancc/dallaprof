CREATE TABLE public.venue_product_expiries (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 venue_id uuid NOT NULL REFERENCES public.venues(id) ON DELETE CASCADE,
 product_name text NOT NULL CHECK (length(product_name) BETWEEN 1 AND 120),
 batch text NOT NULL DEFAULT '',
 quantity text NOT NULL DEFAULT '',
 expiry_date date NOT NULL,
 notes text NOT NULL DEFAULT '',
 status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','used','discarded')),
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.venue_product_expiries TO service_role;
ALTER TABLE public.venue_product_expiries ENABLE ROW LEVEL SECURITY;
CREATE INDEX venue_product_expiries_venue_date_idx ON public.venue_product_expiries(venue_id, status, expiry_date);