-- Sanitized schema-only migration; no organization seed data.
CREATE TYPE public.mal_status AS ENUM ('utkast','inskickad','godkand','avvisad');

ALTER TABLE public.verksamhetsmal
  ADD COLUMN status public.mal_status NOT NULL DEFAULT 'utkast',
  ADD COLUMN skapad_av uuid,
  ADD COLUMN inskickad_at timestamptz,
  ADD COLUMN granskad_at timestamptz,
  ADD COLUMN granskad_av uuid,
  ADD COLUMN avvisad_kommentar text;

CREATE TABLE public.mal_kommentar (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  mal_id uuid NOT NULL REFERENCES public.verksamhetsmal(id) ON DELETE CASCADE,
  forfattare_id uuid NOT NULL,
  forfattare_namn text,
  typ text NOT NULL DEFAULT 'kommentar', -- kommentar | inskickad | godkand | avvisad | begar_omformulering
  meddelande text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.mal_kommentar TO authenticated;

GRANT ALL ON public.mal_kommentar TO service_role;

ALTER TABLE public.mal_kommentar ENABLE ROW LEVEL SECURITY;

CREATE POLICY "auth read mal_kommentar" ON public.mal_kommentar FOR SELECT TO authenticated USING (true);

CREATE POLICY "auth insert mal_kommentar" ON public.mal_kommentar FOR INSERT TO authenticated WITH CHECK (auth.uid() = forfattare_id);

CREATE TABLE public.process (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kategori text NOT NULL, -- ledning | affars | stod | ovrig
  namn text NOT NULL,
  sortering int NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.process TO authenticated;

GRANT ALL ON public.process TO service_role;

ALTER TABLE public.process ENABLE ROW LEVEL SECURITY;

CREATE POLICY "auth read process" ON public.process FOR SELECT TO authenticated USING (true);

CREATE POLICY "admin write process" ON public.process FOR ALL TO authenticated
  USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));

CREATE TRIGGER trg_process_updated_at BEFORE UPDATE ON public.process
  FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();

CREATE TABLE public.mal_process (
  mal_id uuid NOT NULL REFERENCES public.verksamhetsmal(id) ON DELETE CASCADE,
  process_id uuid NOT NULL REFERENCES public.process(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (mal_id, process_id)
);

GRANT SELECT, INSERT, DELETE ON public.mal_process TO authenticated;

GRANT ALL ON public.mal_process TO service_role;

ALTER TABLE public.mal_process ENABLE ROW LEVEL SECURITY;

CREATE POLICY "auth read mal_process" ON public.mal_process FOR SELECT TO authenticated USING (true);

CREATE POLICY "auth write mal_process" ON public.mal_process FOR INSERT TO authenticated WITH CHECK (true);

CREATE POLICY "auth delete mal_process" ON public.mal_process FOR DELETE TO authenticated USING (true);

DROP POLICY IF EXISTS "auth read verksamhetsmal" ON public.verksamhetsmal;

CREATE POLICY "verksamhetsmal read" ON public.verksamhetsmal FOR SELECT TO authenticated
  USING (
    status = 'godkand'
    OR public.has_role(auth.uid(),'admin')
    OR skapad_av = auth.uid()
  );

DROP POLICY IF EXISTS "auth write verksamhetsmal" ON public.verksamhetsmal;

CREATE POLICY "verksamhetsmal insert" ON public.verksamhetsmal FOR INSERT TO authenticated
  WITH CHECK (public.has_enhet_access(auth.uid(), enhet_id));

CREATE POLICY "verksamhetsmal update" ON public.verksamhetsmal FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(),'admin') OR skapad_av = auth.uid())
  WITH CHECK (public.has_role(auth.uid(),'admin') OR skapad_av = auth.uid());

CREATE POLICY "verksamhetsmal delete" ON public.verksamhetsmal FOR DELETE TO authenticated
  USING (public.has_role(auth.uid(),'admin') OR skapad_av = auth.uid());
