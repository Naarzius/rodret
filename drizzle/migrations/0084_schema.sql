-- Sanitized schema-only migration; no organization seed data.
ALTER TABLE public.aktivitet ADD COLUMN IF NOT EXISTS anteckning text;
