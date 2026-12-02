-- Sanitized schema-only migration; no organization seed data.
ALTER TABLE public.aktivitet ADD COLUMN medverkande_user_ids uuid[] NOT NULL DEFAULT '{}';

CREATE FUNCTION public.tg_aktivitet_medverkande_guard() RETURNS trigger LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
BEGIN
  SELECT COALESCE(array_agg(DISTINCT u), '{}'::uuid[]) INTO NEW.medverkande_user_ids
  FROM unnest(NEW.medverkande_user_ids) u WHERE u IS NOT NULL AND u IS DISTINCT FROM NEW.ansvarig_user_id;
  IF EXISTS (SELECT 1 FROM unnest(NEW.medverkande_user_ids) u WHERE NOT EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = u)) THEN
    RAISE EXCEPTION 'En vald medverkande finns inte längre. Välj personen på nytt.';
  END IF;
  RETURN NEW;
END $$;

CREATE TRIGGER aktivitet_medverkande_guard BEFORE INSERT OR UPDATE OF medverkande_user_ids, ansvarig_user_id ON public.aktivitet FOR EACH ROW EXECUTE FUNCTION public.tg_aktivitet_medverkande_guard();

CREATE FUNCTION public.tg_notis_aktivitet_medverkande() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE tidigare uuid[] := '{}'; u uuid; av text; malnamn text; enhetnamn text;
BEGIN
  IF TG_OP = 'UPDATE' THEN tidigare := OLD.medverkande_user_ids; END IF;
  SELECT COALESCE(namn, epost) INTO av FROM public.profiles WHERE id = auth.uid();
  SELECT m.titel, e.namn INTO malnamn, enhetnamn FROM public.verksamhetsmal m LEFT JOIN public.organisationsenhet e ON e.id=m.enhet_id WHERE m.id=NEW.mal_id;
  FOR u IN SELECT unnest(NEW.medverkande_user_ids) EXCEPT SELECT unnest(tidigare) LOOP
    INSERT INTO public.notifikation(user_id, typ, titel, meddelande, mal_id, lank)
    VALUES(u, 'aktivitet_tilldelad', 'Du är medverkande i en aktivitet', NEW.titel || COALESCE(' — deadline ' || NEW.deadline::text, '') || E'\nTilldelad av: ' || CASE WHEN u=auth.uid() THEN 'dig själv' ELSE COALESCE(av, 'okänd person') END || COALESCE(E'\nEnhet: '||enhetnamn,'') || COALESCE(E'\nMål: '||malnamn,''), NEW.mal_id, '/mal/'||NEW.mal_id);
  END LOOP;
  FOR u IN SELECT unnest(tidigare) EXCEPT SELECT unnest(NEW.medverkande_user_ids) LOOP
    IF u IS DISTINCT FROM NEW.ansvarig_user_id THEN
      INSERT INTO public.notifikation(user_id, typ, titel, meddelande, mal_id, lank) VALUES(u, 'ansvar_avslutat', 'Din medverkan har avslutats', NEW.titel, NEW.mal_id, '/mal/'||NEW.mal_id);
    END IF;
  END LOOP;
  RETURN NEW;
END $$;

CREATE TRIGGER notis_aktivitet_medverkande AFTER INSERT OR UPDATE OF medverkande_user_ids ON public.aktivitet FOR EACH ROW EXECUTE FUNCTION public.tg_notis_aktivitet_medverkande();

DO $$
DECLARE definition text; original text := 'NULLIF(a->>''deadline'', '''')::date, ''ej_pabörjad'', NULLIF(a->>''ansvarig_user_id'', '''')::uuid);';
BEGIN
  SELECT pg_get_functiondef('public.overfor_planeringssession(uuid)'::regprocedure) INTO definition;
  IF position(original IN definition)=0 THEN RAISE EXCEPTION 'Workshop transfer shape differs'; END IF;
  definition := replace(definition, 'status, ansvarig_user_id)', 'status, ansvarig_user_id, medverkande_user_ids)');
  definition := replace(definition, original, 'NULLIF(a->>''deadline'', '''')::date, ''ej_pabörjad'', NULLIF(a->>''ansvarig_user_id'', '''')::uuid, ARRAY(SELECT x::uuid FROM jsonb_array_elements_text(COALESCE(a->''medverkande_user_ids'', ''[]''::jsonb)) x));');
  EXECUTE definition;
END $$;
