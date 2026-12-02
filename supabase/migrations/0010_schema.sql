-- Sanitized schema-only migration; no organization seed data.
CREATE OR REPLACE FUNCTION public.tg_verksamhetsmal_status_guard()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  actor uuid := auth.uid();
BEGIN
  -- Endast intressant när status ändras
  IF NEW.status IS NOT DISTINCT FROM OLD.status THEN
    RETURN NEW;
  END IF;

  -- Godkännande/avvisning: endast granskare, aldrig eget mål
  IF NEW.status IN ('godkand', 'avvisad') THEN
    IF NOT public.is_granskare(actor) THEN
      RAISE EXCEPTION 'Endast affärsplanegruppen får godkänna eller avvisa mål';
    END IF;
    IF OLD.skapad_av = actor THEN
      RAISE EXCEPTION 'Du kan inte godkänna eller avvisa ett mål du själv har skapat';
    END IF;
    -- Sätt granskaren automatiskt för spårbarhet
    NEW.granskad_av := actor;
    IF NEW.granskad_at IS NULL THEN
      NEW.granskad_at := now();
    END IF;
    RETURN NEW;
  END IF;

  -- Skicka in / återta: skaparen eller granskare
  IF NEW.status IN ('inskickad', 'utkast') THEN
    IF OLD.skapad_av <> actor AND NOT public.is_granskare(actor) THEN
      RAISE EXCEPTION 'Endast målets skapare eller affärsplanegruppen får ändra status';
    END IF;
    RETURN NEW;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_verksamhetsmal_status_guard ON public.verksamhetsmal;

CREATE TRIGGER trg_verksamhetsmal_status_guard
BEFORE UPDATE ON public.verksamhetsmal
FOR EACH ROW
EXECUTE FUNCTION public.tg_verksamhetsmal_status_guard();
