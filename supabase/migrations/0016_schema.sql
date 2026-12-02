-- Sanitized schema-only migration; no organization seed data.
ALTER TABLE public.uppfoljning
  ADD COLUMN IF NOT EXISTS klarmarkerad_at timestamptz,
  ADD COLUMN IF NOT EXISTS klarmarkerad_av uuid REFERENCES auth.users(id) ON DELETE SET NULL;

CREATE TABLE IF NOT EXISTS public.enhet_uppfoljning (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  enhet_id uuid NOT NULL REFERENCES public.organisationsenhet(id) ON DELETE CASCADE,
  period period_typ NOT NULL,
  ar integer NOT NULL,
  inskickad_at timestamptz NOT NULL DEFAULT now(),
  inskickad_av uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (enhet_id, period, ar)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.enhet_uppfoljning TO authenticated;

GRANT ALL ON public.enhet_uppfoljning TO service_role;

ALTER TABLE public.enhet_uppfoljning ENABLE ROW LEVEL SECURITY;

CREATE POLICY "eu_read_all" ON public.enhet_uppfoljning
  FOR SELECT TO authenticated USING (true);

CREATE POLICY "eu_write_by_access" ON public.enhet_uppfoljning
  FOR ALL TO authenticated
  USING (public.has_enhet_access(auth.uid(), enhet_id))
  WITH CHECK (public.has_enhet_access(auth.uid(), enhet_id));

CREATE TRIGGER trg_eu_updated BEFORE UPDATE ON public.enhet_uppfoljning
  FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();
