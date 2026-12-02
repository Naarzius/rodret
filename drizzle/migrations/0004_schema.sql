-- Sanitized schema-only migration; no organization seed data.
ALTER TABLE public.matt
  ADD COLUMN IF NOT EXISTS riktning TEXT NOT NULL DEFAULT 'upp',
  ADD COLUMN IF NOT EXISTS frekvens TEXT NOT NULL DEFAULT 'ar',
  ADD COLUMN IF NOT EXISTS kalla TEXT,
  ADD COLUMN IF NOT EXISTS ansvarig TEXT,
  ADD COLUMN IF NOT EXISTS typ TEXT NOT NULL DEFAULT 'tal',
  ADD COLUMN IF NOT EXISTS delmal JSONB NOT NULL DEFAULT '[]'::jsonb;

ALTER TABLE public.matt DROP CONSTRAINT IF EXISTS matt_riktning_check;

ALTER TABLE public.matt ADD CONSTRAINT matt_riktning_check CHECK (riktning IN ('upp','ner'));

ALTER TABLE public.matt DROP CONSTRAINT IF EXISTS matt_frekvens_check;

ALTER TABLE public.matt ADD CONSTRAINT matt_frekvens_check CHECK (frekvens IN ('manad','kvartal','halvar','ar'));

ALTER TABLE public.matt DROP CONSTRAINT IF EXISTS matt_typ_check;

ALTER TABLE public.matt ADD CONSTRAINT matt_typ_check CHECK (typ IN ('tal','bedomning'));
