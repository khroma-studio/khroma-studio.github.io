-- KHRÔMA · foto da ideia: a cliente junta uma foto das unhas que quer à marcação
-- Só a própria cliente e o estúdio a veem. Apaga-se ao cancelar e 30 dias depois da visita.
-- Pode correr-se mais do que uma vez sem estragar nada.

create table if not exists booking_photos (
  booking_id uuid primary key references bookings(id) on delete cascade,
  data text not null check (length(data) between 100 and 700000),
  created_at timestamptz not null default now()
);
alter table booking_photos enable row level security;
revoke all on booking_photos from anon, authenticated;
grant select, delete on booking_photos to authenticated;
drop policy if exists admin_all on booking_photos;
create policy admin_all on booking_photos for all to authenticated using (is_admin()) with check (is_admin());

-- Juntar, trocar ou tirar (p_data vazio) a foto de uma marcação da própria cliente
create or replace function set_booking_photo(p_token uuid, p_booking uuid, p_data text default null)
returns void language plpgsql security definer set search_path = public as $$
declare bid uuid;
begin
  select b.id into bid from bookings b join clients c on c.id = b.client_id
    where b.id = p_booking and c.token = p_token and b.status in ('marcada','caucao') and b.day >= current_date;
  if bid is null then raise exception 'marcacao_inexistente'; end if;
  if p_data is null then delete from booking_photos where booking_id = bid; return; end if;
  if length(p_data) not between 100 and 700000 or p_data !~ '^data:image/jpeg;base64,[A-Za-z0-9+/]+=*$' then
    raise exception 'foto_invalida';
  end if;
  insert into booking_photos(booking_id, data) values (bid, p_data)
    on conflict (booking_id) do update set data = excluded.data, created_at = now();
end $$;
revoke all on function set_booking_photo(uuid, uuid, text) from public;
grant execute on function set_booking_photo(uuid, uuid, text) to anon, authenticated;

-- As fotos das próximas marcações da própria cliente
create or replace function my_booking_photos(p_token uuid)
returns json language sql stable security definer set search_path = public as $$
  select coalesce(json_object_agg(p.booking_id, p.data), '{}'::json)
  from booking_photos p join bookings b on b.id = p.booking_id join clients c on c.id = b.client_id
  where c.token = p_token and b.status in ('marcada','caucao') and b.day >= current_date;
$$;
revoke all on function my_booking_photos(uuid) from public;
grant execute on function my_booking_photos(uuid) to anon, authenticated;

-- Marcação cancelada: a foto sai logo
create or replace function drop_booking_photo() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  delete from booking_photos where booking_id = new.id;
  return new;
end $$;
revoke all on function drop_booking_photo() from public, anon, authenticated;
drop trigger if exists booking_photo_cancel on bookings;
create trigger booking_photo_cancel after update of status on bookings
  for each row when (new.status = 'cancelada') execute function drop_booking_photo();

-- Limpeza diária: fotos de visitas com mais de 30 dias
select cron.schedule('fotos-ideia-limpeza', '20 4 * * *', $$
  delete from public.booking_photos p using public.bookings b where b.id = p.booking_id and b.day < current_date - 30
$$);
