-- Sanitized schema-only migration; no organization seed data.
CREATE TABLE public.riskinventering (
  ar integer PRIMARY KEY,
  skicka_at timestamptz,
  sista_dag date,
  rubrik text NOT NULL DEFAULT '',
  meddelande text NOT NULL DEFAULT '',
  aktiv boolean NOT NULL DEFAULT false,
  skickad_at timestamptz,
  uppdaterad_av uuid,
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE ON public.riskinventering TO authenticated;

GRANT ALL ON public.riskinventering TO service_role;

ALTER TABLE public.riskinventering ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.ri_far_hantera(_u uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
  SELECT public.has_role(_u,'admin') OR public.has_role(_u,'internkontroll_ansvarig') $$;

GRANT EXECUTE ON FUNCTION public.ri_far_hantera(uuid) TO authenticated, service_role;

CREATE POLICY ri_las ON public.riskinventering FOR SELECT TO authenticated USING (true);

CREATE POLICY ri_ny ON public.riskinventering FOR INSERT TO authenticated WITH CHECK (public.ri_far_hantera(auth.uid()) AND uppdaterad_av = auth.uid());

CREATE POLICY ri_andra ON public.riskinventering FOR UPDATE TO authenticated USING (public.ri_far_hantera(auth.uid())) WITH CHECK (public.ri_far_hantera(auth.uid()) AND uppdaterad_av = auth.uid());

CREATE TABLE public.riskinventering_paminnelse (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ar integer NOT NULL,
  enhet_id uuid NOT NULL REFERENCES public.organisationsenhet(id) ON DELETE CASCADE,
  skickad_av uuid,
  antal_mottagare integer NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.riskinventering_paminnelse TO authenticated;

GRANT ALL ON public.riskinventering_paminnelse TO service_role;

ALTER TABLE public.riskinventering_paminnelse ENABLE ROW LEVEL SECURITY;

CREATE POLICY rip_las ON public.riskinventering_paminnelse FOR SELECT TO authenticated USING (public.ri_far_hantera(auth.uid()));

CREATE INDEX riskinventering_paminnelse_idx ON public.riskinventering_paminnelse(ar, enhet_id, created_at);

CREATE OR REPLACE FUNCTION public._ri_mottagare(_enhet uuid) RETURNS uuid[] LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
  SELECT coalesce(
    (SELECT array_agg(DISTINCT user_id) FROM public.enhet_behorighet WHERE enhet_id=_enhet AND roll='enhetschef'),
    (SELECT array_agg(DISTINCT user_id) FROM public.enhet_behorighet WHERE enhet_id=_enhet AND roll='vice_chef')) $$;

REVOKE EXECUTE ON FUNCTION public._ri_mottagare(uuid) FROM public, anon, authenticated;

CREATE OR REPLACE FUNCTION public.riskinventering_lage(_ar integer)
RETURNS TABLE(enhet_id uuid, enhet_namn text, mottagare_namn text[], antal_mottagare integer, antal_risker integer, senast_paminnd timestamptz)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
BEGIN
  IF NOT public.ri_far_hantera(auth.uid()) THEN RAISE EXCEPTION 'Endast internkontrollansvarig kan se utskicket.'; END IF;
  RETURN QUERY
  SELECT o.id, o.namn,
    (SELECT array_agg(coalesce(p.namn, p.email) ORDER BY p.namn) FROM public.profiles p WHERE p.id = ANY(public._ri_mottagare(o.id))),
    coalesce(array_length(public._ri_mottagare(o.id),1),0),
    (SELECT count(*)::int FROM public.risk r JOIN public.internkontrollplan pl ON pl.id=r.plan_id WHERE pl.enhet_id=o.id AND pl.ar=_ar AND r.fran_risk_id IS NULL),
    (SELECT max(x.created_at) FROM public.riskinventering_paminnelse x WHERE x.enhet_id=o.id AND x.ar=_ar)
  FROM public.organisationsenhet o
  WHERE public._ri_mottagare(o.id) IS NOT NULL
  ORDER BY o.namn;
END $$;

GRANT EXECUTE ON FUNCTION public.riskinventering_lage(integer) TO authenticated;

CREATE OR REPLACE FUNCTION public._ri_skicka(_ar integer, _enhet uuid, _av uuid) RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE m uuid[]; ri public.riskinventering; n integer;
BEGIN
  SELECT * INTO ri FROM public.riskinventering WHERE ar=_ar;
  IF ri IS NULL THEN RETURN 0; END IF;
  m := public._ri_mottagare(_enhet);
  IF m IS NULL THEN RETURN 0; END IF;
  IF EXISTS (SELECT 1 FROM public.riskinventering_paminnelse WHERE enhet_id=_enhet AND ar=_ar AND created_at > now() - interval '20 hours') THEN RETURN 0; END IF;
  INSERT INTO public.notifikation(user_id, titel, meddelande, typ, lank, handelse_nyckel)
  SELECT u, coalesce(nullif(ri.rubrik,''),'Dags att ta fram risker för ' || _ar), ri.meddelande, 'deadline_paminnelse',
    '/intern-kontroll/riskinventering/guide', 'riskinventering-' || _ar || '-' || _enhet || '-' || to_char(now(),'YYYYMMDD')
  FROM unnest(m) u ON CONFLICT DO NOTHING;
  n := array_length(m,1);
  INSERT INTO public.riskinventering_paminnelse(ar, enhet_id, skickad_av, antal_mottagare) VALUES (_ar, _enhet, _av, n);
  RETURN n;
END $$;

REVOKE EXECUTE ON FUNCTION public._ri_skicka(integer, uuid, uuid) FROM public, anon, authenticated;

CREATE OR REPLACE FUNCTION public.riskinventering_provskicka(_ar integer) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE ri public.riskinventering;
BEGIN
  IF NOT public.ri_far_hantera(auth.uid()) THEN RAISE EXCEPTION 'Endast internkontrollansvarig kan provskicka.'; END IF;
  SELECT * INTO ri FROM public.riskinventering WHERE ar=_ar;
  IF ri IS NULL THEN RAISE EXCEPTION 'Spara utskicket först.'; END IF;
  INSERT INTO public.notifikation(user_id, titel, meddelande, typ, lank, handelse_nyckel)
  VALUES (auth.uid(), '[Provskick] ' || coalesce(nullif(ri.rubrik,''),'Dags att ta fram risker'), ri.meddelande, 'deadline_paminnelse',
    '/intern-kontroll/riskinventering/guide', 'riskinventering-prov-' || _ar || '-' || extract(epoch from now())::bigint);
END $$;

GRANT EXECUTE ON FUNCTION public.riskinventering_provskicka(integer) TO authenticated;

CREATE OR REPLACE FUNCTION public.riskinventering_paminn(_ar integer, _enhet uuid) RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE n integer;
BEGIN
  IF NOT public.ri_far_hantera(auth.uid()) THEN RAISE EXCEPTION 'Endast internkontrollansvarig kan påminna.'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.riskinventering WHERE ar=_ar AND aktiv) THEN RAISE EXCEPTION 'Slå på utskicket innan du påminner cheferna.'; END IF;
  IF EXISTS (SELECT 1 FROM public.riskinventering_paminnelse WHERE enhet_id=_enhet AND ar=_ar AND created_at > now() - interval '20 hours') THEN
    RAISE EXCEPTION 'Enheten har redan fått en påminnelse i dag. Prova igen i morgon.'; END IF;
  n := public._ri_skicka(_ar, _enhet, auth.uid());
  IF n = 0 THEN RAISE EXCEPTION 'Enheten har ingen chef eller vice chef i Rodret att påminna.'; END IF;
  RETURN n;
END $$;

GRANT EXECUTE ON FUNCTION public.riskinventering_paminn(integer, uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.riskinventering_kor_schemalagt() RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE ri record; e record;
BEGIN
  FOR ri IN SELECT ar FROM public.riskinventering WHERE aktiv AND skickad_at IS NULL AND skicka_at IS NOT NULL AND skicka_at <= now() FOR UPDATE SKIP LOCKED LOOP
    FOR e IN SELECT o.id FROM public.organisationsenhet o WHERE public._ri_mottagare(o.id) IS NOT NULL LOOP
      PERFORM public._ri_skicka(ri.ar, e.id, NULL);
    END LOOP;
    UPDATE public.riskinventering SET skickad_at = now() WHERE ar = ri.ar;
  END LOOP;
END $$;

REVOKE EXECUTE ON FUNCTION public.riskinventering_kor_schemalagt() FROM public, anon, authenticated;
