-- Sanitized schema-only migration; no organization seed data.
CREATE OR REPLACE FUNCTION public.period_oppen(_ar integer, _period period_typ)
 RETURNS boolean LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
BEGIN
  IF EXISTS (SELECT 1 FROM public.period_las WHERE ar = _ar AND period = _period) THEN RETURN false; END IF;
  RETURN EXISTS (SELECT 1 FROM public.period_oppning WHERE ar = _ar AND period = _period);
END; $function$;
