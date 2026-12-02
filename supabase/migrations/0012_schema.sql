-- Sanitized schema-only migration; no organization seed data.
GRANT SELECT, INSERT, UPDATE, DELETE ON public.mal_kommentar TO authenticated;

GRANT ALL ON public.mal_kommentar TO service_role;
