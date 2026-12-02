-- Sanitized schema-only migration; no organization seed data.
CREATE OR REPLACE FUNCTION public.tg_verksamhetsmal_status_guard()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  actor uuid := auth.uid();
BEGIN
  IF NEW.status IS NOT DISTINCT FROM OLD.status THEN
    RETURN NEW;
  END IF;

  IF NEW.status IN ('godkand', 'avvisad') THEN
    IF NOT public.is_granskare(actor) THEN
      RAISE EXCEPTION 'Endast affärsplanegruppen får godkänna eller avvisa mål';
    END IF;
    -- Fyra-ögon-principen gäller inte admins (används under utveckling/testning)
    IF OLD.skapad_av = actor AND NOT public.has_role(actor, 'admin') THEN
      RAISE EXCEPTION 'Du kan inte godkänna eller avvisa ett mål du själv har skapat';
    END IF;
    NEW.granskad_av := actor;
    IF NEW.granskad_at IS NULL THEN
      NEW.granskad_at := now();
    END IF;
    RETURN NEW;
  END IF;

  IF NEW.status IN ('inskickad', 'utkast') THEN
    IF OLD.skapad_av <> actor AND NOT public.is_granskare(actor) THEN
      RAISE EXCEPTION 'Endast målets skapare eller affärsplanegruppen får ändra status';
    END IF;
    RETURN NEW;
  END IF;

  RETURN NEW;
END;
$function$;
