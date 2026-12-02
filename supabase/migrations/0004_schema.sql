-- Sanitized schema-only migration; no organization seed data.
CREATE TABLE public.malomrade (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  titel text NOT NULL,
  beskrivning text,
  farg text,
  ar integer NOT NULL,
  sortering integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.malomrade TO authenticated;

GRANT SELECT ON public.malomrade TO anon;

GRANT ALL ON public.malomrade TO service_role;

ALTER TABLE public.malomrade ENABLE ROW LEVEL SECURITY;

CREATE POLICY malomrade_read_all ON public.malomrade FOR SELECT USING (true);

CREATE POLICY malomrade_admin_write ON public.malomrade FOR ALL
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE TRIGGER trg_malomrade_updated_at BEFORE UPDATE ON public.malomrade
  FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();

ALTER TABLE public.affarsplansmal
  ADD COLUMN malomrade_id uuid REFERENCES public.malomrade(id) ON DELETE SET NULL;

CREATE INDEX affarsplansmal_malomrade_idx ON public.affarsplansmal(malomrade_id);
