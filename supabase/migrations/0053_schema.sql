-- Sanitized schema-only migration; no organization seed data.
ALTER TABLE public.planeringssession ADD COLUMN IF NOT EXISTS onskat_lage text;
