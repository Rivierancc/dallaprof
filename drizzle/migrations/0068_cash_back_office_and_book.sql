CREATE TABLE public.cash_book_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  venue_id UUID NOT NULL REFERENCES public.venues(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('expense', 'withdrawal', 'float')),
  category TEXT NOT NULL DEFAULT '',
  amount NUMERIC(10,2) NOT NULL CHECK (amount > 0),
  note TEXT NOT NULL DEFAULT '',
  occurred_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX cash_book_entries_venue_occurred_idx
  ON public.cash_book_entries (venue_id, occurred_at DESC);

GRANT ALL ON public.cash_book_entries TO service_role;

ALTER TABLE public.cash_book_entries ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.license
  ADD COLUMN IF NOT EXISTS cash_deliveroo_enabled BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS cash_justeat_enabled BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS cash_justeat_fee NUMERIC(10,2) NOT NULL DEFAULT 0.30;

UPDATE public.license l
SET cash_deliveroo_enabled = true
WHERE EXISTS (
  SELECT 1 FROM public.cash_delivery_products p
  WHERE p.venue_id = l.venue_id AND p.platform = 'deliveroo'
);

UPDATE public.license l
SET cash_justeat_enabled = true
WHERE EXISTS (
  SELECT 1 FROM public.cash_delivery_products p
  WHERE p.venue_id = l.venue_id AND p.platform = 'justeat'
);