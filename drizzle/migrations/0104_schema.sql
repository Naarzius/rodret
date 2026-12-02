-- Sanitized schema-only migration; no organization seed data.
DROP POLICY IF EXISTS ek_write_by_access ON public.ekonomikommentar;

CREATE POLICY ek_write_by_access ON public.ekonomikommentar FOR ALL TO authenticated
USING (public.has_enhet_access((select auth.uid()), enhet_id) OR (period = 'Budget' AND (select public.has_role((select auth.uid()), 'controller'))))
WITH CHECK (public.has_enhet_access((select auth.uid()), enhet_id) OR (period = 'Budget' AND (select public.has_role((select auth.uid()), 'controller'))));
