-- Sanitized schema-only migration; no organization seed data.
REVOKE EXECUTE ON FUNCTION public.kan_redigera_mal(uuid, uuid) FROM anon, public;

REVOKE EXECUTE ON FUNCTION public.kan_internkontroll(uuid, uuid) FROM anon, public;

REVOKE EXECUTE ON FUNCTION public.ar_enhetschef(uuid, uuid) FROM anon, public;

REVOKE EXECUTE ON FUNCTION public.board_enhet(uuid) FROM anon, public;

REVOKE EXECUTE ON FUNCTION public.kolumn_enhet(uuid) FROM anon, public;

GRANT EXECUTE ON FUNCTION public.kan_redigera_mal(uuid, uuid) TO authenticated, service_role;

GRANT EXECUTE ON FUNCTION public.kan_internkontroll(uuid, uuid) TO authenticated, service_role;

GRANT EXECUTE ON FUNCTION public.ar_enhetschef(uuid, uuid) TO authenticated, service_role;

GRANT EXECUTE ON FUNCTION public.board_enhet(uuid) TO authenticated, service_role;

GRANT EXECUTE ON FUNCTION public.kolumn_enhet(uuid) TO authenticated, service_role;
