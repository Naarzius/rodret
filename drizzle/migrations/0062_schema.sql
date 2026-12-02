-- Sanitized schema-only migration; no organization seed data.
CREATE OR REPLACE FUNCTION public.tg_notis_aktivitet_ansvarig() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  IF NEW.ansvarig_user_id IS NULL THEN RETURN NEW; END IF;
  IF TG_OP = 'UPDATE' AND NEW.ansvarig_user_id IS NOT DISTINCT FROM OLD.ansvarig_user_id THEN RETURN NEW; END IF;
  INSERT INTO public.notifikation (user_id, typ, titel, meddelande, mal_id) VALUES (NEW.ansvarig_user_id, 'aktivitet_tilldelad',
    'Du är ansvarig för en aktivitet', NEW.titel || COALESCE(' — deadline ' || NEW.deadline::text, ''), NEW.mal_id);
  RETURN NEW;
EXCEPTION WHEN others THEN RETURN NEW;
END $$;
