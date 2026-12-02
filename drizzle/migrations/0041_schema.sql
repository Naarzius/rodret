-- Sanitized schema-only migration; no organization seed data.
ALTER TABLE public.enhet_behorighet ADD COLUMN IF NOT EXISTS kan_se_hela_org boolean NOT NULL DEFAULT false;

CREATE OR REPLACE FUNCTION public.ser_hela_org(_user_id uuid)
 RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id)
    OR EXISTS (SELECT 1 FROM public.affarsplan_grupp WHERE user_id = _user_id)
    OR EXISTS (SELECT 1 FROM public.enhet_behorighet b
               WHERE b.user_id = _user_id
                 AND (b.roll IN ('enhetschef','vice_chef') OR b.kan_se_hela_org));
$$;

CREATE OR REPLACE FUNCTION public.kan_se_enhet(_user_id uuid, _enhet_id uuid)
 RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $$
  SELECT public.ser_hela_org(_user_id) OR public.has_enhet_access(_user_id, _enhet_id);
$$;

DROP POLICY IF EXISTS vm_read_all ON public.verksamhetsmal;

DROP POLICY IF EXISTS "verksamhetsmal read" ON public.verksamhetsmal;

CREATE POLICY vm_read_scope ON public.verksamhetsmal FOR SELECT TO authenticated
  USING (skapad_av = auth.uid() OR public.kan_se_enhet(auth.uid(), enhet_id));

DROP POLICY IF EXISTS akt_read_all ON public.aktivitet;

CREATE POLICY akt_read_scope ON public.aktivitet FOR SELECT TO authenticated
  USING (ansvarig_user_id = auth.uid() OR public.kan_se_enhet(auth.uid(), public.mal_enhet(mal_id)));

DROP POLICY IF EXISTS matt_read_all ON public.matt;

CREATE POLICY matt_read_scope ON public.matt FOR SELECT TO authenticated
  USING (public.kan_se_enhet(auth.uid(), public.mal_enhet(mal_id)));

DROP POLICY IF EXISTS mv_read_all ON public.mattvarde;

CREATE POLICY mv_read_scope ON public.mattvarde FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.matt m WHERE m.id = mattvarde.matt_id
                 AND public.kan_se_enhet(auth.uid(), public.mal_enhet(m.mal_id))));

DROP POLICY IF EXISTS mv_write_by_access ON public.mattvarde;

CREATE POLICY mv_write_by_access ON public.mattvarde FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.matt m WHERE m.id = mattvarde.matt_id
                 AND public.has_enhet_roll(auth.uid(), public.mal_enhet(m.mal_id), 'medarbetare')))
  WITH CHECK (EXISTS (SELECT 1 FROM public.matt m WHERE m.id = mattvarde.matt_id
                 AND public.has_enhet_roll(auth.uid(), public.mal_enhet(m.mal_id), 'medarbetare')));

DROP POLICY IF EXISTS uf_read_all ON public.uppfoljning;

CREATE POLICY uf_read_scope ON public.uppfoljning FOR SELECT TO authenticated
  USING (public.kan_se_enhet(auth.uid(), public.mal_enhet(mal_id)));

DROP POLICY IF EXISTS "auth read mal_kommentar" ON public.mal_kommentar;

CREATE POLICY mal_kommentar_read_scope ON public.mal_kommentar FOR SELECT TO authenticated
  USING (forfattare_id = auth.uid() OR public.is_granskare(auth.uid()) OR public.kan_se_enhet(auth.uid(), public.mal_enhet(mal_id)));

DROP POLICY IF EXISTS ek_read_all ON public.ekonomikommentar;

CREATE POLICY ek_read_scope ON public.ekonomikommentar FOR SELECT TO authenticated
  USING (public.kan_se_enhet(auth.uid(), enhet_id));

DROP POLICY IF EXISTS eu_read_all ON public.enhet_uppfoljning;

CREATE POLICY eu_read_scope ON public.enhet_uppfoljning FOR SELECT TO authenticated
  USING (public.kan_se_enhet(auth.uid(), enhet_id));

DROP POLICY IF EXISTS mal_uppgift_read ON public.mal_uppgift;

CREATE POLICY mal_uppgift_read_scope ON public.mal_uppgift FOR SELECT TO authenticated
  USING (ansvarig_user_id = auth.uid() OR public.kan_se_enhet(auth.uid(), public.mal_enhet(mal_id)));

DROP POLICY IF EXISTS mal_ansvarig_read_all ON public.mal_ansvarig;

CREATE POLICY mal_ansvarig_read_scope ON public.mal_ansvarig FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.kan_se_enhet(auth.uid(), public.mal_enhet(mal_id)));
