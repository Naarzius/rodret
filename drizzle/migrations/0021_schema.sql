-- Sanitized schema-only migration; no organization seed data.
ALTER TABLE public.matt ADD COLUMN IF NOT EXISTS hallbarhets_kpi_id uuid NULL REFERENCES public.hallbarhets_kpi(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS matt_hallbarhets_kpi_idx ON public.matt(hallbarhets_kpi_id);
