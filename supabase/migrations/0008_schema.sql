-- Sanitized schema-only migration; no organization seed data.
CREATE TABLE public.affarsplan_grupp (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  tillagd_av uuid REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.affarsplan_grupp TO authenticated;

GRANT ALL ON public.affarsplan_grupp TO service_role;

ALTER TABLE public.affarsplan_grupp ENABLE ROW LEVEL SECURITY;

CREATE POLICY "affarsplan_grupp read" ON public.affarsplan_grupp
  FOR SELECT TO authenticated USING (true);

CREATE POLICY "affarsplan_grupp admin manage" ON public.affarsplan_grupp
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE OR REPLACE FUNCTION public.is_granskare(_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.has_role(_user_id, 'admin')
      OR EXISTS (SELECT 1 FROM public.affarsplan_grupp WHERE user_id = _user_id);
$$;

CREATE POLICY "vm granskare update" ON public.verksamhetsmal
  FOR UPDATE TO authenticated
  USING (public.is_granskare(auth.uid()))
  WITH CHECK (public.is_granskare(auth.uid()));

CREATE OR REPLACE FUNCTION public.tg_verksamhetsmal_audit()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path = public
AS $function$
DECLARE
  actor uuid := auth.uid();
  actor_namn text;
  granskare_id uuid;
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

    IF NEW.status = 'inskickad' THEN
      FOR granskare_id IN
        SELECT user_id FROM public.user_roles WHERE role = 'admin'
        UNION
        SELECT user_id FROM public.affarsplan_grupp
      LOOP
        INSERT INTO public.notifikation(user_id, typ, titel, meddelande, mal_id, last_at)
        VALUES (granskare_id, 'mal_inskickad', 'Nytt mål inskickat',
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
$function$;
