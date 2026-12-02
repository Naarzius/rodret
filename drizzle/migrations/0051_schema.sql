-- Sanitized schema-only migration; no organization seed data.
ALTER TABLE public.hallbarhets_kpi
  ADD COLUMN ar_malmatt boolean NOT NULL DEFAULT false,
  ADD COLUMN matt_typ text CHECK (matt_typ IN ('sager','gor','levererar')),
  ADD COLUMN mal_2045 numeric,
  ADD COLUMN delmal_2030 numeric,
  ADD COLUMN delmal_2035 numeric;

CREATE UNIQUE INDEX hallbarhets_kpi_ett_malmatt ON public.hallbarhets_kpi(omrade_id) WHERE ar_malmatt;

ALTER TABLE public.hallbarhets_kpi_varde ADD COLUMN grupp text CHECK (grupp IN ('kvinnor','man'));

ALTER TABLE public.hallbarhets_kpi_varde ADD CONSTRAINT hallbarhets_kpi_varde_unik_grupp UNIQUE NULLS NOT DISTINCT (kpi_id, niva, enhet_id, ar, period, grupp);

ALTER TABLE public.hallbarhets_kpi_varde DROP CONSTRAINT hallbarhets_kpi_varde_unik;

CREATE TABLE public.hallbarhets_datakalla (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  namn text NOT NULL,
  period_i_datan text,
  senast_uppdaterad date,
  nasta_uppdatering date,
  intervall text,
  uppdateras_hur text,
  sortering integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.hallbarhets_datakalla TO authenticated;

GRANT ALL ON public.hallbarhets_datakalla TO service_role;

ALTER TABLE public.hallbarhets_datakalla ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Inloggade läser datakällor" ON public.hallbarhets_datakalla FOR SELECT TO authenticated USING (true);

CREATE POLICY "Hållbarhetsansvariga skriver datakällor" ON public.hallbarhets_datakalla FOR ALL TO authenticated
  USING (public.has_role(auth.uid(),'admin') OR public.ar_hallbarhetsansvarig(auth.uid()))
  WITH CHECK (public.has_role(auth.uid(),'admin') OR public.ar_hallbarhetsansvarig(auth.uid()));

CREATE TRIGGER set_updated_at BEFORE UPDATE ON public.hallbarhets_datakalla FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();

ALTER TABLE public.hallbarhets_kpi ADD COLUMN datakalla_id uuid REFERENCES public.hallbarhets_datakalla(id) ON DELETE SET NULL;

CREATE TABLE public.hallbarhets_kommentar (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kpi_id uuid NOT NULL REFERENCES public.hallbarhets_kpi(id) ON DELETE CASCADE,
  ar integer NOT NULL,
  period text NOT NULL CHECK (period IN ('T1','T2','Helår')),
  text text NOT NULL,
  skriven_av uuid DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.hallbarhets_kommentar TO authenticated;

GRANT ALL ON public.hallbarhets_kommentar TO service_role;

ALTER TABLE public.hallbarhets_kommentar ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Inloggade läser hållbarhetskommentarer" ON public.hallbarhets_kommentar FOR SELECT TO authenticated USING (true);

CREATE POLICY "Hållbarhetsansvariga skriver kommentarer" ON public.hallbarhets_kommentar FOR ALL TO authenticated
  USING (public.has_role(auth.uid(),'admin') OR public.ar_hallbarhetsansvarig(auth.uid()))
  WITH CHECK (public.has_role(auth.uid(),'admin') OR public.ar_hallbarhetsansvarig(auth.uid()));

CREATE TRIGGER set_updated_at BEFORE UPDATE ON public.hallbarhets_kommentar FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();
