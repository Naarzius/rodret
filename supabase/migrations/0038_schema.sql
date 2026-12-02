-- Sanitized schema-only migration; no organization seed data.
CREATE TYPE public.verksamhetsar_status AS ENUM ('planering', 'aktiv', 'stangt');

CREATE TABLE public.verksamhetsar (
  ar integer PRIMARY KEY,
  status public.verksamhetsar_status NOT NULL DEFAULT 'planering',
  stangd_at timestamp with time zone,
  stangd_av uuid REFERENCES auth.users(id),
  oppnad_at timestamp with time zone,
  oppnad_av uuid REFERENCES auth.users(id),
  anteckning text,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.verksamhetsar TO authenticated;

GRANT ALL ON public.verksamhetsar TO service_role;

ALTER TABLE public.verksamhetsar ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Alla inloggade kan lasa verksamhetsar"
  ON public.verksamhetsar FOR SELECT TO authenticated USING (true);

CREATE POLICY "Admin kan skapa verksamhetsar"
  ON public.verksamhetsar FOR INSERT TO authenticated
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admin kan andra verksamhetsar"
  ON public.verksamhetsar FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admin kan ta bort verksamhetsar"
  ON public.verksamhetsar FOR DELETE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

CREATE TRIGGER trg_verksamhetsar_updated
  BEFORE UPDATE ON public.verksamhetsar
  FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();

CREATE OR REPLACE FUNCTION public.ar_ar_last(_ar integer, _user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.verksamhetsar v
    WHERE v.ar = _ar AND v.status = 'stangt'
  ) AND NOT public.has_role(_user_id, 'admin');
$$;

CREATE OR REPLACE FUNCTION public.tg_block_stangt_ar()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  r record;
  malar integer;
BEGIN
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
$$;

CREATE TRIGGER trg_stangt_ar BEFORE INSERT OR UPDATE OR DELETE ON public.verksamhetsmal
  FOR EACH ROW EXECUTE FUNCTION public.tg_block_stangt_ar();

CREATE TRIGGER trg_stangt_ar BEFORE INSERT OR UPDATE OR DELETE ON public.aktivitet
  FOR EACH ROW EXECUTE FUNCTION public.tg_block_stangt_ar();

CREATE TRIGGER trg_stangt_ar BEFORE INSERT OR UPDATE OR DELETE ON public.matt
  FOR EACH ROW EXECUTE FUNCTION public.tg_block_stangt_ar();

CREATE TRIGGER trg_stangt_ar BEFORE INSERT OR UPDATE OR DELETE ON public.mattvarde
  FOR EACH ROW EXECUTE FUNCTION public.tg_block_stangt_ar();

CREATE TRIGGER trg_stangt_ar BEFORE INSERT OR UPDATE OR DELETE ON public.uppfoljning
  FOR EACH ROW EXECUTE FUNCTION public.tg_block_stangt_ar();

CREATE TRIGGER trg_stangt_ar BEFORE INSERT OR UPDATE OR DELETE ON public.ekonomikommentar
  FOR EACH ROW EXECUTE FUNCTION public.tg_block_stangt_ar();

CREATE TRIGGER trg_stangt_ar BEFORE INSERT OR UPDATE OR DELETE ON public.enhet_uppfoljning
  FOR EACH ROW EXECUTE FUNCTION public.tg_block_stangt_ar();

CREATE TRIGGER trg_stangt_ar BEFORE INSERT OR UPDATE OR DELETE ON public.internkontrollplan
  FOR EACH ROW EXECUTE FUNCTION public.tg_block_stangt_ar();

CREATE TRIGGER trg_stangt_ar BEFORE INSERT OR UPDATE OR DELETE ON public.risk
  FOR EACH ROW EXECUTE FUNCTION public.tg_block_stangt_ar();

CREATE TRIGGER trg_stangt_ar BEFORE INSERT OR UPDATE OR DELETE ON public.kontrollmoment
  FOR EACH ROW EXECUTE FUNCTION public.tg_block_stangt_ar();

CREATE TRIGGER trg_stangt_ar BEFORE INSERT OR UPDATE OR DELETE ON public.kontrollutforande
  FOR EACH ROW EXECUTE FUNCTION public.tg_block_stangt_ar();

CREATE TRIGGER trg_stangt_ar BEFORE INSERT OR UPDATE OR DELETE ON public.risk_atgard
  FOR EACH ROW EXECUTE FUNCTION public.tg_block_stangt_ar();

ALTER TABLE public.verksamhetsmal
  ADD COLUMN foregaende_mal_id uuid REFERENCES public.verksamhetsmal(id) ON DELETE SET NULL;

CREATE INDEX idx_verksamhetsmal_foregaende ON public.verksamhetsmal(foregaende_mal_id);
