-- Sanitized schema-only migration; no organization seed data.
CREATE OR REPLACE FUNCTION public.klarmarkera_min_aktivitet(_aktivitet_id uuid, _klar boolean)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  a record;
  namn text;
BEGIN
  SELECT * INTO a FROM public.aktivitet WHERE id = _aktivitet_id;
  IF a.id IS NULL THEN
    RAISE EXCEPTION 'Aktiviteten hittades inte';
  END IF;
  IF a.ansvarig_user_id IS DISTINCT FROM auth.uid() THEN
    RAISE EXCEPTION 'Du kan bara bocka av aktiviteter där du är ansvarig';
  END IF;
  UPDATE public.aktivitet
    SET status = CASE WHEN _klar THEN 'klar'::aktivitet_status ELSE 'pagaende'::aktivitet_status END
    WHERE id = _aktivitet_id;
  SELECT COALESCE(p.namn, p.epost) INTO namn FROM public.profiles p WHERE p.id = auth.uid();
  INSERT INTO public.mal_historik (mal_id, handelse, fran_varde, utford_av, utford_av_namn)
  VALUES (a.mal_id,
          CASE WHEN _klar THEN 'Aktivitet avbockad' ELSE 'Aktivitet öppnad igen' END,
          a.titel, auth.uid(), namn);
END;
$$;

REVOKE ALL ON FUNCTION public.klarmarkera_min_aktivitet(uuid, boolean) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.klarmarkera_min_aktivitet(uuid, boolean) TO authenticated;
