-- Sanitized schema-only migration; no organization seed data.
CREATE OR REPLACE FUNCTION public.malverkstad_decimaltal(_v text)
RETURNS numeric LANGUAGE plpgsql IMMUTABLE SET search_path = public, pg_temp AS $$
DECLARE v text := nullif(btrim(replace(replace(_v, chr(160), ' '), chr(8239), ' ')), ''); s text := ''; canonical text;
BEGIN
 IF v IS NULL THEN RETURN NULL; END IF;
 IF length(v) > 100 THEN RAISE invalid_parameter_value; END IF;
 v := replace(v, '−', '-');
 IF left(v,1) IN ('-','+') THEN s := left(v,1); v := substr(v,2); END IF;
 IF position(' ' in v)>0 THEN
  IF v !~ '^[0-9]{1,3}( [0-9]{3})+([.,][0-9]+)?$' THEN RAISE invalid_parameter_value; END IF;
  canonical := replace(replace(v,' ',''),',','.');
 ELSIF position(',' in v)>0 AND position('.' in v)>0 THEN
  IF v ~ '^[0-9]{1,3}(\.[0-9]{3})+,[0-9]+$' THEN canonical := replace(replace(v,'.',''),',','.');
  ELSIF v ~ '^[0-9]{1,3}(,[0-9]{3})+\.[0-9]+$' THEN canonical := replace(v,',','');
  ELSE RAISE invalid_parameter_value; END IF;
 ELSIF position(',' in v)>0 THEN
  IF v ~ '^[0-9]+,[0-9]+$' THEN canonical := replace(v,',','.');
  ELSIF v ~ '^[0-9]{1,3}(,[0-9]{3}){2,}$' THEN canonical := replace(v,',','');
  ELSE RAISE invalid_parameter_value; END IF;
 ELSIF v ~ '^[0-9]{1,3}(\.[0-9]{3})+$' THEN canonical := replace(v,'.','');
 ELSE
  IF v !~ '^[0-9]+(\.[0-9]+)?$' THEN RAISE invalid_parameter_value; END IF;
  canonical := v;
 END IF;
 RETURN (s || canonical)::numeric;
EXCEPTION WHEN invalid_parameter_value OR invalid_text_representation THEN
 RAISE EXCEPTION 'Skriv ett tal, till exempel 1 234,56 eller 1,234.56. Tvetydiga tal tolkas europeiskt: 1,234 är ett decimaltal och 1.234 är 1 234. Ta bort enheter och annan text och försök igen.' USING ERRCODE='22023';
END $$;

REVOKE ALL ON FUNCTION public.malverkstad_decimaltal(text) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.malverkstad_decimaltal(text) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.normalisera_mattutkast_tal() RETURNS trigger LANGUAGE plpgsql SET search_path=public,pg_temp AS $$
DECLARE m jsonb; d jsonb; rows jsonb := '[]'::jsonb; ds jsonb; k text; v numeric;
BEGIN
 IF NEW.utkast IS NULL OR jsonb_typeof(NEW.utkast->'matt') IS DISTINCT FROM 'array' THEN RETURN NEW; END IF;
 FOR m IN SELECT value FROM jsonb_array_elements(NEW.utkast->'matt') LOOP
  IF coalesce(m->>'typ','tal') <> 'bedomning' THEN
   FOREACH k IN ARRAY ARRAY['malvarde','utgangsvarde'] LOOP
    v := CASE WHEN jsonb_typeof(m->k)='number' THEN (m->>k)::numeric ELSE public.malverkstad_decimaltal(m->>k) END;
    m := jsonb_set(m,ARRAY[k],to_jsonb(coalesce(replace(v::text,'.',','),'')),true);
   END LOOP;
   IF jsonb_typeof(m->'delmal')='array' THEN
    ds := '[]'::jsonb;
    FOR d IN SELECT value FROM jsonb_array_elements(m->'delmal') LOOP
     v := CASE WHEN jsonb_typeof(d->'varde')='number' THEN (d->>'varde')::numeric ELSE public.malverkstad_decimaltal(d->>'varde') END;
     ds := ds || jsonb_build_array(jsonb_set(d,'{varde}',to_jsonb(coalesce(replace(v::text,'.',','),'')),true));
    END LOOP;
    m := jsonb_set(m,'{delmal}',ds,true);
   END IF;
  END IF;
  rows := rows || jsonb_build_array(m);
 END LOOP;
 NEW.utkast := jsonb_set(NEW.utkast,'{matt}',rows,true);
 RETURN NEW;
END $$;

REVOKE ALL ON FUNCTION public.normalisera_mattutkast_tal() FROM PUBLIC;

CREATE TRIGGER normalisera_mattutkast_tal BEFORE INSERT OR UPDATE OF utkast ON public.planeringsforslag FOR EACH ROW EXECUTE FUNCTION public.normalisera_mattutkast_tal();

DO $$ BEGIN
 IF public.malverkstad_decimaltal('1,234.56') <> 1234.56 OR public.malverkstad_decimaltal('1.234,56') <> 1234.56 OR public.malverkstad_decimaltal('1 234,56') <> 1234.56 OR public.malverkstad_decimaltal('1,234') <> 1.234 OR public.malverkstad_decimaltal('1.234') <> 1234 OR public.malverkstad_decimaltal('1.0') <> 1 OR public.malverkstad_decimaltal('1,0') <> 1 THEN RAISE EXCEPTION 'Numeric format regression'; END IF;
END $$;
