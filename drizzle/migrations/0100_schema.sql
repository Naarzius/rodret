-- Sanitized schema-only migration; no organization seed data.
CREATE OR REPLACE FUNCTION public.tg_mal_godkand_guard() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
 IF OLD.status = 'godkand' AND NEW.status IS DISTINCT FROM OLD.status AND (NEW.status <> 'avvisad' OR NOT public.is_granskare(auth.uid())) THEN
   RAISE EXCEPTION 'Endast målgranskarna får ändra granskningsbeslutet för ett godkänt mål. Målets innehåll kan redigeras utan att ändra status.';
 END IF;
 RETURN NEW;
END $$;

CREATE OR REPLACE FUNCTION public.tg_mal_plan_guard() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE mid uuid; ids uuid[];
BEGIN
 IF TG_OP = 'DELETE' THEN ids := ARRAY[OLD.mal_id];
 ELSIF TG_OP = 'INSERT' THEN ids := ARRAY[NEW.mal_id];
 ELSE ids := ARRAY[OLD.mal_id,NEW.mal_id]; END IF;
 FOR mid IN SELECT DISTINCT unnest(ids) ORDER BY 1 LOOP
   PERFORM 1 FROM public.verksamhetsmal WHERE id=mid FOR UPDATE;
 END LOOP;
 IF TG_OP='DELETE' THEN RETURN OLD; END IF;
 RETURN NEW;
END $$;
