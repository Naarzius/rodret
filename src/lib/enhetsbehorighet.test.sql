-- Read-only regression checks; no user work or permissions are changed.
SELECT
  (SELECT count(*) = 5 FROM pg_policies
    WHERE schemaname = 'public'
      AND policyname IN ('risk_read_all','ikp_read_all','km_read_all','ku_read_all','ra_read_all')
      AND qual LIKE '%kan_se_enhet%') AS internkontroll_reads_require_unit_visibility,
  (SELECT count(*) = 2 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'verksamhetsmal'
      AND policyname IN ('vm_unit_update_authority','vm_unit_delete_authority')
      AND permissive = 'RESTRICTIVE'
      AND qual LIKE '%kan_redigera_mal_i%'
      AND qual NOT LIKE '%skapad_av%') AS goal_creator_cannot_bypass_unit_authority,
  (SELECT count(*) = 2 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'internkontrollplan'
      AND cmd IN ('INSERT','DELETE')
      AND coalesce(qual,with_check) LIKE '%kan_internkontroll%') AS plan_creation_and_deletion_require_ik_authority;