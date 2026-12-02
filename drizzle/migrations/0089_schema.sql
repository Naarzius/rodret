-- Sanitized schema-only migration; no organization seed data.
CREATE TABLE public.mal_granskare (
 mal_id uuid PRIMARY KEY REFERENCES public.verksamhetsmal(id) ON DELETE CASCADE,
 granskare_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
 satt_av uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id),
 updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.mal_granskare TO authenticated;

GRANT ALL ON public.mal_granskare TO service_role;

ALTER TABLE public.mal_granskare ENABLE ROW LEVEL SECURITY;

CREATE POLICY granskare_las ON public.mal_granskare FOR SELECT TO authenticated USING (public.is_granskare(auth.uid()));

CREATE POLICY granskare_ny ON public.mal_granskare FOR INSERT TO authenticated WITH CHECK (public.is_granskare(auth.uid()) AND public.is_granskare(granskare_id) AND satt_av = auth.uid());

CREATE POLICY granskare_andra ON public.mal_granskare FOR UPDATE TO authenticated USING (public.is_granskare(auth.uid())) WITH CHECK (public.is_granskare(granskare_id) AND satt_av = auth.uid());

CREATE POLICY granskare_ta_bort ON public.mal_granskare FOR DELETE TO authenticated USING (public.is_granskare(auth.uid()));
