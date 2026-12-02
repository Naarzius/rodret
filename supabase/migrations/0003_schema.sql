-- Sanitized schema-only migration; no organization seed data.
ALTER TYPE period_typ ADD VALUE IF NOT EXISTS 'Budget' BEFORE 'T1';

ALTER TYPE period_typ ADD VALUE IF NOT EXISTS 'T3' AFTER 'T2';

ALTER TYPE period_typ ADD VALUE IF NOT EXISTS 'Bokslut' AFTER 'T3';
