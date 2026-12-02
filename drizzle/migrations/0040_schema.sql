-- Sanitized schema-only migration; no organization seed data.
CREATE OR REPLACE FUNCTION public.tg_block_stangt_ar()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  r record;
  malar integer;
BEGIN
  -- Borttagning av konto nollställer bara personreferenser; ska inte stoppas av låsta år/perioder.
  IF session_user = 'supabase_auth_admin' THEN
    IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
    RETURN NEW;
  END IF;
  IF TG_OP = 'DELETE' THEN r := OLD; ELSE r := NEW; END IF;

  CASE TG_TABLE_NAME
    WHEN 'verksamhetsmal', 'mattvarde', 'uppfoljning', 'ekonomikommentar',
         'enhet_uppfoljning', 'internkontrollplan' THEN
      malar := r.ar;
    WHEN 'aktivitet', 'matt' THEN
      SELECT vm.ar INTO malar FROM public.verksamhetsmal vm WHERE vm.id = r.mal_id;
    WHEN 'risk' THEN
      SELECT p.ar INTO malar FROM public.internkontrollplan p WHERE p.id = r.plan_id;
    WHEN 'kontrollmoment' THEN
      SELECT p.ar INTO malar
      FROM public.risk rk JOIN public.internkontrollplan p ON p.id = rk.plan_id
      WHERE rk.id = r.risk_id;
    WHEN 'kontrollutforande' THEN
      SELECT p.ar INTO malar
      FROM public.kontrollmoment km
      JOIN public.risk rk ON rk.id = km.risk_id
      JOIN public.internkontrollplan p ON p.id = rk.plan_id
      WHERE km.id = r.kontrollmoment_id;
    WHEN 'risk_atgard' THEN
      SELECT p.ar INTO malar
      FROM public.risk rk JOIN public.internkontrollplan p ON p.id = rk.plan_id
      WHERE rk.id = r.risk_id;
    ELSE
      malar := NULL;
  END CASE;

  IF malar IS NOT NULL AND public.ar_ar_last(malar, auth.uid()) THEN
    RAISE EXCEPTION 'Verksamhetsåret % är stängt. Kontakta en administratör om något behöver rättas.', malar
      USING ERRCODE = 'check_violation';
  END IF;

  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.tg_block_last_period()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE r record;
BEGIN
  IF session_user = 'supabase_auth_admin' THEN
    IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
    RETURN NEW;
  END IF;
  IF TG_OP = 'DELETE' THEN r := OLD; ELSE r := NEW; END IF;
  IF NOT public.period_oppen(r.ar, r.period) THEN
    RAISE EXCEPTION 'Perioden % % är stängd för rapportering. En administratör behöver låsa upp den.', r.period, r.ar USING ERRCODE = 'check_violation';
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END; $function$;
