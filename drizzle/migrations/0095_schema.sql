-- Sanitized schema-only migration; no organization seed data.
ALTER TABLE public.risk
  ADD COLUMN IF NOT EXISTS bedomning_motivering text,
  ADD COLUMN IF NOT EXISTS ai_sannolikhet smallint CHECK (ai_sannolikhet BETWEEN 1 AND 4),
  ADD COLUMN IF NOT EXISTS ai_konsekvens smallint CHECK (ai_konsekvens BETWEEN 1 AND 4),
  ADD COLUMN IF NOT EXISTS ai_bedomning_motivering text;
