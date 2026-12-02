-- Sanitized schema-only migration; no organization seed data.
CREATE OR REPLACE FUNCTION public.handle_new_user()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF NEW.email IS NULL OR lower(NEW.email) NOT LIKE 'person-c63a05ba@example.invalid' THEN
    RAISE EXCEPTION 'Bara adresser som slutar på @org.se kan skapa konto';
  END IF;
  INSERT INTO public.profiles (id, namn, epost)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'namn', NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1)),
    NEW.email
  );
  RETURN NEW;
END;
$function$;
