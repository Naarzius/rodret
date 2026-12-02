-- Sanitized schema-only migration; no organization seed data.
ALTER TABLE public.risk ADD COLUMN ikp_beslutskalla text, ADD COLUMN ikp_beslutsdatum date;

ALTER TABLE public.risk ADD CONSTRAINT risk_ikp_beslutskalla_check CHECK (ikp_beslutskalla IN ('internkontrollansvarig','ledningsgruppen'));

CREATE OR REPLACE FUNCTION public.tg_risk_ikp_guard()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _rpc boolean := coalesce(current_setting('rodret.ikp_beslut',true),'') = 'on';
BEGIN
 IF TG_OP = 'INSERT' THEN
  NEW.ikp_status := 'foreslagen'; NEW.ikp_kommentar := NULL; NEW.ikp_ledning_datum := NULL;
  NEW.ikp_beslutad_av := NULL; NEW.ikp_beslutad_at := NULL; NEW.ikp_beslutskalla := NULL; NEW.ikp_beslutsdatum := NULL;
  NEW.ikp_foreslagen_av := coalesce(NEW.skapad_av,auth.uid()); NEW.ikp_foreslagen_at := now();
 ELSIF NOT _rpc THEN
  NEW.ikp_status := OLD.ikp_status; NEW.ikp_kommentar := OLD.ikp_kommentar; NEW.ikp_ledning_datum := OLD.ikp_ledning_datum;
  NEW.ikp_beslutad_av := OLD.ikp_beslutad_av; NEW.ikp_beslutad_at := OLD.ikp_beslutad_at;
  NEW.ikp_beslutskalla := OLD.ikp_beslutskalla; NEW.ikp_beslutsdatum := OLD.ikp_beslutsdatum;
  NEW.ikp_foreslagen_av := OLD.ikp_foreslagen_av; NEW.ikp_foreslagen_at := OLD.ikp_foreslagen_at;
 END IF;
 NEW.till_ikp := (NEW.ikp_status = 'i_planen'); RETURN NEW;
END $$;

CREATE OR REPLACE FUNCTION public.ikp_registrera_hantering(_risk_id uuid,_status text,_kommentar text,_ledning_datum date,_beslutskalla text,_beslutsdatum date)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _r public.risk; _beslut boolean := _status IN ('i_planen','pa_enheten');
BEGIN
 IF auth.uid() IS NULL OR NOT public.kan_bereda_ikp(auth.uid()) THEN RAISE EXCEPTION 'Bara internkontrollansvarig eller admin kan hantera internkontrollplanen'; END IF;
 IF _status IS NULL OR _status NOT IN ('under_beredning','till_ledning','i_planen','pa_enheten') THEN RAISE EXCEPTION 'Ogiltig status'; END IF;
 SELECT * INTO _r FROM public.risk WHERE id = _risk_id FOR UPDATE;
 IF _r.id IS NULL THEN RAISE EXCEPTION 'Risken finns inte'; END IF;
 IF _beslut THEN
  IF _beslutskalla IS NULL OR _beslutskalla NOT IN ('internkontrollansvarig','ledningsgruppen') THEN RAISE EXCEPTION 'Ange vem som fattat beslutet'; END IF;
  IF _beslutsdatum IS NULL OR _beslutsdatum > CURRENT_DATE THEN RAISE EXCEPTION 'Ange ett beslutsdatum som inte ligger i framtiden'; END IF;
  IF nullif(trim(coalesce(_kommentar,'')),'') IS NULL THEN RAISE EXCEPTION 'Skriv en beslutsmotivering'; END IF;
  IF _beslutskalla = 'ledningsgruppen' AND _r.ikp_status <> 'till_ledning' THEN RAISE EXCEPTION 'Risken ska först ingå i förslaget till ledningsgruppen'; END IF;
 ELSIF _status = 'till_ledning' AND _r.ikp_status <> 'under_beredning' THEN RAISE EXCEPTION 'Börja granska risken innan den läggs i förslaget';
 END IF;
 IF _r.ikp_status IN ('i_planen','pa_enheten') AND _status <> 'under_beredning' THEN RAISE EXCEPTION 'Öppna risken för ny granskning innan ett nytt beslut registreras'; END IF;
 PERFORM set_config('rodret.ikp_beslut','on',true);
 UPDATE public.risk SET ikp_status=_status,ikp_kommentar=nullif(trim(coalesce(_kommentar,'')),''),ikp_ledning_datum=_ledning_datum,
 ikp_beslutskalla=CASE WHEN _beslut THEN _beslutskalla ELSE NULL END,ikp_beslutsdatum=CASE WHEN _beslut THEN _beslutsdatum ELSE NULL END,
 ikp_beslutad_av=CASE WHEN _beslut THEN auth.uid() ELSE NULL END,ikp_beslutad_at=CASE WHEN _beslut THEN now() ELSE NULL END WHERE id=_risk_id RETURNING * INTO _r;
 PERFORM set_config('rodret.ikp_beslut','off',true);
 IF _beslut THEN
 INSERT INTO public.notifikation(user_id,typ,titel,meddelande,lank,handelse_nyckel)
 SELECT DISTINCT u,'risk_ikp_beslut',CASE WHEN _status='i_planen' THEN 'Risken tas med i internkontrollplanen' ELSE 'Risken hanteras på enheten' END,
 _r.titel || ' – Beslut av ' || CASE WHEN _beslutskalla='ledningsgruppen' THEN 'ledningsgruppen' ELSE 'internkontrollansvarig' END || ' ' || _beslutsdatum::text || ' – ' || _r.ikp_kommentar,
 '/intern-kontroll/risk/'||_r.id,'risk_ikp:'||_r.id||':'||_status||':'||extract(epoch from now())::bigint
 FROM unnest(ARRAY[_r.ikp_foreslagen_av,_r.skapad_av,_r.agare]) AS u WHERE u IS NOT NULL AND u IS DISTINCT FROM auth.uid() ON CONFLICT DO NOTHING;
 END IF;
END $$;

REVOKE ALL ON FUNCTION public.ikp_registrera_hantering(uuid,text,text,date,text,date) FROM public,anon;

GRANT EXECUTE ON FUNCTION public.ikp_registrera_hantering(uuid,text,text,date,text,date) TO authenticated;

CREATE OR REPLACE FUNCTION public.ikp_hantera_risk(_risk_id uuid,_status text,_kommentar text,_ledning_datum date)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 PERFORM public.ikp_registrera_hantering(_risk_id,_status,_kommentar,_ledning_datum,NULL,NULL);
END $$;
