ALTER TABLE public.venue_sumup
  ALTER COLUMN api_key SET DEFAULT '',
  ADD COLUMN IF NOT EXISTS owner_password_hash text,
  ADD COLUMN IF NOT EXISTS owner_password_version text;

COMMENT ON COLUMN public.venue_sumup.owner_password_hash IS 'PBKDF2 hash of the separate owner password protecting the SumUp credentials section.';
COMMENT ON COLUMN public.venue_sumup.owner_password_version IS 'Version token rotated on every owner password change to invalidate older device sessions.';