-- Sanitized schema-only migration; no organization seed data.
create or replace function public.sakerstall_do_kolumner(_board_id uuid)
returns void language plpgsql security invoker set search_path = public as $$
begin
  perform pg_advisory_xact_lock(hashtext(_board_id::text));
  if not exists (select 1 from do_kolumn where board_id = _board_id) then
    insert into do_kolumn (user_id, board_id, namn, sortering, ar_klar) values
      (auth.uid(), _board_id, 'Att göra', 0, false),
      (auth.uid(), _board_id, 'Pågående', 1, false),
      (auth.uid(), _board_id, 'Klart', 2, true);
  end if;
end $$;

grant execute on function public.sakerstall_do_kolumner(uuid) to authenticated;
