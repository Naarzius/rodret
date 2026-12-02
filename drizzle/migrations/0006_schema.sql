-- Sanitized schema-only migration; no organization seed data.
CREATE TABLE public.affarsplan_text (
  ar integer PRIMARY KEY,
  version_etikett text,
  text text NOT NULL,
  uppdaterad_av uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.affarsplan_text TO authenticated;

GRANT ALL ON public.affarsplan_text TO service_role;

ALTER TABLE public.affarsplan_text ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Inloggade läser affärsplantext" ON public.affarsplan_text FOR SELECT TO authenticated USING (true);

CREATE POLICY "Granskare skriver affärsplantext" ON public.affarsplan_text FOR ALL TO authenticated
  USING (public.is_granskare(auth.uid())) WITH CHECK (public.is_granskare(auth.uid()));

CREATE TRIGGER trg_affarsplan_text_updated BEFORE UPDATE ON public.affarsplan_text
  FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();
