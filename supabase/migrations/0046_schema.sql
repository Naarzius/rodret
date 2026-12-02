-- Sanitized schema-only migration; no organization seed data.
ALTER TABLE public.enhet_uppfoljning
  ADD COLUMN IF NOT EXISTS overgripande_ekonomi_kommentar text,
  ADD COLUMN IF NOT EXISTS overgripande_ekonomi_klarmarkerad_at timestamptz,
  ADD COLUMN IF NOT EXISTS overgripande_ekonomi_klarmarkerad_av uuid REFERENCES auth.users(id);

CREATE OR REPLACE FUNCTION public.tg_enhet_uppf_reset_overgripande_klar()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $function$
begin
  if tg_op = 'UPDATE'
     and new.overgripande_kommentar is distinct from old.overgripande_kommentar
     and new.overgripande_klarmarkerad_at is not distinct from old.overgripande_klarmarkerad_at then
    new.overgripande_klarmarkerad_at := null;
    new.overgripande_klarmarkerad_av := null;
  end if;
  if tg_op = 'UPDATE'
     and new.overgripande_ekonomi_kommentar is distinct from old.overgripande_ekonomi_kommentar
     and new.overgripande_ekonomi_klarmarkerad_at is not distinct from old.overgripande_ekonomi_klarmarkerad_at then
    new.overgripande_ekonomi_klarmarkerad_at := null;
    new.overgripande_ekonomi_klarmarkerad_av := null;
  end if;
  return new;
end;
$function$;
