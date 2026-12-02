-- Sanitized schema-only migration; no organization seed data.
CREATE TABLE public.do_kort_kommentar (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kort_id uuid NOT NULL REFERENCES public.do_kort(id) ON DELETE CASCADE,
  user_id uuid NOT NULL DEFAULT auth.uid(),
  forfattare_namn text,
  text text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX do_kort_kommentar_kort_idx ON public.do_kort_kommentar(kort_id);

GRANT SELECT, INSERT, DELETE ON public.do_kort_kommentar TO authenticated;

GRANT ALL ON public.do_kort_kommentar TO service_role;

ALTER TABLE public.do_kort_kommentar ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.kan_se_kort(_user_id uuid, _kort_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.do_kort k
    WHERE k.id = _kort_id
      AND (k.user_id = _user_id OR public.kan_se_kolumn(_user_id, k.kolumn_id))
  )
$$;

CREATE POLICY "Läs kommentarer på synliga kort" ON public.do_kort_kommentar
  FOR SELECT TO authenticated USING (public.kan_se_kort(auth.uid(), kort_id) OR public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Skriv kommentar på synliga kort" ON public.do_kort_kommentar
  FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid() AND public.kan_se_kort(auth.uid(), kort_id));

CREATE POLICY "Ta bort egen kommentar" ON public.do_kort_kommentar
  FOR DELETE TO authenticated USING (user_id = auth.uid());

ALTER TABLE public.do_board ADD COLUMN senaste_mote_at timestamptz;

ALTER TABLE public.do_kort ADD COLUMN IF NOT EXISTS skapad_at_pipen boolean NOT NULL DEFAULT false;
