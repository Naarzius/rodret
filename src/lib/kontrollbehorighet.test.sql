-- Existing control assignment must not substitute for unit authority.
DO $$
DECLARE p record; n integer := 0;
BEGIN
  FOR p IN SELECT * FROM pg_policies WHERE schemaname='public'
    AND tablename IN ('kontrollmoment','kontrollutforande') AND cmd IN ('ALL','INSERT','UPDATE','DELETE')
  LOOP
    n := n + 1;
    IF position('kan_internkontroll' in coalesce(p.qual,p.with_check,''))=0
      OR position('ansvarig' in coalesce(p.qual,'') || coalesce(p.with_check,''))>0 THEN
      RAISE EXCEPTION 'Control assignment bypasses unit authority: %', p.policyname;
    END IF;
  END LOOP;
  IF n <> 2 THEN RAISE EXCEPTION 'Expected two unit-authorized write policies, found %',n; END IF;
END $$;