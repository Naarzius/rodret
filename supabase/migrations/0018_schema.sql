-- Sanitized schema-only migration; no organization seed data.
ALTER TABLE public.verksamhetsmal
  ADD COLUMN IF NOT EXISTS avslutad_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS avslutad_av UUID REFERENCES auth.users(id),
  ADD COLUMN IF NOT EXISTS avslutad_kommentar TEXT,
  ADD COLUMN IF NOT EXISTS avslutad_utfall TEXT CHECK (avslutad_utfall IN ('uppnatt','delvis','ej_uppnatt'));
