-- Sanitized schema-only migration; no organization seed data.
ALTER TABLE public.organisationsenhet ADD COLUMN IF NOT EXISTS uppdrag text;
