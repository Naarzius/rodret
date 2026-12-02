-- Sanitized schema-only migration; no organization seed data.
CREATE TABLE public.period_las (
  ar integer NOT NULL,
  period period_typ NOT NULL,
  last_at timestamptz NOT NULL DEFAULT now(),
  last_av uuid,
  last_av_namn text,
  PRIMARY KEY (ar, period)
);

GRANT SELECT, INSERT, DELETE ON public.period_las TO authenticated;

GRANT ALL ON public.period_las TO service_role;

ALTER TABLE public.period_las ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Alla inloggade ser låsta perioder" ON public.period_las FOR SELECT TO authenticated USING (true);

CREATE POLICY "Admin/controller låser" ON public.period_las FOR INSERT TO authenticated
  WITH CHECK (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'controller'));

CREATE POLICY "Admin/controller låser upp" ON public.period_las FOR DELETE TO authenticated
  USING (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'controller'));

CREATE OR REPLACE FUNCTION public.tg_block_last_period()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE r record; p period_typ; a integer;
BEGIN
  IF TG_OP = 'DELETE' THEN r := OLD; ELSE r := NEW; END IF;
  p := r.period; a := r.ar;
  IF EXISTS (SELECT 1 FROM public.period_las WHERE ar = a AND period = p) THEN
    RAISE EXCEPTION 'Perioden % % är låst. Ingen rapportering är möjlig.', p, a USING ERRCODE = 'check_violation';
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END; $$;

CREATE TRIGGER trg_last_period BEFORE INSERT OR UPDATE OR DELETE ON public.uppfoljning FOR EACH ROW EXECUTE FUNCTION public.tg_block_last_period();

CREATE TRIGGER trg_last_period BEFORE INSERT OR UPDATE OR DELETE ON public.ekonomikommentar FOR EACH ROW EXECUTE FUNCTION public.tg_block_last_period();

CREATE TRIGGER trg_last_period BEFORE INSERT OR UPDATE OR DELETE ON public.enhet_uppfoljning FOR EACH ROW EXECUTE FUNCTION public.tg_block_last_period();

CREATE TRIGGER trg_last_period BEFORE INSERT OR UPDATE OR DELETE ON public.mattvarde FOR EACH ROW EXECUTE FUNCTION public.tg_block_last_period();
