-- Sanitized schema-only migration; no organization seed data.
CREATE OR REPLACE FUNCTION public.paminn_enhetsinlamning(_enhet uuid,_period text,_ar integer) RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$ DECLARE antal integer; enhet text; actor text; BEGIN
 IF auth.uid() IS NULL OR NOT (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'controller') OR EXISTS(SELECT 1 FROM public.affarsplan_grupp WHERE user_id=auth.uid()) OR public.ar_enhetschef(auth.uid(),_enhet)) THEN RAISE EXCEPTION 'Behörighet saknas'; END IF;
 IF _period NOT IN('T1','T2','T3','Bokslut') OR _ar<2027 THEN RAISE EXCEPTION 'Ogiltig period'; END IF;
 SELECT namn INTO enhet FROM public.organisationsenhet WHERE id=_enhet; IF enhet IS NULL THEN RAISE EXCEPTION 'Enheten saknas'; END IF;
 SELECT namn INTO actor FROM public.profiles WHERE id=auth.uid();
 INSERT INTO public.notifikation(user_id,typ,titel,meddelande,lank,handelse_nyckel) SELECT DISTINCT user_id,'paminnelse_inlamning','Påminnelse: '||_period||' '||_ar||' — '||enhet,coalesce(actor,'Någon')||' påminner om att '||enhet||' behöver kommentera målen och ekonomin för '||_period||' '||_ar||' och skicka in.','/uppfoljningar','inlamning:'||_enhet||':'||_period||':'||_ar||':'||(now() AT TIME ZONE 'Europe/Stockholm')::date FROM public.enhet_behorighet WHERE enhet_id=_enhet AND roll IN('enhetschef','vice_chef') ON CONFLICT DO NOTHING;
 GET DIAGNOSTICS antal=ROW_COUNT; RETURN antal; END $$;

REVOKE ALL ON FUNCTION public.paminn_enhetsinlamning(uuid,text,integer) FROM PUBLIC,anon;

GRANT EXECUTE ON FUNCTION public.paminn_enhetsinlamning(uuid,text,integer) TO authenticated;

DO $$ DECLARE u record; BEGIN
 IF public.notis_leveransval('mal_inskickad','direkt','')<>'daglig' THEN RAISE EXCEPTION 'Goal review must be daily'; END IF;
 IF public.notis_leveransval('risk_att_granska','standard','')<>'daglig' THEN RAISE EXCEPTION 'Risk review must be daily'; END IF;
 IF public.notis_leveransval('aktivitet_tilldelad','standard','')<>'direkt' THEN RAISE EXCEPTION 'Assignment must be direct'; END IF;
 IF public.notis_leveransval('mal_avvisad','standard','')<>'direkt' THEN RAISE EXCEPTION 'Goal feedback must be direct'; END IF;
 IF public.notis_leveransval('risk_ikp_beslut','standard','')<>'direkt' THEN RAISE EXCEPTION 'Risk decision must be direct'; END IF;
 IF public.notis_leveransval('aktivitet_andrad','standard','')<>'rodret' THEN RAISE EXCEPTION 'Ordinary edits must not mail by default'; END IF;
 IF public.notis_leveransval('mal_inskickad','rodret','')<>'rodret' THEN RAISE EXCEPTION 'Opt out must win'; END IF;
 FOR u IN SELECT id FROM public.profiles LOOP
 IF public.notis_mottagare_giltig(u.id,'mal_inskickad') IS DISTINCT FROM EXISTS(SELECT 1 FROM public.affarsplan_grupp WHERE user_id=u.id) THEN RAISE EXCEPTION 'Only strategy receives goals'; END IF;
 IF public.notis_mottagare_giltig(u.id,'risk_att_granska') IS DISTINCT FROM public.has_role(u.id,'internkontroll_ansvarig') THEN RAISE EXCEPTION 'Only IK lead receives review risks'; END IF;
 END LOOP; END $$;
