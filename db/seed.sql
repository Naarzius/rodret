-- Optional, synthetic demonstration organization. Run only after all migrations.
-- No accounts, roles, goals, risks, documents, metrics or survey values are seeded.
BEGIN;
INSERT INTO public.organisationsenhet(id, namn, niva, sortering) VALUES
 ('10000000-0000-4000-8000-000000000001', 'Exempelbolaget', 0, 0) ON CONFLICT (id) DO NOTHING;
INSERT INTO public.organisationsenhet(id, parent_id, namn, niva, sortering) VALUES
 ('10000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000001', 'Exempelenhet A', 1, 1),
 ('10000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000001', 'Exempelenhet B', 1, 2) ON CONFLICT (id) DO NOTHING;
COMMIT;
