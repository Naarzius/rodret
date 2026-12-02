-- Sanitized schema-only migration; no organization seed data.
ALTER TABLE public.risk ALTER COLUMN ikp_status SET DEFAULT 'foreslagen';

CREATE OR REPLACE FUNCTION public.tg_risk_ikp_guard()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _beredare boolean := public.kan_bereda_ikp(auth.uid());
  _rpc boolean := coalesce(current_setting('rodret.ikp_beslut', true),'') = 'on';
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NOT (_beredare OR _rpc) OR NEW.ikp_status = 'ej_foreslagen' THEN
      NEW.ikp_status := 'foreslagen';
      NEW.ikp_kommentar := NULL;
      NEW.ikp_ledning_datum := NULL;
      NEW.ikp_beslutad_av := NULL;
      NEW.ikp_beslutad_at := NULL;
    END IF;
    NEW.ikp_foreslagen_av := coalesce(NEW.ikp_foreslagen_av, NEW.skapad_av, auth.uid());
    NEW.ikp_foreslagen_at := coalesce(NEW.ikp_foreslagen_at, now());
  ELSIF NOT (_beredare OR _rpc) THEN
    -- Bara internkontrollansvarig avgör vägen till internkontrollplanen.
    NEW.ikp_status := OLD.ikp_status;
    NEW.ikp_kommentar := OLD.ikp_kommentar;
    NEW.ikp_ledning_datum := OLD.ikp_ledning_datum;
    NEW.ikp_beslutad_av := OLD.ikp_beslutad_av;
    NEW.ikp_beslutad_at := OLD.ikp_beslutad_at;
    NEW.ikp_foreslagen_av := OLD.ikp_foreslagen_av;
    NEW.ikp_foreslagen_at := OLD.ikp_foreslagen_at;
  END IF;
  NEW.till_ikp := (NEW.ikp_status = 'i_planen');
  RETURN NEW;
END $$;
