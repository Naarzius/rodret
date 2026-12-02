-- Sanitized schema-only migration; no organization seed data.
ALTER TABLE public.hallbarhets_kpi
  ADD COLUMN IF NOT EXISTS enkat_nyckel text,
  ADD COLUMN IF NOT EXISTS enhet_for_varde text,
  ADD COLUMN IF NOT EXISTS riktning text NOT NULL DEFAULT 'hogre_battre' CHECK (riktning IN ('hogre_battre','lagre_battre'));

CREATE TABLE public.hallbarhets_kpi_varde (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kpi_id uuid NOT NULL REFERENCES public.hallbarhets_kpi(id) ON DELETE CASCADE,
  niva text NOT NULL CHECK (niva IN ('bolag','forvaltningsomrade','enhet')),
  enhet_id uuid REFERENCES public.organisationsenhet(id) ON DELETE CASCADE,
  ar integer NOT NULL,
  period text,
  period_slut date,
  varde numeric NOT NULL,
  benchmark numeric,
  antal_svar integer,
  kalla text NOT NULL CHECK (kalla IN ('kundenkat','fup','manuell')),
  kommentar text,
  registrerad_av uuid DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT hallbarhets_kpi_varde_unik UNIQUE NULLS NOT DISTINCT (kpi_id, niva, enhet_id, ar, period)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.hallbarhets_kpi_varde TO authenticated;

GRANT ALL ON public.hallbarhets_kpi_varde TO service_role;

CREATE INDEX hkv_kpi_idx ON public.hallbarhets_kpi_varde(kpi_id);

CREATE INDEX hkv_kpi_ar_idx ON public.hallbarhets_kpi_varde(kpi_id, ar);

CREATE INDEX hkv_enhet_idx ON public.hallbarhets_kpi_varde(enhet_id);

ALTER TABLE public.hallbarhets_kpi_varde ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.kan_skriva_hallbarhetsvarden(_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public.has_role(_user_id,'admin') OR public.has_role(_user_id,'controller') OR public.has_role(_user_id,'internkontroll_ansvarig')
$$;

CREATE POLICY "Inloggade läser hållbarhetsvärden" ON public.hallbarhets_kpi_varde FOR SELECT TO authenticated USING (true);

CREATE POLICY "Behöriga lägger till hållbarhetsvärden" ON public.hallbarhets_kpi_varde FOR INSERT TO authenticated WITH CHECK (public.kan_skriva_hallbarhetsvarden(auth.uid()));

CREATE POLICY "Behöriga ändrar hållbarhetsvärden" ON public.hallbarhets_kpi_varde FOR UPDATE TO authenticated USING (public.kan_skriva_hallbarhetsvarden(auth.uid())) WITH CHECK (public.kan_skriva_hallbarhetsvarden(auth.uid()));

CREATE POLICY "Behöriga tar bort hållbarhetsvärden" ON public.hallbarhets_kpi_varde FOR DELETE TO authenticated USING (public.kan_skriva_hallbarhetsvarden(auth.uid()));

CREATE TRIGGER hkv_updated_at BEFORE UPDATE ON public.hallbarhets_kpi_varde FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();
