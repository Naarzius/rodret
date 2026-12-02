-- Sanitized schema-only migration; no organization seed data.
CREATE TABLE public.notifikation (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  typ text NOT NULL,
  titel text NOT NULL,
  meddelande text,
  mal_id uuid REFERENCES public.verksamhetsmal(id) ON DELETE CASCADE,
  last_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX notifikation_user_idx ON public.notifikation(user_id, created_at DESC);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.notifikation TO authenticated;

GRANT ALL ON public.notifikation TO service_role;

ALTER TABLE public.notifikation ENABLE ROW LEVEL SECURITY;

CREATE POLICY "own notifikation read" ON public.notifikation FOR SELECT TO authenticated USING (user_id = auth.uid());

CREATE POLICY "own notifikation update" ON public.notifikation FOR UPDATE TO authenticated USING (user_id = auth.uid());

CREATE POLICY "own notifikation delete" ON public.notifikation FOR DELETE TO authenticated USING (user_id = auth.uid());

CREATE POLICY "system insert notifikation" ON public.notifikation FOR INSERT TO authenticated WITH CHECK (true);

CREATE TABLE public.mal_historik (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  mal_id uuid NOT NULL REFERENCES public.verksamhetsmal(id) ON DELETE CASCADE,
  handelse text NOT NULL,
  falt text,
  fran_varde text,
  till_varde text,
  utford_av uuid,
  utford_av_namn text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX mal_historik_mal_idx ON public.mal_historik(mal_id, created_at DESC);

GRANT SELECT, INSERT ON public.mal_historik TO authenticated;

GRANT ALL ON public.mal_historik TO service_role;

ALTER TABLE public.mal_historik ENABLE ROW LEVEL SECURITY;

CREATE POLICY "read mal_historik" ON public.mal_historik FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.verksamhetsmal v WHERE v.id = mal_id AND public.has_enhet_access(auth.uid(), v.enhet_id)));

CREATE POLICY "insert mal_historik" ON public.mal_historik FOR INSERT TO authenticated WITH CHECK (true);

CREATE OR REPLACE FUNCTION public.tg_verksamhetsmal_audit()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  actor uuid := auth.uid();
  actor_namn text;
  admin_id uuid;
BEGIN
  SELECT namn INTO actor_namn FROM public.profiles WHERE id = actor;

  IF TG_OP = 'INSERT' THEN
    INSERT INTO public.mal_historik(mal_id, handelse, utford_av, utford_av_namn)
    VALUES (NEW.id, 'Mål skapat', actor, actor_namn);
    RETURN NEW;
  END IF;

  IF NEW.titel IS DISTINCT FROM OLD.titel THEN
    INSERT INTO public.mal_historik(mal_id, handelse, falt, fran_varde, till_varde, utford_av, utford_av_namn)
    VALUES (NEW.id, 'Titel ändrad', 'titel', OLD.titel, NEW.titel, actor, actor_namn);
  END IF;
  IF NEW.beskrivning IS DISTINCT FROM OLD.beskrivning THEN
    INSERT INTO public.mal_historik(mal_id, handelse, falt, utford_av, utford_av_namn)
    VALUES (NEW.id, 'Beskrivning ändrad', 'beskrivning', actor, actor_namn);
  END IF;
  IF NEW.agare IS DISTINCT FROM OLD.agare THEN
    INSERT INTO public.mal_historik(mal_id, handelse, falt, fran_varde, till_varde, utford_av, utford_av_namn)
    VALUES (NEW.id, 'Ägare ändrad', 'agare', OLD.agare, NEW.agare, actor, actor_namn);
  END IF;
  IF NEW.enhet_id IS DISTINCT FROM OLD.enhet_id THEN
    INSERT INTO public.mal_historik(mal_id, handelse, falt, utford_av, utford_av_namn)
    VALUES (NEW.id, 'Enhet ändrad', 'enhet_id', actor, actor_namn);
  END IF;
  IF NEW.affarsplansmal_id IS DISTINCT FROM OLD.affarsplansmal_id THEN
    INSERT INTO public.mal_historik(mal_id, handelse, falt, utford_av, utford_av_namn)
    VALUES (NEW.id, 'Koppling till affärsmål ändrad', 'affarsplansmal_id', actor, actor_namn);
  END IF;
  IF NEW.status IS DISTINCT FROM OLD.status THEN
    INSERT INTO public.mal_historik(mal_id, handelse, falt, fran_varde, till_varde, utford_av, utford_av_namn)
    VALUES (NEW.id, 'Status: ' || NEW.status::text, 'status', OLD.status::text, NEW.status::text, actor, actor_namn);

    -- Notifiera
    IF NEW.status = 'inskickad' THEN
      FOR admin_id IN SELECT user_id FROM public.user_roles WHERE role = 'admin' LOOP
        INSERT INTO public.notifikation(user_id, typ, titel, meddelande, mal_id, last_at)
        VALUES (admin_id, 'mal_inskickad', 'Nytt mål inskickat',
                COALESCE(actor_namn,'Någon') || ' har skickat in "' || NEW.titel || '" för granskning',
                NEW.id, NEW.inskickad_at);
      END LOOP;
    ELSIF NEW.status = 'godkand' AND NEW.skapad_av IS NOT NULL THEN
      INSERT INTO public.notifikation(user_id, typ, titel, meddelande, mal_id, last_at)
      VALUES (NEW.skapad_av, 'mal_godkand', 'Ditt mål har godkänts',
              '"' || NEW.titel || '" är godkänt', NEW.id, NEW.granskad_at);
    ELSIF NEW.status = 'avvisad' AND NEW.skapad_av IS NOT NULL THEN
      INSERT INTO public.notifikation(user_id, typ, titel, meddelande, mal_id, last_at)
      VALUES (NEW.skapad_av, 'mal_avvisad', 'Ditt mål behöver justeras',
              COALESCE(NEW.avvisad_kommentar, '"' || NEW.titel || '" har avvisats'), NEW.id, NEW.granskad_at);
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS verksamhetsmal_audit ON public.verksamhetsmal;

CREATE TRIGGER verksamhetsmal_audit
AFTER INSERT OR UPDATE ON public.verksamhetsmal
FOR EACH ROW EXECUTE FUNCTION public.tg_verksamhetsmal_audit();

CREATE OR REPLACE FUNCTION public.tg_kommentar_notify()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  skapare uuid;
  titel text;
BEGIN
  SELECT skapad_av, titel INTO skapare, titel FROM public.verksamhetsmal WHERE id = NEW.mal_id;
  IF skapare IS NOT NULL AND skapare <> NEW.forfattare_id THEN
    INSERT INTO public.notifikation(user_id, typ, titel, meddelande, mal_id, last_at)
    VALUES (skapare, 'ny_kommentar', 'Ny kommentar på "' || titel || '"',
            COALESCE(NEW.forfattare_namn,'Någon') || ': ' || left(NEW.meddelande, 140),
            NEW.mal_id, NEW.created_at);
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS mal_kommentar_notify ON public.mal_kommentar;

CREATE TRIGGER mal_kommentar_notify
AFTER INSERT ON public.mal_kommentar
FOR EACH ROW EXECUTE FUNCTION public.tg_kommentar_notify();
