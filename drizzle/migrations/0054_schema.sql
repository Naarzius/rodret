-- Sanitized schema-only migration; no organization seed data.
DO $$
DECLARE definition text;
BEGIN
 SELECT pg_get_functiondef('public.tg_handelselogg()'::regprocedure) INTO definition;
 definition := replace(definition,
 ' SELECT namn INTO unit_name FROM public.organisationsenhet WHERE id=unit_id;',
 ' IF unit_id IS NULL AND TG_TABLE_NAME IN (''aktivitet'',''matt'',''mattvarde'',''mal_ansvarig'',''planeringsforslag'') THEN
    SELECT h.enhet_id,h.enhet_namn,h.objekt_namn INTO unit_id,unit_name,parent_name
    FROM public.handelselogg h
    WHERE h.transaktion=txid_current()::text
      AND h.objekt_id=coalesce(r->>''mal_id'',r->>''matt_id'',r->>''session_id'')
      AND h.tabell=CASE WHEN TG_TABLE_NAME=''mattvarde'' THEN ''matt'' WHEN TG_TABLE_NAME=''planeringsforslag'' THEN ''planeringssession'' ELSE ''verksamhetsmal'' END
    ORDER BY h.tid DESC,h.id DESC LIMIT 1;
   END IF;
   IF unit_name IS NULL THEN SELECT namn INTO unit_name FROM public.organisationsenhet WHERE id=unit_id; END IF;');
 EXECUTE definition;
END $$;
