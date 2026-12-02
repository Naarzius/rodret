-- Sanitized schema-only migration; no organization seed data.
CREATE OR REPLACE FUNCTION public.tg_personlig_handelse() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE j jsonb:=to_jsonb(NEW); o jsonb; u uuid; gammal uuid; ansvarsfalt text; namn text; lank text; mal uuid; relevant boolean:=false;
BEGIN
 IF TG_OP='UPDATE' THEN o:=to_jsonb(OLD); END IF;
 ansvarsfalt:=CASE TG_TABLE_NAME WHEN 'risk' THEN 'agare' WHEN 'kontrollmoment' THEN 'ansvarig' WHEN 'risk_atgard' THEN 'ansvarig' WHEN 'do_kort' THEN 'tilldelad_user_id' ELSE 'ansvarig_user_id' END;
 u:=nullif(j->>ansvarsfalt,'')::uuid;
 gammal:=nullif(o->>ansvarsfalt,'')::uuid;
 IF TG_TABLE_NAME='do_kort' AND coalesce(j->>'kalla','')<>'egen' THEN RETURN NEW; END IF;
 namn:=coalesce(j->>'titel',j->>'namn',j->>'text','Uppgift');
 mal:=nullif(j->>'mal_id','')::uuid;
 lank:=CASE WHEN mal IS NOT NULL THEN '/mal/'||mal WHEN TG_TABLE_NAME='kontrollmoment' THEN '/intern-kontroll/kontroll/'||(j->>'id') WHEN TG_TABLE_NAME='risk' THEN '/intern-kontroll/risk/'||(j->>'id') WHEN TG_TABLE_NAME='risk_atgard' THEN '/intern-kontroll/risk/'||(j->>'risk_id') ELSE '/do-board' END;
 IF TG_OP='INSERT' OR u IS DISTINCT FROM gammal THEN
  relevant:=TG_TABLE_NAME IN ('risk','kontrollmoment','matt','do_kort');
 ELSE
  relevant:=(j->>'deadline') IS DISTINCT FROM (o->>'deadline') OR (j->>'nasta_deadline') IS DISTINCT FROM (o->>'nasta_deadline') OR (j->>'status') IS DISTINCT FROM (o->>'status') OR (j->>'klar') IS DISTINCT FROM (o->>'klar') OR (j->>'klar_at') IS DISTINCT FROM (o->>'klar_at') OR (j->>'titel') IS DISTINCT FROM (o->>'titel') OR (j->>'namn') IS DISTINCT FROM (o->>'namn') OR (j->>'text') IS DISTINCT FROM (o->>'text');
 END IF;
 IF relevant AND u IS NOT NULL AND u IS DISTINCT FROM auth.uid() THEN
 INSERT INTO public.notifikation(user_id,typ,titel,meddelande,mal_id,lank) VALUES(u,TG_TABLE_NAME||'_andrad',CASE WHEN TG_OP='INSERT' OR u IS DISTINCT FROM gammal THEN 'Du har fått ett ansvar' ELSE 'Ändring i ditt arbete' END,namn||coalesce(' — deadline '||coalesce(j->>'deadline',j->>'nasta_deadline'),''),mal,lank);
 END IF;
 IF TG_OP='UPDATE' AND gammal IS NOT NULL AND gammal IS DISTINCT FROM u AND gammal IS DISTINCT FROM auth.uid() THEN
 INSERT INTO public.notifikation(user_id,typ,titel,meddelande,mal_id,lank) VALUES(gammal,'ansvar_avslutat','Ditt ansvar har ändrats',namn,mal,'/hem');
 END IF;
 RETURN NEW;
END $$;

CREATE TRIGGER notis_personlig_aktivitet AFTER INSERT OR UPDATE ON public.aktivitet FOR EACH ROW EXECUTE FUNCTION public.tg_personlig_handelse();

CREATE TRIGGER notis_personlig_uppgift AFTER INSERT OR UPDATE ON public.mal_uppgift FOR EACH ROW EXECUTE FUNCTION public.tg_personlig_handelse();

CREATE TRIGGER notis_personlig_risk AFTER INSERT OR UPDATE ON public.risk FOR EACH ROW EXECUTE FUNCTION public.tg_personlig_handelse();

CREATE TRIGGER notis_personlig_kontroll AFTER INSERT OR UPDATE ON public.kontrollmoment FOR EACH ROW EXECUTE FUNCTION public.tg_personlig_handelse();

CREATE TRIGGER notis_personlig_atgard AFTER INSERT OR UPDATE ON public.risk_atgard FOR EACH ROW EXECUTE FUNCTION public.tg_personlig_handelse();

CREATE TRIGGER notis_personlig_matt AFTER INSERT OR UPDATE ON public.matt FOR EACH ROW EXECUTE FUNCTION public.tg_personlig_handelse();

CREATE TRIGGER notis_personlig_kort AFTER INSERT OR UPDATE ON public.do_kort FOR EACH ROW EXECUTE FUNCTION public.tg_personlig_handelse();

CREATE OR REPLACE FUNCTION public.tg_notis_kort_kommentar() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE u uuid; k public.do_kort;
BEGIN
 SELECT * INTO k FROM public.do_kort WHERE id=NEW.kort_id;
 FOR u IN SELECT DISTINCT x FROM unnest(ARRAY[k.user_id,k.tilldelad_user_id]) x WHERE x IS NOT NULL AND x IS DISTINCT FROM NEW.user_id LOOP
 INSERT INTO public.notifikation(user_id,typ,titel,meddelande,lank) VALUES(u,'do_kort_kommentar','Ny kommentar på din uppgift',k.titel||' — '||left(NEW.text,140),'/do-board');
 END LOOP;
 RETURN NEW;
END $$;

CREATE TRIGGER notis_kort_kommentar AFTER INSERT ON public.do_kort_kommentar FOR EACH ROW EXECUTE FUNCTION public.tg_notis_kort_kommentar();

CREATE OR REPLACE FUNCTION public.skapa_personliga_deadline_paminnelser() RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE r record; dagar integer; idag date:=(now() AT TIME ZONE 'Europe/Stockholm')::date;
BEGIN
 FOR r IN
 SELECT 'aktivitet' AS kalla,a.id,a.ansvarig_user_id AS uid,a.titel AS namn,a.deadline,a.mal_id,'/mal/'||a.mal_id AS lank FROM public.aktivitet a JOIN public.verksamhetsmal v ON v.id=a.mal_id WHERE a.status NOT IN ('klar','pausad') AND v.ar>=2027
 UNION ALL SELECT 'mal_uppgift',a.id,a.ansvarig_user_id,a.text,a.deadline,a.mal_id,'/mal/'||a.mal_id FROM public.mal_uppgift a JOIN public.verksamhetsmal v ON v.id=a.mal_id WHERE NOT a.klar AND v.ar>=2027
 UNION ALL SELECT 'risk_atgard',a.id,a.ansvarig,a.namn,a.deadline,NULL::uuid,'/intern-kontroll/risk/'||a.risk_id FROM public.risk_atgard a JOIN public.risk r ON r.id=a.risk_id JOIN public.internkontrollplan p ON p.id=r.plan_id WHERE a.status IN ('planerad','pagaende') AND p.ar>=2027
 UNION ALL SELECT 'kontrollmoment',a.id,a.ansvarig,a.namn,a.nasta_deadline,NULL::uuid,'/intern-kontroll/kontroll/'||a.id FROM public.kontrollmoment a JOIN public.risk r ON r.id=a.risk_id JOIN public.internkontrollplan p ON p.id=r.plan_id WHERE a.status='aktiv' AND p.ar>=2027
 UNION ALL SELECT 'do_kort',a.id,coalesce(a.tilldelad_user_id,a.user_id),a.titel,a.deadline,NULL::uuid,'/do-board' FROM public.do_kort a JOIN public.do_kolumn k ON k.id=a.kolumn_id WHERE a.kalla='egen' AND a.klar_at IS NULL AND NOT k.ar_klar
 LOOP
 dagar:=r.deadline-idag;
 IF r.uid IS NULL OR dagar IS NULL OR dagar NOT IN (7,1,0,-1,-7) THEN CONTINUE; END IF;
 INSERT INTO public.notifikation(user_id,typ,titel,meddelande,mal_id,lank,handelse_nyckel)
 VALUES(r.uid,'personlig_deadline',CASE WHEN dagar=0 THEN 'Deadline idag' WHEN dagar<0 THEN 'Din uppgift är försenad' ELSE 'Din deadline närmar sig' END,r.namn||' — deadline '||r.deadline,r.mal_id,r.lank,r.kalla||':'||r.id||':'||r.deadline||':'||dagar)
 ON CONFLICT(user_id,handelse_nyckel) WHERE handelse_nyckel IS NOT NULL DO NOTHING;
 END LOOP;
END $$;

CREATE OR REPLACE FUNCTION public.skapa_deadline_paminnelser() RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE d record; u uuid; dagar integer; etikett text; idag date:=(now() AT TIME ZONE 'Europe/Stockholm')::date;
BEGIN
 FOR d IN SELECT * FROM public.period_deadline WHERE ar>=2027 AND deadline BETWEEN idag-7 AND idag+14 LOOP
 dagar:=d.deadline-idag;
 IF dagar NOT IN (14,7,1,0,-1,-3,-7) THEN CONTINUE; END IF;
 etikett:=coalesce(d.etikett,CASE d.typ WHEN 'budget' THEN 'Registrera mål' WHEN 'intern_kontroll' THEN 'Internkontroll' ELSE d.typ::text END);
 FOR u IN
 SELECT DISTINCT b.user_id FROM public.enhet_behorighet b WHERE CASE WHEN d.typ='intern_kontroll' THEN b.kan_internkontroll OR public.ar_enhetschef(b.user_id,b.enhet_id) WHEN d.typ='budget' THEN b.kan_redigera_mal OR public.ar_enhetschef(b.user_id,b.enhet_id) ELSE b.roll<>'lasare' OR public.ar_enhetschef(b.user_id,b.enhet_id) END
 UNION SELECT user_id FROM public.user_roles WHERE role='admin' OR (d.typ='intern_kontroll' AND role='internkontroll_ansvarig') OR (d.typ<>'intern_kontroll' AND role='controller')
 LOOP
 INSERT INTO public.notifikation(user_id,typ,titel,meddelande,lank,handelse_nyckel) VALUES(u,'deadline_paminnelse',etikett||CASE WHEN dagar=0 THEN ' — deadline idag' WHEN dagar<0 THEN ' — deadline passerad' ELSE ' — '||dagar||' dagar kvar' END,'Deadline '||d.deadline||'. '||coalesce(d.beskrivning,''),CASE WHEN d.typ='intern_kontroll' THEN '/intern-kontroll/kontrollmoment' ELSE '/uppfoljningar' END,'period:'||d.id||':'||d.deadline||':'||dagar) ON CONFLICT(user_id,handelse_nyckel) WHERE handelse_nyckel IS NOT NULL DO NOTHING;
 END LOOP;
 END LOOP;
 PERFORM public.skapa_personliga_deadline_paminnelser();
END $$;

REVOKE ALL ON FUNCTION public.tg_personlig_handelse(),public.tg_notis_kort_kommentar(),public.skapa_personliga_deadline_paminnelser(),public.skapa_deadline_paminnelser() FROM PUBLIC,anon,authenticated;

GRANT EXECUTE ON FUNCTION public.skapa_personliga_deadline_paminnelser(),public.skapa_deadline_paminnelser() TO service_role;

CREATE OR REPLACE FUNCTION public.tg_notis_mejl_limit() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$ BEGIN
 IF auth.uid() IS NOT NULL AND EXISTS(SELECT 1 FROM public.notis_mejl_installning WHERE aktiv) AND (SELECT count(*) FROM public.notifikation WHERE user_id=NEW.user_id AND created_at>now()-interval '1 minute')>=30 THEN RAISE EXCEPTION 'För många notiser till samma person. Försök igen senare.'; END IF;
 RETURN NEW; END $$;

CREATE TRIGGER notis_rate_limit BEFORE INSERT ON public.notifikation FOR EACH ROW EXECUTE FUNCTION public.tg_notis_mejl_limit();

REVOKE ALL ON FUNCTION public.tg_notis_mejl_limit() FROM PUBLIC,anon,authenticated;
