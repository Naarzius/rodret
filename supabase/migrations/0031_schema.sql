-- Sanitized schema-only migration; no organization seed data.
CREATE TABLE public.mal_kommentar_reaktion (
  id uuid primary key default gen_random_uuid(),
  kommentar_id uuid not null references public.mal_kommentar(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  user_namn text,
  emoji text not null,
  created_at timestamptz not null default now(),
  unique (kommentar_id, user_id, emoji)
);

GRANT SELECT, INSERT, DELETE ON public.mal_kommentar_reaktion TO authenticated;

GRANT ALL ON public.mal_kommentar_reaktion TO service_role;

ALTER TABLE public.mal_kommentar_reaktion ENABLE ROW LEVEL SECURITY;

CREATE POLICY "auth read reaktioner" ON public.mal_kommentar_reaktion
  FOR SELECT TO authenticated USING (true);

CREATE POLICY "auth insert egna reaktioner" ON public.mal_kommentar_reaktion
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

CREATE POLICY "auth delete egna reaktioner" ON public.mal_kommentar_reaktion
  FOR DELETE TO authenticated USING (auth.uid() = user_id);

CREATE INDEX idx_mkr_kommentar ON public.mal_kommentar_reaktion(kommentar_id);
