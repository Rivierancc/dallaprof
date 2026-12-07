ALTER TABLE public.cash_tabs
  ADD COLUMN IF NOT EXISTS invoice_client_id uuid REFERENCES public.invoice_clients(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS cash_tabs_venue_invoice_client_idx
  ON public.cash_tabs (venue_id, invoice_client_id)
  WHERE invoice_client_id IS NOT NULL;