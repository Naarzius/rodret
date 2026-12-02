-- Sanitized schema-only migration; no organization seed data.
ALTER TABLE public.aktivitet ADD COLUMN IF NOT EXISTS ansvarig_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL;

CREATE OR REPLACE FUNCTION public.mal_enhet(_mal_id uuid)
RETURNS uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$ SELECT enhet_id FROM public.verksamhetsmal WHERE id = _mal_id $$;

CREATE TABLE IF NOT EXISTS public.mal_uppgift (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  mal_id uuid NOT NULL REFERENCES public.verksamhetsmal(id) ON DELETE CASCADE,
  aktivitet_id uuid REFERENCES public.aktivitet(id) ON DELETE CASCADE,
  text text NOT NULL,
  klar boolean NOT NULL DEFAULT false,
  klar_at timestamptz,
  deadline date,
  ansvarig_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  sortering integer NOT NULL DEFAULT 0,
  skapad_av uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS mal_uppgift_mal_idx ON public.mal_uppgift(mal_id);

CREATE INDEX IF NOT EXISTS mal_uppgift_aktivitet_idx ON public.mal_uppgift(aktivitet_id);

CREATE INDEX IF NOT EXISTS mal_uppgift_ansvarig_idx ON public.mal_uppgift(ansvarig_user_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.mal_uppgift TO authenticated;

GRANT ALL ON public.mal_uppgift TO service_role;

ALTER TABLE public.mal_uppgift ENABLE ROW LEVEL SECURITY;

CREATE POLICY mal_uppgift_read ON public.mal_uppgift FOR SELECT TO authenticated USING (true);

CREATE POLICY mal_uppgift_write ON public.mal_uppgift FOR ALL TO authenticated
  USING (public.kan_redigera_mal(auth.uid(), public.mal_enhet(mal_id)))
  WITH CHECK (public.kan_redigera_mal(auth.uid(), public.mal_enhet(mal_id)));

CREATE POLICY mal_uppgift_ansvarig_bockar ON public.mal_uppgift FOR UPDATE TO authenticated
  USING (ansvarig_user_id = auth.uid())
  WITH CHECK (ansvarig_user_id = auth.uid());

CREATE TRIGGER trg_mal_uppgift_updated BEFORE UPDATE ON public.mal_uppgift
  FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();
