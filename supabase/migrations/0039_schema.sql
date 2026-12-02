-- Sanitized schema-only migration; no organization seed data.
REVOKE ALL ON FUNCTION public.tg_block_stangt_ar() FROM PUBLIC, anon, authenticated;

REVOKE ALL ON FUNCTION public.ar_ar_last(integer, uuid) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.ar_ar_last(integer, uuid) TO authenticated;
