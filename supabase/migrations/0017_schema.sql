-- Sanitized schema-only migration; no organization seed data.
ALTER TABLE public.ekonomikommentar
  ADD COLUMN IF NOT EXISTS klarmarkerad_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS klarmarkerad_av UUID REFERENCES auth.users(id) ON DELETE SET NULL;

CREATE OR REPLACE FUNCTION public.tg_ek_reset_klar()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'UPDATE' AND NEW.kommentar IS DISTINCT FROM OLD.kommentar
     AND NEW.klarmarkerad_at IS NOT DISTINCT FROM OLD.klarmarkerad_at THEN
    NEW.klarmarkerad_at := NULL;
    NEW.klarmarkerad_av := NULL;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_ek_reset_klar ON public.ekonomikommentar;

CREATE TRIGGER trg_ek_reset_klar
  BEFORE UPDATE ON public.ekonomikommentar
  FOR EACH ROW EXECUTE FUNCTION public.tg_ek_reset_klar();
