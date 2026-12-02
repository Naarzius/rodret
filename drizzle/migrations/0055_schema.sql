-- Sanitized schema-only migration; no organization seed data.
GRANT UPDATE (text) ON public.planeringsinspel TO authenticated;

CREATE POLICY pi_update ON public.planeringsinspel FOR UPDATE TO authenticated
USING (EXISTS (SELECT 1 FROM public.planeringssession s WHERE s.id = planeringsinspel.session_id AND public.has_enhet_access(auth.uid(), s.enhet_id)))
WITH CHECK (EXISTS (SELECT 1 FROM public.planeringssession s WHERE s.id = planeringsinspel.session_id AND public.has_enhet_access(auth.uid(), s.enhet_id)));
