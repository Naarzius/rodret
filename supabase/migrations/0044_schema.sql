-- Sanitized schema-only migration; no organization seed data.
ALTER TABLE public.affarsplansmal
  ADD COLUMN IF NOT EXISTS affarsplan_text text,
  ADD COLUMN IF NOT EXISTS indikatorer text;
