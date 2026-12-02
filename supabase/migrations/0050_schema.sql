-- Sanitized schema-only migration; no organization seed data.
ALTER TABLE public.verksamhetsmal
  ADD COLUMN IF NOT EXISTS ar_overgripande boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS fordelat_fran_mal_id uuid REFERENCES public.verksamhetsmal(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_verksamhetsmal_fordelat_fran ON public.verksamhetsmal(fordelat_fran_mal_id);

CREATE UNIQUE INDEX IF NOT EXISTS uniq_verksamhetsmal_fordelning
  ON public.verksamhetsmal(fordelat_fran_mal_id, enhet_id)
  WHERE fordelat_fran_mal_id IS NOT NULL;

CREATE OR REPLACE FUNCTION public.fordela_overgripande_mal(_mal_id uuid, _enhet_ids uuid[])
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  m record;
  e uuid;
  nytt uuid;
  skapade uuid[] := '{}';
  hoppade integer := 0;
BEGIN
  SELECT * INTO m FROM public.verksamhetsmal WHERE id = _mal_id;
  IF m.id IS NULL THEN
    RAISE EXCEPTION 'Målet hittades inte';
  END IF;
  IF NOT public.kan_redigera_mal(auth.uid(), m.enhet_id) THEN
    RAISE EXCEPTION 'Du har inte behörighet att fördela mål från den här enheten';
  END IF;

  UPDATE public.verksamhetsmal SET ar_overgripande = true WHERE id = _mal_id AND ar_overgripande = false;

  FOREACH e IN ARRAY _enhet_ids LOOP
    -- Enheten måste ligga under den övergripande enheten i trädet.
    IF NOT EXISTS (
      WITH RECURSIVE forfader AS (
        SELECT id, parent_id FROM public.organisationsenhet WHERE id = e
        UNION ALL
        SELECT o.id, o.parent_id FROM public.organisationsenhet o
        JOIN forfader f ON o.id = f.parent_id
      )
      SELECT 1 FROM forfader WHERE id = m.enhet_id AND id <> e
    ) THEN
      RAISE EXCEPTION 'Enheten ligger inte under den övergripande enheten';
    END IF;

    IF EXISTS (
      SELECT 1 FROM public.verksamhetsmal
      WHERE fordelat_fran_mal_id = _mal_id AND enhet_id = e
    ) THEN
      hoppade := hoppade + 1;
      CONTINUE;
    END IF;

    INSERT INTO public.verksamhetsmal
      (titel, beskrivning, enhet_id, affarsplansmal_id, agare, ar, status, skapad_av, fordelat_fran_mal_id)
    VALUES
      (m.titel, m.beskrivning, e, m.affarsplansmal_id, NULL, m.ar, 'utkast', auth.uid(), _mal_id)
    RETURNING id INTO nytt;

    skapade := skapade || nytt;
  END LOOP;

  RETURN jsonb_build_object(
    'skapade', COALESCE(array_length(skapade, 1), 0),
    'hoppade', hoppade,
    'mal_ids', to_jsonb(skapade)
  );
END;
$$;

REVOKE ALL ON FUNCTION public.fordela_overgripande_mal(uuid, uuid[]) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.fordela_overgripande_mal(uuid, uuid[]) TO authenticated;
