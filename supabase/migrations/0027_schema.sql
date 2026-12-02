-- Sanitized schema-only migration; no organization seed data.
ALTER TABLE public.matt ADD COLUMN IF NOT EXISTS utgangsvarde numeric;
