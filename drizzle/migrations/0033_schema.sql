-- Sanitized schema-only migration; no organization seed data.
ALTER TABLE public.matt DROP CONSTRAINT IF EXISTS matt_frekvens_check;

ALTER TABLE public.matt ADD CONSTRAINT matt_frekvens_check CHECK (frekvens = ANY (ARRAY['manad','kvartal','tertial','halvar','ar']));
