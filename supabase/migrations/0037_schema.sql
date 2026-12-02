-- Sanitized schema-only migration; no organization seed data.
ALTER TABLE public.risk_atgard
  ADD COLUMN IF NOT EXISTS kontrollmoment_id uuid REFERENCES public.kontrollmoment(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS utforande_id uuid REFERENCES public.kontrollutforande(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS ursprung text NOT NULL DEFAULT 'riskatgard',
  ADD COLUMN IF NOT EXISTS prioritet smallint NOT NULL DEFAULT 2;

CREATE INDEX IF NOT EXISTS idx_risk_atgard_km ON public.risk_atgard(kontrollmoment_id);

CREATE OR REPLACE FUNCTION public.tg_risk_atgard_notify()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  risk_titel text;
BEGIN
  IF NEW.ansvarig IS NULL THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'UPDATE' AND NEW.ansvarig IS NOT DISTINCT FROM OLD.ansvarig THEN
    RETURN NEW;
  END IF;
  IF NEW.ansvarig = auth.uid() THEN
    RETURN NEW;
  END IF;

  SELECT r.titel INTO risk_titel FROM public.risk r WHERE r.id = NEW.risk_id;

  INSERT INTO public.notifikation (user_id, typ, titel, meddelande, last_at)
  VALUES (
    NEW.ansvarig,
    'atgard_tilldelad',
    'Du har tilldelats en åtgärd',
    '"' || NEW.namn || '"' ||
      COALESCE(' (risk: ' || risk_titel || ')', '') ||
      COALESCE(' – klar senast ' || to_char(NEW.deadline, 'YYYY-MM-DD'), ''),
    now()
  );
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_risk_atgard_notify ON public.risk_atgard;

CREATE TRIGGER trg_risk_atgard_notify
AFTER INSERT OR UPDATE OF ansvarig ON public.risk_atgard
FOR EACH ROW EXECUTE FUNCTION public.tg_risk_atgard_notify();
