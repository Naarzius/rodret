-- Sanitized schema-only migration; no organization seed data.
CREATE OR REPLACE FUNCTION public.notis_granskning_aktuell(_typ text,_mal uuid,_lank text) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public,pg_temp AS $$ SELECT CASE WHEN _typ='mal_inskickad' THEN EXISTS(SELECT 1 FROM public.verksamhetsmal WHERE id=_mal AND status='inskickad') WHEN _typ='risk_att_granska' THEN EXISTS(SELECT 1 FROM public.risk WHERE id=public.mapp_uuid(split_part(_lank,'/',4)) AND ikp_status IN('foreslagen','ej_foreslagen','under_beredning')) ELSE true END $$;

DO $$ DECLARE def text; BEGIN SELECT pg_get_functiondef('public.notis_mejl_claim()'::regprocedure) INTO def;
 def:=replace(def,'NOT public.notis_mottagare_giltig(q.user_id,q.typ) OR NOT EXISTS','NOT public.notis_mottagare_giltig(q.user_id,q.typ) OR NOT public.notis_granskning_aktuell(q.typ,q.mal_id,q.lank) OR NOT EXISTS');
 def:=replace(def,'RETURN QUERY UPDATE public.notis_mejl_ko',E'UPDATE public.notis_mejl_ko q SET innehall=(SELECT coalesce(jsonb_agg(x),''[]''::jsonb) FROM jsonb_array_elements(q.innehall) x WHERE public.notis_mottagare_giltig(q.user_id,x->>''typ'') AND public.notis_granskning_aktuell(x->>''typ'',public.mapp_uuid(x->>''mal_id''),x->>''lank'')) WHERE typ=''daglig_sammanfattning'' AND NOT hanterad AND status IN(''vantar'',''skickar'');\n UPDATE public.notis_mejl_ko SET hanterad=true,felkod=''inga_aktuella_arenden'' WHERE typ=''daglig_sammanfattning'' AND NOT hanterad AND innehall=''[]''::jsonb;\n RETURN QUERY UPDATE public.notis_mejl_ko'); EXECUTE def; END $$;

CREATE OR REPLACE FUNCTION public.tg_risk_granskningsnotis() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$ DECLARE enhet text; BEGIN
 SELECT o.namn INTO enhet FROM public.internkontrollplan p JOIN public.organisationsenhet o ON o.id=p.enhet_id WHERE p.id=NEW.plan_id;
 INSERT INTO public.notifikation(user_id,typ,titel,meddelande,lank,handelse_nyckel) SELECT DISTINCT user_id,'risk_att_granska','Ny risk att granska',coalesce(enhet,'Enhet')||' — '||NEW.titel,'/intern-kontroll/risk/'||NEW.id,'risk_granska:'||NEW.id FROM public.user_roles WHERE role='internkontroll_ansvarig' AND user_id IS DISTINCT FROM auth.uid() ON CONFLICT DO NOTHING; RETURN NEW; END $$;

REVOKE ALL ON FUNCTION public.notis_granskning_aktuell(text,uuid,text) FROM PUBLIC,anon,authenticated;

GRANT EXECUTE ON FUNCTION public.notis_granskning_aktuell(text,uuid,text) TO service_role;
