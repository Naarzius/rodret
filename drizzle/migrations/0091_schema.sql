-- Sanitized schema-only migration; no organization seed data.
ALTER TABLE public.verksamhetsmal ADD COLUMN IF NOT EXISTS hallbarhet_besvarad boolean NOT NULL DEFAULT false;

CREATE OR REPLACE FUNCTION public.krav_hallbarhet_vid_inskick()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF NEW.status = 'inskickad' AND (TG_OP = 'INSERT' OR OLD.status IS DISTINCT FROM 'inskickad') THEN
    IF NOT NEW.hallbarhet_besvarad THEN
      RAISE EXCEPTION 'Svara på frågan om målet har ett hållbarhetsperspektiv innan det skickas in.' USING ERRCODE = 'check_violation';
    END IF;
    IF NEW.har_hallbarhet AND NEW.hallbarhetsomrade_id IS NULL AND NEW.hallbarhetsomrade2_id IS NULL THEN
      RAISE EXCEPTION 'Välj vilket hållbarhetsområde målet bidrar till innan det skickas in.' USING ERRCODE = 'check_violation';
    END IF;
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS trg_krav_hallbarhet_vid_inskick ON public.verksamhetsmal;

CREATE TRIGGER trg_krav_hallbarhet_vid_inskick BEFORE INSERT OR UPDATE ON public.verksamhetsmal
FOR EACH ROW EXECUTE FUNCTION public.krav_hallbarhet_vid_inskick();

CREATE TABLE public.mal_hallbarhet_bedomning (
  mal_id uuid PRIMARY KEY REFERENCES public.verksamhetsmal(id) ON DELETE CASCADE,
  ai_har_hallbarhet boolean,
  ai_omrade_id uuid REFERENCES public.hallbarhetsomrade(id) ON DELETE SET NULL,
  ai_motivering text,
  ai_citat text,
  status text NOT NULL DEFAULT 'forslag' CHECK (status IN ('forslag','godkand','avvisad')),
  har_hallbarhet boolean,
  hallbarhetsomrade_id uuid REFERENCES public.hallbarhetsomrade(id) ON DELETE SET NULL,
  motivering text,
  bedomd_av uuid,
  bedomd_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.mal_hallbarhet_bedomning TO authenticated;

GRANT ALL ON public.mal_hallbarhet_bedomning TO service_role;

ALTER TABLE public.mal_hallbarhet_bedomning ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Målgranskare hanterar hållbarhetsbedömning" ON public.mal_hallbarhet_bedomning
  FOR ALL TO authenticated USING (public.is_granskare(auth.uid())) WITH CHECK (public.is_granskare(auth.uid()));
