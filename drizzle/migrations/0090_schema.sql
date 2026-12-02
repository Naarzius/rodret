-- Sanitized schema-only migration; no organization seed data.
CREATE TABLE public.inskick_paminnelse (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), enhet_id uuid NOT NULL REFERENCES public.organisationsenhet(id) ON DELETE CASCADE, ar integer NOT NULL, skickad_av uuid NOT NULL, antal_mottagare integer NOT NULL, created_at timestamptz NOT NULL DEFAULT now());

GRANT SELECT ON public.inskick_paminnelse TO authenticated;

GRANT ALL ON public.inskick_paminnelse TO service_role;

ALTER TABLE public.inskick_paminnelse ENABLE ROW LEVEL SECURITY;

CREATE POLICY paminnelse_las ON public.inskick_paminnelse FOR SELECT TO authenticated USING (public.is_granskare(auth.uid()));

CREATE TABLE public.malhelhet_slutsats (ar integer PRIMARY KEY, text text NOT NULL DEFAULT '', uppdaterad_av uuid, updated_at timestamptz NOT NULL DEFAULT now());

GRANT SELECT, INSERT, UPDATE ON public.malhelhet_slutsats TO authenticated;

GRANT ALL ON public.malhelhet_slutsats TO service_role;

ALTER TABLE public.malhelhet_slutsats ENABLE ROW LEVEL SECURITY;

CREATE POLICY slutsats_las ON public.malhelhet_slutsats FOR SELECT TO authenticated USING (public.is_granskare(auth.uid()));

CREATE POLICY slutsats_ny ON public.malhelhet_slutsats FOR INSERT TO authenticated WITH CHECK (public.is_granskare(auth.uid()) AND uppdaterad_av = auth.uid());

CREATE POLICY slutsats_andra ON public.malhelhet_slutsats FOR UPDATE TO authenticated USING (public.is_granskare(auth.uid())) WITH CHECK (public.is_granskare(auth.uid()) AND uppdaterad_av = auth.uid());

CREATE OR REPLACE FUNCTION public.enheter_utan_inskick(_ar integer)
RETURNS TABLE(enhet_id uuid, namn text, antal_utkast integer, chefer text, senast_paminnad timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  WITH chef AS (
    SELECT b.enhet_id, string_agg(coalesce(p.namn, p.epost), ', ' ORDER BY b.roll, p.namn) FILTER (WHERE b.roll='enhetschef') AS chefer,
           string_agg(coalesce(p.namn, p.epost), ', ') FILTER (WHERE b.roll='vice_chef') AS vice
    FROM public.enhet_behorighet b LEFT JOIN public.profiles p ON p.id = b.user_id
    WHERE b.roll IN ('enhetschef','vice_chef') GROUP BY b.enhet_id
  ), mal AS (
    SELECT m.enhet_id, count(*) FILTER (WHERE m.status='utkast' AND m.avvisad_kommentar IS NULL) AS utkast,
           count(*) FILTER (WHERE m.status IN ('inskickad','godkand','avvisad') OR (m.status='utkast' AND m.avvisad_kommentar IS NOT NULL)) AS inskickade
    FROM public.verksamhetsmal m WHERE m.ar = _ar GROUP BY m.enhet_id
  )
  SELECT o.id, o.namn, coalesce(mal.utkast,0)::int, coalesce(chef.chefer, chef.vice),
    (SELECT max(created_at) FROM public.inskick_paminnelse ip WHERE ip.enhet_id=o.id AND ip.ar=_ar)
  FROM public.organisationsenhet o
  LEFT JOIN mal ON mal.enhet_id = o.id
  LEFT JOIN chef ON chef.enhet_id = o.id
  WHERE public.is_granskare(auth.uid())
    AND (coalesce(mal.utkast,0) > 0 OR (chef.enhet_id IS NOT NULL AND mal.enhet_id IS NULL))
  ORDER BY o.namn;
$$;

GRANT EXECUTE ON FUNCTION public.enheter_utan_inskick(integer) TO authenticated;

CREATE OR REPLACE FUNCTION public.paminn_enhet_skicka_in(_enhet_id uuid, _ar integer)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE n integer; mottagare uuid[]; enhetsnamn text;
BEGIN
  IF NOT public.is_granskare(auth.uid()) THEN RAISE EXCEPTION 'Endast målgranskare kan skicka påminnelser.'; END IF;
  IF EXISTS (SELECT 1 FROM public.inskick_paminnelse WHERE enhet_id=_enhet_id AND ar=_ar AND created_at > now() - interval '20 hours') THEN
    RAISE EXCEPTION 'Enheten har redan fått en påminnelse i dag. Prova igen i morgon.';
  END IF;
  SELECT namn INTO enhetsnamn FROM public.organisationsenhet WHERE id=_enhet_id;
  SELECT array_agg(DISTINCT user_id) INTO mottagare FROM public.enhet_behorighet WHERE enhet_id=_enhet_id AND roll='enhetschef';
  IF mottagare IS NULL THEN
    SELECT array_agg(DISTINCT user_id) INTO mottagare FROM public.enhet_behorighet WHERE enhet_id=_enhet_id AND roll='vice_chef';
  END IF;
  IF mottagare IS NULL THEN RAISE EXCEPTION 'Enheten har ingen chef eller vice chef i Rodret att påminna.'; END IF;
  INSERT INTO public.notifikation(user_id, titel, meddelande, typ, lank, handelse_nyckel)
  SELECT u, 'Påminnelse: skicka in era mål för ' || _ar,
    'Målgranskarna väntar på målen för ' || coalesce(enhetsnamn,'er enhet') || '. Öppna era mål och välj Skicka in för granskning när de är klara.',
    'paminnelse_inskick', '/mal', 'paminn-inskick-' || _enhet_id || '-' || _ar || '-' || to_char(now(),'YYYYMMDD')
  FROM unnest(mottagare) u
  ON CONFLICT DO NOTHING;
  n := array_length(mottagare,1);
  INSERT INTO public.inskick_paminnelse(enhet_id, ar, skickad_av, antal_mottagare) VALUES (_enhet_id, _ar, auth.uid(), n);
  RETURN n;
END $$;

GRANT EXECUTE ON FUNCTION public.paminn_enhet_skicka_in(uuid, integer) TO authenticated;
