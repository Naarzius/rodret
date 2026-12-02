-- Sanitized schema-only migration; no organization seed data.
CREATE TABLE public.rapport_arkiv (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ar integer NOT NULL,
  period text NOT NULL,
  enhet_id uuid REFERENCES public.organisationsenhet(id) ON DELETE SET NULL,
  enhet_label text NOT NULL,
  titel text NOT NULL,
  format text NOT NULL CHECK (format IN ('word','excel','pdf')),
  file_path text NOT NULL,
  file_size bigint,
  skapad_av uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  skapad_av_namn text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX rapport_arkiv_ar_period_idx ON public.rapport_arkiv(ar DESC, period);

GRANT SELECT, INSERT, DELETE ON public.rapport_arkiv TO authenticated;

GRANT ALL ON public.rapport_arkiv TO service_role;

ALTER TABLE public.rapport_arkiv ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Inloggade kan se arkivet"
  ON public.rapport_arkiv FOR SELECT TO authenticated
  USING (true);

CREATE POLICY "Inloggade kan spara i arkivet"
  ON public.rapport_arkiv FOR INSERT TO authenticated
  WITH CHECK (skapad_av = auth.uid());

CREATE POLICY "Skapare eller admin kan radera"
  ON public.rapport_arkiv FOR DELETE TO authenticated
  USING (skapad_av = auth.uid() OR public.has_role(auth.uid(), 'admin'));
