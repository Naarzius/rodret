-- Sanitized schema-only migration; no organization seed data.
ALTER TABLE public.planeringsforslag ADD COLUMN IF NOT EXISTS utkast jsonb;

CREATE OR REPLACE FUNCTION public.overfor_planeringssession(_session_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  s record;
  f record;
  agare_namn text;
  huvud_namn text;
  nytt_mal uuid;
  skapade uuid[] := '{}';
  m jsonb;
  a jsonb;
  an jsonb;
  pid text;
  i int;
BEGIN
  SELECT * INTO s FROM public.planeringssession WHERE id = _session_id;
  IF s.id IS NULL THEN
    RAISE EXCEPTION 'Målverkstaden hittades inte';
  END IF;
  IF NOT public.kan_redigera_mal(auth.uid(), s.enhet_id) THEN
    RAISE EXCEPTION 'Du har inte behörighet att överföra mål på den här enheten';
  END IF;

  SELECT COALESCE(p.namn, p.epost) INTO agare_namn
  FROM public.profiles p WHERE p.id = s.skapad_av;

  FOR f IN
    SELECT * FROM public.planeringsforslag
    WHERE session_id = _session_id
      AND beslut = 'beslutad'
      AND overford_mal_id IS NULL
    ORDER BY sortering, titel
  LOOP
    huvud_namn := agare_namn;
    IF f.utkast IS NOT NULL AND jsonb_typeof(f.utkast->'ansvariga') = 'array' THEN
      SELECT COALESCE(p.namn, p.epost) INTO huvud_namn
      FROM jsonb_array_elements(f.utkast->'ansvariga') x
      JOIN public.profiles p ON p.id = (x->>'user_id')::uuid
      ORDER BY (x->>'huvudansvarig')::boolean DESC NULLS LAST
      LIMIT 1;
      huvud_namn := COALESCE(huvud_namn, agare_namn);
    END IF;

    INSERT INTO public.verksamhetsmal (titel, beskrivning, enhet_id, affarsplansmal_id, agare, ar, status, skapad_av)
    VALUES (
      f.titel,
      CASE WHEN f.utkast IS NOT NULL THEN NULLIF(f.utkast->>'beskrivning', '')
      ELSE NULLIF(
        TRIM(BOTH FROM
          COALESCE(f.motivering, '')
          || CASE WHEN COALESCE(TRIM(BOTH FROM f.hur_vet_vi), '') <> ''
                  THEN E'\n\nSå vet vi att vi lyckats: ' || f.hur_vet_vi
                  ELSE '' END
        ), '') END,
      s.enhet_id,
      f.affarsplansmal_id,
      huvud_namn,
      s.ar,
      'utkast',
      auth.uid()
    )
    RETURNING id INTO nytt_mal;

    IF f.utkast IS NOT NULL THEN
      i := 0;
      FOR m IN SELECT * FROM jsonb_array_elements(COALESCE(f.utkast->'matt', '[]'::jsonb)) LOOP
        IF COALESCE(TRIM(m->>'namn'), '') <> '' THEN
          INSERT INTO public.matt (mal_id, namn, enhet_text, malvarde, utgangsvarde, riktning, frekvens, kalla, ansvarig, ansvarig_user_id, typ, delmal, sortering)
          VALUES (
            nytt_mal, TRIM(m->>'namn'), NULLIF(TRIM(m->>'enhet_text'), ''),
            CASE WHEN m->>'typ' = 'tal' AND COALESCE(m->>'malvarde','') <> '' THEN (m->>'malvarde')::numeric END,
            CASE WHEN m->>'typ' = 'tal' AND COALESCE(m->>'utgangsvarde','') <> '' THEN (m->>'utgangsvarde')::numeric END,
            COALESCE(m->>'riktning', 'upp'), COALESCE(m->>'frekvens', 'ar'),
            NULLIF(TRIM(m->>'kalla'), ''), NULLIF(TRIM(m->>'ansvarig'), ''),
            NULLIF(m->>'ansvarig_user_id', '')::uuid,
            COALESCE(m->>'typ', 'tal'),
            CASE WHEN m->>'typ' = 'tal' THEN COALESCE(m->'delmal', '[]'::jsonb) ELSE '[]'::jsonb END,
            i
          );
          i := i + 1;
        END IF;
      END LOOP;

      FOR a IN SELECT * FROM jsonb_array_elements(COALESCE(f.utkast->'aktiviteter', '[]'::jsonb)) LOOP
        IF COALESCE(TRIM(a->>'titel'), '') <> '' THEN
          INSERT INTO public.aktivitet (mal_id, titel, beskrivning, ansvarig, deadline, status)
          VALUES (nytt_mal, TRIM(a->>'titel'), NULLIF(a->>'beskrivning', ''), NULLIF(a->>'ansvarig', ''),
                  NULLIF(a->>'deadline', '')::date, 'ej_pabörjad');
        END IF;
      END LOOP;

      FOR an IN SELECT * FROM jsonb_array_elements(COALESCE(f.utkast->'ansvariga', '[]'::jsonb)) LOOP
        INSERT INTO public.mal_ansvarig (mal_id, user_id, huvudansvarig)
        VALUES (nytt_mal, (an->>'user_id')::uuid, COALESCE((an->>'huvudansvarig')::boolean, false))
        ON CONFLICT DO NOTHING;
      END LOOP;

      FOR pid IN SELECT jsonb_array_elements_text(COALESCE(f.utkast->'processIds', '[]'::jsonb)) LOOP
        INSERT INTO public.mal_process (mal_id, process_id) VALUES (nytt_mal, pid::uuid) ON CONFLICT DO NOTHING;
      END LOOP;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM public.mal_ansvarig WHERE mal_id = nytt_mal) AND s.skapad_av IS NOT NULL THEN
      INSERT INTO public.mal_ansvarig (mal_id, user_id, huvudansvarig)
      VALUES (nytt_mal, s.skapad_av, true)
      ON CONFLICT DO NOTHING;
    END IF;

    INSERT INTO public.mal_historik (mal_id, handelse, fran_varde, utford_av, utford_av_namn)
    VALUES (nytt_mal, 'Skapad i Målverkstaden', s.titel, auth.uid(), agare_namn);

    UPDATE public.planeringsforslag SET overford_mal_id = nytt_mal WHERE id = f.id;
    skapade := skapade || nytt_mal;
  END LOOP;

  UPDATE public.planeringssession
  SET status = 'overford', overford_at = now(), overford_av = auth.uid()
  WHERE id = _session_id;

  RETURN jsonb_build_object('antal', COALESCE(array_length(skapade, 1), 0), 'mal_ids', to_jsonb(skapade));
END;
$$;

REVOKE ALL ON FUNCTION public.overfor_planeringssession(uuid) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.overfor_planeringssession(uuid) TO authenticated;
