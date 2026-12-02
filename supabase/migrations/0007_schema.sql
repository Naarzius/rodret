-- Sanitized schema-only migration; no organization seed data.
CREATE POLICY "auth read mal-bilagor" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'mal-bilagor');

CREATE POLICY "auth upload mal-bilagor" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'mal-bilagor');

CREATE POLICY "auth delete mal-bilagor own" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'mal-bilagor' AND (owner = auth.uid() OR public.has_role(auth.uid(), 'admin')));

CREATE TABLE public.mal_bilaga (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  mal_id uuid NOT NULL REFERENCES public.verksamhetsmal(id) ON DELETE CASCADE,
  filnamn text NOT NULL,
  storage_path text NOT NULL,
  storlek bigint,
  mime_typ text,
  beskrivning text,
  uppladdad_av uuid,
  uppladdad_av_namn text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX mal_bilaga_mal_idx ON public.mal_bilaga(mal_id, created_at DESC);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.mal_bilaga TO authenticated;

GRANT ALL ON public.mal_bilaga TO service_role;

ALTER TABLE public.mal_bilaga ENABLE ROW LEVEL SECURITY;

CREATE POLICY "read mal_bilaga" ON public.mal_bilaga FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.verksamhetsmal v WHERE v.id = mal_id AND public.has_enhet_access(auth.uid(), v.enhet_id)));

CREATE POLICY "insert mal_bilaga" ON public.mal_bilaga FOR INSERT TO authenticated
  WITH CHECK (uppladdad_av = auth.uid()
    AND EXISTS (SELECT 1 FROM public.verksamhetsmal v WHERE v.id = mal_id AND public.has_enhet_access(auth.uid(), v.enhet_id)));

CREATE POLICY "delete mal_bilaga" ON public.mal_bilaga FOR DELETE TO authenticated
  USING (uppladdad_av = auth.uid() OR public.has_role(auth.uid(), 'admin'));
