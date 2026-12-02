-- Sanitized schema-only migration; no organization seed data.
DROP POLICY IF EXISTS "auth read mal_process" ON public.mal_process;

CREATE POLICY "auth read mal_process" ON public.mal_process FOR SELECT TO authenticated
USING (public.kan_se_enhet(auth.uid(), public.mal_enhet(mal_id)) OR public.is_granskare(auth.uid()));
