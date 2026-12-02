-- Sanitized schema-only migration; no organization seed data.
DO $$
DECLARE definition text;
BEGIN
 SELECT pg_get_functiondef('public.overfor_planeringssession(uuid)'::regprocedure) INTO definition;
 IF position('public.kan_redigera_mal(auth.uid(), s.enhet_id)' in definition)=0 OR position('enhet_id, affarsplansmal_id' in definition)=0 THEN RAISE EXCEPTION 'Oväntad målöverföring'; END IF;
 definition := replace(definition,'public.kan_redigera_mal(auth.uid(), s.enhet_id)','public.kan_redigera_mal_i(auth.uid(), s.enhet_id, s.delomrade_id)');
 definition := replace(definition,'enhet_id, affarsplansmal_id','enhet_id, delomrade_id, affarsplansmal_id');
 definition := replace(definition,'s.enhet_id,' || chr(10) || '      f.affarsplansmal_id,','s.enhet_id,' || chr(10) || '      s.delomrade_id,' || chr(10) || '      f.affarsplansmal_id,');
 IF position('      s.delomrade_id,' in definition)=0 THEN RAISE EXCEPTION 'Delområdet saknas i målöverföringen'; END IF;
 EXECUTE definition;
 SELECT pg_get_functiondef('public.tg_verksamhetsmal_status_guard()'::regprocedure) INTO definition;
 definition := replace(definition,'IF OLD.skapad_av <> actor AND NOT public.is_granskare(actor) THEN','IF OLD.skapad_av IS DISTINCT FROM actor AND NOT public.is_granskare(actor) AND NOT public.kan_redigera_mal_i(actor, OLD.enhet_id, OLD.delomrade_id) THEN');
 EXECUTE definition;
END;
$$;
