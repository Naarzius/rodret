-- Sanitized schema-only migration; no organization seed data.
CREATE OR REPLACE FUNCTION public.notis_mejl_claim() RETURNS SETOF public.notis_mejl_ko LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$ BEGIN
 UPDATE public.notis_mejl_ko SET status='fel',felkod='leverans_avbruten' WHERE status='skickar' AND forsok>=5 AND nasta_forsok<=now();
 RETURN QUERY UPDATE public.notis_mejl_ko SET status='skickar',forsok=forsok+1,nasta_forsok=now()+interval '5 minutes' WHERE id IN (SELECT id FROM public.notis_mejl_ko WHERE status IN ('vantar','skickar') AND nasta_forsok<=now() AND forsok<5 ORDER BY created_at FOR UPDATE SKIP LOCKED LIMIT 20) RETURNING *;
END $$;

CREATE OR REPLACE FUNCTION public.tg_notis_kontroll_utford() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$ DECLARE k public.kontrollmoment; u uuid; BEGIN
 SELECT * INTO k FROM public.kontrollmoment WHERE id=NEW.kontrollmoment_id;
 FOR u IN SELECT DISTINCT x FROM unnest(ARRAY[k.ansvarig,(SELECT agare FROM public.risk WHERE id=k.risk_id)]) x WHERE x IS NOT NULL AND x IS DISTINCT FROM NEW.utford_av LOOP
 INSERT INTO public.notifikation(user_id,typ,titel,meddelande,lank) VALUES(u,'kontroll_rapporterad',CASE WHEN NEW.avvikelse THEN 'Avvikelse i en kontroll' ELSE 'Kontroll har rapporterats' END,k.namn||' — '||NEW.utford_datum,'/intern-kontroll/kontroll/'||k.id);
 END LOOP;
 RETURN NEW; END $$;

CREATE TRIGGER notis_kontroll_utford AFTER INSERT ON public.kontrollutforande FOR EACH ROW EXECUTE FUNCTION public.tg_notis_kontroll_utford();

REVOKE ALL ON FUNCTION public.tg_notis_kontroll_utford() FROM PUBLIC,anon,authenticated;

GRANT EXECUTE ON FUNCTION public.notis_mejl_claim() TO service_role;
