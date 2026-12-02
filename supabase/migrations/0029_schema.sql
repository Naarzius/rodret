-- Sanitized schema-only migration; no organization seed data.
CREATE OR REPLACE FUNCTION public.tg_kommentar_notify()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  mal_titel text;
  mottagare uuid;
BEGIN
  SELECT vm.titel INTO mal_titel FROM public.verksamhetsmal vm WHERE vm.id = NEW.mal_id;

  FOR mottagare IN
    SELECT vm.skapad_av FROM public.verksamhetsmal vm
      WHERE vm.id = NEW.mal_id AND vm.skapad_av IS NOT NULL
    UNION
    SELECT ma.user_id FROM public.mal_ansvarig ma WHERE ma.mal_id = NEW.mal_id
  LOOP
    IF mottagare <> NEW.forfattare_id THEN
      INSERT INTO public.notifikation(user_id, typ, titel, meddelande, mal_id, last_at)
      VALUES (
        mottagare,
        'ny_kommentar',
        'Ny kommentar på "' || COALESCE(mal_titel, 'mål') || '"',
        COALESCE(NEW.forfattare_namn, 'Någon') || ': ' || left(NEW.meddelande, 140),
        NEW.mal_id,
        NULL
      );
    END IF;
  END LOOP;

  RETURN NEW;
END;
$function$;
