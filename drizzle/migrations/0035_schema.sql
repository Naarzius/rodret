-- Sanitized schema-only migration; no organization seed data.
CREATE POLICY "Admin hanterar alla boards" ON public.do_board FOR ALL TO authenticated USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));

CREATE POLICY "Admin hanterar alla kolumner" ON public.do_kolumn FOR ALL TO authenticated USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));

CREATE POLICY "Admin hanterar alla kort" ON public.do_kort FOR ALL TO authenticated USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));

CREATE POLICY "Admin hanterar alla checkpunkter" ON public.do_checkpunkt FOR ALL TO authenticated USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));
