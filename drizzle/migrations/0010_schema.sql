-- Sanitized schema-only migration; no organization seed data.
CREATE TABLE public.do_board_favorit (
  user_id uuid PRIMARY KEY DEFAULT auth.uid(),
  board_id uuid NOT NULL REFERENCES public.do_board(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.do_board_favorit TO authenticated;

GRANT ALL ON public.do_board_favorit TO service_role;

ALTER TABLE public.do_board_favorit ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Egen favorit" ON public.do_board_favorit FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
