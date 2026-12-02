-- Sanitized schema-only migration; no organization seed data.
ALTER TABLE public.planeringssession
  ADD COLUMN IF NOT EXISTS lage text NOT NULL DEFAULT 'facilitator',
  ADD COLUMN IF NOT EXISTS gissningar jsonb NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS max_affarsmal integer NOT NULL DEFAULT 5,
  ADD COLUMN IF NOT EXISTS slutar_vi_gora text,
  ADD COLUMN IF NOT EXISTS rostning_synlig boolean NOT NULL DEFAULT false;

ALTER TABLE public.planeringsforslag
  ADD COLUMN IF NOT EXISTS roster_manuellt integer,
  ADD COLUMN IF NOT EXISTS kvalitet_hyresgast boolean NOT NULL DEFAULT false;

ALTER TABLE public.planeringssession
  DROP CONSTRAINT IF EXISTS planeringssession_lage_check;

ALTER TABLE public.planeringssession
  ADD CONSTRAINT planeringssession_lage_check CHECK (lage IN ('facilitator', 'gemensamt'));
