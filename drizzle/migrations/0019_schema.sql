-- Sanitized schema-only migration; no organization seed data.
ALTER TABLE public.hallbarhets_kpi
  ADD COLUMN datakalla text CHECK (datakalla IN ('kundenkat','fup','ekonomi','uthyrning','extern','manuell','saknas')),
  ADD COLUMN kalla_detalj text,
  ADD COLUMN mognad text NOT NULL DEFAULT 'maste_byggas' CHECK (mognad IN ('mats_idag','gar_att_mata','maste_byggas')),
  ADD COLUMN frekvens text,
  ADD COLUMN agare text,
  ADD COLUMN utgangsvarde text,
  ADD COLUMN utgangsvarde_datum date,
  ADD COLUMN benchmark text,
  ADD COLUMN kommentar text;
