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
  forfattare_ar_granskare boolean;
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

  SELECT EXISTS (
    SELECT 1 FROM public.affarsplan_grupp g WHERE g.user_id = NEW.forfattare_id
  ) INTO forfattare_ar_granskare;

  IF NOT forfattare_ar_granskare THEN
    FOR mottagare IN SELECT g.user_id FROM public.affarsplan_grupp g
    LOOP
      IF mottagare IS DISTINCT FROM NEW.forfattare_id THEN
        INSERT INTO public.notifikation(user_id, typ, titel, meddelande, mal_id, last_at)
        VALUES (
          mottagare,
          'chef_svar',
          'Svar från chef på "' || COALESCE(mal_titel, 'mål') || '"',
          COALESCE(NEW.forfattare_namn, 'Någon') || ': ' || left(NEW.meddelande, 140),
          NEW.mal_id,
          NULL
        );
      END IF;
    END LOOP;
  END IF;

  RETURN NEW;
END;
$function$;
