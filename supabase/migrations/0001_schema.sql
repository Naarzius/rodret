-- Sanitized schema-only migration; no organization seed data.
DROP TABLE IF EXISTS public.uppfoljning CASCADE;

DROP TABLE IF EXISTS public.mattvarde CASCADE;

DROP TABLE IF EXISTS public.matt CASCADE;

DROP TABLE IF EXISTS public.aktivitet CASCADE;

DROP TABLE IF EXISTS public.verksamhetsmal CASCADE;

DROP TABLE IF EXISTS public.affarsplansmal CASCADE;

DROP TABLE IF EXISTS public.enhet CASCADE;

DROP TABLE IF EXISTS public.avdelning CASCADE;

DO $$ BEGIN
  CREATE TYPE public.period_typ AS ENUM ('T1','T2','Helar');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.trafikljus AS ENUM ('gron','gul','rod','ingen');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.aktivitet_status AS ENUM ('ej_pabörjad','pagaende','klar','pausad');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.app_role AS ENUM ('admin');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  namn TEXT,
  epost TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE ON public.profiles TO authenticated;

GRANT ALL ON public.profiles TO service_role;

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "profiles_read_all" ON public.profiles FOR SELECT TO authenticated USING (true);

CREATE POLICY "profiles_update_own" ON public.profiles FOR UPDATE TO authenticated USING (auth.uid() = id);

CREATE TRIGGER trg_profiles_updated BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();

CREATE TABLE public.user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.app_role NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);

GRANT SELECT ON public.user_roles TO authenticated;

GRANT ALL ON public.user_roles TO service_role;

ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "user_roles_read_own_or_admin" ON public.user_roles FOR SELECT TO authenticated
  USING (auth.uid() = user_id OR EXISTS (SELECT 1 FROM public.user_roles ur WHERE ur.user_id = auth.uid() AND ur.role = 'admin'));

CREATE OR REPLACE FUNCTION public.has_role(_user_id UUID, _role public.app_role)
RETURNS BOOLEAN LANGUAGE SQL STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role);
$$;

CREATE TABLE public.organisationsenhet (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  external_id INTEGER UNIQUE,
  parent_id UUID REFERENCES public.organisationsenhet(id) ON DELETE CASCADE,
  namn TEXT NOT NULL,
  niva INTEGER NOT NULL,
  sortering INTEGER NOT NULL DEFAULT 0,
  chef TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_orgenhet_parent ON public.organisationsenhet(parent_id);

GRANT SELECT ON public.organisationsenhet TO authenticated;

GRANT INSERT, UPDATE, DELETE ON public.organisationsenhet TO authenticated;

GRANT ALL ON public.organisationsenhet TO service_role;

ALTER TABLE public.organisationsenhet ENABLE ROW LEVEL SECURITY;

CREATE POLICY "orgenhet_read_all" ON public.organisationsenhet FOR SELECT TO authenticated USING (true);

CREATE POLICY "orgenhet_admin_write" ON public.organisationsenhet FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE TRIGGER trg_orgenhet_updated BEFORE UPDATE ON public.organisationsenhet
  FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();

CREATE TABLE public.enhet_behorighet (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  enhet_id UUID NOT NULL REFERENCES public.organisationsenhet(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, enhet_id)
);

GRANT SELECT ON public.enhet_behorighet TO authenticated;

GRANT ALL ON public.enhet_behorighet TO service_role;

ALTER TABLE public.enhet_behorighet ENABLE ROW LEVEL SECURITY;

CREATE POLICY "beh_read_own_or_admin" ON public.enhet_behorighet FOR SELECT TO authenticated
  USING (auth.uid() = user_id OR public.has_role(auth.uid(), 'admin'));

CREATE POLICY "beh_admin_write" ON public.enhet_behorighet FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE OR REPLACE FUNCTION public.has_enhet_access(_user_id UUID, _enhet_id UUID)
RETURNS BOOLEAN LANGUAGE SQL STABLE SECURITY DEFINER SET search_path = public AS $$
  WITH RECURSIVE forfader AS (
    SELECT id, parent_id FROM public.organisationsenhet WHERE id = _enhet_id
    UNION ALL
    SELECT o.id, o.parent_id FROM public.organisationsenhet o
    JOIN forfader f ON o.id = f.parent_id
  )
  SELECT
    public.has_role(_user_id, 'admin')
    OR EXISTS (
      SELECT 1 FROM public.enhet_behorighet b
      WHERE b.user_id = _user_id AND b.enhet_id IN (SELECT id FROM forfader)
    );
$$;

CREATE TABLE public.affarsplansmal (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  titel TEXT NOT NULL,
  beskrivning TEXT,
  ar INTEGER NOT NULL,
  sortering INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT ON public.affarsplansmal TO authenticated;

GRANT INSERT, UPDATE, DELETE ON public.affarsplansmal TO authenticated;

GRANT ALL ON public.affarsplansmal TO service_role;

ALTER TABLE public.affarsplansmal ENABLE ROW LEVEL SECURITY;

CREATE POLICY "apm_read_all" ON public.affarsplansmal FOR SELECT TO authenticated USING (true);

CREATE POLICY "apm_admin_write" ON public.affarsplansmal FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE TRIGGER trg_apm_updated BEFORE UPDATE ON public.affarsplansmal
  FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();

CREATE TABLE public.verksamhetsmal (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  titel TEXT NOT NULL,
  beskrivning TEXT,
  enhet_id UUID NOT NULL REFERENCES public.organisationsenhet(id) ON DELETE CASCADE,
  affarsplansmal_id UUID REFERENCES public.affarsplansmal(id) ON DELETE SET NULL,
  agare TEXT,
  ar INTEGER NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT ON public.verksamhetsmal TO authenticated;

GRANT INSERT, UPDATE, DELETE ON public.verksamhetsmal TO authenticated;

GRANT ALL ON public.verksamhetsmal TO service_role;

ALTER TABLE public.verksamhetsmal ENABLE ROW LEVEL SECURITY;

CREATE POLICY "vm_read_all" ON public.verksamhetsmal FOR SELECT TO authenticated USING (true);

CREATE POLICY "vm_write_by_access" ON public.verksamhetsmal FOR ALL TO authenticated
  USING (public.has_enhet_access(auth.uid(), enhet_id))
  WITH CHECK (public.has_enhet_access(auth.uid(), enhet_id));

CREATE TRIGGER trg_vm_updated BEFORE UPDATE ON public.verksamhetsmal
  FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();

CREATE TABLE public.matt (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  mal_id UUID NOT NULL REFERENCES public.verksamhetsmal(id) ON DELETE CASCADE,
  namn TEXT NOT NULL,
  enhet_text TEXT,
  malvarde NUMERIC,
  sortering INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT ON public.matt TO authenticated;

GRANT INSERT, UPDATE, DELETE ON public.matt TO authenticated;

GRANT ALL ON public.matt TO service_role;

ALTER TABLE public.matt ENABLE ROW LEVEL SECURITY;

CREATE POLICY "matt_read_all" ON public.matt FOR SELECT TO authenticated USING (true);

CREATE POLICY "matt_write_by_access" ON public.matt FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.verksamhetsmal v WHERE v.id = matt.mal_id AND public.has_enhet_access(auth.uid(), v.enhet_id)))
  WITH CHECK (EXISTS (SELECT 1 FROM public.verksamhetsmal v WHERE v.id = matt.mal_id AND public.has_enhet_access(auth.uid(), v.enhet_id)));

CREATE TRIGGER trg_matt_updated BEFORE UPDATE ON public.matt
  FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();

CREATE TABLE public.mattvarde (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  matt_id UUID NOT NULL REFERENCES public.matt(id) ON DELETE CASCADE,
  period public.period_typ NOT NULL,
  ar INTEGER NOT NULL,
  varde NUMERIC,
  kommentar TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (matt_id, period, ar)
);

GRANT SELECT ON public.mattvarde TO authenticated;

GRANT INSERT, UPDATE, DELETE ON public.mattvarde TO authenticated;

GRANT ALL ON public.mattvarde TO service_role;

ALTER TABLE public.mattvarde ENABLE ROW LEVEL SECURITY;

CREATE POLICY "mv_read_all" ON public.mattvarde FOR SELECT TO authenticated USING (true);

CREATE POLICY "mv_write_by_access" ON public.mattvarde FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.matt m JOIN public.verksamhetsmal v ON v.id = m.mal_id WHERE m.id = mattvarde.matt_id AND public.has_enhet_access(auth.uid(), v.enhet_id)))
  WITH CHECK (EXISTS (SELECT 1 FROM public.matt m JOIN public.verksamhetsmal v ON v.id = m.mal_id WHERE m.id = mattvarde.matt_id AND public.has_enhet_access(auth.uid(), v.enhet_id)));

CREATE TRIGGER trg_mv_updated BEFORE UPDATE ON public.mattvarde
  FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();

CREATE TABLE public.aktivitet (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  mal_id UUID NOT NULL REFERENCES public.verksamhetsmal(id) ON DELETE CASCADE,
  titel TEXT NOT NULL,
  beskrivning TEXT,
  status public.aktivitet_status NOT NULL DEFAULT 'ej_pabörjad',
  deadline DATE,
  ansvarig TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT ON public.aktivitet TO authenticated;

GRANT INSERT, UPDATE, DELETE ON public.aktivitet TO authenticated;

GRANT ALL ON public.aktivitet TO service_role;

ALTER TABLE public.aktivitet ENABLE ROW LEVEL SECURITY;

CREATE POLICY "akt_read_all" ON public.aktivitet FOR SELECT TO authenticated USING (true);

CREATE POLICY "akt_write_by_access" ON public.aktivitet FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.verksamhetsmal v WHERE v.id = aktivitet.mal_id AND public.has_enhet_access(auth.uid(), v.enhet_id)))
  WITH CHECK (EXISTS (SELECT 1 FROM public.verksamhetsmal v WHERE v.id = aktivitet.mal_id AND public.has_enhet_access(auth.uid(), v.enhet_id)));

CREATE TRIGGER trg_akt_updated BEFORE UPDATE ON public.aktivitet
  FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();

CREATE TABLE public.uppfoljning (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  mal_id UUID NOT NULL REFERENCES public.verksamhetsmal(id) ON DELETE CASCADE,
  period public.period_typ NOT NULL,
  ar INTEGER NOT NULL,
  status public.trafikljus NOT NULL DEFAULT 'ingen',
  kommentar TEXT,
  skapad_av UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (mal_id, period, ar)
);

GRANT SELECT ON public.uppfoljning TO authenticated;

GRANT INSERT, UPDATE, DELETE ON public.uppfoljning TO authenticated;

GRANT ALL ON public.uppfoljning TO service_role;

ALTER TABLE public.uppfoljning ENABLE ROW LEVEL SECURITY;

CREATE POLICY "uf_read_all" ON public.uppfoljning FOR SELECT TO authenticated USING (true);

CREATE POLICY "uf_write_by_access" ON public.uppfoljning FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.verksamhetsmal v WHERE v.id = uppfoljning.mal_id AND public.has_enhet_access(auth.uid(), v.enhet_id)))
  WITH CHECK (EXISTS (SELECT 1 FROM public.verksamhetsmal v WHERE v.id = uppfoljning.mal_id AND public.has_enhet_access(auth.uid(), v.enhet_id)));

CREATE TRIGGER trg_uf_updated BEFORE UPDATE ON public.uppfoljning
  FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();

CREATE TABLE public.ekonomikommentar (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  enhet_id UUID NOT NULL REFERENCES public.organisationsenhet(id) ON DELETE CASCADE,
  period public.period_typ NOT NULL,
  ar INTEGER NOT NULL,
  kommentar TEXT,
  skapad_av UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (enhet_id, period, ar)
);

GRANT SELECT ON public.ekonomikommentar TO authenticated;

GRANT INSERT, UPDATE, DELETE ON public.ekonomikommentar TO authenticated;

GRANT ALL ON public.ekonomikommentar TO service_role;

ALTER TABLE public.ekonomikommentar ENABLE ROW LEVEL SECURITY;

CREATE POLICY "ek_read_all" ON public.ekonomikommentar FOR SELECT TO authenticated USING (true);

CREATE POLICY "ek_write_by_access" ON public.ekonomikommentar FOR ALL TO authenticated
  USING (public.has_enhet_access(auth.uid(), enhet_id))
  WITH CHECK (public.has_enhet_access(auth.uid(), enhet_id));

CREATE TRIGGER trg_ek_updated BEFORE UPDATE ON public.ekonomikommentar
  FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  user_count INTEGER;
BEGIN
  INSERT INTO public.profiles (id, namn, epost)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'namn', split_part(NEW.email, '@', 1)),
    NEW.email
  );

  SELECT COUNT(*) INTO user_count FROM auth.users;
  IF user_count <= 1 THEN
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'admin')
    ON CONFLICT DO NOTHING;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
