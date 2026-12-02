-- Sanitized schema-only migration; no organization seed data.
CREATE TABLE public.hallbarhetsomrade (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  spar text NOT NULL CHECK (spar IN ('klimat','social')),
  nyckel text NOT NULL UNIQUE,
  namn text NOT NULL,
  malbild text,
  mal_2045 text,
  beskrivning text,
  sortering integer NOT NULL DEFAULT 0,
  aktiv boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.hallbarhets_kpi (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  omrade_id uuid NOT NULL REFERENCES public.hallbarhetsomrade(id) ON DELETE CASCADE,
  niva text NOT NULL CHECK (niva IN ('ledning','enhet','stod')),
  text text NOT NULL,
  sortering integer NOT NULL DEFAULT 0
);

CREATE INDEX hallbarhets_kpi_omrade_idx ON public.hallbarhets_kpi(omrade_id);

CREATE TABLE public.enhet_omradesprofil (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  enhet_id uuid NOT NULL UNIQUE REFERENCES public.organisationsenhet(id) ON DELETE CASCADE,
  omradesnamn text NOT NULL,
  utsatthet text,
  energi_kwh_m2 numeric,
  klimatrisk integer,
  omflyttning_pct numeric,
  medelinkomst_kr integer,
  befolkning integer,
  lagenheter integer,
  uppdaterad date,
  kalla text DEFAULT 'Fastighetsutvecklingsplanen'
);

ALTER TABLE public.verksamhetsmal
  ADD COLUMN hallbarhetsomrade_id uuid REFERENCES public.hallbarhetsomrade(id) ON DELETE SET NULL,
  ADD COLUMN hallbarhet_bidrag text;

ALTER TABLE public.planeringsforslag
  ADD COLUMN hallbarhetsomrade_id uuid REFERENCES public.hallbarhetsomrade(id) ON DELETE SET NULL;

CREATE INDEX verksamhetsmal_hallbarhetsomrade_idx ON public.verksamhetsmal(hallbarhetsomrade_id);

CREATE INDEX planeringsforslag_hallbarhetsomrade_idx ON public.planeringsforslag(hallbarhetsomrade_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.hallbarhetsomrade, public.hallbarhets_kpi, public.enhet_omradesprofil TO authenticated;

GRANT ALL ON public.hallbarhetsomrade, public.hallbarhets_kpi, public.enhet_omradesprofil TO service_role;

ALTER TABLE public.hallbarhetsomrade ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.hallbarhets_kpi ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.enhet_omradesprofil ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Inloggade läser" ON public.hallbarhetsomrade FOR SELECT TO authenticated USING (true);

CREATE POLICY "Admin skriver" ON public.hallbarhetsomrade FOR ALL TO authenticated USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));

CREATE POLICY "Inloggade läser" ON public.hallbarhets_kpi FOR SELECT TO authenticated USING (true);

CREATE POLICY "Admin skriver" ON public.hallbarhets_kpi FOR ALL TO authenticated USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));

CREATE POLICY "Inloggade läser" ON public.enhet_omradesprofil FOR SELECT TO authenticated USING (true);

CREATE POLICY "Admin skriver" ON public.enhet_omradesprofil FOR ALL TO authenticated USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));

CREATE TRIGGER hallbarhetsomrade_updated_at BEFORE UPDATE ON public.hallbarhetsomrade FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();

CREATE OR REPLACE FUNCTION public.tg_forslag_hallbarhet_till_mal()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.overford_mal_id IS NOT NULL AND OLD.overford_mal_id IS DISTINCT FROM NEW.overford_mal_id THEN
    UPDATE public.verksamhetsmal
    SET hallbarhetsomrade_id = NEW.hallbarhetsomrade_id,
        hallbarhet_bidrag = NULLIF(TRIM(COALESCE(NEW.hallbarhet,'')), ''),
        har_hallbarhet = har_hallbarhet OR NEW.hallbarhetsomrade_id IS NOT NULL
    WHERE id = NEW.overford_mal_id;
  END IF;
  RETURN NEW;
END $$;

CREATE TRIGGER planeringsforslag_hallbarhet_overforing AFTER UPDATE OF overford_mal_id ON public.planeringsforslag
FOR EACH ROW EXECUTE FUNCTION public.tg_forslag_hallbarhet_till_mal();
