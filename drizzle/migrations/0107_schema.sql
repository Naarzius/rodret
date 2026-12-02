-- Sanitized schema-only migration; no organization seed data.
CREATE OR REPLACE FUNCTION public._ri_mottagare(_enhet uuid) RETURNS uuid[] LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
  SELECT array_agg(DISTINCT user_id) FROM public.enhet_behorighet WHERE enhet_id=_enhet AND roll IN ('enhetschef','vice_chef') $$;

REVOKE EXECUTE ON FUNCTION public._ri_mottagare(uuid) FROM public, anon, authenticated;
