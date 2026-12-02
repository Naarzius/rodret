-- Sanitized schema-only migration; no organization seed data.
CREATE OR REPLACE FUNCTION public.tg_forslag_beror_till_mal()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.overford_mal_id IS NOT NULL
     AND (OLD.overford_mal_id IS DISTINCT FROM NEW.overford_mal_id)
     AND jsonb_typeof(NEW.utkast->'berorIds') = 'array' THEN
    UPDATE public.verksamhetsmal
       SET beror_malomrade_ids = ARRAY(
         SELECT DISTINCT x::uuid FROM jsonb_array_elements_text(NEW.utkast->'berorIds') x
         WHERE x::uuid IS DISTINCT FROM NEW.malomrade_id)
     WHERE id = NEW.overford_mal_id;
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS forslag_beror_till_mal ON public.planeringsforslag;

CREATE TRIGGER forslag_beror_till_mal AFTER UPDATE OF overford_mal_id ON public.planeringsforslag
FOR EACH ROW EXECUTE FUNCTION public.tg_forslag_beror_till_mal();
