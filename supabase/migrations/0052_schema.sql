-- Sanitized schema-only migration; no organization seed data.
CREATE TABLE public.enhet_framtidsbild (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  enhet_id uuid NOT NULL REFERENCES public.organisationsenhet(id) ON DELETE CASCADE,
  ar integer NOT NULL,
  text text,
  uppdaterad_av uuid REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (enhet_id, ar)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.enhet_framtidsbild TO authenticated;

GRANT ALL ON public.enhet_framtidsbild TO service_role;

ALTER TABLE public.enhet_framtidsbild ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Alla inloggade kan lasa framtidsbild"
ON public.enhet_framtidsbild FOR SELECT TO authenticated USING (true);

CREATE POLICY "Behoriga kan skriva framtidsbild"
ON public.enhet_framtidsbild FOR ALL TO authenticated
USING (public.kan_redigera_mal(auth.uid(), enhet_id) OR public.has_role(auth.uid(), 'admin'))
WITH CHECK (public.kan_redigera_mal(auth.uid(), enhet_id) OR public.has_role(auth.uid(), 'admin'));

CREATE TRIGGER set_updated_at_enhet_framtidsbild
BEFORE UPDATE ON public.enhet_framtidsbild
FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();
