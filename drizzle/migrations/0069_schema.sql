-- Sanitized schema-only migration; no organization seed data.
CREATE OR REPLACE FUNCTION public.skapa_deadline_paminnelser() RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$ DECLARE d record; u uuid; dagar integer; etikett text; idag date:=(now() AT TIME ZONE 'Europe/Stockholm')::date; BEGIN
 FOR d IN SELECT * FROM public.period_deadline WHERE ar>=2027 AND deadline BETWEEN idag-7 AND idag+14 LOOP
 dagar:=d.deadline-idag; IF dagar NOT IN(14,7,1,0,-1,-3,-7) THEN CONTINUE; END IF;
 etikett:=coalesce(d.etikett,CASE d.typ WHEN 'budget' THEN 'Registrera mål' WHEN 'intern_kontroll' THEN 'Internkontroll' ELSE d.typ::text END);
 FOR u IN SELECT DISTINCT b.user_id FROM public.enhet_behorighet b WHERE CASE WHEN d.typ='intern_kontroll' THEN b.kan_internkontroll OR b.roll IN('enhetschef','vice_chef') WHEN d.typ='budget' THEN b.kan_redigera_mal OR b.roll IN('enhetschef','vice_chef') ELSE b.roll IN('enhetschef','vice_chef') END
 UNION SELECT user_id FROM public.user_roles WHERE d.typ='intern_kontroll' AND role='internkontroll_ansvarig'
 LOOP
 INSERT INTO public.notifikation(user_id,typ,titel,meddelande,lank,handelse_nyckel) VALUES(u,'deadline_paminnelse',etikett||CASE WHEN dagar=0 THEN ' — deadline idag' WHEN dagar<0 THEN ' — deadline passerad' ELSE ' — '||dagar||' dagar kvar' END,'Deadline '||d.deadline||'. '||coalesce(d.beskrivning,''),CASE WHEN d.typ='intern_kontroll' THEN '/intern-kontroll/kontrollmoment' WHEN d.typ='budget' THEN '/mal' ELSE '/uppfoljningar' END,'period:'||d.id||':'||d.deadline||':'||dagar) ON CONFLICT(user_id,handelse_nyckel) WHERE handelse_nyckel IS NOT NULL DO NOTHING;
 END LOOP; END LOOP; PERFORM public.skapa_personliga_deadline_paminnelser(); END $$;

CREATE OR REPLACE FUNCTION public.tg_kommentar_notify() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$ DECLARE mal_titel text; r record; forfattare_granskare boolean; BEGIN
 SELECT titel INTO mal_titel FROM public.verksamhetsmal WHERE id=NEW.mal_id;
 SELECT EXISTS(SELECT 1 FROM public.affarsplan_grupp WHERE user_id=NEW.forfattare_id) INTO forfattare_granskare;
 FOR r IN WITH personliga AS(SELECT skapad_av AS u FROM public.verksamhetsmal WHERE id=NEW.mal_id UNION SELECT user_id FROM public.mal_ansvarig WHERE mal_id=NEW.mal_id), mottagare AS(SELECT u,false AS granskning FROM personliga UNION ALL SELECT user_id,true FROM public.affarsplan_grupp WHERE NOT forfattare_granskare) SELECT u,bool_or(granskning) AS granskning FROM mottagare WHERE u IS NOT NULL AND u IS DISTINCT FROM NEW.forfattare_id GROUP BY u LOOP
 INSERT INTO public.notifikation(user_id,typ,titel,meddelande,mal_id,handelse_nyckel) VALUES(r.u,CASE WHEN r.granskning THEN 'chef_svar' ELSE 'ny_kommentar' END,CASE WHEN r.granskning THEN 'Svar från chef på "' ELSE 'Ny kommentar på "' END||coalesce(mal_titel,'mål')||'"',coalesce(NEW.forfattare_namn,'Någon')||': '||left(NEW.meddelande,140),NEW.mal_id,'mal_kommentar:'||NEW.id) ON CONFLICT DO NOTHING;
 END LOOP; RETURN NEW; END $$;
