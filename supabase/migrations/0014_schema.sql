-- Sanitized schema-only migration; no organization seed data.
CREATE TYPE public.deadline_typ AS ENUM (
  'budget_t1',
  'budget_t2',
  'budget_t3',
  'budget_bokslut',
  'malinlamning',
  'intern_kontroll',
  'ekonomikommentar'
);

CREATE TABLE public.period_deadline (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  typ public.deadline_typ NOT NULL,
  ar INTEGER NOT NULL,
  deadline DATE NOT NULL,
  etikett TEXT,
  beskrivning TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  skapad_av UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  UNIQUE (typ, ar)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.period_deadline TO authenticated;

GRANT ALL ON public.period_deadline TO service_role;

ALTER TABLE public.period_deadline ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Alla inloggade kan läsa deadlines"
  ON public.period_deadline FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Granskare kan skapa deadlines"
  ON public.period_deadline FOR INSERT
  TO authenticated
  WITH CHECK (public.is_granskare(auth.uid()));

CREATE POLICY "Granskare kan uppdatera deadlines"
  ON public.period_deadline FOR UPDATE
  TO authenticated
  USING (public.is_granskare(auth.uid()))
  WITH CHECK (public.is_granskare(auth.uid()));

CREATE POLICY "Granskare kan ta bort deadlines"
  ON public.period_deadline FOR DELETE
  TO authenticated
  USING (public.is_granskare(auth.uid()));

CREATE TRIGGER trg_period_deadline_updated_at
  BEFORE UPDATE ON public.period_deadline
  FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();

CREATE OR REPLACE FUNCTION public.skapa_deadline_paminnelser()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  d RECORD;
  mottagare RECORD;
  dagar_kvar INTEGER;
  titel_text TEXT;
  meddelande_text TEXT;
  typ_text TEXT;
  etikett_visning TEXT;
BEGIN
  FOR d IN
    SELECT * FROM public.period_deadline
    WHERE deadline >= CURRENT_DATE - INTERVAL '7 days'
      AND deadline <= CURRENT_DATE + INTERVAL '14 days'
  LOOP
    dagar_kvar := (d.deadline - CURRENT_DATE);
    etikett_visning := COALESCE(d.etikett,
      CASE d.typ
        WHEN 'budget_t1' THEN 'Budget T1'
        WHEN 'budget_t2' THEN 'Budget T2'
        WHEN 'budget_t3' THEN 'Budget T3'
        WHEN 'budget_bokslut' THEN 'Budget Bokslut'
        WHEN 'malinlamning' THEN 'Målinlämning'
        WHEN 'intern_kontroll' THEN 'Intern kontroll'
        WHEN 'ekonomikommentar' THEN 'Ekonomikommentarer'
      END
    );

    -- Bara vid specifika tidpunkter: 14, 7, 1, 0, -1 dagar
    IF dagar_kvar NOT IN (14, 7, 1, 0, -1, -3, -7) THEN
      CONTINUE;
    END IF;

    IF dagar_kvar > 1 THEN
      titel_text := etikett_visning || ' – ' || dagar_kvar || ' dagar kvar';
      meddelande_text := 'Deadline ' || to_char(d.deadline, 'YYYY-MM-DD') || '. ' || COALESCE(d.beskrivning, '');
      typ_text := 'deadline_paminnelse';
    ELSIF dagar_kvar = 1 THEN
      titel_text := etikett_visning || ' – 1 dag kvar';
      meddelande_text := 'Deadline i morgon (' || to_char(d.deadline, 'YYYY-MM-DD') || '). ' || COALESCE(d.beskrivning, '');
      typ_text := 'deadline_paminnelse';
    ELSIF dagar_kvar = 0 THEN
      titel_text := etikett_visning || ' – deadline idag';
      meddelande_text := 'Sista dagen att slutföra. ' || COALESCE(d.beskrivning, '');
      typ_text := 'deadline_idag';
    ELSE
      titel_text := etikett_visning || ' – försenad (' || abs(dagar_kvar) || ' dagar)';
      meddelande_text := 'Deadline passerad ' || to_char(d.deadline, 'YYYY-MM-DD') || '. ' || COALESCE(d.beskrivning, '');
      typ_text := 'deadline_forsenad';
    END IF;

    -- Skicka till alla användare som har enhet_behorighet (chefer) + granskare
    FOR mottagare IN
      SELECT DISTINCT user_id FROM public.enhet_behorighet
      UNION
      SELECT user_id FROM public.affarsplan_grupp
      UNION
      SELECT user_id FROM public.user_roles WHERE role = 'admin'
    LOOP
      -- Undvik dubletter samma dag
      IF NOT EXISTS (
        SELECT 1 FROM public.notifikation
        WHERE user_id = mottagare.user_id
          AND typ = typ_text
          AND titel = titel_text
          AND created_at::date = CURRENT_DATE
      ) THEN
        INSERT INTO public.notifikation (user_id, typ, titel, meddelande, last_at)
        VALUES (mottagare.user_id, typ_text, titel_text, meddelande_text, now());
      END IF;
    END LOOP;
  END LOOP;
END;
$$;
