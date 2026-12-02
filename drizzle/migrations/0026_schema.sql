-- Sanitized schema-only migration; no organization seed data.
CREATE TABLE public.hallbarhet_ansvar (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nr integer NOT NULL,
  namn text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.hallbarhet_ansvar_enhet (
  ansvar_id uuid NOT NULL REFERENCES public.hallbarhet_ansvar(id) ON DELETE CASCADE,
  enhet_id uuid NOT NULL REFERENCES public.organisationsenhet(id) ON DELETE CASCADE,
  typ text NOT NULL CHECK (typ IN ('huvud','medaktor')),
  PRIMARY KEY (ansvar_id, enhet_id)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.hallbarhet_ansvar TO authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.hallbarhet_ansvar_enhet TO authenticated;

GRANT ALL ON public.hallbarhet_ansvar TO service_role;

GRANT ALL ON public.hallbarhet_ansvar_enhet TO service_role;

ALTER TABLE public.hallbarhet_ansvar ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.hallbarhet_ansvar_enhet ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Alla inloggade läser" ON public.hallbarhet_ansvar FOR SELECT TO authenticated USING (true);

CREATE POLICY "Hållbarhetsansvariga ändrar" ON public.hallbarhet_ansvar FOR ALL TO authenticated
  USING (public.has_role(auth.uid(),'admin') OR public.ar_hallbarhetsansvarig(auth.uid()))
  WITH CHECK (public.has_role(auth.uid(),'admin') OR public.ar_hallbarhetsansvarig(auth.uid()));

CREATE POLICY "Alla inloggade läser" ON public.hallbarhet_ansvar_enhet FOR SELECT TO authenticated USING (true);

CREATE POLICY "Hållbarhetsansvariga ändrar" ON public.hallbarhet_ansvar_enhet FOR ALL TO authenticated
  USING (public.has_role(auth.uid(),'admin') OR public.ar_hallbarhetsansvarig(auth.uid()))
  WITH CHECK (public.has_role(auth.uid(),'admin') OR public.ar_hallbarhetsansvarig(auth.uid()));
