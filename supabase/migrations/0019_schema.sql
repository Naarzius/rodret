-- Sanitized schema-only migration; no organization seed data.
CREATE TYPE public.internkontrollplan_status AS ENUM ('utkast', 'beslutad', 'aktiv', 'avslutad');

CREATE TYPE public.risk_status AS ENUM ('identifierad', 'varderad', 'plan', 'aktiv', 'avslutad');

CREATE TYPE public.kontrollmoment_frekvens AS ENUM ('lopande', 'manadsvis', 'kvartalsvis', 'halvar', 'arsvis', 'engang');

CREATE TYPE public.kontrollmoment_status AS ENUM ('aktiv', 'pausad', 'avslutad');

CREATE TYPE public.risk_atgard_status AS ENUM ('planerad', 'pagaende', 'klar', 'avbruten');

CREATE TABLE public.internkontrollplan (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  enhet_id UUID NOT NULL REFERENCES public.organisationsenhet(id) ON DELETE CASCADE,
  ar INTEGER NOT NULL,
  titel TEXT NOT NULL DEFAULT 'Internkontrollplan',
  beskrivning TEXT,
  status public.internkontrollplan_status NOT NULL DEFAULT 'utkast',
  beslutad_at TIMESTAMPTZ,
  beslutad_av UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  beslutskommentar TEXT,
  skapad_av UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(enhet_id, ar)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.internkontrollplan TO authenticated;

GRANT ALL ON public.internkontrollplan TO service_role;

ALTER TABLE public.internkontrollplan ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Se plan om enhets-access eller granskare"
  ON public.internkontrollplan FOR SELECT TO authenticated
  USING (public.has_enhet_access(auth.uid(), enhet_id) OR public.is_granskare(auth.uid()));

CREATE POLICY "Skapa plan om enhets-access"
  ON public.internkontrollplan FOR INSERT TO authenticated
  WITH CHECK (public.has_enhet_access(auth.uid(), enhet_id));

CREATE POLICY "Uppdatera plan om enhets-access eller granskare"
  ON public.internkontrollplan FOR UPDATE TO authenticated
  USING (public.has_enhet_access(auth.uid(), enhet_id) OR public.is_granskare(auth.uid()))
  WITH CHECK (public.has_enhet_access(auth.uid(), enhet_id) OR public.is_granskare(auth.uid()));

CREATE POLICY "Radera plan om enhets-access"
  ON public.internkontrollplan FOR DELETE TO authenticated
  USING (public.has_enhet_access(auth.uid(), enhet_id));

CREATE TRIGGER trg_internkontrollplan_updated_at
  BEFORE UPDATE ON public.internkontrollplan
  FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();

CREATE INDEX idx_internkontrollplan_enhet_ar ON public.internkontrollplan(enhet_id, ar);

CREATE TABLE public.risk (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  plan_id UUID NOT NULL REFERENCES public.internkontrollplan(id) ON DELETE CASCADE,
  riskomrade TEXT,
  delomrade TEXT,
  titel TEXT NOT NULL,
  beskrivning TEXT,
  orsak TEXT,
  konsekvens_beskrivning TEXT,
  sannolikhet SMALLINT CHECK (sannolikhet BETWEEN 1 AND 4),
  konsekvens SMALLINT CHECK (konsekvens BETWEEN 1 AND 4),
  agare UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  mal_id UUID REFERENCES public.verksamhetsmal(id) ON DELETE SET NULL,
  status public.risk_status NOT NULL DEFAULT 'identifierad',
  skapad_av UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.risk TO authenticated;

GRANT ALL ON public.risk TO service_role;

ALTER TABLE public.risk ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Se risk om access till plan"
  ON public.risk FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.internkontrollplan p
    WHERE p.id = risk.plan_id
      AND (public.has_enhet_access(auth.uid(), p.enhet_id) OR public.is_granskare(auth.uid()))
  ));

CREATE POLICY "Skapa risk om enhets-access på planen"
  ON public.risk FOR INSERT TO authenticated
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.internkontrollplan p
    WHERE p.id = risk.plan_id AND public.has_enhet_access(auth.uid(), p.enhet_id)
  ));

CREATE POLICY "Uppdatera risk om enhets-access på planen"
  ON public.risk FOR UPDATE TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.internkontrollplan p
    WHERE p.id = risk.plan_id AND public.has_enhet_access(auth.uid(), p.enhet_id)
  ))
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.internkontrollplan p
    WHERE p.id = risk.plan_id AND public.has_enhet_access(auth.uid(), p.enhet_id)
  ));

CREATE POLICY "Radera risk om enhets-access på planen"
  ON public.risk FOR DELETE TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.internkontrollplan p
    WHERE p.id = risk.plan_id AND public.has_enhet_access(auth.uid(), p.enhet_id)
  ));

CREATE TRIGGER trg_risk_updated_at
  BEFORE UPDATE ON public.risk
  FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();

CREATE INDEX idx_risk_plan ON public.risk(plan_id);

CREATE INDEX idx_risk_mal ON public.risk(mal_id);

CREATE TABLE public.kontrollmoment (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  risk_id UUID NOT NULL REFERENCES public.risk(id) ON DELETE CASCADE,
  namn TEXT NOT NULL,
  beskrivning TEXT,
  ansvarig UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  frekvens public.kontrollmoment_frekvens NOT NULL DEFAULT 'lopande',
  nasta_deadline DATE,
  status public.kontrollmoment_status NOT NULL DEFAULT 'aktiv',
  skapad_av UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.kontrollmoment TO authenticated;

GRANT ALL ON public.kontrollmoment TO service_role;

ALTER TABLE public.kontrollmoment ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Se kontrollmoment om access till risk"
  ON public.kontrollmoment FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.risk r
    JOIN public.internkontrollplan p ON p.id = r.plan_id
    WHERE r.id = kontrollmoment.risk_id
      AND (public.has_enhet_access(auth.uid(), p.enhet_id) OR public.is_granskare(auth.uid()))
  ));

CREATE POLICY "Skapa kontrollmoment om enhets-access"
  ON public.kontrollmoment FOR INSERT TO authenticated
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.risk r
    JOIN public.internkontrollplan p ON p.id = r.plan_id
    WHERE r.id = kontrollmoment.risk_id AND public.has_enhet_access(auth.uid(), p.enhet_id)
  ));

CREATE POLICY "Uppdatera kontrollmoment om enhets-access"
  ON public.kontrollmoment FOR UPDATE TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.risk r
    JOIN public.internkontrollplan p ON p.id = r.plan_id
    WHERE r.id = kontrollmoment.risk_id AND public.has_enhet_access(auth.uid(), p.enhet_id)
  ))
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.risk r
    JOIN public.internkontrollplan p ON p.id = r.plan_id
    WHERE r.id = kontrollmoment.risk_id AND public.has_enhet_access(auth.uid(), p.enhet_id)
  ));

CREATE POLICY "Radera kontrollmoment om enhets-access"
  ON public.kontrollmoment FOR DELETE TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.risk r
    JOIN public.internkontrollplan p ON p.id = r.plan_id
    WHERE r.id = kontrollmoment.risk_id AND public.has_enhet_access(auth.uid(), p.enhet_id)
  ));

CREATE TRIGGER trg_kontrollmoment_updated_at
  BEFORE UPDATE ON public.kontrollmoment
  FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();

CREATE INDEX idx_kontrollmoment_risk ON public.kontrollmoment(risk_id);

CREATE TABLE public.kontrollutforande (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  kontrollmoment_id UUID NOT NULL REFERENCES public.kontrollmoment(id) ON DELETE CASCADE,
  utford_datum DATE NOT NULL DEFAULT CURRENT_DATE,
  utford_av UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  kommentar TEXT,
  avvikelse BOOLEAN NOT NULL DEFAULT false,
  avvikelsebeskrivning TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.kontrollutforande TO authenticated;

GRANT ALL ON public.kontrollutforande TO service_role;

ALTER TABLE public.kontrollutforande ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Se utforande om access"
  ON public.kontrollutforande FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.kontrollmoment k
    JOIN public.risk r ON r.id = k.risk_id
    JOIN public.internkontrollplan p ON p.id = r.plan_id
    WHERE k.id = kontrollutforande.kontrollmoment_id
      AND (public.has_enhet_access(auth.uid(), p.enhet_id) OR public.is_granskare(auth.uid()))
  ));

CREATE POLICY "Skapa utforande om enhets-access"
  ON public.kontrollutforande FOR INSERT TO authenticated
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.kontrollmoment k
    JOIN public.risk r ON r.id = k.risk_id
    JOIN public.internkontrollplan p ON p.id = r.plan_id
    WHERE k.id = kontrollutforande.kontrollmoment_id AND public.has_enhet_access(auth.uid(), p.enhet_id)
  ));

CREATE POLICY "Uppdatera utforande om enhets-access"
  ON public.kontrollutforande FOR UPDATE TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.kontrollmoment k
    JOIN public.risk r ON r.id = k.risk_id
    JOIN public.internkontrollplan p ON p.id = r.plan_id
    WHERE k.id = kontrollutforande.kontrollmoment_id AND public.has_enhet_access(auth.uid(), p.enhet_id)
  ))
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.kontrollmoment k
    JOIN public.risk r ON r.id = k.risk_id
    JOIN public.internkontrollplan p ON p.id = r.plan_id
    WHERE k.id = kontrollutforande.kontrollmoment_id AND public.has_enhet_access(auth.uid(), p.enhet_id)
  ));

CREATE POLICY "Radera utforande om enhets-access"
  ON public.kontrollutforande FOR DELETE TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.kontrollmoment k
    JOIN public.risk r ON r.id = k.risk_id
    JOIN public.internkontrollplan p ON p.id = r.plan_id
    WHERE k.id = kontrollutforande.kontrollmoment_id AND public.has_enhet_access(auth.uid(), p.enhet_id)
  ));

CREATE TRIGGER trg_kontrollutforande_updated_at
  BEFORE UPDATE ON public.kontrollutforande
  FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();

CREATE INDEX idx_kontrollutforande_moment ON public.kontrollutforande(kontrollmoment_id);

CREATE TABLE public.risk_atgard (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  risk_id UUID NOT NULL REFERENCES public.risk(id) ON DELETE CASCADE,
  namn TEXT NOT NULL,
  beskrivning TEXT,
  ansvarig UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  deadline DATE,
  status public.risk_atgard_status NOT NULL DEFAULT 'planerad',
  klar_at TIMESTAMPTZ,
  klar_kommentar TEXT,
  skapad_av UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.risk_atgard TO authenticated;

GRANT ALL ON public.risk_atgard TO service_role;

ALTER TABLE public.risk_atgard ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Se atgard om access till risk"
  ON public.risk_atgard FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.risk r
    JOIN public.internkontrollplan p ON p.id = r.plan_id
    WHERE r.id = risk_atgard.risk_id
      AND (public.has_enhet_access(auth.uid(), p.enhet_id) OR public.is_granskare(auth.uid()))
  ));

CREATE POLICY "Skapa atgard om enhets-access"
  ON public.risk_atgard FOR INSERT TO authenticated
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.risk r
    JOIN public.internkontrollplan p ON p.id = r.plan_id
    WHERE r.id = risk_atgard.risk_id AND public.has_enhet_access(auth.uid(), p.enhet_id)
  ));

CREATE POLICY "Uppdatera atgard om enhets-access"
  ON public.risk_atgard FOR UPDATE TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.risk r
    JOIN public.internkontrollplan p ON p.id = r.plan_id
    WHERE r.id = risk_atgard.risk_id AND public.has_enhet_access(auth.uid(), p.enhet_id)
  ))
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.risk r
    JOIN public.internkontrollplan p ON p.id = r.plan_id
    WHERE r.id = risk_atgard.risk_id AND public.has_enhet_access(auth.uid(), p.enhet_id)
  ));

CREATE POLICY "Radera atgard om enhets-access"
  ON public.risk_atgard FOR DELETE TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.risk r
    JOIN public.internkontrollplan p ON p.id = r.plan_id
    WHERE r.id = risk_atgard.risk_id AND public.has_enhet_access(auth.uid(), p.enhet_id)
  ));

CREATE TRIGGER trg_risk_atgard_updated_at
  BEFORE UPDATE ON public.risk_atgard
  FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();

CREATE INDEX idx_risk_atgard_risk ON public.risk_atgard(risk_id);
