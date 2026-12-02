-- Sanitized schema-only migration; no organization seed data.
ALTER TABLE public.risk
  ADD COLUMN ikp_status text NOT NULL DEFAULT 'ej_foreslagen',
  ADD COLUMN ikp_kommentar text,
  ADD COLUMN ikp_ledning_datum date,
  ADD COLUMN ikp_beslutad_av uuid,
  ADD COLUMN ikp_beslutad_at timestamptz,
  ADD COLUMN ikp_foreslagen_av uuid,
  ADD COLUMN ikp_foreslagen_at timestamptz;

ALTER TABLE public.risk ADD CONSTRAINT risk_ikp_status_check
  CHECK (ikp_status IN ('ej_foreslagen','foreslagen','under_beredning','till_ledning','i_planen','pa_enheten'));

CREATE OR REPLACE FUNCTION public.kan_bereda_ikp(_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public.has_role(_user_id,'admin') OR public.has_role(_user_id,'internkontroll_ansvarig')
$$;

CREATE OR REPLACE FUNCTION public.tg_risk_ikp_guard()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _beredare boolean := public.kan_bereda_ikp(auth.uid());
  _rpc boolean := coalesce(current_setting('rodret.ikp_beslut', true),'') = 'on';
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.ikp_status NOT IN ('ej_foreslagen','foreslagen') AND NOT (_beredare OR _rpc) THEN
      NEW.ikp_status := 'foreslagen';
    END IF;
    IF NEW.ikp_status = 'foreslagen' THEN
      NEW.ikp_foreslagen_av := coalesce(NEW.ikp_foreslagen_av, auth.uid());
      NEW.ikp_foreslagen_at := now();
    END IF;
  ELSE
    IF NOT (_beredare OR _rpc) THEN
      -- Enheten får bara föreslå eller dra tillbaka ett förslag som ännu inte behandlats.
      IF NEW.ikp_status IS DISTINCT FROM OLD.ikp_status THEN
        IF NOT (OLD.ikp_status IN ('ej_foreslagen','foreslagen') AND NEW.ikp_status IN ('ej_foreslagen','foreslagen')) THEN
          RAISE EXCEPTION 'Bara internkontrollansvarig kan ändra riskens beredning till internkontrollplanen';
        END IF;
      END IF;
      NEW.ikp_kommentar := OLD.ikp_kommentar;
      NEW.ikp_ledning_datum := OLD.ikp_ledning_datum;
      NEW.ikp_beslutad_av := OLD.ikp_beslutad_av;
      NEW.ikp_beslutad_at := OLD.ikp_beslutad_at;
    END IF;
    IF NEW.ikp_status = 'foreslagen' AND OLD.ikp_status IS DISTINCT FROM 'foreslagen' THEN
      NEW.ikp_foreslagen_av := auth.uid();
      NEW.ikp_foreslagen_at := now();
    END IF;
  END IF;
  NEW.till_ikp := (NEW.ikp_status = 'i_planen');
  RETURN NEW;
END $$;

CREATE TRIGGER risk_ikp_guard BEFORE INSERT OR UPDATE ON public.risk
FOR EACH ROW EXECUTE FUNCTION public.tg_risk_ikp_guard();

CREATE OR REPLACE FUNCTION public.ikp_hantera_risk(_risk_id uuid, _status text, _kommentar text, _ledning_datum date)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _r public.risk;
BEGIN
  IF NOT public.kan_bereda_ikp(auth.uid()) THEN
    RAISE EXCEPTION 'Bara internkontrollansvarig kan hantera förslag till internkontrollplanen';
  END IF;
  IF _status NOT IN ('foreslagen','under_beredning','till_ledning','i_planen','pa_enheten') THEN
    RAISE EXCEPTION 'Ogiltig status';
  END IF;
  PERFORM set_config('rodret.ikp_beslut','on', true);
  UPDATE public.risk SET
    ikp_status = _status,
    ikp_kommentar = nullif(trim(coalesce(_kommentar,'')),''),
    ikp_ledning_datum = _ledning_datum,
    ikp_beslutad_av = CASE WHEN _status IN ('i_planen','pa_enheten') THEN auth.uid() ELSE NULL END,
    ikp_beslutad_at = CASE WHEN _status IN ('i_planen','pa_enheten') THEN now() ELSE NULL END
  WHERE id = _risk_id
  RETURNING * INTO _r;
  PERFORM set_config('rodret.ikp_beslut','off', true);
  IF _r.id IS NULL THEN RAISE EXCEPTION 'Risken finns inte'; END IF;

  IF _status IN ('i_planen','pa_enheten') THEN
    INSERT INTO public.notifikation (user_id, typ, titel, meddelande, lank, handelse_nyckel)
    SELECT DISTINCT u, 'risk_ikp_beslut',
      CASE WHEN _status = 'i_planen' THEN 'Risken tas med i internkontrollplanen' ELSE 'Risken hanteras på enheten' END,
      _r.titel || coalesce(' – ' || _r.ikp_kommentar, ''),
      '/intern-kontroll/risk/' || _r.id,
      'risk_ikp:' || _r.id || ':' || _status || ':' || extract(epoch from now())::bigint
    FROM unnest(ARRAY[_r.ikp_foreslagen_av, _r.skapad_av, _r.agare]) AS u
    WHERE u IS NOT NULL AND u IS DISTINCT FROM auth.uid()
    ON CONFLICT DO NOTHING;
  END IF;
END $$;

REVOKE ALL ON FUNCTION public.ikp_hantera_risk(uuid,text,text,date) FROM public, anon;

GRANT EXECUTE ON FUNCTION public.ikp_hantera_risk(uuid,text,text,date) TO authenticated;

GRANT EXECUTE ON FUNCTION public.kan_bereda_ikp(uuid) TO authenticated;
