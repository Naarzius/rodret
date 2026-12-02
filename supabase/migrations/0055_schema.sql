-- Sanitized schema-only migration; no organization seed data.
CREATE TABLE public.planeringsinspel (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  session_id uuid NOT NULL REFERENCES public.planeringssession(id) ON DELETE CASCADE,
  typ text NOT NULL CHECK (typ IN ('nulage', 'onskat')),
  text text NOT NULL,
  pastaende_nyckel text,
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.planeringsinspel TO authenticated;

GRANT ALL ON public.planeringsinspel TO service_role;

ALTER TABLE public.planeringsinspel ENABLE ROW LEVEL SECURITY;

CREATE POLICY pi_read ON public.planeringsinspel
  FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.planeringssession s
    WHERE s.id = planeringsinspel.session_id
      AND public.has_enhet_access(auth.uid(), s.enhet_id)
  ));

CREATE POLICY pi_insert ON public.planeringsinspel
  FOR INSERT TO authenticated
  WITH CHECK (
    user_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.planeringssession s
      WHERE s.id = planeringsinspel.session_id
        AND public.has_enhet_access(auth.uid(), s.enhet_id)
    )
  );

CREATE POLICY pi_delete ON public.planeringsinspel
  FOR DELETE TO authenticated
  USING (
    user_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.planeringssession s
      WHERE s.id = planeringsinspel.session_id
        AND public.kan_redigera_mal(auth.uid(), s.enhet_id)
    )
  );

CREATE INDEX idx_planeringsinspel_session ON public.planeringsinspel(session_id, typ);

CREATE UNIQUE INDEX uq_planeringsinspel_pastaende
  ON public.planeringsinspel(session_id, typ, pastaende_nyckel, user_id)
  WHERE pastaende_nyckel IS NOT NULL;
