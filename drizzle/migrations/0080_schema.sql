-- Sanitized schema-only migration; no organization seed data.
ALTER TABLE public.planeringssession ADD COLUMN malformuleringsforslag jsonb;

GRANT SELECT, UPDATE ON public.planeringssession TO authenticated;

GRANT ALL ON public.planeringssession TO service_role;
