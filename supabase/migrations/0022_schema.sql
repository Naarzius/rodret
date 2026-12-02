-- Sanitized schema-only migration; no organization seed data.
ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'controller';

ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'ledning';

ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'internkontroll_ansvarig';

ALTER TABLE public.enhet_behorighet
  ADD COLUMN IF NOT EXISTS roll text NOT NULL DEFAULT 'enhetschef';

ALTER TABLE public.enhet_behorighet
  DROP CONSTRAINT IF EXISTS enhet_behorighet_roll_check;

ALTER TABLE public.enhet_behorighet
  ADD CONSTRAINT enhet_behorighet_roll_check
  CHECK (roll IN ('enhetschef', 'medarbetare', 'lasare'));

CREATE OR REPLACE FUNCTION public.has_enhet_roll(_user_id uuid, _enhet_id uuid, _min_roll text)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  WITH RECURSIVE forfader AS (
    SELECT id, parent_id FROM public.organisationsenhet WHERE id = _enhet_id
    UNION ALL
    SELECT o.id, o.parent_id
    FROM public.organisationsenhet o
    JOIN forfader f ON o.id = f.parent_id
  ),
  rank(roll, r) AS (
    VALUES ('lasare', 1), ('medarbetare', 2), ('enhetschef', 3)
  )
  SELECT
    public.has_role(_user_id, 'admin')
    OR EXISTS (
      SELECT 1
      FROM public.enhet_behorighet b
      JOIN rank ur ON ur.roll = b.roll
      JOIN rank mr ON mr.roll = _min_roll
      WHERE b.user_id = _user_id
        AND b.enhet_id IN (SELECT id FROM forfader)
        AND ur.r >= mr.r
    );
$$;
