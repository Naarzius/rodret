-- Sanitized schema-only migration; no organization seed data.
CREATE TABLE public.enhetsgranskning (
 enhet_id uuid NOT NULL REFERENCES public.organisationsenhet(id) ON DELETE CASCADE,
 ar integer NOT NULL,
 anteckning text NOT NULL DEFAULT '',
 utkast text NOT NULL DEFAULT '',
 arbetsstatus text NOT NULL DEFAULT 'ej_paborjad' CHECK (arbetsstatus IN ('ej_paborjad','pagar','klar')),
 samordnare_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
 updated_at timestamptz NOT NULL DEFAULT now(),
 updated_by uuid NOT NULL DEFAULT auth.uid(),
 PRIMARY KEY (enhet_id, ar)
);

GRANT SELECT, INSERT, UPDATE ON public.enhetsgranskning TO authenticated;

GRANT ALL ON public.enhetsgranskning TO service_role;

ALTER TABLE public.enhetsgranskning ENABLE ROW LEVEL SECURITY;

CREATE POLICY reviewer_read ON public.enhetsgranskning FOR SELECT TO authenticated USING (public.is_granskare(auth.uid()));

CREATE POLICY reviewer_insert ON public.enhetsgranskning FOR INSERT TO authenticated WITH CHECK (public.is_granskare(auth.uid()) AND updated_by=auth.uid());

CREATE POLICY reviewer_update ON public.enhetsgranskning FOR UPDATE TO authenticated USING (public.is_granskare(auth.uid())) WITH CHECK (public.is_granskare(auth.uid()) AND updated_by=auth.uid());

CREATE TABLE public.enhetsgranskning_meddelande (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 enhet_id uuid NOT NULL REFERENCES public.organisationsenhet(id) ON DELETE CASCADE,
 ar integer NOT NULL,
 meddelande text NOT NULL CHECK (length(btrim(meddelande)) > 0),
 typ text NOT NULL CHECK (typ IN ('aterkoppling','svar')),
 forfattare_id uuid NOT NULL DEFAULT auth.uid(),
 created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT ON public.enhetsgranskning_meddelande TO authenticated;

GRANT ALL ON public.enhetsgranskning_meddelande TO service_role;

ALTER TABLE public.enhetsgranskning_meddelande ENABLE ROW LEVEL SECURITY;

CREATE POLICY scoped_read ON public.enhetsgranskning_meddelande FOR SELECT TO authenticated USING (public.is_granskare(auth.uid()) OR public.kan_se_enhet(auth.uid(),enhet_id));

CREATE POLICY scoped_insert ON public.enhetsgranskning_meddelande FOR INSERT TO authenticated WITH CHECK (forfattare_id=auth.uid() AND ((typ='aterkoppling' AND public.is_granskare(auth.uid())) OR (typ='svar' AND public.kan_redigera_mal(auth.uid(),enhet_id))));

CREATE INDEX ON public.enhetsgranskning_meddelande(enhet_id,ar,created_at);

CREATE FUNCTION public.spara_enhetsgranskning(_enhet uuid,_ar integer,_anteckning text,_utkast text,_status text,_samordnare uuid,_version timestamptz) RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path=public AS $$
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

REVOKE ALL ON FUNCTION public.spara_enhetsgranskning(uuid,integer,text,text,text,uuid,timestamptz) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.spara_enhetsgranskning(uuid,integer,text,text,text,uuid,timestamptz) TO authenticated;

CREATE FUNCTION public.skicka_enhetsaterkoppling(_enhet uuid,_ar integer,_version timestamptz) RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path=public AS $$
DECLARE r public.enhetsgranskning;
BEGIN
 IF NOT public.is_granskare(auth.uid()) THEN RAISE EXCEPTION 'Endast målgranskare kan skicka återkoppling'; END IF;
 IF public.ar_ar_last(_ar,auth.uid()) THEN RAISE EXCEPTION 'Året är stängt'; END IF;
 SELECT * INTO r FROM public.enhetsgranskning WHERE enhet_id=_enhet AND ar=_ar FOR UPDATE;
 IF NOT FOUND OR r.updated_at IS DISTINCT FROM _version THEN RAISE EXCEPTION 'Arbetsmaterialet har ändrats. Läs in senaste versionen.'; END IF;
 IF length(btrim(r.utkast))=0 THEN RAISE EXCEPTION 'Skriv återkopplingen först'; END IF;
 INSERT INTO public.enhetsgranskning_meddelande(enhet_id,ar,meddelande,typ) VALUES(_enhet,_ar,r.utkast,'aterkoppling');
 UPDATE public.enhetsgranskning SET utkast='',updated_at=clock_timestamp(),updated_by=auth.uid() WHERE enhet_id=_enhet AND ar=_ar;
END $$;

REVOKE ALL ON FUNCTION public.skicka_enhetsaterkoppling(uuid,integer,timestamptz) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.skicka_enhetsaterkoppling(uuid,integer,timestamptz) TO authenticated;
