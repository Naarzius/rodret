-- Sanitized schema-only migration; no organization seed data.
ALTER TABLE public.verksamhetsmal
  ADD COLUMN hallbarhetsomrade2_id uuid REFERENCES public.hallbarhetsomrade(id) ON DELETE SET NULL,
  ADD COLUMN hallbarhet_bidrag2 text;

ALTER TABLE public.planeringsforslag
  ADD COLUMN hallbarhetsomrade2_id uuid REFERENCES public.hallbarhetsomrade(id) ON DELETE SET NULL,
  ADD COLUMN hallbarhet2 text;

CREATE INDEX verksamhetsmal_hallbarhetsomrade2_idx ON public.verksamhetsmal(hallbarhetsomrade2_id);

CREATE INDEX planeringsforslag_hallbarhetsomrade2_idx ON public.planeringsforslag(hallbarhetsomrade2_id);

CREATE OR REPLACE FUNCTION public.tg_forslag_hallbarhet_till_mal()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.overford_mal_id IS NOT NULL AND OLD.overford_mal_id IS DISTINCT FROM NEW.overford_mal_id THEN
    UPDATE public.verksamhetsmal
    SET hallbarhetsomrade_id = NEW.hallbarhetsomrade_id,
        hallbarhet_bidrag = NULLIF(TRIM(COALESCE(NEW.hallbarhet,'')), ''),
        hallbarhetsomrade2_id = NEW.hallbarhetsomrade2_id,
        hallbarhet_bidrag2 = NULLIF(TRIM(COALESCE(NEW.hallbarhet2,'')), ''),
        har_hallbarhet = har_hallbarhet OR NEW.hallbarhetsomrade_id IS NOT NULL OR NEW.hallbarhetsomrade2_id IS NOT NULL
    WHERE id = NEW.overford_mal_id;
  END IF;
  RETURN NEW;
END $$;
