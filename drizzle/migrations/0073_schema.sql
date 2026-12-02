-- Sanitized schema-only migration; no organization seed data.
CREATE OR REPLACE FUNCTION public.notis_ar_malsvar(_typ text) RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path=public,pg_temp AS $$ SELECT coalesce(_typ = 'kommentar',false) $$;

REVOKE ALL ON FUNCTION public.notis_ar_malsvar(text) FROM PUBLIC,anon;

GRANT EXECUTE ON FUNCTION public.notis_ar_malsvar(text) TO authenticated,service_role;

CREATE OR REPLACE FUNCTION public.tg_kommentar_notify() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$ DECLARE mal_titel text; r record; forfattare_granskare boolean; BEGIN
 IF NOT public.notis_ar_malsvar(NEW.typ) THEN RETURN NEW; END IF;
 SELECT titel INTO mal_titel FROM public.verksamhetsmal WHERE id=NEW.mal_id;
 SELECT EXISTS(SELECT 1 FROM public.affarsplan_grupp WHERE user_id=NEW.forfattare_id) INTO forfattare_granskare;
 FOR r IN WITH personliga AS(SELECT skapad_av AS u FROM public.verksamhetsmal WHERE id=NEW.mal_id UNION SELECT user_id FROM public.mal_ansvarig WHERE mal_id=NEW.mal_id), mottagare AS(SELECT u,false AS granskning FROM personliga UNION ALL SELECT user_id,true FROM public.affarsplan_grupp WHERE NOT forfattare_granskare) SELECT u,bool_or(granskning) AS granskning FROM mottagare WHERE u IS NOT NULL AND u IS DISTINCT FROM NEW.forfattare_id GROUP BY u LOOP
 INSERT INTO public.notifikation(user_id,typ,titel,meddelande,mal_id,handelse_nyckel) VALUES(r.u,CASE WHEN r.granskning THEN 'chef_svar' ELSE 'ny_kommentar' END,CASE WHEN r.granskning THEN 'Svar från chef på "' ELSE 'Ny kommentar på "' END||coalesce(mal_titel,'mål')||'"',coalesce(NEW.forfattare_namn,'Någon')||': '||left(NEW.meddelande,140),NEW.mal_id,'mal_kommentar:'||NEW.id) ON CONFLICT DO NOTHING;
 END LOOP; RETURN NEW; END $$;

DO $$ BEGIN
 IF public.notis_ar_malsvar('inskickad') THEN RAISE EXCEPTION 'Automatic submission must not notify as reply'; END IF;
 IF NOT public.notis_ar_malsvar('kommentar') THEN RAISE EXCEPTION 'Real comments must still notify'; END IF;
 IF public.notis_ar_malsvar('godkand') OR public.notis_ar_malsvar('avvisad') THEN RAISE EXCEPTION 'Automatic decisions must not duplicate decision notices'; END IF;
END $$;
