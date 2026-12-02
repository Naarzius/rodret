-- Sanitized schema-only migration; no organization seed data.
CREATE TABLE public.styrande_dokument (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  namn text NOT NULL,
  utgivare text NOT NULL,
  typ text,
  giltig_from integer,
  giltig_tom integer,
  beskrivning text,
  systemdokument_id uuid REFERENCES public.systemdokument(id) ON DELETE SET NULL,
  sortering integer NOT NULL DEFAULT 0,
  aktiv boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.styrande_dokument TO authenticated;

GRANT ALL ON public.styrande_dokument TO service_role;

ALTER TABLE public.styrande_dokument ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Inloggade läser styrande dokument" ON public.styrande_dokument FOR SELECT TO authenticated USING (true);

CREATE POLICY "Hållbarhetsansvariga skriver styrande dokument" ON public.styrande_dokument FOR ALL TO authenticated
  USING (public.has_role(auth.uid(),'admin') OR public.ar_hallbarhetsansvarig(auth.uid()))
  WITH CHECK (public.has_role(auth.uid(),'admin') OR public.ar_hallbarhetsansvarig(auth.uid()));

CREATE TRIGGER styrande_dokument_updated BEFORE UPDATE ON public.styrande_dokument FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();

CREATE TABLE public.styrande_krav (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  dokument_id uuid NOT NULL REFERENCES public.styrande_dokument(id) ON DELETE CASCADE,
  nyckel text,
  text text NOT NULL,
  malvarde text,
  malar integer,
  hallbarhetsomrade_id uuid REFERENCES public.hallbarhetsomrade(id) ON DELETE SET NULL,
  kommentar text,
  sortering integer NOT NULL DEFAULT 0
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.styrande_krav TO authenticated;

GRANT ALL ON public.styrande_krav TO service_role;

ALTER TABLE public.styrande_krav ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Inloggade läser styrande krav" ON public.styrande_krav FOR SELECT TO authenticated USING (true);

CREATE POLICY "Hållbarhetsansvariga skriver styrande krav" ON public.styrande_krav FOR ALL TO authenticated
  USING (public.has_role(auth.uid(),'admin') OR public.ar_hallbarhetsansvarig(auth.uid()))
  WITH CHECK (public.has_role(auth.uid(),'admin') OR public.ar_hallbarhetsansvarig(auth.uid()));

CREATE INDEX styrande_krav_dok_idx ON public.styrande_krav(dokument_id);

CREATE INDEX styrande_krav_omr_idx ON public.styrande_krav(hallbarhetsomrade_id);
