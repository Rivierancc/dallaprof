ALTER TABLE public.license
  ADD COLUMN IF NOT EXISTS max_tablets integer DEFAULT NULL
  CHECK (max_tablets IS NULL OR (max_tablets >= 0 AND max_tablets <= 50));