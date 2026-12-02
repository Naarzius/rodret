-- Sanitized schema-only migration; no organization seed data.
CREATE TABLE public.systemdokument (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  nyckel TEXT NOT NULL,
  titel TEXT NOT NULL,
  beskrivning TEXT,
  ar INTEGER,
  filnamn TEXT NOT NULL,
  fil_path TEXT NOT NULL,
  mime TEXT,
  storlek BIGINT,
  version INTEGER NOT NULL DEFAULT 1,
  aktiv BOOLEAN NOT NULL DEFAULT true,
  arkiverad BOOLEAN NOT NULL DEFAULT false,
  uppladdad_av UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  uppladdad_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX systemdokument_nyckel_aktiv_idx ON public.systemdokument(nyckel, aktiv);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.systemdokument TO authenticated;

GRANT ALL ON public.systemdokument TO service_role;

ALTER TABLE public.systemdokument ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Alla inloggade kan läsa systemdokument"
  ON public.systemdokument FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Admin kan lägga till systemdokument"
  ON public.systemdokument FOR INSERT
  TO authenticated
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admin kan uppdatera systemdokument"
  ON public.systemdokument FOR UPDATE
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admin kan ta bort systemdokument"
  ON public.systemdokument FOR DELETE
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

CREATE TRIGGER tg_systemdokument_updated_at
  BEFORE UPDATE ON public.systemdokument
  FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();

CREATE UNIQUE INDEX systemdokument_en_aktiv_per_nyckel
  ON public.systemdokument(nyckel) WHERE aktiv = true;

CREATE POLICY "Inloggade kan läsa systemdokument-filer"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (bucket_id = 'systemdokument');

CREATE POLICY "Admin kan ladda upp systemdokument-filer"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'systemdokument' AND public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admin kan uppdatera systemdokument-filer"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (bucket_id = 'systemdokument' AND public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admin kan ta bort systemdokument-filer"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (bucket_id = 'systemdokument' AND public.has_role(auth.uid(), 'admin'));
