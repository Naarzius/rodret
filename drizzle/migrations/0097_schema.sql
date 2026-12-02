-- Sanitized schema-only migration; no organization seed data.
CREATE OR REPLACE FUNCTION public.ik_kan_se_plan(_u uuid,_plan uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT EXISTS(SELECT 1 FROM public.internkontrollplan p WHERE p.id=_plan AND public.ik_kan_se_enhet(_u,p.enhet_id))
 OR EXISTS(SELECT 1 FROM public.risk r JOIN public.kontrollmoment k ON k.risk_id=r.id WHERE r.plan_id=_plan AND k.ansvarig=_u);
$$;

REVOKE ALL ON FUNCTION public.ik_kan_se_plan(uuid,uuid) FROM PUBLIC,anon;

GRANT EXECUTE ON FUNCTION public.ik_kan_se_plan(uuid,uuid) TO authenticated;

ALTER POLICY ikp_read_all ON public.internkontrollplan USING(public.ik_kan_se_plan(auth.uid(),id));
