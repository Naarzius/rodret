-- Sanitized schema-only migration; no organization seed data.
CREATE TABLE public.malhelhet_ai_sparad (
  ar integer PRIMARY KEY,
  resultat jsonb NOT NULL,
  skapad timestamptz NOT NULL,
  sparad_av uuid,
  sparad_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.malhelhet_ai_sparad TO authenticated;

GRANT ALL ON public.malhelhet_ai_sparad TO service_role;

ALTER TABLE public.malhelhet_ai_sparad ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Målgranskare hanterar sparad helhetsbild" ON public.malhelhet_ai_sparad
  FOR ALL TO authenticated USING (public.is_granskare(auth.uid())) WITH CHECK (public.is_granskare(auth.uid()));
