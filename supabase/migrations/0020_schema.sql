-- Sanitized schema-only migration; no organization seed data.
DROP POLICY IF EXISTS "Se plan om enhets-access eller granskare" ON public.internkontrollplan;

CREATE POLICY "ikp_read_all"
  ON public.internkontrollplan
  FOR SELECT
  TO authenticated
  USING (true);

DROP POLICY IF EXISTS "Se risk om access till plan" ON public.risk;

CREATE POLICY "risk_read_all"
  ON public.risk
  FOR SELECT
  TO authenticated
  USING (true);

DROP POLICY IF EXISTS "Se kontrollmoment om access till risk" ON public.kontrollmoment;

CREATE POLICY "km_read_all"
  ON public.kontrollmoment
  FOR SELECT
  TO authenticated
  USING (true);

DROP POLICY IF EXISTS "Se utforande om access" ON public.kontrollutforande;

CREATE POLICY "ku_read_all"
  ON public.kontrollutforande
  FOR SELECT
  TO authenticated
  USING (true);

DROP POLICY IF EXISTS "Se atgard om access till risk" ON public.risk_atgard;

CREATE POLICY "ra_read_all"
  ON public.risk_atgard
  FOR SELECT
  TO authenticated
  USING (true);
