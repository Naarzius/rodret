-- Sanitized schema-only migration; no organization seed data.
DROP POLICY IF EXISTS ri_las ON public.riskinventering;

CREATE POLICY ri_las ON public.riskinventering FOR SELECT TO authenticated
USING (aktiv = true OR public.ri_far_hantera((select auth.uid())));
