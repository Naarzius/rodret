-- Sanitized schema-only migration; no organization seed data.
ALTER POLICY "Alla inloggade läser" ON public.hallbarhet_ansvar_enhet USING (auth.uid() IS NOT NULL);

ALTER POLICY "Inloggade läser" ON public.hallbarhets_kpi USING (auth.uid() IS NOT NULL);

ALTER POLICY "vm_read_all" ON public.verksamhetsmal USING (auth.uid() IS NOT NULL);

ALTER POLICY "uf_read_all" ON public.uppfoljning USING (auth.uid() IS NOT NULL);

ALTER POLICY "mv_read_all" ON public.mattvarde USING (auth.uid() IS NOT NULL);

ALTER POLICY "ku_read_all" ON public.kontrollutforande USING (auth.uid() IS NOT NULL);

ALTER POLICY "orgenhet_read_all" ON public.organisationsenhet USING (auth.uid() IS NOT NULL);

ALTER POLICY "malomrade_read_all" ON public.malomrade USING (auth.uid() IS NOT NULL);

ALTER POLICY "affarsplan_grupp read" ON public.affarsplan_grupp USING (auth.uid() IS NOT NULL);

ALTER POLICY "Inloggade läser styrande dokument" ON public.styrande_dokument USING (auth.uid() IS NOT NULL);

ALTER POLICY "Inloggade kan se arkivet" ON public.rapport_arkiv USING (auth.uid() IS NOT NULL);

ALTER POLICY "mal_ansvarig_read_all" ON public.mal_ansvarig USING (auth.uid() IS NOT NULL);

ALTER POLICY "akt_read_all" ON public.aktivitet USING (auth.uid() IS NOT NULL);

ALTER POLICY "mal_uppgift_read" ON public.mal_uppgift USING (auth.uid() IS NOT NULL);

ALTER POLICY "risk_read_all" ON public.risk USING (auth.uid() IS NOT NULL);

ALTER POLICY "ra_read_all" ON public.risk_atgard USING (auth.uid() IS NOT NULL);

ALTER POLICY "auth read reaktioner" ON public.mal_kommentar_reaktion USING (auth.uid() IS NOT NULL);

ALTER POLICY "profiles_read_all" ON public.profiles USING (auth.uid() IS NOT NULL);

ALTER POLICY "Alla inloggade kan läsa deadlines" ON public.period_deadline USING (auth.uid() IS NOT NULL);

ALTER POLICY "Inloggade läser affärsplantext" ON public.affarsplan_text USING (auth.uid() IS NOT NULL);

ALTER POLICY "Inloggade läser styrande krav" ON public.styrande_krav USING (auth.uid() IS NOT NULL);

ALTER POLICY "Alla inloggade ser låsta perioder" ON public.period_las USING (auth.uid() IS NOT NULL);

ALTER POLICY "Inloggade läser" ON public.hallbarhetsomrade USING (auth.uid() IS NOT NULL);

ALTER POLICY "km_read_all" ON public.kontrollmoment USING (auth.uid() IS NOT NULL);

ALTER POLICY "kb_read_all" ON public.kontrollbilaga USING (auth.uid() IS NOT NULL);

ALTER POLICY "auth read mal_kommentar" ON public.mal_kommentar USING (auth.uid() IS NOT NULL);

ALTER POLICY "Alla ser upplåsta perioder" ON public.period_oppning USING (auth.uid() IS NOT NULL);

ALTER POLICY "Inloggade läser" ON public.enhet_omradesprofil USING (auth.uid() IS NOT NULL);

ALTER POLICY "eu_read_all" ON public.enhet_uppfoljning USING (auth.uid() IS NOT NULL);

ALTER POLICY "Alla inloggade kan lasa verksamhetsar" ON public.verksamhetsar USING (auth.uid() IS NOT NULL);

ALTER POLICY "Alla inloggade läser" ON public.hallbarhet_ansvar USING (auth.uid() IS NOT NULL);

ALTER POLICY "Alla inloggade kan läsa systemdokument" ON public.systemdokument USING (auth.uid() IS NOT NULL);

ALTER POLICY "Inloggade läser hållbarhetsvärden" ON public.hallbarhets_kpi_varde USING (auth.uid() IS NOT NULL);

ALTER POLICY "Inloggade kan lasa arsavslut" ON public.ik_arsavslut USING (auth.uid() IS NOT NULL);

ALTER POLICY "ek_read_all" ON public.ekonomikommentar USING (auth.uid() IS NOT NULL);

ALTER POLICY "matt_read_all" ON public.matt USING (auth.uid() IS NOT NULL);

ALTER POLICY "Alla inloggade kan lasa framtidsbild" ON public.enhet_framtidsbild USING (auth.uid() IS NOT NULL);

ALTER POLICY "apm_read_all" ON public.affarsplansmal USING (auth.uid() IS NOT NULL);

ALTER POLICY "auth read process" ON public.process USING (auth.uid() IS NOT NULL);

ALTER POLICY "ikp_read_all" ON public.internkontrollplan USING (auth.uid() IS NOT NULL);
