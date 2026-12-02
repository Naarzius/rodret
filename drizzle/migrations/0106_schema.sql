-- Sanitized schema-only migration; no organization seed data.
CREATE OR REPLACE FUNCTION public.riskinventering_lage(_ar integer)
RETURNS TABLE(enhet_id uuid, enhet_namn text, mottagare_namn text[], antal_mottagare integer, antal_risker integer, senast_paminnd timestamptz)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
BEGIN
  IF NOT public.ri_far_hantera(auth.uid()) THEN RAISE EXCEPTION 'Endast internkontrollansvarig kan se utskicket.'; END IF;
  RETURN QUERY
  SELECT o.id, o.namn,
    (SELECT array_agg(coalesce(p.namn, p.epost, 'Okänd') ORDER BY p.namn) FROM public.profiles p WHERE p.id = ANY(public._ri_mottagare(o.id))),
    coalesce(array_length(public._ri_mottagare(o.id),1),0),
    (SELECT count(*)::int FROM public.risk r JOIN public.internkontrollplan pl ON pl.id=r.plan_id WHERE pl.enhet_id=o.id AND pl.ar=_ar AND r.fran_risk_id IS NULL),
    (SELECT max(x.created_at) FROM public.riskinventering_paminnelse x WHERE x.enhet_id=o.id AND x.ar=_ar)
  FROM public.organisationsenhet o
  WHERE public._ri_mottagare(o.id) IS NOT NULL
  ORDER BY o.namn;
END $$;
