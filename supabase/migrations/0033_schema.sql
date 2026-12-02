-- Sanitized schema-only migration; no organization seed data.
CREATE TABLE public.do_board (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  namn text NOT NULL,
  farg text,
  sortering integer NOT NULL DEFAULT 0,
  ar_standard boolean NOT NULL DEFAULT false,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.do_board TO authenticated;

GRANT ALL ON public.do_board TO service_role;

ALTER TABLE public.do_board ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Egna do-boards" ON public.do_board FOR ALL TO authenticated
USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE TRIGGER trg_do_board_updated BEFORE UPDATE ON public.do_board
FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();

ALTER TABLE public.do_kolumn ADD COLUMN board_id uuid REFERENCES public.do_board(id) ON DELETE CASCADE;

CREATE INDEX idx_do_kolumn_board ON public.do_kolumn(board_id);
