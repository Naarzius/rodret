-- Sanitized schema-only migration; no organization seed data.
CREATE TABLE public.delomrade (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), enhet_id uuid NOT NULL REFERENCES public.organisationsenhet(id), namn text NOT NULL CHECK(length(btrim(namn))>0), ansvarig_user_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL, skapad_av uuid DEFAULT auth.uid(), created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(), UNIQUE(id,enhet_id), UNIQUE(enhet_id,namn));

GRANT SELECT,INSERT,UPDATE,DELETE ON public.delomrade TO authenticated;

GRANT ALL ON public.delomrade TO service_role;

ALTER TABLE public.delomrade ENABLE ROW LEVEL SECURITY;

CREATE POLICY delomrade_read ON public.delomrade FOR SELECT TO authenticated USING(public.kan_se_enhet(auth.uid(),enhet_id));

CREATE POLICY delomrade_manage ON public.delomrade FOR ALL TO authenticated USING(public.ar_enhetschef(auth.uid(),enhet_id)) WITH CHECK(public.ar_enhetschef(auth.uid(),enhet_id));

ALTER TABLE public.verksamhetsmal ADD COLUMN delomrade_id uuid;

ALTER TABLE public.planeringssession ADD COLUMN delomrade_id uuid;

ALTER TABLE public.verksamhetsmal ADD CONSTRAINT vm_delomrade_enhet_fk FOREIGN KEY(delomrade_id,enhet_id) REFERENCES public.delomrade(id,enhet_id);

ALTER TABLE public.planeringssession ADD CONSTRAINT ps_delomrade_enhet_fk FOREIGN KEY(delomrade_id,enhet_id) REFERENCES public.delomrade(id,enhet_id);

CREATE INDEX vm_delomrade_idx ON public.verksamhetsmal(delomrade_id);

CREATE INDEX ps_delomrade_idx ON public.planeringssession(delomrade_id);

CREATE INDEX delomrade_ansvarig_idx ON public.delomrade(ansvarig_user_id);

CREATE FUNCTION public.kan_redigera_mal_i(_user_id uuid,_enhet_id uuid,_delomrade_id uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT public.kan_redigera_mal(_user_id,_enhet_id) OR (_delomrade_id IS NOT NULL AND public.has_enhet_roll(_user_id,_enhet_id,'medarbetare') AND EXISTS(SELECT 1 FROM public.delomrade d WHERE d.id=_delomrade_id AND d.enhet_id=_enhet_id AND d.ansvarig_user_id=_user_id)); $$;

REVOKE ALL ON FUNCTION public.kan_redigera_mal_i(uuid,uuid,uuid) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.kan_redigera_mal_i(uuid,uuid,uuid) TO authenticated,service_role;

CREATE FUNCTION public.kan_redigera_ett_mal(_user_id uuid,_mal_id uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT EXISTS(SELECT 1 FROM public.verksamhetsmal v WHERE v.id=_mal_id AND public.kan_redigera_mal_i(_user_id,v.enhet_id,v.delomrade_id)); $$;

REVOKE ALL ON FUNCTION public.kan_redigera_ett_mal(uuid,uuid) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.kan_redigera_ett_mal(uuid,uuid) TO authenticated,service_role;

CREATE FUNCTION public.tg_delomrade_ansvar() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN IF TG_OP='UPDATE' THEN IF NEW.enhet_id IS DISTINCT FROM OLD.enhet_id THEN RAISE EXCEPTION 'Delområdet kan inte flyttas till en annan enhet'; END IF; END IF; IF NEW.ansvarig_user_id IS NOT NULL AND NOT public.has_enhet_roll(NEW.ansvarig_user_id,NEW.enhet_id,'medarbetare') THEN RAISE EXCEPTION 'Målansvarig måste vara redigerare eller chef i enhetens team'; END IF; RETURN NEW; END; $$;

CREATE TRIGGER delomrade_ansvar BEFORE INSERT OR UPDATE ON public.delomrade FOR EACH ROW EXECUTE FUNCTION public.tg_delomrade_ansvar();

CREATE TRIGGER delomrade_updated BEFORE UPDATE ON public.delomrade FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();

CREATE POLICY vm_delomrade_write ON public.verksamhetsmal FOR ALL TO authenticated USING(public.kan_redigera_mal_i(auth.uid(),enhet_id,delomrade_id)) WITH CHECK(public.kan_redigera_mal_i(auth.uid(),enhet_id,delomrade_id));

CREATE POLICY vm_delomrade_insert_guard ON public.verksamhetsmal AS RESTRICTIVE FOR INSERT TO authenticated WITH CHECK(delomrade_id IS NULL OR public.kan_redigera_mal_i(auth.uid(),enhet_id,delomrade_id));

CREATE POLICY vm_delomrade_update_guard ON public.verksamhetsmal AS RESTRICTIVE FOR UPDATE TO authenticated USING(delomrade_id IS NULL OR public.kan_redigera_mal_i(auth.uid(),enhet_id,delomrade_id) OR public.is_granskare(auth.uid())) WITH CHECK(delomrade_id IS NULL OR public.kan_redigera_mal_i(auth.uid(),enhet_id,delomrade_id) OR public.is_granskare(auth.uid()));

CREATE POLICY vm_delomrade_delete_guard ON public.verksamhetsmal AS RESTRICTIVE FOR DELETE TO authenticated USING(delomrade_id IS NULL OR public.kan_redigera_mal_i(auth.uid(),enhet_id,delomrade_id) OR public.is_granskare(auth.uid()));

CREATE POLICY ps_delomrade_write ON public.planeringssession FOR ALL TO authenticated USING(public.kan_redigera_mal_i(auth.uid(),enhet_id,delomrade_id)) WITH CHECK(public.kan_redigera_mal_i(auth.uid(),enhet_id,delomrade_id));

CREATE FUNCTION public.tg_delomrade_scope_guard() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN IF NEW.enhet_id IS DISTINCT FROM OLD.enhet_id OR NEW.delomrade_id IS DISTINCT FROM OLD.delomrade_id THEN IF NOT public.kan_redigera_mal(auth.uid(),OLD.enhet_id) OR NOT public.kan_redigera_mal(auth.uid(),NEW.enhet_id) THEN RAISE EXCEPTION 'Endast en målredigerare för hela enheten får flytta mål eller byta delområde'; END IF; IF TG_TABLE_NAME='planeringssession' THEN RAISE EXCEPTION 'En målverkstads enhet och delområde kan inte ändras i efterhand'; END IF; END IF; RETURN NEW; END; $$;

CREATE TRIGGER vm_delomrade_scope BEFORE UPDATE ON public.verksamhetsmal FOR EACH ROW EXECUTE FUNCTION public.tg_delomrade_scope_guard();

CREATE TRIGGER ps_delomrade_scope BEFORE UPDATE ON public.planeringssession FOR EACH ROW EXECUTE FUNCTION public.tg_delomrade_scope_guard();

CREATE POLICY akt_delomrade_write ON public.aktivitet FOR ALL TO authenticated USING(public.kan_redigera_ett_mal(auth.uid(),mal_id)) WITH CHECK(public.kan_redigera_ett_mal(auth.uid(),mal_id));

CREATE POLICY matt_delomrade_write ON public.matt FOR ALL TO authenticated USING(public.kan_redigera_ett_mal(auth.uid(),mal_id)) WITH CHECK(public.kan_redigera_ett_mal(auth.uid(),mal_id));

CREATE POLICY ma_delomrade_write ON public.mal_ansvarig FOR ALL TO authenticated USING(public.kan_redigera_ett_mal(auth.uid(),mal_id)) WITH CHECK(public.kan_redigera_ett_mal(auth.uid(),mal_id));

CREATE POLICY mu_delomrade_write ON public.mal_uppgift FOR ALL TO authenticated USING(public.kan_redigera_ett_mal(auth.uid(),mal_id)) WITH CHECK(public.kan_redigera_ett_mal(auth.uid(),mal_id));

CREATE POLICY mp_delomrade_insert ON public.mal_process FOR INSERT TO authenticated WITH CHECK(public.kan_redigera_ett_mal(auth.uid(),mal_id));

CREATE POLICY mp_delomrade_delete ON public.mal_process FOR DELETE TO authenticated USING(public.kan_redigera_ett_mal(auth.uid(),mal_id));

CREATE POLICY pt_delomrade_write ON public.planeringstolkning FOR ALL TO authenticated USING(EXISTS(SELECT 1 FROM public.planeringssession s WHERE s.id=session_id AND public.kan_redigera_mal_i(auth.uid(),s.enhet_id,s.delomrade_id))) WITH CHECK(EXISTS(SELECT 1 FROM public.planeringssession s WHERE s.id=session_id AND public.kan_redigera_mal_i(auth.uid(),s.enhet_id,s.delomrade_id)));

CREATE POLICY pf_delomrade_update ON public.planeringsforslag FOR UPDATE TO authenticated USING(EXISTS(SELECT 1 FROM public.planeringssession s WHERE s.id=session_id AND public.kan_redigera_mal_i(auth.uid(),s.enhet_id,s.delomrade_id))) WITH CHECK(EXISTS(SELECT 1 FROM public.planeringssession s WHERE s.id=session_id AND public.kan_redigera_mal_i(auth.uid(),s.enhet_id,s.delomrade_id)));

CREATE POLICY pf_delomrade_delete ON public.planeringsforslag FOR DELETE TO authenticated USING(EXISTS(SELECT 1 FROM public.planeringssession s WHERE s.id=session_id AND public.kan_redigera_mal_i(auth.uid(),s.enhet_id,s.delomrade_id)));

CREATE POLICY pd_delomrade_update ON public.planeringsdeltagare FOR UPDATE TO authenticated USING(EXISTS(SELECT 1 FROM public.planeringssession s WHERE s.id=session_id AND public.kan_redigera_mal_i(auth.uid(),s.enhet_id,s.delomrade_id))) WITH CHECK(EXISTS(SELECT 1 FROM public.planeringssession s WHERE s.id=session_id AND public.kan_redigera_mal_i(auth.uid(),s.enhet_id,s.delomrade_id)));

CREATE POLICY pd_delomrade_delete ON public.planeringsdeltagare FOR DELETE TO authenticated USING(EXISTS(SELECT 1 FROM public.planeringssession s WHERE s.id=session_id AND public.kan_redigera_mal_i(auth.uid(),s.enhet_id,s.delomrade_id)));
