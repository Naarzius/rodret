-- Sanitized schema-only migration; no organization seed data.
CREATE TABLE public.notis_personligt_val(user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,mejlval text NOT NULL DEFAULT 'standard' CHECK(mejlval IN('standard','direkt','daglig','rodret')));

GRANT SELECT,INSERT,UPDATE,DELETE ON public.notis_personligt_val TO authenticated;

GRANT ALL ON public.notis_personligt_val TO service_role;

ALTER TABLE public.notis_personligt_val ENABLE ROW LEVEL SECURITY;

CREATE POLICY egna_notisval ON public.notis_personligt_val FOR ALL TO authenticated USING(user_id=auth.uid()) WITH CHECK(user_id=auth.uid());

ALTER TABLE public.notis_mejl_ko ADD COLUMN hanterad boolean NOT NULL DEFAULT false,ADD COLUMN leverans text NOT NULL DEFAULT 'direkt' CHECK(leverans IN('direkt','daglig')),ADD COLUMN sammanfattning_id uuid,ADD COLUMN sammanfattningsdag date,ADD COLUMN innehall jsonb;

CREATE UNIQUE INDEX notis_en_sammanfattning_per_dag ON public.notis_mejl_ko(user_id,sammanfattningsdag) WHERE typ='daglig_sammanfattning';

CREATE OR REPLACE FUNCTION public.notis_mottagare_giltig(_u uuid,_typ text) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public,pg_temp AS $$ SELECT CASE WHEN _typ IN('mal_inskickad','chef_svar') THEN EXISTS(SELECT 1 FROM public.affarsplan_grupp WHERE user_id=_u) WHEN _typ='risk_att_granska' THEN public.has_role(_u,'internkontroll_ansvarig') ELSE true END $$;

CREATE OR REPLACE FUNCTION public.notis_leveransval(_typ text,_val text,_titel text DEFAULT '') RETURNS text LANGUAGE sql IMMUTABLE SET search_path=public,pg_temp AS $$ SELECT CASE WHEN _val='rodret' THEN 'rodret' WHEN _typ IN('mal_inskickad','chef_svar','risk_att_granska') OR _val='daglig' THEN 'daglig' WHEN _val='direkt' THEN 'direkt' WHEN _typ IN('aktivitet_tilldelad','uppgift_tilldelad','mal_ansvarig','mal_godkand','mal_avvisad','risk_ikp_beslut','personlig_deadline','nyckeltal_paminnelse','deadline_paminnelse','paminnelse_inlamning') OR (_typ IN('risk_andrad','kontrollmoment_andrad','matt_andrad','do_kort_andrad') AND _titel='Du har fått ett ansvar') THEN 'direkt' ELSE 'rodret' END $$;

CREATE OR REPLACE FUNCTION public.tg_notis_ansvar_guard() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$ BEGIN IF NOT public.notis_mottagare_giltig(NEW.user_id,NEW.typ) THEN RETURN NULL; END IF; RETURN NEW; END $$;

CREATE TRIGGER notis_ansvar_guard BEFORE INSERT ON public.notifikation FOR EACH ROW EXECUTE FUNCTION public.tg_notis_ansvar_guard();

DO $$ DECLARE def text; BEGIN SELECT pg_get_functiondef(oid) INTO def FROM pg_proc WHERE oid='public.tg_verksamhetsmal_audit()'::regprocedure; def:=replace(def,E'SELECT user_id FROM public.user_roles WHERE role = ''admin''\n        UNION\n        SELECT user_id FROM public.affarsplan_grupp','SELECT user_id FROM public.affarsplan_grupp WHERE user_id IS DISTINCT FROM actor'); IF def LIKE '%SELECT user_id FROM public.user_roles WHERE role = ''admin''%' THEN RAISE EXCEPTION 'Goal notification definition did not match'; END IF; EXECUTE def; END $$;

CREATE OR REPLACE FUNCTION public.tg_notis_mejl_ko() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$ DECLARE val text; mode text; due timestamptz; BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.notis_mejl_installning WHERE aktiv) THEN RETURN NEW; END IF;
 SELECT mejlval INTO val FROM public.notis_personligt_val WHERE user_id=NEW.user_id;
 mode:=public.notis_leveransval(NEW.typ,coalesce(val,'standard'),NEW.titel); IF mode='rodret' THEN RETURN NEW; END IF;
 due:=CASE WHEN mode='daglig' THEN (((now() AT TIME ZONE 'Europe/Stockholm')::date+1)+time '08:00') AT TIME ZONE 'Europe/Stockholm' ELSE now() END;
 INSERT INTO public.notis_mejl_ko(notis_id,user_id,titel,meddelande,typ,mal_id,lank,leverans,nasta_forsok) VALUES(NEW.id,NEW.user_id,NEW.titel,NEW.meddelande,NEW.typ,NEW.mal_id,NEW.lank,mode,due) ON CONFLICT(notis_id) DO NOTHING;
 BEGIN PERFORM public.notis_mejl_vack(); EXCEPTION WHEN OTHERS THEN NULL; END;
 BEGIN PERFORM public.notis_mejl_retry_schema(); EXCEPTION WHEN OTHERS THEN NULL; END; RETURN NEW; END $$;

CREATE OR REPLACE FUNCTION public.tg_risk_granskningsnotis() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$ DECLARE enhet text; BEGIN
 SELECT o.namn INTO enhet FROM public.internkontrollplan p JOIN public.organisationsenhet o ON o.id=p.enhet_id WHERE p.id=NEW.plan_id;
 INSERT INTO public.notifikation(user_id,typ,titel,meddelande,lank,handelse_nyckel) SELECT DISTINCT user_id,'risk_att_granska','Ny risk att granska',coalesce(enhet,'Enhet')||' — '||NEW.titel,'/intern-kontroll/beredning','risk_granska:'||NEW.id FROM public.user_roles WHERE role='internkontroll_ansvarig' AND user_id IS DISTINCT FROM auth.uid() ON CONFLICT DO NOTHING; RETURN NEW; END $$;

CREATE TRIGGER risk_granskningsnotis AFTER INSERT ON public.risk FOR EACH ROW EXECUTE FUNCTION public.tg_risk_granskningsnotis();

CREATE OR REPLACE FUNCTION public.notis_mejl_claim() RETURNS SETOF public.notis_mejl_ko LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$ DECLARE r record; sid uuid; dag date:=(now() AT TIME ZONE 'Europe/Stockholm')::date; BEGIN
 PERFORM pg_advisory_xact_lock(hashtext('rodret_notis_digest')); IF NOT EXISTS(SELECT 1 FROM public.notis_mejl_installning WHERE aktiv) THEN RETURN; END IF;
 UPDATE public.notis_mejl_ko q SET hanterad=true,felkod='ej_aktuell' WHERE NOT hanterad AND status='vantar' AND typ<>'daglig_sammanfattning' AND sammanfattning_id IS NULL AND (NOT public.notis_mottagare_giltig(q.user_id,q.typ) OR NOT EXISTS(SELECT 1 FROM public.notifikation n WHERE n.id=q.notis_id) OR public.notis_leveransval(q.typ,coalesce((SELECT mejlval FROM public.notis_personligt_val WHERE user_id=q.user_id),'standard'),q.titel)='rodret');
 UPDATE public.notis_mejl_ko q SET hanterad=true,felkod='mejl_pausat' WHERE NOT hanterad AND typ='daglig_sammanfattning' AND status='vantar' AND EXISTS(SELECT 1 FROM public.notis_personligt_val WHERE user_id=q.user_id AND mejlval='rodret');
 UPDATE public.notis_mejl_ko q SET leverans=public.notis_leveransval(q.typ,coalesce((SELECT mejlval FROM public.notis_personligt_val WHERE user_id=q.user_id),'standard'),q.titel),nasta_forsok=CASE WHEN leverans='direkt' AND public.notis_leveransval(q.typ,coalesce((SELECT mejlval FROM public.notis_personligt_val WHERE user_id=q.user_id),'standard'),q.titel)='daglig' THEN ((dag+1)+time '08:00') AT TIME ZONE 'Europe/Stockholm' ELSE nasta_forsok END WHERE NOT hanterad AND status='vantar' AND sammanfattning_id IS NULL AND typ<>'daglig_sammanfattning';
 FOR r IN SELECT DISTINCT user_id FROM public.notis_mejl_ko WHERE NOT hanterad AND status='vantar' AND leverans='daglig' AND sammanfattning_id IS NULL AND nasta_forsok<=now() LOOP
 IF EXISTS(SELECT 1 FROM public.notis_mejl_ko WHERE user_id=r.user_id AND sammanfattningsdag=dag AND typ='daglig_sammanfattning') THEN UPDATE public.notis_mejl_ko SET nasta_forsok=((dag+1)+time '08:00') AT TIME ZONE 'Europe/Stockholm' WHERE user_id=r.user_id AND NOT hanterad AND status='vantar' AND leverans='daglig' AND sammanfattning_id IS NULL; CONTINUE; END IF;
 UPDATE public.notis_mejl_ko q SET hanterad=true,felkod='last_i_rodret' WHERE user_id=r.user_id AND NOT hanterad AND leverans='daglig' AND sammanfattning_id IS NULL AND EXISTS(SELECT 1 FROM public.notifikation n WHERE n.id=q.notis_id AND n.last_at IS NOT NULL);
 sid:=NULL;
 INSERT INTO public.notis_mejl_ko(notis_id,user_id,titel,meddelande,typ,lank,sammanfattningsdag,innehall) SELECT gen_random_uuid(),r.user_id,'Din dagliga sammanfattning',count(*)||' nya händelser i Rodret','daglig_sammanfattning','/hem',dag,jsonb_agg(jsonb_build_object('titel',titel,'meddelande',meddelande,'typ',typ,'mal_id',mal_id,'lank',lank) ORDER BY created_at,id) FROM public.notis_mejl_ko WHERE user_id=r.user_id AND NOT hanterad AND status='vantar' AND leverans='daglig' AND sammanfattning_id IS NULL AND nasta_forsok<=now() HAVING count(*)>0 RETURNING id INTO sid;
 IF sid IS NOT NULL THEN UPDATE public.notis_mejl_ko SET sammanfattning_id=sid WHERE user_id=r.user_id AND NOT hanterad AND status='vantar' AND leverans='daglig' AND sammanfattning_id IS NULL AND nasta_forsok<=now(); END IF; END LOOP;
 UPDATE public.notis_mejl_ko SET status='fel',felkod='leverans_avbruten' WHERE NOT hanterad AND status='skickar' AND forsok>=5 AND nasta_forsok<=now();
 RETURN QUERY UPDATE public.notis_mejl_ko SET status='skickar',forsok=forsok+1,nasta_forsok=now()+interval '5 minutes' WHERE id IN(SELECT id FROM public.notis_mejl_ko WHERE NOT hanterad AND leverans='direkt' AND status IN('vantar','skickar') AND nasta_forsok<=now() AND forsok<5 ORDER BY created_at FOR UPDATE SKIP LOCKED LIMIT 20) RETURNING *; END $$;

CREATE OR REPLACE FUNCTION public.notis_mejl_klar(_id uuid,_ok boolean,_fel text DEFAULT NULL) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$ BEGIN
 UPDATE public.notis_mejl_ko SET status=CASE WHEN _ok THEN 'skickad' WHEN forsok>=5 THEN 'fel' ELSE 'vantar' END,skickad_at=CASE WHEN _ok THEN now() ELSE NULL END,felkod=CASE WHEN _ok THEN NULL ELSE left(_fel,80) END,nasta_forsok=now()+interval '10 minutes' WHERE id=_id AND status='skickar';
 UPDATE public.notis_mejl_ko SET hanterad=true,status=CASE WHEN _ok THEN 'skickad' ELSE 'fel' END,skickad_at=CASE WHEN _ok THEN now() ELSE NULL END,felkod=CASE WHEN _ok THEN NULL ELSE 'sammanfattning_misslyckad' END WHERE sammanfattning_id=_id AND(_ok OR EXISTS(SELECT 1 FROM public.notis_mejl_ko WHERE id=_id AND status='fel'));
 PERFORM public.notis_mejl_retry_schema(); END $$;

CREATE OR REPLACE FUNCTION public.notis_mejl_retry_schema() RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$ BEGIN
 IF EXISTS(SELECT 1 FROM public.notis_mejl_ko WHERE NOT hanterad AND status IN('vantar','skickar')) AND EXISTS(SELECT 1 FROM public.notis_mejl_installning WHERE aktiv) THEN IF NOT EXISTS(SELECT 1 FROM cron.job WHERE jobname='notis-mejl-retry') THEN PERFORM cron.schedule('notis-mejl-retry','*/10 * * * *','select public.notis_mejl_vack();'); END IF;
 ELSE PERFORM cron.unschedule(jobid) FROM cron.job WHERE jobname='notis-mejl-retry'; END IF; END $$;

REVOKE ALL ON FUNCTION public.notis_mottagare_giltig(uuid,text),public.notis_leveransval(text,text,text),public.tg_notis_ansvar_guard(),public.tg_risk_granskningsnotis() FROM PUBLIC,anon,authenticated;

GRANT EXECUTE ON FUNCTION public.notis_mottagare_giltig(uuid,text),public.notis_leveransval(text,text,text) TO service_role;
