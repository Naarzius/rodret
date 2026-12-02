-- Sanitized schema-only migration; no organization seed data.
ALTER TABLE public.aktivitet ADD COLUMN IF NOT EXISTS hela_teamet boolean NOT NULL DEFAULT false;

CREATE OR REPLACE FUNCTION public.tg_aktivitet_medverkande_guard()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.hela_teamet THEN
    SELECT COALESCE(array_agg(DISTINCT b.user_id), '{}'::uuid[]) INTO NEW.medverkande_user_ids
    FROM public.enhet_behorighet b
    WHERE b.enhet_id = public.mal_enhet(NEW.mal_id) AND b.roll <> 'lasare'
      AND EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = b.user_id);
  END IF;
  SELECT COALESCE(array_agg(DISTINCT u), '{}'::uuid[]) INTO NEW.medverkande_user_ids
  FROM unnest(NEW.medverkande_user_ids) u WHERE u IS NOT NULL AND u IS DISTINCT FROM NEW.ansvarig_user_id;
  IF EXISTS (SELECT 1 FROM unnest(NEW.medverkande_user_ids) u WHERE NOT EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = u)) THEN
    RAISE EXCEPTION 'En vald medverkande finns inte längre. Välj personen på nytt.';
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS aktivitet_medverkande_guard ON public.aktivitet;

CREATE TRIGGER aktivitet_medverkande_guard BEFORE INSERT OR UPDATE OF medverkande_user_ids, ansvarig_user_id, hela_teamet ON public.aktivitet
FOR EACH ROW EXECUTE FUNCTION public.tg_aktivitet_medverkande_guard();

CREATE OR REPLACE FUNCTION public.tg_team_till_aktiviteter()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _enhet uuid := COALESCE(NEW.enhet_id, OLD.enhet_id); _id uuid;
BEGIN
  FOR _id IN SELECT a.id FROM public.aktivitet a JOIN public.verksamhetsmal m ON m.id = a.mal_id
             WHERE a.hela_teamet AND a.status <> 'klar' AND m.enhet_id = _enhet LOOP
    BEGIN
      UPDATE public.aktivitet SET hela_teamet = true WHERE id = _id;
    EXCEPTION WHEN others THEN NULL;
    END;
  END LOOP;
  RETURN NULL;
END $$;

DROP TRIGGER IF EXISTS team_till_aktiviteter ON public.enhet_behorighet;

CREATE TRIGGER team_till_aktiviteter AFTER INSERT OR DELETE OR UPDATE OF roll ON public.enhet_behorighet
FOR EACH ROW EXECUTE FUNCTION public.tg_team_till_aktiviteter();
