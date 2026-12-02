-- Concrete regression cases for the production comment classification.
-- All results must be true; no application rows are changed.
SELECT NOT public.notis_ar_malsvar('inskickad') AS submission_is_not_reply;
SELECT public.notis_ar_malsvar('kommentar') AS real_comment_is_reply;
SELECT NOT public.notis_ar_malsvar('godkand') AS approval_is_not_reply;
SELECT NOT public.notis_ar_malsvar('avvisad') AS rejection_is_not_reply;

-- Reviewer A = ...001, B = ...002, C = ...003. Pure reads: no mail or notices.
WITH personer AS (
 SELECT 'e2baabe2-3919-5ab9-8d07-c00fa4cf4f76'::uuid AS a,
        '424b61ba-a0f1-5382-b647-c2c8a2b1c277'::uuid AS b,
        '01a419f4-1949-52c8-a7b0-69e1ecd2da51'::uuid AS c
)
SELECT
 public.notis_valj_malgranskare(NULL,NULL,ARRAY[a,b,c],a) = ARRAY[b,c] AS all_other_reviewers_even_when_sender_is_reviewer,
 public.notis_valj_malgranskare(b,c,ARRAY[a,b,c],a) = ARRAY[b] AS goal_reviewer_overrides_unit_and_group,
 public.notis_valj_malgranskare(NULL,c,ARRAY[a,b,c],a) = ARRAY[c] AS unit_reviewer_overrides_group,
 public.notis_valj_malgranskare(a,c,ARRAY[a,b,c],a) = ARRAY[]::uuid[] AS goal_author_does_not_fall_back_to_unit_or_group,
 public.notis_valj_malgranskare(NULL,a,ARRAY[a,b,c],a) = ARRAY[]::uuid[] AS unit_author_does_not_fall_back_to_group,
 public.notis_valj_malgranskare(NULL,NULL,ARRAY[a,b,b,NULL],a) = ARRAY[b] AS recipients_are_unique_and_non_null,
 public.notis_valj_malgranskare(NULL,NULL,NULL,a) = ARRAY[]::uuid[] AS empty_group_has_no_recipients
FROM personer;