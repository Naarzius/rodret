-- Sanitized schema-only migration; no organization seed data.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_type WHERE typnamespace = 'public'::regnamespace AND typname = 'deadline_typ') THEN
    ALTER TYPE public.deadline_typ RENAME TO deadline_typ_old;
  END IF;
END $$;

CREATE TYPE public.deadline_typ AS ENUM (
  'budget',
  'prognos_t1',
  'prognos_t2',
  'prognos_t3',
  'bokslut',
  'intern_kontroll'
);

ALTER TABLE public.period_deadline
  ALTER COLUMN typ TYPE public.deadline_typ
  USING (
    CASE typ::text
      WHEN 'budget_t1' THEN 'prognos_t1'
      WHEN 'budget_t2' THEN 'prognos_t2'
      WHEN 'budget_t3' THEN 'prognos_t3'
      WHEN 'budget_bokslut' THEN 'bokslut'
      WHEN 'malinlamning' THEN 'budget'
      WHEN 'ekonomikommentar' THEN 'prognos_t1'
      WHEN 'intern_kontroll' THEN 'intern_kontroll'
      ELSE 'budget'
    END
  )::public.deadline_typ;

DROP TYPE IF EXISTS public.deadline_typ_old;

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
        WHEN 'budget' THEN 'Budget'
        WHEN 'prognos_t1' THEN 'Prognos T1'
        WHEN 'prognos_t2' THEN 'Prognos T2'
        WHEN 'prognos_t3' THEN 'Prognos T3'
        WHEN 'bokslut' THEN 'Bokslut'
        WHEN 'intern_kontroll' THEN 'Internkontroll'
      END
    );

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

    FOR mottagare IN
      SELECT DISTINCT user_id FROM public.enhet_behorighet
      UNION
      SELECT user_id FROM public.affarsplan_grupp
      UNION
      SELECT user_id FROM public.user_roles WHERE role = 'admin'
    LOOP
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
