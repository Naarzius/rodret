-- Sanitized schema-only migration; no organization seed data.
DROP POLICY IF EXISTS pi_insert ON public.planeringsinspel;

CREATE POLICY pi_insert ON public.planeringsinspel
  FOR INSERT TO authenticated
  WITH CHECK (
    user_id IS NULL
    AND EXISTS (
      SELECT 1 FROM public.planeringssession s
      WHERE s.id = planeringsinspel.session_id
        AND public.has_enhet_access(auth.uid(), s.enhet_id)
    )
  );

DROP POLICY IF EXISTS pi_delete ON public.planeringsinspel;

CREATE POLICY pi_delete ON public.planeringsinspel
  FOR DELETE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.planeringssession s
      WHERE s.id = planeringsinspel.session_id
        AND public.has_enhet_access(auth.uid(), s.enhet_id)
    )
  );
