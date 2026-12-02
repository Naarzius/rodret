-- Sanitized schema-only migration; no organization seed data.
ALTER POLICY risk_read_all ON public.risk USING (EXISTS (SELECT 1 FROM public.internkontrollplan p WHERE p.id = risk.plan_id AND public.kan_se_enhet(auth.uid(), p.enhet_id)));

ALTER POLICY ikp_read_all ON public.internkontrollplan USING (public.kan_se_enhet(auth.uid(), enhet_id));

ALTER POLICY km_read_all ON public.kontrollmoment USING (EXISTS (SELECT 1 FROM public.risk r JOIN public.internkontrollplan p ON p.id=r.plan_id WHERE r.id=kontrollmoment.risk_id AND public.kan_se_enhet(auth.uid(),p.enhet_id)));

ALTER POLICY ku_read_all ON public.kontrollutforande USING (public.kan_se_enhet(auth.uid(),public.km_enhet(kontrollmoment_id)));

ALTER POLICY ra_read_all ON public.risk_atgard USING (EXISTS (SELECT 1 FROM public.risk r JOIN public.internkontrollplan p ON p.id=r.plan_id WHERE r.id=risk_atgard.risk_id AND public.kan_se_enhet(auth.uid(),p.enhet_id)));

ALTER POLICY "Skapa plan om enhets-access" ON public.internkontrollplan WITH CHECK (public.kan_internkontroll(auth.uid(),enhet_id));

ALTER POLICY "Radera plan om enhets-access" ON public.internkontrollplan USING (public.kan_internkontroll(auth.uid(),enhet_id));

ALTER POLICY "Uppdatera plan om enhets-access eller granskare" ON public.internkontrollplan USING (public.kan_internkontroll(auth.uid(),enhet_id) OR public.is_granskare(auth.uid())) WITH CHECK (public.kan_internkontroll(auth.uid(),enhet_id) OR public.is_granskare(auth.uid()));

CREATE POLICY vm_unit_update_authority ON public.verksamhetsmal AS RESTRICTIVE FOR UPDATE TO authenticated USING (public.kan_redigera_mal_i(auth.uid(),enhet_id,delomrade_id) OR public.is_granskare(auth.uid())) WITH CHECK (public.kan_redigera_mal_i(auth.uid(),enhet_id,delomrade_id) OR public.is_granskare(auth.uid()));

CREATE POLICY vm_unit_delete_authority ON public.verksamhetsmal AS RESTRICTIVE FOR DELETE TO authenticated USING (public.kan_redigera_mal_i(auth.uid(),enhet_id,delomrade_id) OR public.is_granskare(auth.uid()));
