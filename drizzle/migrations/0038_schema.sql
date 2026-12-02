-- Sanitized schema-only migration; no organization seed data.
ALTER TABLE public.enhet_behorighet DROP CONSTRAINT enhet_behorighet_roll_check;

ALTER TABLE public.enhet_behorighet ADD CONSTRAINT enhet_behorighet_roll_check CHECK (roll IN ('enhetschef','vice_chef','medarbetare','lasare'));

CREATE OR REPLACE FUNCTION public.ar_enhetschef(_user_id uuid, _enhet_id uuid)
 RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
  WITH RECURSIVE forfader AS (
    SELECT id, parent_id FROM public.organisationsenhet WHERE id = _enhet_id
    UNION ALL
    SELECT o.id, o.parent_id FROM public.organisationsenhet o
    JOIN forfader f ON o.id = f.parent_id
  )
  SELECT public.has_role(_user_id, 'admin')
    OR EXISTS (SELECT 1 FROM public.enhet_behorighet b
      WHERE b.user_id = _user_id AND b.enhet_id IN (SELECT id FROM forfader)
        AND b.roll IN ('enhetschef','vice_chef'));
$function$;

CREATE OR REPLACE FUNCTION public.has_enhet_roll(_user_id uuid, _enhet_id uuid, _min_roll text)
 RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
  WITH RECURSIVE forfader AS (
    SELECT id, parent_id FROM public.organisationsenhet WHERE id = _enhet_id
    UNION ALL
    SELECT o.id, o.parent_id FROM public.organisationsenhet o
    JOIN forfader f ON o.id = f.parent_id
  ),
  rank(roll, r) AS (
    VALUES ('lasare', 1), ('medarbetare', 2), ('vice_chef', 3), ('enhetschef', 3)
  )
  SELECT public.has_role(_user_id, 'admin')
    OR EXISTS (SELECT 1 FROM public.enhet_behorighet b
      JOIN rank ur ON ur.roll = b.roll
      JOIN rank mr ON mr.roll = _min_roll
      WHERE b.user_id = _user_id AND b.enhet_id IN (SELECT id FROM forfader)
        AND ur.r >= mr.r);
$function$;

CREATE OR REPLACE FUNCTION public.kan_internkontroll(_user_id uuid, _enhet_id uuid)
 RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
  WITH RECURSIVE forfader AS (
    SELECT id, parent_id FROM public.organisationsenhet WHERE id = _enhet_id
    UNION ALL
    SELECT o.id, o.parent_id FROM public.organisationsenhet o
    JOIN forfader f ON o.id = f.parent_id
  )
  SELECT public.has_role(_user_id, 'admin')
    OR public.has_role(_user_id, 'internkontroll_ansvarig')
    OR EXISTS (SELECT 1 FROM public.enhet_behorighet b
      WHERE b.user_id = _user_id AND b.enhet_id IN (SELECT id FROM forfader)
        AND (b.roll IN ('enhetschef','vice_chef') OR b.kan_internkontroll));
$function$;

CREATE OR REPLACE FUNCTION public.kan_redigera_mal(_user_id uuid, _enhet_id uuid)
 RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
  WITH RECURSIVE forfader AS (
    SELECT id, parent_id FROM public.organisationsenhet WHERE id = _enhet_id
    UNION ALL
    SELECT o.id, o.parent_id FROM public.organisationsenhet o
    JOIN forfader f ON o.id = f.parent_id
  )
  SELECT public.has_role(_user_id, 'admin')
    OR EXISTS (SELECT 1 FROM public.enhet_behorighet b
      WHERE b.user_id = _user_id AND b.enhet_id IN (SELECT id FROM forfader)
        AND (b.roll IN ('enhetschef','vice_chef') OR b.kan_redigera_mal));
$function$;

DROP POLICY beh_chef_delete ON public.enhet_behorighet;

CREATE POLICY beh_chef_delete ON public.enhet_behorighet FOR DELETE TO authenticated USING (public.has_role(auth.uid(), 'admin'::app_role) OR (public.ar_enhetschef(auth.uid(), enhet_id) AND roll NOT IN ('enhetschef','vice_chef')));

DROP POLICY beh_chef_insert ON public.enhet_behorighet;

CREATE POLICY beh_chef_insert ON public.enhet_behorighet FOR INSERT TO authenticated WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role) OR (public.ar_enhetschef(auth.uid(), enhet_id) AND roll NOT IN ('enhetschef','vice_chef')));

DROP POLICY beh_chef_update ON public.enhet_behorighet;

CREATE POLICY beh_chef_update ON public.enhet_behorighet FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'admin'::app_role) OR (public.ar_enhetschef(auth.uid(), enhet_id) AND roll NOT IN ('enhetschef','vice_chef'))) WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role) OR (public.ar_enhetschef(auth.uid(), enhet_id) AND roll NOT IN ('enhetschef','vice_chef')));
