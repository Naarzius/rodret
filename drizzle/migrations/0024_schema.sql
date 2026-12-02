-- Sanitized schema-only migration; no organization seed data.
CREATE TABLE public.cron_nyckel (namn text PRIMARY KEY, nyckel text NOT NULL DEFAULT encode(gen_random_bytes(32), 'hex'));

GRANT ALL ON public.cron_nyckel TO service_role;

ALTER TABLE public.cron_nyckel ENABLE ROW LEVEL SECURITY;

CREATE EXTENSION IF NOT EXISTS pg_cron;

CREATE EXTENSION IF NOT EXISTS pg_net;
