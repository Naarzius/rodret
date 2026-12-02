-- Sanitized schema-only migration; no organization seed data.
CREATE FUNCTION public.notis_valj_malgranskare(_mal uuid, _enhet uuid, _alla uuid[], _avsandare uuid)
RETURNS uuid[] LANGUAGE sql IMMUTABLE SET search_path=public,pg_temp AS $$
 SELECT coalesce(array_agg(DISTINCT u ORDER BY u), ARRAY[]::uuid[])
 FROM unnest(CASE WHEN _mal IS NOT NULL THEN ARRAY[_mal] WHEN _enhet IS NOT NULL THEN ARRAY[_enhet] ELSE coalesce(_alla, ARRAY[]::uuid[]) END) AS val(u)
 WHERE u IS NOT NULL AND u IS DISTINCT FROM _avsandare
$$;

REVOKE ALL ON FUNCTION public.notis_valj_malgranskare(uuid,uuid,uuid[],uuid) FROM PUBLIC,anon;

GRANT EXECUTE ON FUNCTION public.notis_valj_malgranskare(uuid,uuid,uuid[],uuid) TO authenticated,service_role;

CREATE FUNCTION public.notis_malgranskare(_mal_id uuid, _avsandare uuid)
RETURNS uuid[] LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public,pg_temp AS $$
 SELECT public.notis_valj_malgranskare(
  (SELECT g.granskare_id FROM public.mal_granskare g WHERE g.mal_id=m.id AND public.is_granskare(g.granskare_id)),
  (SELECT e.samordnare_id FROM public.enhetsgranskning e WHERE e.enhet_id=m.enhet_id AND e.ar=m.ar AND public.is_granskare(e.samordnare_id)),
  ARRAY(SELECT g.user_id FROM public.affarsplan_grupp g),
  _avsandare
 ) FROM public.verksamhetsmal m WHERE m.id=_mal_id
$$;

REVOKE ALL ON FUNCTION public.notis_malgranskare(uuid,uuid) FROM PUBLIC,anon,authenticated;

GRANT EXECUTE ON FUNCTION public.notis_malgranskare(uuid,uuid) TO service_role;

CREATE OR REPLACE FUNCTION public.tg_kommentar_notify() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE mal_titel text; r record;
BEGIN
 IF NOT public.notis_ar_malsvar(NEW.typ) THEN RETURN NEW; END IF;
 SELECT titel INTO mal_titel FROM public.verksamhetsmal WHERE id=NEW.mal_id;
 FOR r IN
  WITH personliga AS (
   SELECT skapad_av AS u FROM public.verksamhetsmal WHERE id=NEW.mal_id
   UNION SELECT user_id FROM public.mal_ansvarig WHERE mal_id=NEW.mal_id
  ), mottagare AS (
   SELECT u,false AS granskning FROM personliga
   UNION ALL SELECT u,true FROM unnest(public.notis_malgranskare(NEW.mal_id,NEW.forfattare_id)) AS val(u)
  )
  SELECT u,bool_or(granskning) AS granskning FROM mottagare
  WHERE u IS NOT NULL AND u IS DISTINCT FROM NEW.forfattare_id GROUP BY u
 LOOP
  INSERT INTO public.notifikation(user_id,typ,titel,meddelande,mal_id,handelse_nyckel)
  VALUES(r.u,CASE WHEN r.granskning THEN 'chef_svar' ELSE 'ny_kommentar' END,
   CASE WHEN r.granskning THEN 'Nytt svar om "' ELSE 'Ny kommentar på "' END||coalesce(mal_titel,'mål')||'"',
   coalesce(NEW.forfattare_namn,'Någon')||': '||left(NEW.meddelande,140),NEW.mal_id,'mal_kommentar:'||NEW.id)
  ON CONFLICT DO NOTHING;
 END LOOP;
 RETURN NEW;
END $$;
