-- Sanitized schema-only migration; no organization seed data.
ALTER TABLE public.notifikation ADD COLUMN IF NOT EXISTS lank text;

ALTER TABLE public.notifikation ADD COLUMN IF NOT EXISTS handelse_nyckel text;

CREATE UNIQUE INDEX IF NOT EXISTS notifikation_handelse_unique ON public.notifikation(user_id, handelse_nyckel) WHERE handelse_nyckel IS NOT NULL;

CREATE TABLE public.notis_mejl_installning (id boolean PRIMARY KEY DEFAULT true CHECK (id), aktiv boolean NOT NULL DEFAULT false, url text NOT NULL DEFAULT 'https://example.invalid/api/public/hooks/notiser', nyckel text NOT NULL DEFAULT encode(gen_random_bytes(32),'hex'));

GRANT ALL ON public.notis_mejl_installning TO service_role;

ALTER TABLE public.notis_mejl_installning ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.notis_mejl_ko (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), notis_id uuid NOT NULL UNIQUE, user_id uuid NOT NULL, titel text NOT NULL, meddelande text, typ text NOT NULL, mal_id uuid, lank text, status text NOT NULL DEFAULT 'vantar' CHECK (status IN ('vantar','skickar','skickad','fel')), forsok integer NOT NULL DEFAULT 0, nasta_forsok timestamptz NOT NULL DEFAULT now(), skickad_at timestamptz, felkod text, created_at timestamptz NOT NULL DEFAULT now());

GRANT ALL ON public.notis_mejl_ko TO service_role;

GRANT SELECT ON public.notis_mejl_ko TO authenticated;

ALTER TABLE public.notis_mejl_ko ENABLE ROW LEVEL SECURITY;

CREATE POLICY notis_mejl_admin_read ON public.notis_mejl_ko FOR SELECT TO authenticated USING (public.has_role(auth.uid(),'admin'));

CREATE INDEX notis_mejl_pending ON public.notis_mejl_ko(nasta_forsok) WHERE status IN ('vantar','skickar');

CREATE OR REPLACE FUNCTION public.notis_mejl_vack() RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE s public.notis_mejl_installning;
BEGIN
 SELECT * INTO s FROM public.notis_mejl_installning WHERE id=true;
 IF NOT coalesce(s.aktiv,false) THEN RETURN; END IF;
 PERFORM net.http_post(url:=s.url,headers:=jsonb_build_object('Content-Type','application/json','x-notis-nyckel',s.nyckel),body:='{}'::jsonb,timeout_milliseconds:=60000);
END $$;

CREATE OR REPLACE FUNCTION public.notis_mejl_retry_schema() RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
BEGIN
 IF EXISTS(SELECT 1 FROM public.notis_mejl_ko WHERE status IN ('vantar','skickar')) AND EXISTS(SELECT 1 FROM public.notis_mejl_installning WHERE aktiv) THEN
  IF NOT EXISTS(SELECT 1 FROM cron.job WHERE jobname='notis-mejl-retry') THEN PERFORM cron.schedule('notis-mejl-retry','*/10 * * * *','select public.notis_mejl_vack();'); END IF;
 ELSE
  PERFORM cron.unschedule(jobid) FROM cron.job WHERE jobname='notis-mejl-retry';
 END IF;
END $$;

CREATE OR REPLACE FUNCTION public.tg_notis_mejl_ko() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
BEGIN
 IF EXISTS(SELECT 1 FROM public.notis_mejl_installning WHERE aktiv) AND NEW.typ <> 'chef_svar' THEN
 INSERT INTO public.notis_mejl_ko(notis_id,user_id,titel,meddelande,typ,mal_id,lank) VALUES(NEW.id,NEW.user_id,NEW.titel,NEW.meddelande,NEW.typ,NEW.mal_id,NEW.lank) ON CONFLICT(notis_id) DO NOTHING;
 PERFORM public.notis_mejl_vack();
 PERFORM public.notis_mejl_retry_schema();
 END IF;
 RETURN NEW;
END $$;

CREATE TRIGGER notis_mejl_enqueue AFTER INSERT ON public.notifikation FOR EACH ROW EXECUTE FUNCTION public.tg_notis_mejl_ko();

CREATE OR REPLACE FUNCTION public.notis_mejl_claim() RETURNS SETOF public.notis_mejl_ko LANGUAGE sql SECURITY DEFINER SET search_path=public,pg_temp AS $$
 UPDATE public.notis_mejl_ko SET status='skickar',forsok=forsok+1,nasta_forsok=now()+interval '5 minutes' WHERE id IN (SELECT id FROM public.notis_mejl_ko WHERE status IN ('vantar','skickar') AND nasta_forsok<=now() AND forsok<5 ORDER BY created_at FOR UPDATE SKIP LOCKED LIMIT 20) RETURNING *;
$$;

CREATE OR REPLACE FUNCTION public.notis_mejl_klar(_id uuid,_ok boolean,_fel text DEFAULT NULL) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
BEGIN
 UPDATE public.notis_mejl_ko SET status=CASE WHEN _ok THEN 'skickad' WHEN forsok>=5 THEN 'fel' ELSE 'vantar' END, skickad_at=CASE WHEN _ok THEN now() ELSE NULL END,felkod=CASE WHEN _ok THEN NULL ELSE left(_fel,80) END,nasta_forsok=now()+interval '10 minutes' WHERE id=_id AND status='skickar';
 PERFORM public.notis_mejl_retry_schema();
END $$;

CREATE OR REPLACE FUNCTION public.tg_notis_olast() RETURNS trigger LANGUAGE plpgsql SET search_path=public,pg_temp AS $$ BEGIN NEW.last_at:=NULL; RETURN NEW; END $$;

CREATE TRIGGER notis_always_unread BEFORE INSERT ON public.notifikation FOR EACH ROW EXECUTE FUNCTION public.tg_notis_olast();

REVOKE ALL ON FUNCTION public.notis_mejl_vack(),public.notis_mejl_retry_schema(),public.tg_notis_mejl_ko(),public.notis_mejl_claim(),public.notis_mejl_klar(uuid,boolean,text),public.tg_notis_olast() FROM PUBLIC,anon,authenticated;

GRANT EXECUTE ON FUNCTION public.notis_mejl_vack(),public.notis_mejl_retry_schema(),public.notis_mejl_claim(),public.notis_mejl_klar(uuid,boolean,text) TO service_role;
