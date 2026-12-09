ALTER TABLE public.restaurant_tabs
  ADD COLUMN IF NOT EXISTS fiscal_status text CHECK (fiscal_status IN ('emitted', 'failed')),
  ADD COLUMN IF NOT EXISTS fiscal_document text,
  ADD COLUMN IF NOT EXISTS fiscal_at timestamptz;