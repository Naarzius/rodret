-- Sanitized schema-only migration; no organization seed data.
CREATE POLICY mal_historik_review_read ON public.mal_historik FOR SELECT TO authenticated USING (public.is_granskare(auth.uid()) AND public.kan_se_enhet(auth.uid(),public.mal_enhet(mal_id)));
