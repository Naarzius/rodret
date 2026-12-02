-- Sanitized schema-only migration; no organization seed data.
CREATE OR REPLACE FUNCTION public.spara_enhetsgranskning(_enhet uuid,_ar integer,_anteckning text,_utkast text,_status text,_samordnare uuid DEFAULT NULL,_version timestamptz DEFAULT NULL) RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path=public AS $$
BEGIN
 IF NOT public.is_granskare(auth.uid()) THEN RAISE EXCEPTION 'Endast målgranskare kan spara arbetsmaterial'; END IF;
 IF public.ar_ar_last(_ar,auth.uid()) THEN RAISE EXCEPTION 'Året är stängt'; END IF;
 IF _samordnare IS NOT NULL AND NOT public.is_granskare(_samordnare) THEN RAISE EXCEPTION 'Välj en målgranskare som samordnare'; END IF;
 IF _version IS NULL THEN
  INSERT INTO public.enhetsgranskning(enhet_id,ar,anteckning,utkast,arbetsstatus,samordnare_id) VALUES(_enhet,_ar,_anteckning,_utkast,_status,_samordnare) ON CONFLICT DO NOTHING;
 ELSE
  UPDATE public.enhetsgranskning SET anteckning=_anteckning,utkast=_utkast,arbetsstatus=_status,samordnare_id=_samordnare,updated_at=clock_timestamp(),updated_by=auth.uid() WHERE enhet_id=_enhet AND ar=_ar AND updated_at=_version;
 END IF;
 IF NOT FOUND THEN RAISE EXCEPTION 'En annan granskare har sparat. Läs in senaste versionen innan du sparar igen.'; END IF;
END $$;
