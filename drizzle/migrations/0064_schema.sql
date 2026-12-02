-- Sanitized schema-only migration; no organization seed data.
CREATE OR REPLACE FUNCTION public.notis_raderat_mottagare(_tabell text, _rad jsonb)
RETURNS uuid
LANGUAGE plpgsql IMMUTABLE
SET search_path = public, pg_temp
AS $$
DECLARE kandidat text;
BEGIN
  kandidat := CASE _tabell
    WHEN 'aktivitet' THEN _rad->>'ansvarig_user_id'
    WHEN 'matt' THEN _rad->>'ansvarig_user_id'
    WHEN 'mal_uppgift' THEN _rad->>'ansvarig_user_id'
    WHEN 'risk' THEN _rad->>'agare'
    WHEN 'kontrollmoment' THEN _rad->>'ansvarig'
    WHEN 'risk_atgard' THEN _rad->>'ansvarig'
    WHEN 'do_kort' THEN _rad->>'tilldelad_user_id'
    ELSE NULL
  END;
  RETURN nullif(kandidat, '')::uuid;
EXCEPTION WHEN invalid_text_representation THEN
  RETURN NULL;
END;
$$;

REVOKE ALL ON FUNCTION public.notis_raderat_mottagare(text, jsonb) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.notis_raderat_mottagare(text, jsonb) TO service_role;

CREATE OR REPLACE FUNCTION public.tg_notis_raderat_arbete()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE j jsonb := to_jsonb(OLD); u uuid;
BEGIN
  u := public.notis_raderat_mottagare(TG_TABLE_NAME, j);
  IF u IS NOT NULL AND u IS DISTINCT FROM auth.uid() THEN
    INSERT INTO public.notifikation(user_id, typ, titel, meddelande, lank)
    VALUES (u, 'arbete_borttaget', 'Ett arbete du ansvarade för har tagits bort', coalesce(j->>'titel', j->>'namn', j->>'text', 'Uppgift'), '/hem');
  END IF;
  RETURN OLD;
END;
$$;

REVOKE ALL ON FUNCTION public.tg_notis_raderat_arbete() FROM PUBLIC, anon, authenticated;
