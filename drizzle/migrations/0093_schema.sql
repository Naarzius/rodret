-- Sanitized schema-only migration; no organization seed data.
CREATE OR REPLACE FUNCTION public.ik_ser_allt(_u uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
  SELECT public.has_role(_u,'admin') OR public.has_role(_u,'internkontroll_ansvarig')
    OR EXISTS (SELECT 1 FROM public.enhet_behorighet b WHERE b.user_id=_u AND b.roll IN ('enhetschef','vice_chef'));
$$;

CREATE OR REPLACE FUNCTION public.ik_kan_se_enhet(_u uuid, _enhet uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
  SELECT public.ik_ser_allt(_u) OR public.kan_internkontroll(_u,_enhet);
$$;

CREATE OR REPLACE FUNCTION public.ik_kan_se_risk(_u uuid, _risk uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
  SELECT EXISTS (SELECT 1 FROM public.risk r JOIN public.internkontrollplan p ON p.id=r.plan_id WHERE r.id=_risk AND public.ik_kan_se_enhet(_u,p.enhet_id))
    OR EXISTS (SELECT 1 FROM public.kontrollmoment k WHERE k.risk_id=_risk AND k.ansvarig=_u);
$$;

CREATE OR REPLACE FUNCTION public.ik_kan_se_km(_u uuid, _km uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
  SELECT EXISTS (SELECT 1 FROM public.kontrollmoment k WHERE k.id=_km AND (k.ansvarig=_u OR public.ik_kan_se_enhet(_u, public.km_enhet(k.id))));
$$;

CREATE OR REPLACE FUNCTION public.ik_har_tillgang() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
  SELECT public.ik_ser_allt(auth.uid())
    OR EXISTS (SELECT 1 FROM public.enhet_behorighet b WHERE b.user_id=auth.uid() AND b.kan_internkontroll)
    OR EXISTS (SELECT 1 FROM public.kontrollmoment k WHERE k.ansvarig=auth.uid());
$$;

REVOKE EXECUTE ON FUNCTION public.ik_har_tillgang() FROM anon;

GRANT EXECUTE ON FUNCTION public.ik_har_tillgang() TO authenticated;

DROP POLICY IF EXISTS ikp_read_all ON public.internkontrollplan;

CREATE POLICY ikp_read_all ON public.internkontrollplan FOR SELECT TO authenticated USING (
  public.ik_kan_se_enhet(auth.uid(), enhet_id)
  OR EXISTS (SELECT 1 FROM public.risk r JOIN public.kontrollmoment k ON k.risk_id=r.id WHERE r.plan_id=internkontrollplan.id AND k.ansvarig=auth.uid()));

DROP POLICY IF EXISTS risk_read_all ON public.risk;

CREATE POLICY risk_read_all ON public.risk FOR SELECT TO authenticated USING (public.ik_kan_se_risk(auth.uid(), id));

DROP POLICY IF EXISTS ra_read_all ON public.risk_atgard;

CREATE POLICY ra_read_all ON public.risk_atgard FOR SELECT TO authenticated USING (public.ik_kan_se_risk(auth.uid(), risk_id));

DROP POLICY IF EXISTS km_read_all ON public.kontrollmoment;

CREATE POLICY km_read_all ON public.kontrollmoment FOR SELECT TO authenticated USING (public.ik_kan_se_km(auth.uid(), id));

DROP POLICY IF EXISTS ku_read_all ON public.kontrollutforande;

CREATE POLICY ku_read_all ON public.kontrollutforande FOR SELECT TO authenticated USING (public.ik_kan_se_km(auth.uid(), kontrollmoment_id));

DROP POLICY IF EXISTS kb_read_all ON public.kontrollbilaga;

CREATE POLICY kb_read_all ON public.kontrollbilaga FOR SELECT TO authenticated USING (public.ik_kan_se_km(auth.uid(), kontrollmoment_id));
