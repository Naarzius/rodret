-- Sanitized schema-only migration; no organization seed data.
CREATE TYPE public.period_typ AS ENUM ('T1', 'T2', 'Helar');

CREATE TYPE public.trafikljus AS ENUM ('gron', 'gul', 'rod', 'ingen');

CREATE TYPE public.aktivitet_status AS ENUM ('ej_pabörjad', 'pagaende', 'klar', 'pausad');

CREATE OR REPLACE FUNCTION public.tg_set_updated_at() RETURNS TRIGGER AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END;
$$ LANGUAGE plpgsql SET search_path = public;

CREATE TABLE public.avdelning (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  namn TEXT NOT NULL,
  beskrivning TEXT,
  sortering INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.avdelning TO authenticated;

GRANT ALL ON public.avdelning TO service_role;

ALTER TABLE public.avdelning ENABLE ROW LEVEL SECURITY;

CREATE POLICY "auth read avdelning" ON public.avdelning FOR SELECT TO authenticated USING (true);

CREATE POLICY "auth write avdelning" ON public.avdelning FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE TRIGGER tg_avdelning_updated BEFORE UPDATE ON public.avdelning FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();

CREATE TABLE public.enhet (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  avdelning_id UUID NOT NULL REFERENCES public.avdelning(id) ON DELETE CASCADE,
  namn TEXT NOT NULL,
  chef TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX ON public.enhet(avdelning_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.enhet TO authenticated;

GRANT ALL ON public.enhet TO service_role;

ALTER TABLE public.enhet ENABLE ROW LEVEL SECURITY;

CREATE POLICY "auth read enhet" ON public.enhet FOR SELECT TO authenticated USING (true);

CREATE POLICY "auth write enhet" ON public.enhet FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE TRIGGER tg_enhet_updated BEFORE UPDATE ON public.enhet FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();

CREATE TABLE public.affarsplansmal (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  titel TEXT NOT NULL,
  beskrivning TEXT,
  ar INT NOT NULL,
  sortering INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.affarsplansmal TO authenticated;

GRANT ALL ON public.affarsplansmal TO service_role;

ALTER TABLE public.affarsplansmal ENABLE ROW LEVEL SECURITY;

CREATE POLICY "auth read affarsplansmal" ON public.affarsplansmal FOR SELECT TO authenticated USING (true);

CREATE POLICY "auth write affarsplansmal" ON public.affarsplansmal FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE TRIGGER tg_affarsplansmal_updated BEFORE UPDATE ON public.affarsplansmal FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();

CREATE TABLE public.verksamhetsmal (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  titel TEXT NOT NULL,
  beskrivning TEXT,
  enhet_id UUID NOT NULL REFERENCES public.enhet(id) ON DELETE CASCADE,
  affarsplansmal_id UUID REFERENCES public.affarsplansmal(id) ON DELETE SET NULL,
  agare TEXT,
  ar INT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX ON public.verksamhetsmal(enhet_id);

CREATE INDEX ON public.verksamhetsmal(affarsplansmal_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.verksamhetsmal TO authenticated;

GRANT ALL ON public.verksamhetsmal TO service_role;

ALTER TABLE public.verksamhetsmal ENABLE ROW LEVEL SECURITY;

CREATE POLICY "auth read verksamhetsmal" ON public.verksamhetsmal FOR SELECT TO authenticated USING (true);

CREATE POLICY "auth write verksamhetsmal" ON public.verksamhetsmal FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE TRIGGER tg_verksamhetsmal_updated BEFORE UPDATE ON public.verksamhetsmal FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();

CREATE TABLE public.matt (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  mal_id UUID NOT NULL REFERENCES public.verksamhetsmal(id) ON DELETE CASCADE,
  namn TEXT NOT NULL,
  enhet_text TEXT,
  malvarde NUMERIC,
  sortering INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX ON public.matt(mal_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.matt TO authenticated;

GRANT ALL ON public.matt TO service_role;

ALTER TABLE public.matt ENABLE ROW LEVEL SECURITY;

CREATE POLICY "auth read matt" ON public.matt FOR SELECT TO authenticated USING (true);

CREATE POLICY "auth write matt" ON public.matt FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE TRIGGER tg_matt_updated BEFORE UPDATE ON public.matt FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();

CREATE TABLE public.mattvarde (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  matt_id UUID NOT NULL REFERENCES public.matt(id) ON DELETE CASCADE,
  period period_typ NOT NULL,
  ar INT NOT NULL,
  varde NUMERIC,
  kommentar TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(matt_id, period, ar)
);

CREATE INDEX ON public.mattvarde(matt_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.mattvarde TO authenticated;

GRANT ALL ON public.mattvarde TO service_role;

ALTER TABLE public.mattvarde ENABLE ROW LEVEL SECURITY;

CREATE POLICY "auth read mattvarde" ON public.mattvarde FOR SELECT TO authenticated USING (true);

CREATE POLICY "auth write mattvarde" ON public.mattvarde FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE TRIGGER tg_mattvarde_updated BEFORE UPDATE ON public.mattvarde FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();

CREATE TABLE public.aktivitet (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  mal_id UUID NOT NULL REFERENCES public.verksamhetsmal(id) ON DELETE CASCADE,
  titel TEXT NOT NULL,
  beskrivning TEXT,
  status aktivitet_status NOT NULL DEFAULT 'ej_pabörjad',
  deadline DATE,
  ansvarig TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX ON public.aktivitet(mal_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.aktivitet TO authenticated;

GRANT ALL ON public.aktivitet TO service_role;

ALTER TABLE public.aktivitet ENABLE ROW LEVEL SECURITY;

CREATE POLICY "auth read aktivitet" ON public.aktivitet FOR SELECT TO authenticated USING (true);

CREATE POLICY "auth write aktivitet" ON public.aktivitet FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE TRIGGER tg_aktivitet_updated BEFORE UPDATE ON public.aktivitet FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();

CREATE TABLE public.uppfoljning (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  mal_id UUID NOT NULL REFERENCES public.verksamhetsmal(id) ON DELETE CASCADE,
  period period_typ NOT NULL,
  ar INT NOT NULL,
  status trafikljus NOT NULL DEFAULT 'ingen',
  kommentar TEXT,
  skapad_av TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(mal_id, period, ar)
);

CREATE INDEX ON public.uppfoljning(mal_id);

CREATE INDEX ON public.uppfoljning(ar, period);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.uppfoljning TO authenticated;

GRANT ALL ON public.uppfoljning TO service_role;

ALTER TABLE public.uppfoljning ENABLE ROW LEVEL SECURITY;

CREATE POLICY "auth read uppfoljning" ON public.uppfoljning FOR SELECT TO authenticated USING (true);

CREATE POLICY "auth write uppfoljning" ON public.uppfoljning FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE TRIGGER tg_uppfoljning_updated BEFORE UPDATE ON public.uppfoljning FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();
