-- Sanitized schema-only migration; no organization seed data.
ALTER TABLE public.planeringsforslag ADD COLUMN IF NOT EXISTS hallbarhet TEXT;
