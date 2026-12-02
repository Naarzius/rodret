-- Sanitized schema-only migration; no organization seed data.
ALTER TABLE public.do_board ADD COLUMN IF NOT EXISTS hela_teamet boolean NOT NULL DEFAULT true;

CREATE TABLE public.do_board_deltagare (
  board_id uuid NOT NULL REFERENCES public.do_board(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (board_id, user_id)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.do_board_deltagare TO authenticated;

GRANT ALL ON public.do_board_deltagare TO service_role;

ALTER TABLE public.do_board_deltagare ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.kan_se_board(_user_id uuid, _board_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.do_board b
    WHERE b.id = _board_id AND (
      (b.enhet_id IS NULL AND b.user_id = _user_id)
      OR (b.enhet_id IS NOT NULL AND (
        public.ar_enhetschef(_user_id, b.enhet_id)
        OR (public.has_enhet_access(_user_id, b.enhet_id) AND (
          b.hela_teamet OR b.user_id = _user_id
          OR EXISTS (SELECT 1 FROM public.do_board_deltagare d WHERE d.board_id = b.id AND d.user_id = _user_id)
        ))
      ))
    )
  )
$$;

CREATE OR REPLACE FUNCTION public.kan_se_kolumn(_user_id uuid, _kolumn_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.do_kolumn k WHERE k.id = _kolumn_id AND k.board_id IS NOT NULL AND public.kan_se_board(_user_id, k.board_id))
$$;

CREATE POLICY "Deltagare läses av de som ser boarden" ON public.do_board_deltagare FOR SELECT TO authenticated
  USING (public.kan_se_board(auth.uid(), board_id) OR public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Chef ändrar deltagare" ON public.do_board_deltagare FOR ALL TO authenticated
  USING (public.ar_enhetschef(auth.uid(), public.board_enhet(board_id)) OR public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.ar_enhetschef(auth.uid(), public.board_enhet(board_id)) OR public.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS do_board_enhet_read ON public.do_board;

CREATE POLICY do_board_enhet_read ON public.do_board FOR SELECT TO authenticated
  USING (enhet_id IS NOT NULL AND public.kan_se_board(auth.uid(), id));

DROP POLICY IF EXISTS do_kolumn_enhet ON public.do_kolumn;

CREATE POLICY do_kolumn_enhet ON public.do_kolumn FOR ALL TO authenticated
  USING (board_id IS NOT NULL AND public.board_enhet(board_id) IS NOT NULL AND public.kan_se_board(auth.uid(), board_id))
  WITH CHECK (board_id IS NOT NULL AND public.board_enhet(board_id) IS NOT NULL AND public.kan_se_board(auth.uid(), board_id));

DROP POLICY IF EXISTS do_kort_enhet ON public.do_kort;

CREATE POLICY do_kort_enhet ON public.do_kort FOR ALL TO authenticated
  USING (public.kolumn_enhet(kolumn_id) IS NOT NULL AND public.kan_se_kolumn(auth.uid(), kolumn_id))
  WITH CHECK (public.kolumn_enhet(kolumn_id) IS NOT NULL AND public.kan_se_kolumn(auth.uid(), kolumn_id));

DROP POLICY IF EXISTS do_checkpunkt_enhet ON public.do_checkpunkt;

CREATE POLICY do_checkpunkt_enhet ON public.do_checkpunkt FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.do_kort k WHERE k.id = do_checkpunkt.kort_id AND public.kolumn_enhet(k.kolumn_id) IS NOT NULL AND public.kan_se_kolumn(auth.uid(), k.kolumn_id)))
  WITH CHECK (EXISTS (SELECT 1 FROM public.do_kort k WHERE k.id = do_checkpunkt.kort_id AND public.kolumn_enhet(k.kolumn_id) IS NOT NULL AND public.kan_se_kolumn(auth.uid(), k.kolumn_id)));
