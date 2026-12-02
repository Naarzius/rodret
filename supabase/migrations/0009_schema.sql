-- Sanitized schema-only migration; no organization seed data.
DROP POLICY IF EXISTS malomrade_admin_write ON public.malomrade;

CREATE POLICY malomrade_affarsplan_write ON public.malomrade
  FOR ALL
  TO authenticated
  USING (public.is_granskare(auth.uid()))
  WITH CHECK (public.is_granskare(auth.uid()));

DROP POLICY IF EXISTS apm_admin_write ON public.affarsplansmal;

CREATE POLICY apm_affarsplan_write ON public.affarsplansmal
  FOR ALL
  TO authenticated
  USING (public.is_granskare(auth.uid()))
  WITH CHECK (public.is_granskare(auth.uid()));
