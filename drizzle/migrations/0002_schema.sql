-- Sanitized schema-only migration; no organization seed data.
ALTER TABLE public.planeringssession
  ADD COLUMN IF NOT EXISTS oppna_fragor jsonb NOT NULL DEFAULT '[]'::jsonb;
