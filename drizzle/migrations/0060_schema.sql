-- Sanitized schema-only migration; no organization seed data.
CREATE OR REPLACE FUNCTION public.tg_notis_mejl_limit() RETURNS trigger LANGUAGE plpgsql SET search_path=public,pg_temp AS $$ BEGIN RETURN NEW; END $$;

CREATE OR REPLACE FUNCTION public.tg_notis_mejl_ko() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$ BEGIN
 IF EXISTS(SELECT 1 FROM public.notis_mejl_installning WHERE aktiv) AND NEW.typ <> 'chef_svar' THEN
 INSERT INTO public.notis_mejl_ko(notis_id,user_id,titel,meddelande,typ,mal_id,lank) VALUES(NEW.id,NEW.user_id,NEW.titel,NEW.meddelande,NEW.typ,NEW.mal_id,NEW.lank) ON CONFLICT(notis_id) DO NOTHING;
 BEGIN PERFORM public.notis_mejl_vack(); EXCEPTION WHEN OTHERS THEN NULL; END;
 BEGIN PERFORM public.notis_mejl_retry_schema(); EXCEPTION WHEN OTHERS THEN NULL; END;
 END IF; RETURN NEW; END $$;

CREATE OR REPLACE FUNCTION public.tg_notis_raderat_arbete() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$ DECLARE j jsonb:=to_jsonb(OLD); u uuid; BEGIN
 u:=nullif(coalesce(j->>'ansvarig_user_id',j->>'ansvarig',j->>'agare',j->>'tilldelad_user_id'),'')::uuid;
 IF u IS NOT NULL AND u IS DISTINCT FROM auth.uid() THEN INSERT INTO public.notifikation(user_id,typ,titel,meddelande,lank) VALUES(u,'arbete_borttaget','Ett arbete du ansvarade för har tagits bort',coalesce(j->>'titel',j->>'namn',j->>'text','Uppgift'),'/hem'); END IF;
 RETURN OLD; END $$;

CREATE TRIGGER notis_removed_activity AFTER DELETE ON public.aktivitet FOR EACH ROW EXECUTE FUNCTION public.tg_notis_raderat_arbete();

CREATE TRIGGER notis_removed_task AFTER DELETE ON public.mal_uppgift FOR EACH ROW EXECUTE FUNCTION public.tg_notis_raderat_arbete();

CREATE TRIGGER notis_removed_risk AFTER DELETE ON public.risk FOR EACH ROW EXECUTE FUNCTION public.tg_notis_raderat_arbete();

CREATE TRIGGER notis_removed_control AFTER DELETE ON public.kontrollmoment FOR EACH ROW EXECUTE FUNCTION public.tg_notis_raderat_arbete();

CREATE TRIGGER notis_removed_action AFTER DELETE ON public.risk_atgard FOR EACH ROW EXECUTE FUNCTION public.tg_notis_raderat_arbete();

CREATE TRIGGER notis_removed_metric AFTER DELETE ON public.matt FOR EACH ROW EXECUTE FUNCTION public.tg_notis_raderat_arbete();

CREATE TRIGGER notis_removed_card AFTER DELETE ON public.do_kort FOR EACH ROW EXECUTE FUNCTION public.tg_notis_raderat_arbete();

CREATE OR REPLACE FUNCTION public.tg_notis_board_member() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$ BEGIN
 IF NEW.user_id IS DISTINCT FROM auth.uid() THEN INSERT INTO public.notifikation(user_id,typ,titel,meddelande,lank) VALUES(NEW.user_id,'do_kort_board','Du är inbjuden till en gemensam board',(SELECT namn FROM public.do_board WHERE id=NEW.board_id),'/do-board'); END IF; RETURN NEW; END $$;

CREATE TRIGGER notis_board_member AFTER INSERT ON public.do_board_deltagare FOR EACH ROW EXECUTE FUNCTION public.tg_notis_board_member();

REVOKE ALL ON FUNCTION public.tg_notis_raderat_arbete(),public.tg_notis_board_member() FROM PUBLIC,anon,authenticated;
