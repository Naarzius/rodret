-- Sanitized schema-only migration; no organization seed data.
ALTER TABLE public.period_deadline ADD COLUMN IF NOT EXISTS oppnar date;

CREATE TABLE public.period_oppning (
  ar integer NOT NULL,
  period period_typ NOT NULL,
  oppnad_at timestamptz NOT NULL DEFAULT now(),
  oppnad_av uuid,
  oppnad_av_namn text,
  PRIMARY KEY (ar, period)
);

GRANT SELECT, INSERT, DELETE ON public.period_oppning TO authenticated;

GRANT ALL ON public.period_oppning TO service_role;

ALTER TABLE public.period_oppning ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Alla ser upplåsta perioder" ON public.period_oppning FOR SELECT TO authenticated USING (true);

CREATE POLICY "Admin låser upp period" ON public.period_oppning FOR INSERT TO authenticated WITH CHECK (public.has_role(auth.uid(),'admin'));

CREATE POLICY "Admin tar bort upplåsning" ON public.period_oppning FOR DELETE TO authenticated USING (public.has_role(auth.uid(),'admin'));

DROP POLICY IF EXISTS "Admin/controller låser" ON public.period_las;

DROP POLICY IF EXISTS "Admin/controller låser upp" ON public.period_las;

CREATE POLICY "Admin låser" ON public.period_las FOR INSERT TO authenticated WITH CHECK (public.has_role(auth.uid(),'admin'));

CREATE POLICY "Admin låser upp" ON public.period_las FOR DELETE TO authenticated USING (public.has_role(auth.uid(),'admin'));

CREATE OR REPLACE FUNCTION public.period_oppen(_ar integer, _period period_typ)
RETURNS boolean LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE d record; typ_text text;
BEGIN
  IF EXISTS (SELECT 1 FROM public.period_las WHERE ar = _ar AND period = _period) THEN RETURN false; END IF;
  IF EXISTS (SELECT 1 FROM public.period_oppning WHERE ar = _ar AND period = _period) THEN RETURN true; END IF;
  typ_text := CASE _period WHEN 'Budget' THEN 'budget' WHEN 'T1' THEN 'prognos_t1' WHEN 'T2' THEN 'prognos_t2'
                           WHEN 'T3' THEN 'prognos_t3' WHEN 'Bokslut' THEN 'bokslut' ELSE NULL END;
  IF typ_text IS NULL THEN RETURN true; END IF;
  SELECT * INTO d FROM public.period_deadline WHERE ar = _ar AND typ::text = typ_text ORDER BY deadline LIMIT 1;
  IF d.id IS NULL THEN RETURN true; END IF;
  RETURN CURRENT_DATE >= COALESCE(d.oppnar, d.deadline - 45) AND CURRENT_DATE <= d.deadline + 14;
END; $$;

CREATE OR REPLACE FUNCTION public.tg_block_last_period()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE r record;
BEGIN
  IF TG_OP = 'DELETE' THEN r := OLD; ELSE r := NEW; END IF;
  IF NOT public.period_oppen(r.ar, r.period) THEN
    RAISE EXCEPTION 'Perioden % % är stängd för rapportering. En administratör behöver låsa upp den.', r.period, r.ar USING ERRCODE = 'check_violation';
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END; $$;
