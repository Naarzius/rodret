-- Sanitized schema-only migration; no organization seed data.
CREATE TABLE public.mal_ansvarig (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  mal_id uuid NOT NULL REFERENCES public.verksamhetsmal(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  huvudansvarig boolean NOT NULL DEFAULT false,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  UNIQUE (mal_id, user_id)
);

CREATE INDEX mal_ansvarig_mal_id_idx ON public.mal_ansvarig(mal_id);

CREATE INDEX mal_ansvarig_user_id_idx ON public.mal_ansvarig(user_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.mal_ansvarig TO authenticated;

GRANT ALL ON public.mal_ansvarig TO service_role;

ALTER TABLE public.mal_ansvarig ENABLE ROW LEVEL SECURITY;

CREATE POLICY "mal_ansvarig_read_all" ON public.mal_ansvarig
  FOR SELECT TO authenticated USING (true);

CREATE POLICY "mal_ansvarig_write_by_access" ON public.mal_ansvarig
  FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.verksamhetsmal v WHERE v.id = mal_ansvarig.mal_id AND public.has_enhet_access(auth.uid(), v.enhet_id)))
  WITH CHECK (EXISTS (SELECT 1 FROM public.verksamhetsmal v WHERE v.id = mal_ansvarig.mal_id AND public.has_enhet_access(auth.uid(), v.enhet_id)));
