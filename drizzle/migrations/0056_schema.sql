-- Sanitized schema-only migration; no organization seed data.
CREATE OR REPLACE FUNCTION public.admin_andra_profilnamn(_user_id uuid, _namn text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(), 'admin'::public.app_role) THEN
    RAISE EXCEPTION 'Endast administratörer får ändra användarnamn.' USING ERRCODE = '42501';
  END IF;
  IF _namn IS NULL OR length(btrim(_namn)) < 1 OR length(btrim(_namn)) > 200 THEN
    RAISE EXCEPTION 'Ange ett namn med 1–200 tecken.' USING ERRCODE = '22023';
  END IF;
  UPDATE public.profiles SET namn = btrim(_namn) WHERE id = _user_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Användaren finns inte längre.' USING ERRCODE = 'P0002';
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_andra_profilnamn(uuid, text) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.admin_andra_profilnamn(uuid, text) TO authenticated;
