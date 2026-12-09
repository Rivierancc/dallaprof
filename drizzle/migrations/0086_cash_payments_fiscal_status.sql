ALTER TABLE public.cash_payments
  ADD COLUMN IF NOT EXISTS fiscal_status text CHECK (fiscal_status IN ('emitted', 'failed')),
  ADD COLUMN IF NOT EXISTS fiscal_document text,
  ADD COLUMN IF NOT EXISTS fiscal_at timestamptz;