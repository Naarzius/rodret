-- Sanitized schema-only migration; no organization seed data.
ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'hallbarhet_ansvarig';

CREATE OR REPLACE FUNCTION public.ar_hallbarhetsansvarig(_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role::text IN ('admin','hallbarhet_ansvarig'))
$$;

DROP POLICY IF EXISTS "Admin skriver" ON public.hallbarhets_kpi;

CREATE POLICY "Hållbarhetsansvariga skriver" ON public.hallbarhets_kpi FOR ALL TO authenticated
  USING (public.ar_hallbarhetsansvarig(auth.uid())) WITH CHECK (public.ar_hallbarhetsansvarig(auth.uid()));

DROP POLICY IF EXISTS "Admin skriver" ON public.hallbarhetsomrade;

CREATE POLICY "Hållbarhetsansvariga skriver" ON public.hallbarhetsomrade FOR ALL TO authenticated
  USING (public.ar_hallbarhetsansvarig(auth.uid())) WITH CHECK (public.ar_hallbarhetsansvarig(auth.uid()));

DROP POLICY IF EXISTS "Behöriga lägger till hållbarhetsvärden" ON public.hallbarhets_kpi_varde;

DROP POLICY IF EXISTS "Behöriga tar bort hållbarhetsvärden" ON public.hallbarhets_kpi_varde;

DROP POLICY IF EXISTS "Behöriga ändrar hållbarhetsvärden" ON public.hallbarhets_kpi_varde;

CREATE POLICY "Hållbarhetsansvariga lägger till värden" ON public.hallbarhets_kpi_varde FOR INSERT TO authenticated
  WITH CHECK (public.ar_hallbarhetsansvarig(auth.uid()));

CREATE POLICY "Hållbarhetsansvariga ändrar värden" ON public.hallbarhets_kpi_varde FOR UPDATE TO authenticated
  USING (public.ar_hallbarhetsansvarig(auth.uid())) WITH CHECK (public.ar_hallbarhetsansvarig(auth.uid()));

CREATE POLICY "Hållbarhetsansvariga tar bort värden" ON public.hallbarhets_kpi_varde FOR DELETE TO authenticated
  USING (public.ar_hallbarhetsansvarig(auth.uid()));
