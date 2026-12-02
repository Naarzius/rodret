-- Sanitized schema-only migration; no organization seed data.
CREATE TABLE public.mal_granskningsunderlag (
 mal_id uuid PRIMARY KEY REFERENCES public.verksamhetsmal(id) ON DELETE CASCADE,
 underlag jsonb NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.mal_granskningsunderlag TO authenticated;

GRANT ALL ON public.mal_granskningsunderlag TO service_role;

ALTER TABLE public.mal_granskningsunderlag ENABLE ROW LEVEL SECURITY;

CREATE POLICY reviewer_read ON public.mal_granskningsunderlag FOR SELECT TO authenticated USING (public.is_granskare(auth.uid()));

CREATE FUNCTION public.tg_granskning_underlag() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF OLD.status='inskickad' AND NEW.status IN ('utkast','avvisad') AND public.is_granskare(auth.uid()) THEN
 INSERT INTO public.mal_granskningsunderlag(mal_id,underlag) VALUES(OLD.id,jsonb_build_object('titel',OLD.titel,'beskrivning',OLD.beskrivning,'affarsplansmal_id',OLD.affarsplansmal_id,'matt',coalesce((SELECT jsonb_agg(jsonb_build_object('id',id,'namn',namn,'malvarde',malvarde,'enhet_text',enhet_text) ORDER BY id) FROM public.matt WHERE mal_id=OLD.id),'[]'::jsonb),'aktiviteter',coalesce((SELECT jsonb_agg(jsonb_build_object('id',id,'titel',titel,'beskrivning',beskrivning,'ansvarig',ansvarig,'deadline',deadline) ORDER BY id) FROM public.aktivitet WHERE mal_id=OLD.id),'[]'::jsonb)))
 ON CONFLICT (mal_id) DO UPDATE SET underlag=EXCLUDED.underlag,created_at=now();
 END IF;
 RETURN NEW;
END $$;

CREATE TRIGGER granskning_underlag BEFORE UPDATE ON public.verksamhetsmal FOR EACH ROW EXECUTE FUNCTION public.tg_granskning_underlag();

CREATE FUNCTION public.tg_enhetsgranskning_meddelande_guard() RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path=public AS $$
BEGIN
 IF public.ar_ar_last(NEW.ar,auth.uid()) THEN RAISE EXCEPTION 'Året är stängt'; END IF;
 NEW.forfattare_id=auth.uid(); NEW.created_at=now();
 RETURN NEW;
END $$;

CREATE TRIGGER enhetsgranskning_meddelande_guard BEFORE INSERT ON public.enhetsgranskning_meddelande FOR EACH ROW EXECUTE FUNCTION public.tg_enhetsgranskning_meddelande_guard();
