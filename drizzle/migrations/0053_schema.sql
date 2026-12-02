-- Sanitized schema-only migration; no organization seed data.
REVOKE ALL ON public.handelselogg FROM PUBLIC, anon, authenticated, service_role;

GRANT SELECT ON public.handelselogg TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.satt_systemroll_loggad(uuid,public.app_role,boolean) FROM PUBLIC,anon;

GRANT EXECUTE ON FUNCTION public.satt_systemroll_loggad(uuid,public.app_role,boolean) TO authenticated;

DROP TRIGGER audit_handelselogg ON public.verksamhetsmal;

DROP TRIGGER audit_handelselogg ON public.aktivitet;

DROP TRIGGER audit_handelselogg ON public.matt;

DROP TRIGGER audit_handelselogg ON public.mattvarde;

DROP TRIGGER audit_handelselogg ON public.planeringssession;

DROP TRIGGER audit_handelselogg ON public.planeringsforslag;

DROP TRIGGER audit_handelselogg ON public.delomrade;

DROP TRIGGER audit_handelselogg ON public.enhet_behorighet;

DROP TRIGGER audit_handelselogg ON public.user_roles;

DROP TRIGGER audit_handelselogg ON public.mal_ansvarig;

DROP TRIGGER audit_handelselogg ON public.affarsplan_grupp;

DROP TRIGGER audit_handelselogg ON public.period_oppning;

DROP TRIGGER audit_handelselogg ON public.period_las;

DO $$
DECLARE t text; args text;
BEGIN
 FOR t,args IN SELECT event_object_table, action_statement FROM information_schema.triggers WHERE false LOOP NULL; END LOOP;
 FOR t,args IN SELECT v.t,v.a FROM (VALUES
 ('verksamhetsmal','titel,beskrivning,enhet_id,affarsplansmal_id,agare,ar,status,skapad_av,inskickad_at,granskad_at,granskad_av,avvisad_kommentar,avslutad_at,avslutad_av,avslutad_kommentar,avslutad_utfall,foregaende_mal_id,ar_overgripande,fordelat_fran_mal_id,har_hallbarhet,hallbarhetsomrade_id,hallbarhet_bidrag,hallbarhetsomrade2_id,hallbarhet_bidrag2,beror_malomrade_ids,delomrade_id'),
 ('aktivitet','mal_id,titel,beskrivning,status,deadline,ansvarig,ansvarig_user_id'),
 ('matt','mal_id,namn,enhet_text,malvarde,sortering,utgangsvarde,riktning,frekvens,kalla,ansvarig,typ,delmal,ansvarig_user_id,hallbarhets_kpi_id'),
 ('mattvarde','matt_id,period,ar,varde,kommentar'),
 ('planeringssession','enhet_id,ar,titel,datum,status,anonyma_forslag,max_antal_mal,deltagare,skapad_av,overford_at,overford_av,lage,gissningar,max_affarsmal,slutar_vi_gora,rostning_synlig,onskat_lage,nulage_text,oppna_fragor,hyresgast_omrade,hyresgast_fokus,fokusomraden,hyresgast_analys,delomrade_id'),
 ('planeringsforslag','session_id,malomrade_id,affarsplansmal_id,titel,motivering,hur_vet_vi,forslagsstallare_id,forslagsstallare_namn,beslut,beslutskommentar,sortering,overford_mal_id,kvalitet_tillstand,kvalitet_matbart,kvalitet_paverkbart,kvalitet_kopplat,roster_manuellt,kvalitet_hyresgast,hallbarhet,utkast,hallbarhetsomrade_id,hallbarhetsomrade2_id,hallbarhet2'),
 ('delomrade','enhet_id,namn,ansvarig_user_id,skapad_av'),
 ('enhet_behorighet','user_id,enhet_id,roll,huvudansvarig,kan_redigera_mal,kan_internkontroll,kan_se_hela_org'),
 ('user_roles','user_id,role'), ('mal_ansvarig','mal_id,user_id,huvudansvarig'), ('affarsplan_grupp','user_id,tillagd_av'),
 ('period_oppning','ar,period,oppnad_at,oppnad_av,oppnad_av_namn'), ('period_las','ar,period,last_at,last_av,last_av_namn')
 ) v(t,a) LOOP
 EXECUTE format('CREATE TRIGGER audit_handelselogg_write AFTER INSERT OR UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.tg_handelselogg(%L)',t,args);
 EXECUTE format('CREATE TRIGGER audit_handelselogg_delete BEFORE DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.tg_handelselogg(%L)',t,args);
 END LOOP;
END $$;
