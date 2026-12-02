-- Sanitized schema-only migration; no organization seed data.
ALTER TABLE public.risk ADD COLUMN IF NOT EXISTS fran_risk_id uuid REFERENCES public.risk(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS risk_fran_risk_id_idx ON public.risk (fran_risk_id);
