-- Sanitized schema-only migration; no organization seed data.
ALTER TABLE public.enhet_behorighet
  ADD COLUMN IF NOT EXISTS huvudansvarig boolean NOT NULL DEFAULT false;

CREATE UNIQUE INDEX IF NOT EXISTS enhet_behorighet_en_huvudansvarig
  ON public.enhet_behorighet (enhet_id)
  WHERE huvudansvarig;
