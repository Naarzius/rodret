-- Sanitized schema-only migration; no organization seed data.
DO $$ DECLARE def text; BEGIN
 SELECT pg_get_functiondef('public.notis_mejl_claim()'::regprocedure) INTO def;
 def:=replace(def,'RETURN QUERY UPDATE public.notis_mejl_ko',E'UPDATE public.notis_mejl_ko q SET hanterad=true,felkod=''sammanfattning_avslutad'' WHERE NOT hanterad AND sammanfattning_id IS NOT NULL AND EXISTS(SELECT 1 FROM public.notis_mejl_ko parent WHERE parent.id=q.sammanfattning_id AND parent.hanterad);\n RETURN QUERY UPDATE public.notis_mejl_ko'); EXECUTE def;
 SELECT pg_get_functiondef('public.notis_mejl_retry_schema()'::regprocedure) INTO def;
 def:=replace(def,'WHERE NOT hanterad AND status','WHERE NOT hanterad AND sammanfattning_id IS NULL AND status'); EXECUTE def;
 SELECT pg_get_functiondef('public.tg_verksamhetsmal_audit()'::regprocedure) INTO def;
 def:=replace(def,E'COALESCE(actor_namn,''Någon'') || '' har skickat in "'' || NEW.titel',E'coalesce((SELECT namn FROM public.organisationsenhet WHERE id=NEW.enhet_id),''Enhet'') || '' — '' || COALESCE(actor_namn,''Någon'') || '' har skickat in "'' || NEW.titel'); EXECUTE def;
END $$;
