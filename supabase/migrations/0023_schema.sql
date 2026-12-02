-- Sanitized schema-only migration; no organization seed data.
alter table public.enhet_uppfoljning
  add column if not exists overgripande_kommentar text,
  add column if not exists overgripande_klarmarkerad_at timestamptz,
  add column if not exists overgripande_klarmarkerad_av uuid;

alter table public.enhet_uppfoljning
  alter column inskickad_at drop not null;

create or replace function public.tg_enhet_uppf_reset_overgripande_klar()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if tg_op = 'UPDATE'
     and new.overgripande_kommentar is distinct from old.overgripande_kommentar
     and new.overgripande_klarmarkerad_at is not distinct from old.overgripande_klarmarkerad_at then
    new.overgripande_klarmarkerad_at := null;
    new.overgripande_klarmarkerad_av := null;
  end if;
  return new;
end;
$$;

drop trigger if exists tg_enhet_uppf_reset_overgripande_klar on public.enhet_uppfoljning;

create trigger tg_enhet_uppf_reset_overgripande_klar
before update on public.enhet_uppfoljning
for each row execute function public.tg_enhet_uppf_reset_overgripande_klar();
