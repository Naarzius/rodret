-- Sanitized schema-only migration; no organization seed data.
ALTER TABLE public.kontrollutforande
  ADD COLUMN IF NOT EXISTS bedomning text NOT NULL DEFAULT 'godkand',
  ADD COLUMN IF NOT EXISTS urval text,
  ADD COLUMN IF NOT EXISTS period text,
  ADD COLUMN IF NOT EXISTS utford_av_namn text,
  ADD COLUMN IF NOT EXISTS klar boolean NOT NULL DEFAULT true;

ALTER TABLE public.kontrollmoment
  ADD COLUMN IF NOT EXISTS metod text,
  ADD COLUMN IF NOT EXISTS urvalsbeskrivning text,
  ADD COLUMN IF NOT EXISTS kalla text,
  ADD COLUMN IF NOT EXISTS kommentarsmall text;

CREATE TABLE IF NOT EXISTS public.kontrollbilaga (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kontrollmoment_id uuid NOT NULL REFERENCES public.kontrollmoment(id) ON DELETE CASCADE,
  utforande_id uuid REFERENCES public.kontrollutforande(id) ON DELETE SET NULL,
  filnamn text NOT NULL,
  storage_path text NOT NULL,
  storlek bigint,
  mime_typ text,
  beskrivning text,
  uppladdad_av uuid,
  uppladdad_av_namn text,
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.kontrollbilaga TO authenticated;

GRANT ALL ON public.kontrollbilaga TO service_role;

ALTER TABLE public.kontrollbilaga ENABLE ROW LEVEL SECURITY;

CREATE POLICY "kb_read_all" ON public.kontrollbilaga FOR SELECT TO authenticated USING (true);

CREATE POLICY "kb_insert" ON public.kontrollbilaga FOR INSERT TO authenticated
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.kontrollmoment k
    JOIN public.risk r ON r.id = k.risk_id
    JOIN public.internkontrollplan p ON p.id = r.plan_id
    WHERE k.id = kontrollbilaga.kontrollmoment_id AND public.has_enhet_access(auth.uid(), p.enhet_id)
  ));

CREATE POLICY "kb_delete" ON public.kontrollbilaga FOR DELETE TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.kontrollmoment k
    JOIN public.risk r ON r.id = k.risk_id
    JOIN public.internkontrollplan p ON p.id = r.plan_id
    WHERE k.id = kontrollbilaga.kontrollmoment_id AND public.has_enhet_access(auth.uid(), p.enhet_id)
  ));

CREATE TABLE IF NOT EXISTS public.kontrollanteckning (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kontrollmoment_id uuid NOT NULL REFERENCES public.kontrollmoment(id) ON DELETE CASCADE,
  user_id uuid NOT NULL DEFAULT auth.uid(),
  text text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (kontrollmoment_id, user_id)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.kontrollanteckning TO authenticated;

GRANT ALL ON public.kontrollanteckning TO service_role;

ALTER TABLE public.kontrollanteckning ENABLE ROW LEVEL SECURITY;

CREATE POLICY "ka_own" ON public.kontrollanteckning FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE TRIGGER trg_kontrollanteckning_updated_at BEFORE UPDATE ON public.kontrollanteckning
  FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();
