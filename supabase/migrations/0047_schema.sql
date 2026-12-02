-- Sanitized schema-only migration; no organization seed data.
CREATE TYPE public.planeringssession_status AS ENUM ('forbereds', 'pagaende', 'avslutad', 'overford');

CREATE TYPE public.planeringsforslag_beslut AS ENUM ('oprovat', 'beslutad', 'parkerad', 'forkastad');

CREATE TABLE public.planeringssession (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  enhet_id uuid NOT NULL REFERENCES public.organisationsenhet(id) ON DELETE CASCADE,
  ar integer NOT NULL,
  titel text NOT NULL,
  datum date,
  status public.planeringssession_status NOT NULL DEFAULT 'forbereds',
  anonyma_forslag boolean NOT NULL DEFAULT true,
  max_antal_mal integer NOT NULL DEFAULT 5,
  deltagare text,
  skapad_av uuid REFERENCES auth.users(id),
  overford_at timestamptz,
  overford_av uuid REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.planeringssession TO authenticated;

GRANT ALL ON public.planeringssession TO service_role;

ALTER TABLE public.planeringssession ENABLE ROW LEVEL SECURITY;

CREATE POLICY ps_read ON public.planeringssession
  FOR SELECT TO authenticated
  USING (public.has_enhet_access(auth.uid(), enhet_id));

CREATE POLICY ps_write ON public.planeringssession
  FOR ALL TO authenticated
  USING (public.kan_redigera_mal(auth.uid(), enhet_id))
  WITH CHECK (public.kan_redigera_mal(auth.uid(), enhet_id));

CREATE TRIGGER trg_planeringssession_updated
  BEFORE UPDATE ON public.planeringssession
  FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();

CREATE INDEX idx_planeringssession_enhet_ar ON public.planeringssession(enhet_id, ar);

CREATE TABLE public.planeringstolkning (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id uuid NOT NULL REFERENCES public.planeringssession(id) ON DELETE CASCADE,
  affarsplansmal_id uuid NOT NULL REFERENCES public.affarsplansmal(id) ON DELETE CASCADE,
  var_paverkar_vi text,
  vad_gor_vi_redan text,
  vad_behover_forandras text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (session_id, affarsplansmal_id)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.planeringstolkning TO authenticated;

GRANT ALL ON public.planeringstolkning TO service_role;

ALTER TABLE public.planeringstolkning ENABLE ROW LEVEL SECURITY;

CREATE POLICY pt_read ON public.planeringstolkning
  FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.planeringssession s
    WHERE s.id = planeringstolkning.session_id
      AND public.has_enhet_access(auth.uid(), s.enhet_id)
  ));

CREATE POLICY pt_write ON public.planeringstolkning
  FOR ALL TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.planeringssession s
    WHERE s.id = planeringstolkning.session_id
      AND public.kan_redigera_mal(auth.uid(), s.enhet_id)
  ))
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.planeringssession s
    WHERE s.id = planeringstolkning.session_id
      AND public.kan_redigera_mal(auth.uid(), s.enhet_id)
  ));

CREATE TRIGGER trg_planeringstolkning_updated
  BEFORE UPDATE ON public.planeringstolkning
  FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();

CREATE TABLE public.planeringsforslag (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id uuid NOT NULL REFERENCES public.planeringssession(id) ON DELETE CASCADE,
  malomrade_id uuid REFERENCES public.malomrade(id) ON DELETE SET NULL,
  affarsplansmal_id uuid REFERENCES public.affarsplansmal(id) ON DELETE SET NULL,
  titel text NOT NULL,
  motivering text,
  hur_vet_vi text,
  forslagsstallare_id uuid REFERENCES auth.users(id),
  forslagsstallare_namn text,
  beslut public.planeringsforslag_beslut NOT NULL DEFAULT 'oprovat',
  beslutskommentar text,
  sortering integer NOT NULL DEFAULT 0,
  overford_mal_id uuid REFERENCES public.verksamhetsmal(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.planeringsforslag TO authenticated;

GRANT ALL ON public.planeringsforslag TO service_role;

ALTER TABLE public.planeringsforslag ENABLE ROW LEVEL SECURITY;

CREATE POLICY pf_read ON public.planeringsforslag
  FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.planeringssession s
    WHERE s.id = planeringsforslag.session_id
      AND public.has_enhet_access(auth.uid(), s.enhet_id)
  ));

CREATE POLICY pf_insert ON public.planeringsforslag
  FOR INSERT TO authenticated
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.planeringssession s
    WHERE s.id = planeringsforslag.session_id
      AND public.has_enhet_access(auth.uid(), s.enhet_id)
  ));

CREATE POLICY pf_update ON public.planeringsforslag
  FOR UPDATE TO authenticated
  USING (
    forslagsstallare_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.planeringssession s
      WHERE s.id = planeringsforslag.session_id
        AND public.kan_redigera_mal(auth.uid(), s.enhet_id)
    )
  )
  WITH CHECK (
    forslagsstallare_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.planeringssession s
      WHERE s.id = planeringsforslag.session_id
        AND public.kan_redigera_mal(auth.uid(), s.enhet_id)
    )
  );

CREATE POLICY pf_delete ON public.planeringsforslag
  FOR DELETE TO authenticated
  USING (
    forslagsstallare_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.planeringssession s
      WHERE s.id = planeringsforslag.session_id
        AND public.kan_redigera_mal(auth.uid(), s.enhet_id)
    )
  );

CREATE TRIGGER trg_planeringsforslag_updated
  BEFORE UPDATE ON public.planeringsforslag
  FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();

CREATE INDEX idx_planeringsforslag_session ON public.planeringsforslag(session_id);

CREATE UNIQUE INDEX uq_planeringsforslag_overfort_mal
  ON public.planeringsforslag(overford_mal_id)
  WHERE overford_mal_id IS NOT NULL;

CREATE TABLE public.planeringsrost (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  forslag_id uuid NOT NULL REFERENCES public.planeringsforslag(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (forslag_id, user_id)
);

GRANT SELECT, INSERT, DELETE ON public.planeringsrost TO authenticated;

GRANT ALL ON public.planeringsrost TO service_role;

ALTER TABLE public.planeringsrost ENABLE ROW LEVEL SECURITY;

CREATE POLICY pr_read ON public.planeringsrost
  FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.planeringsforslag f
    JOIN public.planeringssession s ON s.id = f.session_id
    WHERE f.id = planeringsrost.forslag_id
      AND public.has_enhet_access(auth.uid(), s.enhet_id)
  ));

CREATE POLICY pr_insert ON public.planeringsrost
  FOR INSERT TO authenticated
  WITH CHECK (
    user_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.planeringsforslag f
      JOIN public.planeringssession s ON s.id = f.session_id
      WHERE f.id = planeringsrost.forslag_id
        AND public.has_enhet_access(auth.uid(), s.enhet_id)
    )
  );

CREATE POLICY pr_delete ON public.planeringsrost
  FOR DELETE TO authenticated
  USING (user_id = auth.uid());

CREATE OR REPLACE FUNCTION public.overfor_planeringssession(_session_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  s record;
  f record;
  agare_namn text;
  nytt_mal uuid;
  skapade uuid[] := '{}';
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
    INSERT INTO public.verksamhetsmal (titel, beskrivning, enhet_id, affarsplansmal_id, agare, ar, status, skapad_av)
    VALUES (
      f.titel,
      NULLIF(
        TRIM(BOTH FROM
          COALESCE(f.motivering, '')
          || CASE WHEN COALESCE(TRIM(BOTH FROM f.hur_vet_vi), '') <> ''
                  THEN E'\n\nSå vet vi att vi lyckats: ' || f.hur_vet_vi
                  ELSE '' END
        ), ''),
      s.enhet_id,
      f.affarsplansmal_id,
      agare_namn,
      s.ar,
      'utkast',
      auth.uid()
    )
    RETURNING id INTO nytt_mal;

    IF s.skapad_av IS NOT NULL THEN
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
