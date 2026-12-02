-- Sanitized schema-only migration; no organization seed data.
CREATE TABLE public.do_kolumn (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  namn text NOT NULL,
  sortering integer NOT NULL DEFAULT 0,
  ar_klar boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.do_kolumn TO authenticated;

GRANT ALL ON public.do_kolumn TO service_role;

ALTER TABLE public.do_kolumn ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Egna kolumner" ON public.do_kolumn FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE TRIGGER trg_do_kolumn_updated BEFORE UPDATE ON public.do_kolumn
  FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();

CREATE TABLE public.do_kort (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  kolumn_id uuid NOT NULL REFERENCES public.do_kolumn(id) ON DELETE CASCADE,
  titel text NOT NULL,
  beskrivning text,
  deadline date,
  sortering integer NOT NULL DEFAULT 0,
  kalla text NOT NULL DEFAULT 'egen',
  auto_nyckel text,
  lank_typ text,
  lank_id uuid,
  klar_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX do_kort_auto_nyckel_uniq ON public.do_kort (user_id, auto_nyckel) WHERE auto_nyckel IS NOT NULL;

CREATE INDEX do_kort_user_idx ON public.do_kort (user_id, kolumn_id, sortering);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.do_kort TO authenticated;

GRANT ALL ON public.do_kort TO service_role;

ALTER TABLE public.do_kort ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Egna kort" ON public.do_kort FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE TRIGGER trg_do_kort_updated BEFORE UPDATE ON public.do_kort
  FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();

CREATE TABLE public.do_checkpunkt (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  kort_id uuid NOT NULL REFERENCES public.do_kort(id) ON DELETE CASCADE,
  text text NOT NULL,
  klar boolean NOT NULL DEFAULT false,
  sortering integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX do_checkpunkt_kort_idx ON public.do_checkpunkt (kort_id, sortering);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.do_checkpunkt TO authenticated;

GRANT ALL ON public.do_checkpunkt TO service_role;

ALTER TABLE public.do_checkpunkt ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Egna checkpunkter" ON public.do_checkpunkt FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
