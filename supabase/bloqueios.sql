-- Clientes bloqueadas: quem tiver um destes emails ou telemóveis não consegue marcar pela app.
-- (No painel do estúdio continuas a poder marcar quem quiseres.) Pode correr-se mais de uma vez.
create table if not exists blocked_contacts (
  value text primary key check (length(value) between 3 and 120),
  reason text not null default '' check (length(reason) <= 80),
  created_at timestamptz not null default now()
);
alter table blocked_contacts enable row level security;
drop policy if exists admin_all on blocked_contacts;
create policy admin_all on blocked_contacts for all to authenticated using (is_admin()) with check (is_admin());
grant select, insert, update, delete on blocked_contacts to authenticated;

-- email em minúsculas; telemóvel só com algarismos e com 351 à frente (igual ao registo)
create or replace function contact_key(v text) returns text
language sql immutable set search_path = public as $$
  select case when v like '%@%' then lower(trim(v))
    else (select case when length(d) = 9 then '351' || d else d end from (select regexp_replace(coalesce(v, ''), '\D', '', 'g') d) x) end;
$$;

create or replace function reject_blocked_client() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'marcada' and not is_admin() and exists (
    select 1 from clients c join blocked_contacts b on b.value in (contact_key(c.email), contact_key(c.phone))
    where c.id = new.client_id) then
    raise exception 'bloqueada';
  end if;
  return new;
end $$;
drop trigger if exists booking_blocked on bookings;
create trigger booking_blocked before insert on bookings for each row execute function reject_blocked_client();
