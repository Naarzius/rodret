-- Sanitized schema-only migration; no organization seed data.
ALTER TABLE public.planeringssession
  ADD COLUMN IF NOT EXISTS hyresgast_omrade text,
  ADD COLUMN IF NOT EXISTS hyresgast_fokus jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS fokusomraden jsonb NOT NULL DEFAULT '[]'::jsonb;
