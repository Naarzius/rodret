-- Sanitized schema-only migration; no organization seed data.
CREATE OR REPLACE FUNCTION public.tg_notis_aktivitet_ansvarig() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _av text; _mal text; _enhet text;
BEGIN
  IF NEW.ansvarig_user_id IS NULL THEN RETURN NEW; END IF;
  IF TG_OP = 'UPDATE' AND NEW.ansvarig_user_id IS NOT DISTINCT FROM OLD.ansvarig_user_id THEN RETURN NEW; END IF;
  SELECT NULLIF(btrim(namn),'') INTO _av FROM profiles WHERE id = auth.uid();
  SELECT m.titel, e.namn INTO _mal, _enhet FROM verksamhetsmal m LEFT JOIN organisationsenhet e ON e.id = m.enhet_id WHERE m.id = NEW.mal_id;
  INSERT INTO public.notifikation (user_id, typ, titel, meddelande, mal_id) VALUES (NEW.ansvarig_user_id, 'aktivitet_tilldelad',
    'Du är ansvarig för en aktivitet',
    NEW.titel || COALESCE(' — deadline ' || NEW.deadline::text, '')
      || E'\nTilldelad av: ' || CASE WHEN auth.uid() = NEW.ansvarig_user_id THEN 'dig själv' ELSE COALESCE(_av, 'okänd person') END
      || COALESCE(E'\nEnhet: ' || _enhet, '')
      || COALESCE(E'\nMål: ' || _mal, ''),
    NEW.mal_id);
  RETURN NEW;
EXCEPTION WHEN others THEN RETURN NEW;
END $$;

CREATE OR REPLACE FUNCTION public.tg_notis_uppgift_ansvarig() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _av text; _mal text; _enhet text;
BEGIN
  IF NEW.ansvarig_user_id IS NULL OR NEW.ansvarig_user_id = auth.uid() THEN RETURN NEW; END IF;
  IF TG_OP = 'UPDATE' AND NEW.ansvarig_user_id IS NOT DISTINCT FROM OLD.ansvarig_user_id THEN RETURN NEW; END IF;
  SELECT NULLIF(btrim(namn),'') INTO _av FROM profiles WHERE id = auth.uid();
  SELECT m.titel, e.namn INTO _mal, _enhet FROM verksamhetsmal m LEFT JOIN organisationsenhet e ON e.id = m.enhet_id WHERE m.id = NEW.mal_id;
  INSERT INTO notifikation (user_id, typ, titel, meddelande, mal_id) VALUES (NEW.ansvarig_user_id, 'uppgift_tilldelad',
    'Du har fått en uppgift',
    NEW.text || COALESCE(' — deadline ' || NEW.deadline::text, '')
      || E'\nTilldelad av: ' || COALESCE(_av, 'okänd person')
      || COALESCE(E'\nEnhet: ' || _enhet, '')
      || COALESCE(E'\nMål: ' || _mal, ''),
    NEW.mal_id);
  RETURN NEW;
EXCEPTION WHEN others THEN RETURN NEW;
END $$;
