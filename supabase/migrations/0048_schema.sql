-- Sanitized schema-only migration; no organization seed data.
CREATE TABLE public.planeringsdeltagare (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  session_id uuid NOT NULL REFERENCES public.planeringssession(id) ON DELETE CASCADE,
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  namn text NOT NULL,
  roll text,
  narvarande boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX planeringsdeltagare_session_user_uniq
  ON public.planeringsdeltagare (session_id, user_id)
  WHERE user_id IS NOT NULL;

CREATE INDEX planeringsdeltagare_session_idx ON public.planeringsdeltagare (session_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.planeringsdeltagare TO authenticated;

GRANT ALL ON public.planeringsdeltagare TO service_role;

ALTER TABLE public.planeringsdeltagare ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Deltagare kan läsas av den som ser sessionen"
  ON public.planeringsdeltagare FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.planeringssession s
    WHERE s.id = planeringsdeltagare.session_id
      AND public.has_enhet_access(auth.uid(), s.enhet_id)
  ));

CREATE POLICY "Deltagare kan läggas till av den som ser sessionen"
  ON public.planeringsdeltagare FOR INSERT TO authenticated
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.planeringssession s
    WHERE s.id = planeringsdeltagare.session_id
      AND public.has_enhet_access(auth.uid(), s.enhet_id)
  ));

CREATE POLICY "Deltagare kan ändras av målredigerare eller en själv"
  ON public.planeringsdeltagare FOR UPDATE TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.planeringssession s
    WHERE s.id = planeringsdeltagare.session_id
      AND (public.kan_redigera_mal(auth.uid(), s.enhet_id) OR planeringsdeltagare.user_id = auth.uid())
  ))
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.planeringssession s
    WHERE s.id = planeringsdeltagare.session_id
      AND (public.kan_redigera_mal(auth.uid(), s.enhet_id) OR planeringsdeltagare.user_id = auth.uid())
  ));

CREATE POLICY "Deltagare kan tas bort av målredigerare eller en själv"
  ON public.planeringsdeltagare FOR DELETE TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.planeringssession s
    WHERE s.id = planeringsdeltagare.session_id
      AND (public.kan_redigera_mal(auth.uid(), s.enhet_id) OR planeringsdeltagare.user_id = auth.uid())
  ));

ALTER TABLE public.planeringstolkning
  ADD COLUMN paverkan text CHECK (paverkan IN ('mycket','nagot','inte_alls'));

ALTER TABLE public.planeringsforslag
  ADD COLUMN kvalitet_tillstand boolean NOT NULL DEFAULT false,
  ADD COLUMN kvalitet_matbart boolean NOT NULL DEFAULT false,
  ADD COLUMN kvalitet_paverkbart boolean NOT NULL DEFAULT false,
  ADD COLUMN kvalitet_kopplat boolean NOT NULL DEFAULT false;
