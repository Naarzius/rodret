-- Sanitized schema-only migration; no organization seed data.
ALTER TABLE public.risk ADD COLUMN IF NOT EXISTS process_id uuid REFERENCES public.process(id) ON DELETE SET NULL;

ALTER TABLE public.risk ADD COLUMN IF NOT EXISTS till_ikp boolean NOT NULL DEFAULT false;

ALTER TABLE public.risk ADD COLUMN IF NOT EXISTS ikp_motivering text;
