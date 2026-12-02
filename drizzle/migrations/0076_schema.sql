-- Sanitized schema-only migration; no organization seed data.
CREATE OR REPLACE FUNCTION public.satt_enhet_uppdrag(_enhet_id uuid, _uppdrag text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.is_granskare(auth.uid()) THEN
    RAISE EXCEPTION 'Endast administratörer och strateggruppen kan ändra enhetsbeskrivningar';
  END IF;
  UPDATE public.organisationsenhet
     SET uppdrag = NULLIF(left(btrim(coalesce(_uppdrag,'')), 600), '')
   WHERE id = _enhet_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Enheten finns inte'; END IF;
END $$;

REVOKE ALL ON FUNCTION public.satt_enhet_uppdrag(uuid, text) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.satt_enhet_uppdrag(uuid, text) TO authenticated;
