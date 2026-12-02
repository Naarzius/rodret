-- Sanitized schema-only migration; no organization seed data.
CREATE POLICY "Admin läser alla boards" ON public.do_board FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admin läser alla kolumner" ON public.do_kolumn FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admin läser alla kort" ON public.do_kort FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admin läser alla checkpunkter" ON public.do_checkpunkt FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admin läser alla favoriter" ON public.do_board_favorit FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));
