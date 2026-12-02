-- Sanitized schema-only migration; no organization seed data.
CREATE OR REPLACE FUNCTION public.tg_mal_godkand_guard() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE oldj jsonb; newj jsonb;
BEGIN
 oldj := to_jsonb(OLD); newj := to_jsonb(NEW);
 IF OLD.status = 'godkand' THEN
   IF NEW.status IS DISTINCT FROM OLD.status AND (NEW.status <> 'avvisad' OR NOT public.is_granskare(auth.uid())) THEN
     RAISE EXCEPTION 'Ett godkänt mål måste öppnas för komplettering av målgranskarna.';
   END IF;
   IF (oldj - ARRAY['status','granskad_at','granskad_av','avvisad_kommentar','updated_at','avslutad_at','avslutad_av','avslutad_kommentar','avslutad_utfall']) IS DISTINCT FROM (newj - ARRAY['status','granskad_at','granskad_av','avvisad_kommentar','updated_at','avslutad_at','avslutad_av','avslutad_kommentar','avslutad_utfall']) THEN
     RAISE EXCEPTION 'Målet är godkänt och låst. Be målgranskarna öppna det för komplettering först.';
   END IF;
 END IF;
 RETURN NEW;
END $$;

CREATE TRIGGER mal_godkand_guard BEFORE UPDATE ON public.verksamhetsmal FOR EACH ROW EXECUTE FUNCTION public.tg_mal_godkand_guard();

CREATE OR REPLACE FUNCTION public.tg_mal_plan_guard() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE mid uuid; vm public.verksamhetsmal; oldj jsonb; newj jsonb; ids uuid[];
BEGIN
 IF TG_OP = 'DELETE' THEN ids := ARRAY[OLD.mal_id];
 ELSIF TG_OP = 'INSERT' THEN ids := ARRAY[NEW.mal_id];
 ELSE ids := ARRAY[OLD.mal_id,NEW.mal_id]; END IF;
 FOR mid IN SELECT DISTINCT unnest(ids) ORDER BY 1 LOOP
   SELECT * INTO vm FROM public.verksamhetsmal WHERE id=mid FOR UPDATE;
   IF vm.status='godkand' THEN
     IF TG_TABLE_NAME='aktivitet' AND TG_OP='UPDATE' THEN
       oldj := to_jsonb(OLD) - ARRAY['status','updated_at']; newj := to_jsonb(NEW) - ARRAY['status','updated_at'];
       IF oldj IS NOT DISTINCT FROM newj THEN CONTINUE; END IF;
     END IF;
     RAISE EXCEPTION 'Målet är godkänt. Be målgranskarna öppna det innan nyckeltal eller planerade aktiviteter ändras.';
   END IF;
 END LOOP;
 IF TG_OP='DELETE' THEN RETURN OLD; END IF; RETURN NEW;
END $$;

CREATE TRIGGER mal_plan_guard BEFORE INSERT OR UPDATE OR DELETE ON public.matt FOR EACH ROW EXECUTE FUNCTION public.tg_mal_plan_guard();

CREATE TRIGGER mal_plan_guard BEFORE INSERT OR UPDATE OR DELETE ON public.aktivitet FOR EACH ROW EXECUTE FUNCTION public.tg_mal_plan_guard();

CREATE OR REPLACE FUNCTION public.tg_mal_komplettering_historik() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE mid uuid; field text; oldj jsonb; newj jsonb; actor uuid := auth.uid(); actor_name text; key text;
BEGIN
 IF actor IS NULL THEN IF TG_OP='DELETE' THEN RETURN OLD; END IF; RETURN NEW; END IF;
 SELECT namn INTO actor_name FROM public.profiles WHERE id=actor;
 IF TG_TABLE_NAME='verksamhetsmal' THEN
   oldj:=to_jsonb(OLD); newj:=to_jsonb(NEW);
   FOREACH key IN ARRAY ARRAY['har_hallbarhet','hallbarhet_besvarad','hallbarhetsomrade_id','hallbarhet_bidrag','hallbarhetsomrade2_id','hallbarhet_bidrag2','beror_malomrade_ids','delomrade_id'] LOOP
     IF oldj->key IS DISTINCT FROM newj->key THEN
       INSERT INTO public.mal_historik(mal_id,handelse,falt,fran_varde,till_varde,utford_av,utford_av_namn)
       VALUES(NEW.id,CASE WHEN key LIKE '%hallbarhet%' THEN 'Hållbarhet ändrad' ELSE 'Målkoppling ändrad' END,key,oldj->>key,newj->>key,actor,actor_name);
     END IF;
   END LOOP;
 ELSE
   IF TG_OP <> 'INSERT' THEN oldj:=to_jsonb(OLD)-ARRAY['updated_at','status']; END IF;
   IF TG_OP <> 'DELETE' THEN newj:=to_jsonb(NEW)-ARRAY['updated_at','status']; END IF;
   IF TG_OP='UPDATE' AND oldj IS NOT DISTINCT FROM newj THEN RETURN NEW; END IF;
   mid:=CASE WHEN TG_OP='DELETE' THEN OLD.mal_id ELSE NEW.mal_id END;
   field:=CASE WHEN TG_TABLE_NAME='matt' THEN 'Nyckeltal' ELSE 'Aktivitet' END;
   INSERT INTO public.mal_historik(mal_id,handelse,falt,fran_varde,till_varde,utford_av,utford_av_namn)
   SELECT mid,field || CASE TG_OP WHEN 'INSERT' THEN ' tillagt' WHEN 'DELETE' THEN ' borttaget' ELSE ' ändrat' END,TG_TABLE_NAME,oldj::text,newj::text,actor,actor_name
   WHERE EXISTS(SELECT 1 FROM public.verksamhetsmal WHERE id=mid);
   UPDATE public.verksamhetsmal SET updated_at=clock_timestamp() WHERE id=mid;
   IF TG_OP='UPDATE' AND OLD.mal_id IS DISTINCT FROM NEW.mal_id THEN
     INSERT INTO public.mal_historik(mal_id,handelse,falt,utford_av,utford_av_namn) VALUES(OLD.mal_id,field || ' flyttat från målet',TG_TABLE_NAME,actor,actor_name);
     UPDATE public.verksamhetsmal SET updated_at=clock_timestamp() WHERE id=OLD.mal_id;
   END IF;
 END IF;
 IF TG_OP='DELETE' THEN RETURN OLD; END IF; RETURN NEW;
END $$;

CREATE TRIGGER mal_komplettering_historik AFTER UPDATE ON public.verksamhetsmal FOR EACH ROW EXECUTE FUNCTION public.tg_mal_komplettering_historik();

CREATE TRIGGER mal_komplettering_historik AFTER INSERT OR UPDATE OR DELETE ON public.matt FOR EACH ROW EXECUTE FUNCTION public.tg_mal_komplettering_historik();

CREATE TRIGGER mal_komplettering_historik AFTER INSERT OR UPDATE OR DELETE ON public.aktivitet FOR EACH ROW EXECUTE FUNCTION public.tg_mal_komplettering_historik();

CREATE OR REPLACE FUNCTION public.mal_senaste_aterkoppling(_mal_id uuid) RETURNS timestamptz LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE stamp timestamptz;
BEGIN
 IF auth.uid() IS NULL OR NOT EXISTS(SELECT 1 FROM public.verksamhetsmal v WHERE v.id=_mal_id AND (public.kan_se_enhet(auth.uid(),v.enhet_id) OR v.skapad_av=auth.uid())) THEN RAISE EXCEPTION 'Du saknar tillgång till målet'; END IF;
 SELECT max(created_at) INTO stamp FROM public.mal_kommentar WHERE mal_id=_mal_id AND typ='kommentar' AND public.is_granskare(forfattare_id);
 RETURN stamp;
END $$;

REVOKE ALL ON FUNCTION public.mal_senaste_aterkoppling(uuid) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.mal_senaste_aterkoppling(uuid) TO authenticated, service_role;
