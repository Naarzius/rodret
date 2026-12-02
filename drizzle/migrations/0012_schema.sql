-- Sanitized schema-only migration; no organization seed data.
ALTER TABLE public.verksamhetsmal ADD COLUMN IF NOT EXISTS har_hallbarhet boolean NOT NULL DEFAULT false;
