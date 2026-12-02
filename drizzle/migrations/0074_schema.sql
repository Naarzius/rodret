-- Sanitized schema-only migration; no organization seed data.
CREATE OR REPLACE FUNCTION public.malverkstad_decimaltal(_v text)
RETURNS numeric LANGUAGE plpgsql IMMUTABLE SET search_path = public, pg_temp AS $$
DECLARE v text := nullif(btrim(_v), '');
BEGIN
 IF v IS NULL THEN RETURN NULL; END IF;
 RETURN replace(v, ',', '.')::numeric;
EXCEPTION WHEN invalid_text_representation THEN
 RAISE EXCEPTION 'Ange ett tal för nyckeltalet, till exempel 1,0 eller 1.0. Värdet "%" kunde inte tolkas.', _v USING ERRCODE = '22023';
END;
$$;

REVOKE ALL ON FUNCTION public.malverkstad_decimaltal(text) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.malverkstad_decimaltal(text) TO authenticated, service_role;

DO $$
DECLARE original text; updated text;
BEGIN
 SELECT pg_get_functiondef('public.overfor_planeringssession(uuid)'::regprocedure) INTO original;
 updated := replace(replace(original, '(m->>''malvarde'')::numeric', 'public.malverkstad_decimaltal(m->>''malvarde'')'), '(m->>''utgangsvarde'')::numeric', 'public.malverkstad_decimaltal(m->>''utgangsvarde'')');
 IF updated = original OR position('public.malverkstad_decimaltal(m->>''malvarde'')' IN updated) = 0 OR position('public.malverkstad_decimaltal(m->>''utgangsvarde'')' IN updated) = 0 THEN RAISE EXCEPTION 'Expected workshop numeric conversions not found'; END IF;
 EXECUTE updated;
 IF public.malverkstad_decimaltal('1,0') IS DISTINCT FROM 1.0::numeric OR public.malverkstad_decimaltal('1.0') IS DISTINCT FROM 1.0::numeric OR public.malverkstad_decimaltal(' 1,0 ') IS DISTINCT FROM 1.0::numeric OR public.malverkstad_decimaltal('') IS NOT NULL OR public.malverkstad_decimaltal('   ') IS NOT NULL OR public.malverkstad_decimaltal('-1,25') IS DISTINCT FROM -1.25::numeric OR public.malverkstad_decimaltal('0') IS DISTINCT FROM 0::numeric THEN RAISE EXCEPTION 'Workshop decimal regression failed'; END IF;
 BEGIN
  PERFORM public.malverkstad_decimaltal('fel');
  RAISE EXCEPTION 'Invalid input must not be silently accepted';
 EXCEPTION WHEN invalid_parameter_value THEN NULL;
 END;
END;
$$;
