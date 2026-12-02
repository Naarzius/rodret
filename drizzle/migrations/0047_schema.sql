-- Sanitized schema-only migration; no organization seed data.
ALTER TABLE public.verksamhetsmal ADD COLUMN IF NOT EXISTS beror_malomrade_ids uuid[] NOT NULL DEFAULT '{}';
