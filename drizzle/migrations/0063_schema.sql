-- Sanitized schema-only migration; no organization seed data.
DO $migration$
DECLARE definition text;
BEGIN
 SELECT pg_get_functiondef('public.overfor_planeringssession(uuid)'::regprocedure) INTO definition;
 IF position('INSERT INTO public.aktivitet (mal_id, titel, beskrivning, ansvarig, deadline, status)' IN definition)=0 THEN
  RAISE EXCEPTION 'Unexpected workshop transfer definition';
 END IF;
 definition := replace(definition,
 'INSERT INTO public.aktivitet (mal_id, titel, beskrivning, ansvarig, deadline, status)',
 'INSERT INTO public.aktivitet (mal_id, titel, beskrivning, ansvarig, deadline, status, ansvarig_user_id)');
 definition := replace(definition,
 'NULLIF(a->>''deadline'', '''')::date, ''ej_pabörjad'');',
 'NULLIF(a->>''deadline'', '''')::date, ''ej_pabörjad'', NULLIF(a->>''ansvarig_user_id'', '''')::uuid);');
 EXECUTE definition;
END $migration$;
