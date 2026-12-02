-- Sanitized schema-only migration; no organization seed data.
CREATE TABLE public.handelselogg (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 tid timestamptz NOT NULL DEFAULT clock_timestamp(),
 transaktion text NOT NULL DEFAULT txid_current()::text,
 tabell text NOT NULL,
 objekt_id text NOT NULL,
 objekt_namn text NOT NULL,
 handelse text NOT NULL CHECK (handelse IN ('INSERT','UPDATE','DELETE')),
 actor_id uuid,
 actor_namn text,
 visa_som_id uuid,
 visa_som_namn text,
 enhet_id uuid,
 enhet_namn text,
 fore jsonb,
 efter jsonb,
 falt text[] NOT NULL DEFAULT '{}',
 kalla text NOT NULL
);

GRANT SELECT ON public.handelselogg TO authenticated, service_role;

ALTER TABLE public.handelselogg ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Only administrators can read audit events" ON public.handelselogg FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));

CREATE INDEX handelselogg_tid_idx ON public.handelselogg(tid DESC,id DESC);

CREATE INDEX handelselogg_actor_idx ON public.handelselogg(actor_id,tid DESC);

CREATE INDEX handelselogg_enhet_idx ON public.handelselogg(enhet_id,tid DESC);

CREATE INDEX handelselogg_typ_idx ON public.handelselogg(tabell,handelse,tid DESC);

CREATE FUNCTION public.tg_handelselogg() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
 r jsonb; b jsonb; a jsonb; k text; fields text[] := '{}';
 actor uuid := auth.uid(); actor_name text; view_id uuid; view_name text;
 unit_id uuid; unit_name text; object_id text; object_name text;
 parent_name text; headers jsonb; person_name text;
BEGIN
 IF TG_OP = 'DELETE' THEN r := to_jsonb(OLD); ELSE r := to_jsonb(NEW); END IF;
 IF TG_OP <> 'INSERT' THEN
  SELECT coalesce(jsonb_object_agg(key,value),'{}'::jsonb) INTO b FROM jsonb_each(to_jsonb(OLD)) WHERE key = ANY(string_to_array(TG_ARGV[0],','));
 END IF;
 IF TG_OP <> 'DELETE' THEN
  SELECT coalesce(jsonb_object_agg(key,value),'{}'::jsonb) INTO a FROM jsonb_each(to_jsonb(NEW)) WHERE key = ANY(string_to_array(TG_ARGV[0],','));
 END IF;
 IF TG_OP = 'UPDATE' AND b = a THEN RETURN NEW; END IF;
 FOR k IN SELECT key FROM jsonb_each(coalesce(b,'{}'::jsonb) || coalesce(a,'{}'::jsonb)) LOOP
  IF b->k IS DISTINCT FROM a->k THEN fields := array_append(fields,k); END IF;
 END LOOP;
 SELECT coalesce(namn,epost) INTO actor_name FROM public.profiles WHERE id = actor;
 -- The header is display context only. It never establishes actor identity or permissions.
 IF actor IS NOT NULL AND public.has_role(actor,'admin') THEN
  headers := nullif(current_setting('request.headers',true),'')::jsonb;
  view_id := public.mapp_uuid(headers->>'x-rodret-view-as');
  IF view_id IS NOT NULL THEN
   SELECT coalesce(namn,epost) INTO view_name FROM public.profiles WHERE id = view_id;
   IF NOT FOUND OR view_id = actor THEN view_id := NULL; view_name := NULL; END IF;
  END IF;
 END IF;
 unit_id := public.mapp_uuid(r->>'enhet_id');
 IF TG_TABLE_NAME IN ('aktivitet','matt','mal_ansvarig') THEN
  SELECT enhet_id,titel INTO unit_id,parent_name FROM public.verksamhetsmal WHERE id=public.mapp_uuid(r->>'mal_id');
 ELSIF TG_TABLE_NAME='mattvarde' THEN
  SELECT v.enhet_id,m.namn INTO unit_id,parent_name FROM public.matt m JOIN public.verksamhetsmal v ON v.id=m.mal_id WHERE m.id=public.mapp_uuid(r->>'matt_id');
 ELSIF TG_TABLE_NAME='planeringsforslag' THEN
  SELECT enhet_id,titel INTO unit_id,parent_name FROM public.planeringssession WHERE id=public.mapp_uuid(r->>'session_id');
 END IF;
 SELECT namn INTO unit_name FROM public.organisationsenhet WHERE id=unit_id;
 object_id := coalesce(r->>'id', CASE WHEN TG_TABLE_NAME IN ('period_oppning','period_las') THEN (r->>'ar')||':'||(r->>'period') ELSE r->>'user_id' END);
 IF TG_TABLE_NAME IN ('enhet_behorighet','user_roles','mal_ansvarig','affarsplan_grupp') THEN
  SELECT coalesce(namn,epost) INTO person_name FROM public.profiles WHERE id=public.mapp_uuid(r->>'user_id');
 END IF;
 object_name := coalesce(r->>'titel',r->>'namn',person_name,parent_name, CASE WHEN TG_TABLE_NAME IN ('period_oppning','period_las') THEN CASE WHEN r->>'period'='Budget' THEN 'Registrera mål' ELSE r->>'period' END || ' ' || (r->>'ar') END,object_id);
 INSERT INTO public.handelselogg(tabell,objekt_id,objekt_namn,handelse,actor_id,actor_namn,visa_som_id,visa_som_namn,enhet_id,enhet_namn,fore,efter,falt,kalla)
 VALUES(TG_TABLE_NAME,object_id,object_name,TG_OP,actor,actor_name,view_id,view_name,unit_id,unit_name,b,a,fields,
 CASE WHEN actor IS NULL THEN 'system' ELSE 'anvandare' END);
 IF TG_OP='DELETE' THEN RETURN OLD; END IF;
 RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.tg_handelselogg() FROM PUBLIC, anon, authenticated, service_role;

CREATE TRIGGER audit_handelselogg BEFORE INSERT OR UPDATE OR DELETE ON public.verksamhetsmal FOR EACH ROW EXECUTE FUNCTION public.tg_handelselogg('titel,beskrivning,enhet_id,affarsplansmal_id,agare,ar,status,skapad_av,inskickad_at,granskad_at,granskad_av,avvisad_kommentar,avslutad_at,avslutad_av,avslutad_kommentar,avslutad_utfall,foregaende_mal_id,ar_overgripande,fordelat_fran_mal_id,har_hallbarhet,hallbarhetsomrade_id,hallbarhet_bidrag,hallbarhetsomrade2_id,hallbarhet_bidrag2,beror_malomrade_ids,delomrade_id');

CREATE TRIGGER audit_handelselogg BEFORE INSERT OR UPDATE OR DELETE ON public.aktivitet FOR EACH ROW EXECUTE FUNCTION public.tg_handelselogg('mal_id,titel,beskrivning,status,deadline,ansvarig,ansvarig_user_id');

CREATE TRIGGER audit_handelselogg BEFORE INSERT OR UPDATE OR DELETE ON public.matt FOR EACH ROW EXECUTE FUNCTION public.tg_handelselogg('mal_id,namn,enhet_text,malvarde,sortering,utgangsvarde,riktning,frekvens,kalla,ansvarig,typ,delmal,ansvarig_user_id,hallbarhets_kpi_id');

CREATE TRIGGER audit_handelselogg BEFORE INSERT OR UPDATE OR DELETE ON public.mattvarde FOR EACH ROW EXECUTE FUNCTION public.tg_handelselogg('matt_id,period,ar,varde,kommentar');

CREATE TRIGGER audit_handelselogg BEFORE INSERT OR UPDATE OR DELETE ON public.planeringssession FOR EACH ROW EXECUTE FUNCTION public.tg_handelselogg('enhet_id,ar,titel,datum,status,anonyma_forslag,max_antal_mal,deltagare,skapad_av,overford_at,overford_av,lage,gissningar,max_affarsmal,slutar_vi_gora,rostning_synlig,onskat_lage,nulage_text,oppna_fragor,hyresgast_omrade,hyresgast_fokus,fokusomraden,hyresgast_analys,delomrade_id');

CREATE TRIGGER audit_handelselogg BEFORE INSERT OR UPDATE OR DELETE ON public.planeringsforslag FOR EACH ROW EXECUTE FUNCTION public.tg_handelselogg('session_id,malomrade_id,affarsplansmal_id,titel,motivering,hur_vet_vi,forslagsstallare_id,forslagsstallare_namn,beslut,beslutskommentar,sortering,overford_mal_id,kvalitet_tillstand,kvalitet_matbart,kvalitet_paverkbart,kvalitet_kopplat,roster_manuellt,kvalitet_hyresgast,hallbarhet,utkast,hallbarhetsomrade_id,hallbarhetsomrade2_id,hallbarhet2');

CREATE TRIGGER audit_handelselogg BEFORE INSERT OR UPDATE OR DELETE ON public.delomrade FOR EACH ROW EXECUTE FUNCTION public.tg_handelselogg('enhet_id,namn,ansvarig_user_id,skapad_av');

CREATE TRIGGER audit_handelselogg BEFORE INSERT OR UPDATE OR DELETE ON public.enhet_behorighet FOR EACH ROW EXECUTE FUNCTION public.tg_handelselogg('user_id,enhet_id,roll,huvudansvarig,kan_redigera_mal,kan_internkontroll,kan_se_hela_org');

CREATE TRIGGER audit_handelselogg BEFORE INSERT OR UPDATE OR DELETE ON public.user_roles FOR EACH ROW EXECUTE FUNCTION public.tg_handelselogg('user_id,role');

CREATE TRIGGER audit_handelselogg BEFORE INSERT OR UPDATE OR DELETE ON public.mal_ansvarig FOR EACH ROW EXECUTE FUNCTION public.tg_handelselogg('mal_id,user_id,huvudansvarig');

CREATE TRIGGER audit_handelselogg BEFORE INSERT OR UPDATE OR DELETE ON public.affarsplan_grupp FOR EACH ROW EXECUTE FUNCTION public.tg_handelselogg('user_id,tillagd_av');

CREATE TRIGGER audit_handelselogg BEFORE INSERT OR UPDATE OR DELETE ON public.period_oppning FOR EACH ROW EXECUTE FUNCTION public.tg_handelselogg('ar,period,oppnad_at,oppnad_av,oppnad_av_namn');

CREATE TRIGGER audit_handelselogg BEFORE INSERT OR UPDATE OR DELETE ON public.period_las FOR EACH ROW EXECUTE FUNCTION public.tg_handelselogg('ar,period,last_at,last_av,last_av_namn');

CREATE FUNCTION public.satt_systemroll_loggad(_user_id uuid,_role public.app_role,_enabled boolean) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Endast administratörer får ändra systemroller'; END IF;
 IF NOT _enabled AND _role='admin' AND _user_id=auth.uid() THEN RAISE EXCEPTION 'Du kan inte ta bort din egen admin-roll'; END IF;
 IF _enabled THEN
  INSERT INTO public.user_roles(user_id,role) VALUES(_user_id,_role) ON CONFLICT(user_id,role) DO NOTHING;
 ELSE
  DELETE FROM public.user_roles WHERE user_id=_user_id AND role=_role;
 END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.satt_systemroll_loggad(uuid,public.app_role,boolean) FROM PUBLIC,anon;

GRANT EXECUTE ON FUNCTION public.satt_systemroll_loggad(uuid,public.app_role,boolean) TO authenticated;
