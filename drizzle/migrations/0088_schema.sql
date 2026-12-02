-- Sanitized schema-only migration; no organization seed data.
ALTER TABLE public.enhetsgranskning ADD COLUMN perspektiv jsonb NOT NULL DEFAULT '{"affarsplan":"","hallbarhet":"","uppfoljning":""}'::jsonb;

CREATE TABLE public.enhetsgranskning_kommentar (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), enhet_id uuid NOT NULL REFERENCES public.organisationsenhet(id) ON DELETE CASCADE, ar integer NOT NULL,
 perspektiv text NOT NULL CHECK (perspektiv IN ('affarsplan','hallbarhet','uppfoljning')),
 meddelande text NOT NULL CHECK (length(btrim(meddelande))>0), forfattare_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id), created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT,INSERT ON public.enhetsgranskning_kommentar TO authenticated;

GRANT ALL ON public.enhetsgranskning_kommentar TO service_role;

ALTER TABLE public.enhetsgranskning_kommentar ENABLE ROW LEVEL SECURITY;

CREATE POLICY reviewer_read ON public.enhetsgranskning_kommentar FOR SELECT TO authenticated USING (public.is_granskare(auth.uid()));

CREATE POLICY reviewer_comment ON public.enhetsgranskning_kommentar FOR INSERT TO authenticated WITH CHECK (public.is_granskare(auth.uid()) AND forfattare_id=auth.uid() AND NOT public.ar_ar_last(ar,auth.uid()));

CREATE INDEX ON public.enhetsgranskning_kommentar(enhet_id,ar,created_at);

CREATE TABLE public.enhetsgranskning_ai_stopp (nyckel text PRIMARY KEY, meddelande text NOT NULL, status integer NOT NULL, created_at timestamptz NOT NULL DEFAULT now());

GRANT ALL ON public.enhetsgranskning_ai_stopp TO service_role;

ALTER TABLE public.enhetsgranskning_ai_stopp ENABLE ROW LEVEL SECURITY;

CREATE FUNCTION public.spara_enhetsbedomning(_enhet uuid,_ar integer,_anteckning text,_utkast text,_status text,_perspektiv jsonb,_samordnare uuid DEFAULT NULL,_version timestamptz DEFAULT NULL) RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path=public AS $$
BEGIN
 IF NOT public.is_granskare(auth.uid()) THEN RAISE EXCEPTION 'Endast målgranskare kan spara arbetsmaterial'; END IF;
 IF public.ar_ar_last(_ar,auth.uid()) THEN RAISE EXCEPTION 'Året är stängt'; END IF;
 IF _samordnare IS NOT NULL AND NOT public.is_granskare(_samordnare) THEN RAISE EXCEPTION 'Välj en målgranskare som huvudansvarig'; END IF;
 IF jsonb_typeof(_perspektiv) IS DISTINCT FROM 'object' OR jsonb_typeof(_perspektiv->'affarsplan') IS DISTINCT FROM 'string' OR jsonb_typeof(_perspektiv->'hallbarhet') IS DISTINCT FROM 'string' OR jsonb_typeof(_perspektiv->'uppfoljning') IS DISTINCT FROM 'string' THEN RAISE EXCEPTION 'Bedömningarna måste innehålla tre texter'; END IF;
 IF _version IS NULL THEN
 INSERT INTO public.enhetsgranskning(enhet_id,ar,anteckning,utkast,arbetsstatus,samordnare_id,perspektiv) VALUES(_enhet,_ar,_anteckning,_utkast,_status,_samordnare,_perspektiv) ON CONFLICT DO NOTHING;
 ELSE
 UPDATE public.enhetsgranskning SET anteckning=_anteckning,utkast=_utkast,arbetsstatus=_status,samordnare_id=_samordnare,perspektiv=_perspektiv,updated_at=clock_timestamp(),updated_by=auth.uid() WHERE enhet_id=_enhet AND ar=_ar AND updated_at=_version;
 END IF;
 IF NOT FOUND THEN RAISE EXCEPTION 'En annan granskare har sparat. Läs in senaste versionen innan du sparar igen.'; END IF;
END $$;

REVOKE ALL ON FUNCTION public.spara_enhetsbedomning(uuid,integer,text,text,text,jsonb,uuid,timestamptz) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.spara_enhetsbedomning(uuid,integer,text,text,text,jsonb,uuid,timestamptz) TO authenticated;
