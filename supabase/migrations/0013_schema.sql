-- Sanitized schema-only migration; no organization seed data.
CREATE OR REPLACE FUNCTION public.tg_kommentar_notify()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  skapare uuid;
  mal_titel text;
BEGIN
  SELECT vm.skapad_av, vm.titel
    INTO skapare, mal_titel
  FROM public.verksamhetsmal vm
  WHERE vm.id = NEW.mal_id;

  IF skapare IS NOT NULL AND skapare <> NEW.forfattare_id THEN
    INSERT INTO public.notifikation(user_id, typ, titel, meddelande, mal_id, last_at)
    VALUES (
      skapare,
      'ny_kommentar',
      'Ny kommentar på "' || COALESCE(mal_titel, 'mål') || '"',
      COALESCE(NEW.forfattare_namn, 'Någon') || ': ' || left(NEW.meddelande, 140),
      NEW.mal_id,
      NEW.created_at
    );
  END IF;

  RETURN NEW;
END;
$function$;
