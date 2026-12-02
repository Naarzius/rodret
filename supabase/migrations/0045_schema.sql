-- Sanitized schema-only migration; no organization seed data.
CREATE POLICY "vm granskare delete" ON public.verksamhetsmal FOR DELETE TO authenticated USING (public.is_granskare(auth.uid()));
