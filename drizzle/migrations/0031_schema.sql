-- Sanitized schema-only migration; no organization seed data.
ALTER TABLE public.do_kort ADD COLUMN IF NOT EXISTS kategori text;
