-- Sanitized schema-only migration; no organization seed data.
ALTER TABLE public.enhet_behorighet
  ADD COLUMN IF NOT EXISTS kan_redigera_mal boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS kan_internkontroll boolean NOT NULL DEFAULT false;

CREATE OR REPLACE FUNCTION public.kan_redigera_mal(_user_id uuid, _enhet_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
  WITH RECURSIVE forfader AS (
    SELECT id, parent_id FROM public.organisationsenhet WHERE id = _enhet_id
    UNION ALL
    SELECT o.id, o.parent_id FROM public.organisationsenhet o
    JOIN forfader f ON o.id = f.parent_id
  )
  SELECT
    public.has_role(_user_id, 'admin')
    OR EXISTS (
      SELECT 1 FROM public.enhet_behorighet b
      WHERE b.user_id = _user_id
        AND b.enhet_id IN (SELECT id FROM forfader)
        AND (b.roll = 'enhetschef' OR b.kan_redigera_mal)
    );
$$;

CREATE OR REPLACE FUNCTION public.kan_internkontroll(_user_id uuid, _enhet_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
  WITH RECURSIVE forfader AS (
    SELECT id, parent_id FROM public.organisationsenhet WHERE id = _enhet_id
    UNION ALL
    SELECT o.id, o.parent_id FROM public.organisationsenhet o
    JOIN forfader f ON o.id = f.parent_id
  )
  SELECT
    public.has_role(_user_id, 'admin')
    OR public.has_role(_user_id, 'internkontroll_ansvarig')
    OR EXISTS (
      SELECT 1 FROM public.enhet_behorighet b
      WHERE b.user_id = _user_id
        AND b.enhet_id IN (SELECT id FROM forfader)
        AND (b.roll = 'enhetschef' OR b.kan_internkontroll)
    );
$$;

CREATE OR REPLACE FUNCTION public.ar_enhetschef(_user_id uuid, _enhet_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
  WITH RECURSIVE forfader AS (
    SELECT id, parent_id FROM public.organisationsenhet WHERE id = _enhet_id
    UNION ALL
    SELECT o.id, o.parent_id FROM public.organisationsenhet o
    JOIN forfader f ON o.id = f.parent_id
  )
  SELECT
    public.has_role(_user_id, 'admin')
    OR EXISTS (
      SELECT 1 FROM public.enhet_behorighet b
      WHERE b.user_id = _user_id
        AND b.enhet_id IN (SELECT id FROM forfader)
        AND b.roll = 'enhetschef'
    );
$$;

DROP POLICY IF EXISTS beh_read_own_or_admin ON public.enhet_behorighet;

CREATE POLICY beh_read_team ON public.enhet_behorighet
  FOR SELECT TO authenticated
  USING (
    auth.uid() = user_id
    OR public.has_role(auth.uid(), 'admin')
    OR public.has_enhet_access(auth.uid(), enhet_id)
  );

CREATE POLICY beh_chef_insert ON public.enhet_behorighet
  FOR INSERT TO authenticated
  WITH CHECK (
    public.has_role(auth.uid(), 'admin')
    OR (public.ar_enhetschef(auth.uid(), enhet_id) AND roll <> 'enhetschef')
  );

CREATE POLICY beh_chef_update ON public.enhet_behorighet
  FOR UPDATE TO authenticated
  USING (
    public.has_role(auth.uid(), 'admin')
    OR (public.ar_enhetschef(auth.uid(), enhet_id) AND roll <> 'enhetschef')
  )
  WITH CHECK (
    public.has_role(auth.uid(), 'admin')
    OR (public.ar_enhetschef(auth.uid(), enhet_id) AND roll <> 'enhetschef')
  );

CREATE POLICY beh_chef_delete ON public.enhet_behorighet
  FOR DELETE TO authenticated
  USING (
    public.has_role(auth.uid(), 'admin')
    OR (public.ar_enhetschef(auth.uid(), enhet_id) AND roll <> 'enhetschef')
  );

DROP POLICY IF EXISTS vm_write_by_access ON public.verksamhetsmal;

CREATE POLICY vm_write_by_access ON public.verksamhetsmal
  FOR ALL TO authenticated
  USING (public.kan_redigera_mal(auth.uid(), enhet_id))
  WITH CHECK (public.kan_redigera_mal(auth.uid(), enhet_id));

DROP POLICY IF EXISTS "verksamhetsmal insert" ON public.verksamhetsmal;

CREATE POLICY "verksamhetsmal insert" ON public.verksamhetsmal
  FOR INSERT TO authenticated
  WITH CHECK (public.kan_redigera_mal(auth.uid(), enhet_id));

DROP POLICY IF EXISTS akt_write_by_access ON public.aktivitet;

CREATE POLICY akt_write_by_access ON public.aktivitet
  FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.verksamhetsmal v WHERE v.id = aktivitet.mal_id AND public.kan_redigera_mal(auth.uid(), v.enhet_id)))
  WITH CHECK (EXISTS (SELECT 1 FROM public.verksamhetsmal v WHERE v.id = aktivitet.mal_id AND public.kan_redigera_mal(auth.uid(), v.enhet_id)));

DROP POLICY IF EXISTS matt_write_by_access ON public.matt;

CREATE POLICY matt_write_by_access ON public.matt
  FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.verksamhetsmal v WHERE v.id = matt.mal_id AND public.kan_redigera_mal(auth.uid(), v.enhet_id)))
  WITH CHECK (EXISTS (SELECT 1 FROM public.verksamhetsmal v WHERE v.id = matt.mal_id AND public.kan_redigera_mal(auth.uid(), v.enhet_id)));

DROP POLICY IF EXISTS mv_write_by_access ON public.mattvarde;

CREATE POLICY mv_write_by_access ON public.mattvarde
  FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.matt m JOIN public.verksamhetsmal v ON v.id = m.mal_id WHERE m.id = mattvarde.matt_id AND public.kan_redigera_mal(auth.uid(), v.enhet_id)))
  WITH CHECK (EXISTS (SELECT 1 FROM public.matt m JOIN public.verksamhetsmal v ON v.id = m.mal_id WHERE m.id = mattvarde.matt_id AND public.kan_redigera_mal(auth.uid(), v.enhet_id)));

DROP POLICY IF EXISTS "Skapa risk om enhets-access på planen" ON public.risk;

DROP POLICY IF EXISTS "Uppdatera risk om enhets-access på planen" ON public.risk;

DROP POLICY IF EXISTS "Radera risk om enhets-access på planen" ON public.risk;

CREATE POLICY risk_write_ik ON public.risk
  FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.internkontrollplan p WHERE p.id = risk.plan_id AND public.kan_internkontroll(auth.uid(), p.enhet_id)))
  WITH CHECK (EXISTS (SELECT 1 FROM public.internkontrollplan p WHERE p.id = risk.plan_id AND public.kan_internkontroll(auth.uid(), p.enhet_id)));

DROP POLICY IF EXISTS "Skapa kontrollmoment om enhets-access" ON public.kontrollmoment;

DROP POLICY IF EXISTS "Uppdatera kontrollmoment om enhets-access" ON public.kontrollmoment;

DROP POLICY IF EXISTS "Radera kontrollmoment om enhets-access" ON public.kontrollmoment;

CREATE POLICY km_write_ik ON public.kontrollmoment
  FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.risk r JOIN public.internkontrollplan p ON p.id = r.plan_id WHERE r.id = kontrollmoment.risk_id AND public.kan_internkontroll(auth.uid(), p.enhet_id)))
  WITH CHECK (EXISTS (SELECT 1 FROM public.risk r JOIN public.internkontrollplan p ON p.id = r.plan_id WHERE r.id = kontrollmoment.risk_id AND public.kan_internkontroll(auth.uid(), p.enhet_id)));

DROP POLICY IF EXISTS "Skapa utforande om enhets-access" ON public.kontrollutforande;

DROP POLICY IF EXISTS "Uppdatera utforande om enhets-access" ON public.kontrollutforande;

DROP POLICY IF EXISTS "Radera utforande om enhets-access" ON public.kontrollutforande;

CREATE POLICY ku_write_ik ON public.kontrollutforande
  FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.kontrollmoment k JOIN public.risk r ON r.id = k.risk_id JOIN public.internkontrollplan p ON p.id = r.plan_id WHERE k.id = kontrollutforande.kontrollmoment_id AND public.kan_internkontroll(auth.uid(), p.enhet_id)))
  WITH CHECK (EXISTS (SELECT 1 FROM public.kontrollmoment k JOIN public.risk r ON r.id = k.risk_id JOIN public.internkontrollplan p ON p.id = r.plan_id WHERE k.id = kontrollutforande.kontrollmoment_id AND public.kan_internkontroll(auth.uid(), p.enhet_id)));

DROP POLICY IF EXISTS kb_insert ON public.kontrollbilaga;

DROP POLICY IF EXISTS kb_delete ON public.kontrollbilaga;

CREATE POLICY kb_insert ON public.kontrollbilaga
  FOR INSERT TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM public.kontrollmoment k JOIN public.risk r ON r.id = k.risk_id JOIN public.internkontrollplan p ON p.id = r.plan_id WHERE k.id = kontrollbilaga.kontrollmoment_id AND public.kan_internkontroll(auth.uid(), p.enhet_id)));

CREATE POLICY kb_delete ON public.kontrollbilaga
  FOR DELETE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.kontrollmoment k JOIN public.risk r ON r.id = k.risk_id JOIN public.internkontrollplan p ON p.id = r.plan_id WHERE k.id = kontrollbilaga.kontrollmoment_id AND public.kan_internkontroll(auth.uid(), p.enhet_id)));

DROP POLICY IF EXISTS "Skapa atgard om enhets-access" ON public.risk_atgard;

DROP POLICY IF EXISTS "Uppdatera atgard om enhets-access" ON public.risk_atgard;

DROP POLICY IF EXISTS "Radera atgard om enhets-access" ON public.risk_atgard;

CREATE POLICY ra_write_ik ON public.risk_atgard
  FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.risk r JOIN public.internkontrollplan p ON p.id = r.plan_id WHERE r.id = risk_atgard.risk_id AND public.kan_internkontroll(auth.uid(), p.enhet_id)))
  WITH CHECK (EXISTS (SELECT 1 FROM public.risk r JOIN public.internkontrollplan p ON p.id = r.plan_id WHERE r.id = risk_atgard.risk_id AND public.kan_internkontroll(auth.uid(), p.enhet_id)));

ALTER TABLE public.do_board
  ADD COLUMN IF NOT EXISTS enhet_id uuid REFERENCES public.organisationsenhet(id) ON DELETE CASCADE;

ALTER TABLE public.do_kort
  ADD COLUMN IF NOT EXISTS tilldelad_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL;

DROP POLICY IF EXISTS "Egna do-boards" ON public.do_board;

CREATE POLICY do_board_egna ON public.do_board
  FOR ALL TO authenticated
  USING (enhet_id IS NULL AND auth.uid() = user_id)
  WITH CHECK (enhet_id IS NULL AND auth.uid() = user_id);

CREATE POLICY do_board_enhet_read ON public.do_board
  FOR SELECT TO authenticated
  USING (enhet_id IS NOT NULL AND public.has_enhet_access(auth.uid(), enhet_id));

CREATE POLICY do_board_enhet_chef ON public.do_board
  FOR ALL TO authenticated
  USING (enhet_id IS NOT NULL AND public.ar_enhetschef(auth.uid(), enhet_id))
  WITH CHECK (enhet_id IS NOT NULL AND public.ar_enhetschef(auth.uid(), enhet_id));

CREATE OR REPLACE FUNCTION public.board_enhet(_board_id uuid)
RETURNS uuid
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$ SELECT enhet_id FROM public.do_board WHERE id = _board_id $$;

DROP POLICY IF EXISTS "Egna kolumner" ON public.do_kolumn;

CREATE POLICY do_kolumn_egna ON public.do_kolumn
  FOR ALL TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY do_kolumn_enhet ON public.do_kolumn
  FOR ALL TO authenticated
  USING (public.has_enhet_access(auth.uid(), public.board_enhet(board_id)))
  WITH CHECK (public.has_enhet_access(auth.uid(), public.board_enhet(board_id)));

CREATE OR REPLACE FUNCTION public.kolumn_enhet(_kolumn_id uuid)
RETURNS uuid
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT b.enhet_id
  FROM public.do_kolumn k JOIN public.do_board b ON b.id = k.board_id
  WHERE k.id = _kolumn_id
$$;

DROP POLICY IF EXISTS "Egna kort" ON public.do_kort;

CREATE POLICY do_kort_egna ON public.do_kort
  FOR ALL TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY do_kort_enhet ON public.do_kort
  FOR ALL TO authenticated
  USING (public.has_enhet_access(auth.uid(), public.kolumn_enhet(kolumn_id)))
  WITH CHECK (public.has_enhet_access(auth.uid(), public.kolumn_enhet(kolumn_id)));

DROP POLICY IF EXISTS "Egna checkpunkter" ON public.do_checkpunkt;

CREATE POLICY do_checkpunkt_egna ON public.do_checkpunkt
  FOR ALL TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY do_checkpunkt_enhet ON public.do_checkpunkt
  FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.do_kort k WHERE k.id = do_checkpunkt.kort_id AND public.has_enhet_access(auth.uid(), public.kolumn_enhet(k.kolumn_id))))
  WITH CHECK (EXISTS (SELECT 1 FROM public.do_kort k WHERE k.id = do_checkpunkt.kort_id AND public.has_enhet_access(auth.uid(), public.kolumn_enhet(k.kolumn_id))));
