-- Sanitized schema-only migration; no organization seed data.
ALTER TABLE public.planeringstolkning ADD COLUMN IF NOT EXISTS varfor_inte TEXT;
