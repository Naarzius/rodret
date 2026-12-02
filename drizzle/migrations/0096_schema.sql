-- Sanitized schema-only migration; no organization seed data.
ALTER TABLE public.risk ADD COLUMN hantering_enhet text;

CREATE TABLE public.risk_mal (
 risk_id uuid NOT NULL REFERENCES public.risk(id) ON DELETE CASCADE,
 mal_id uuid NOT NULL REFERENCES public.verksamhetsmal(id) ON DELETE CASCADE,
 PRIMARY KEY (risk_id, mal_id)
);

GRANT SELECT, INSERT, DELETE ON public.risk_mal TO authenticated;

GRANT ALL ON public.risk_mal TO service_role;

ALTER TABLE public.risk_mal ENABLE ROW LEVEL SECURITY;

CREATE POLICY risk_mal_read ON public.risk_mal FOR SELECT TO authenticated USING (public.ik_kan_se_risk(auth.uid(),risk_id));

CREATE POLICY risk_mal_insert ON public.risk_mal FOR INSERT TO authenticated WITH CHECK (
 EXISTS (SELECT 1 FROM public.risk r JOIN public.internkontrollplan p ON p.id=r.plan_id JOIN public.verksamhetsmal m ON m.id=mal_id WHERE r.id=risk_id AND public.kan_internkontroll(auth.uid(),p.enhet_id) AND m.enhet_id=p.enhet_id AND m.ar=p.ar)
);

CREATE POLICY risk_mal_delete ON public.risk_mal FOR DELETE TO authenticated USING (
 EXISTS (SELECT 1 FROM public.risk r JOIN public.internkontrollplan p ON p.id=r.plan_id WHERE r.id=risk_id AND public.kan_internkontroll(auth.uid(),p.enhet_id))
);

CREATE INDEX risk_mal_goal_idx ON public.risk_mal(mal_id);

CREATE OR REPLACE FUNCTION public.tg_risk_mal_legacy() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF TG_OP='UPDATE' AND OLD.mal_id IS DISTINCT FROM NEW.mal_id AND OLD.mal_id IS NOT NULL THEN
  DELETE FROM public.risk_mal WHERE risk_id=NEW.id AND mal_id=OLD.mal_id;
 END IF;
 IF NEW.mal_id IS NOT NULL THEN INSERT INTO public.risk_mal(risk_id,mal_id) VALUES(NEW.id,NEW.mal_id) ON CONFLICT DO NOTHING; END IF;
 RETURN NEW;
END $$;

CREATE TRIGGER risk_mal_legacy AFTER INSERT OR UPDATE OF mal_id ON public.risk FOR EACH ROW EXECUTE FUNCTION public.tg_risk_mal_legacy();

CREATE OR REPLACE FUNCTION public.satt_risk_mal(_risk_id uuid,_mal_ids uuid[]) RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path=public AS $$
DECLARE _r public.risk; _p public.internkontrollplan; _m uuid;
BEGIN
 SELECT * INTO _r FROM public.risk WHERE id=_risk_id FOR UPDATE;
 SELECT * INTO _p FROM public.internkontrollplan WHERE id=_r.plan_id;
 IF auth.uid() IS NULL OR _r.id IS NULL OR NOT public.kan_internkontroll(auth.uid(),_p.enhet_id) THEN RAISE EXCEPTION 'Du saknar rätt att ändra riskens målkopplingar'; END IF;
 FOREACH _m IN ARRAY coalesce(_mal_ids,'{}'::uuid[]) LOOP
  IF _m IS NULL OR NOT EXISTS(SELECT 1 FROM public.verksamhetsmal m WHERE m.id=_m AND m.enhet_id=_p.enhet_id AND m.ar=_p.ar) THEN RAISE EXCEPTION 'Välj verksamhetsmål för riskens enhet och år'; END IF;
 END LOOP;
 UPDATE public.risk SET mal_id=(_mal_ids)[1] WHERE id=_risk_id;
 DELETE FROM public.risk_mal WHERE risk_id=_risk_id;
 INSERT INTO public.risk_mal(risk_id,mal_id) SELECT _risk_id,x FROM unnest(coalesce(_mal_ids,'{}'::uuid[])) x ON CONFLICT DO NOTHING;
END $$;

REVOKE ALL ON FUNCTION public.satt_risk_mal(uuid,uuid[]) FROM PUBLIC,anon;

GRANT EXECUTE ON FUNCTION public.satt_risk_mal(uuid,uuid[]) TO authenticated;

REVOKE ALL ON FUNCTION public.tg_risk_mal_legacy() FROM PUBLIC,anon,authenticated;
