-- Sanitized schema-only migration; no organization seed data.
ALTER TABLE public.matt ADD COLUMN IF NOT EXISTS ansvarig_user_id uuid REFERENCES auth.users(id);

CREATE OR REPLACE FUNCTION public.matt_perioder(_frekvens text)
RETURNS period_typ[]
LANGUAGE sql
IMMUTABLE
SET search_path = public
AS $$
  SELECT CASE _frekvens
    WHEN 'ar' THEN ARRAY['Bokslut']::period_typ[]
    WHEN 'halvar' THEN ARRAY['T2','Bokslut']::period_typ[]
    ELSE ARRAY['T1','T2','T3','Bokslut']::period_typ[]
  END
$$;

CREATE OR REPLACE FUNCTION public.skapa_nyckeltal_paminnelser()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  d RECORD;
  m RECORD;
  p period_typ;
  dagar_kvar INTEGER;
  titel_text TEXT;
BEGIN
  FOR d IN
    SELECT * FROM public.period_deadline
    WHERE deadline >= CURRENT_DATE - INTERVAL '7 days'
      AND deadline <= CURRENT_DATE + INTERVAL '14 days'
      AND typ IN ('prognos_t1','prognos_t2','prognos_t3','bokslut')
  LOOP
    dagar_kvar := (d.deadline - CURRENT_DATE);
    IF dagar_kvar NOT IN (7, 1, 0, -3) THEN
      CONTINUE;
    END IF;
    p := CASE d.typ
      WHEN 'prognos_t1' THEN 'T1'
      WHEN 'prognos_t2' THEN 'T2'
      WHEN 'prognos_t3' THEN 'T3'
      ELSE 'Bokslut'
    END::period_typ;

    FOR m IN
      SELECT mt.id, mt.namn, mt.ansvarig_user_id, mt.mal_id, vm.titel AS mal_titel
      FROM public.matt mt
      JOIN public.verksamhetsmal vm ON vm.id = mt.mal_id
      WHERE mt.ansvarig_user_id IS NOT NULL
        AND vm.ar = d.ar
        AND p = ANY (public.matt_perioder(mt.frekvens))
        AND NOT EXISTS (
          SELECT 1 FROM public.mattvarde mv
          WHERE mv.matt_id = mt.id AND mv.ar = d.ar AND mv.period = p AND mv.varde IS NOT NULL
        )
    LOOP
      titel_text := 'Dags att rapportera ' || m.namn || ' (' || p || ')';
      IF NOT EXISTS (
        SELECT 1 FROM public.notifikation
        WHERE user_id = m.ansvarig_user_id
          AND typ = 'nyckeltal_paminnelse'
          AND titel = titel_text
          AND created_at::date = CURRENT_DATE
      ) THEN
        INSERT INTO public.notifikation (user_id, typ, titel, meddelande, mal_id, last_at)
        VALUES (
          m.ansvarig_user_id,
          'nyckeltal_paminnelse',
          titel_text,
          'Målet "' || m.mal_titel || '". Deadline ' || to_char(d.deadline, 'YYYY-MM-DD') || '.',
          m.mal_id,
          now()
        );
      END IF;
    END LOOP;
  END LOOP;
END;
$$;
