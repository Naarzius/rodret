-- Sanitized schema-only migration; no organization seed data.
ALTER TABLE public.do_kort
  ADD COLUMN prioritet smallint NOT NULL DEFAULT 2;

CREATE INDEX IF NOT EXISTS do_kort_prioritet_idx ON public.do_kort (kolumn_id, prioritet, sortering);
