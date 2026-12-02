-- Regression cases for the live, browser-independent recipient function.
-- Every result must be true; no application rows are modified.
SELECT
  public.notis_raderat_mottagare('aktivitet', '{"ansvarig":"Exempelperson A","ansvarig_user_id":null}') IS NULL AS activity_name_is_not_identity,
  public.notis_raderat_mottagare('matt', '{"ansvarig":"Exempelperson A","ansvarig_user_id":null}') IS NULL AS metric_name_is_not_identity,
  public.notis_raderat_mottagare('aktivitet', '{"ansvarig":"Exempelperson A","ansvarig_user_id":"e1139c65-39b1-5dec-90e2-4536ebb20626"}') = 'e1139c65-39b1-5dec-90e2-4536ebb20626'::uuid AS explicit_activity_identity_preserved,
  public.notis_raderat_mottagare('risk', '{"agare":"e1139c65-39b1-5dec-90e2-4536ebb20626"}') = 'e1139c65-39b1-5dec-90e2-4536ebb20626'::uuid AS risk_owner_preserved,
  public.notis_raderat_mottagare('kontrollmoment', '{"ansvarig":"e1139c65-39b1-5dec-90e2-4536ebb20626"}') = 'e1139c65-39b1-5dec-90e2-4536ebb20626'::uuid AS control_assignee_preserved,
  public.notis_raderat_mottagare('risk_atgard', '{"ansvarig":"e1139c65-39b1-5dec-90e2-4536ebb20626"}') = 'e1139c65-39b1-5dec-90e2-4536ebb20626'::uuid AS action_assignee_preserved,
  public.notis_raderat_mottagare('mal_uppgift', '{"ansvarig_user_id":"e1139c65-39b1-5dec-90e2-4536ebb20626"}') = 'e1139c65-39b1-5dec-90e2-4536ebb20626'::uuid AS task_assignee_preserved,
  public.notis_raderat_mottagare('do_kort', '{"tilldelad_user_id":"e1139c65-39b1-5dec-90e2-4536ebb20626"}') = 'e1139c65-39b1-5dec-90e2-4536ebb20626'::uuid AS card_assignee_preserved,
  public.notis_raderat_mottagare('aktivitet', '{"ansvarig_user_id":"Exempelperson A"}') IS NULL AS invalid_identity_does_not_block_deletion;