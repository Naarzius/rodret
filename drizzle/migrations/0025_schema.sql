-- Sanitized schema-only migration; no organization seed data.
ALTER TABLE public.styrande_dokument ADD COLUMN IF NOT EXISTS dokument_text text;

ALTER TABLE public.styrande_dokument ADD COLUMN IF NOT EXISTS utkast boolean NOT NULL DEFAULT false;

ALTER TABLE public.styrande_krav ADD COLUMN IF NOT EXISTS citat text;
