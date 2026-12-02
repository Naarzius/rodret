-- Sanitized schema-only migration; no organization seed data.
CREATE OR REPLACE FUNCTION public.tg_aktivitet_ansvar_kraver_person()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF NEW.ansvarig_user_id IS NULL THEN NEW.ansvarig := NULL; END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS aktivitet_ansvar_kraver_person ON public.aktivitet;

CREATE TRIGGER aktivitet_ansvar_kraver_person BEFORE INSERT ON public.aktivitet
FOR EACH ROW EXECUTE FUNCTION public.tg_aktivitet_ansvar_kraver_person();
