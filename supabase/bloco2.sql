-- Bloco 2: galeria de trabalhos, avaliações depois da visita e tempo de limpeza entre clientes.
-- Pode correr-se mais de uma vez.

-- ---------- Tempo de limpeza (minutos bloqueados depois de cada marcação) ----------
alter table settings add column if not exists buffer_min int not null default 0;
alter table settings drop constraint if exists settings_buffer_min_check;
alter table settings add constraint settings_buffer_min_check check (buffer_min between 0 and 60);

create or replace function book(p_token uuid, p_day date, p_start int, p_service int)
returns uuid language plpgsql security definer set search_path = public as $$
declare c clients; s services; st settings; e int; n int; bid uuid; disc boolean; dep boolean;
begin
  select * into c from clients where token = p_token;
  if c.id is null then raise exception 'cliente_desconhecida'; end if;
  select * into s from services where id = p_service and active;
  if s.id is null then raise exception 'servico_invalido'; end if;
  select * into st from settings where id = 1;
  e := p_start + s.minutes;
  if p_day < current_date or p_day > current_date + 365 or extract(dow from p_day) = 0 then raise exception 'dia_invalido'; end if;
  if p_start < st.open_min or e > st.close_min or (p_start < st.lunch_end and e > st.lunch_start) then raise exception 'hora_invalida'; end if;
  if p_day = (now() at time zone 'Europe/Lisbon')::date
     and p_start <= extract(hour from now() at time zone 'Europe/Lisbon') * 60 + extract(minute from now() at time zone 'Europe/Lisbon') then
    raise exception 'hora_passada'; end if;
  select count(*) into n from bookings where client_id = c.id and status in ('marcada','caucao') and day >= current_date;
  if n >= 2 then raise exception 'limite_marcacoes'; end if;
  disc := c.stamps >= 9 and n = 0;
  dep := client_faltas(c.id) > st.max_faltas;
  begin
    insert into bookings(client_id, service_id, day, start_min, end_min, price, discount, status, confirmed)
    values (c.id, s.id, p_day, p_start, e + st.buffer_min, case when disc then round(s.price / 2, 2) else s.price end, disc,
            case when dep then 'caucao' else 'marcada' end, true)
    returning id into bid;
  exception when exclusion_violation then
    raise exception 'ocupado';
  end;
  return bid;
end $$;

create or replace function reschedule_booking(p_token uuid, p_booking uuid, p_day date, p_start int)
returns uuid language plpgsql security definer set search_path = public as $$
declare c clients; b bookings; st settings; e int; m int;
begin
  select * into c from clients where token = p_token;
  if c.id is null then raise exception 'cliente_desconhecida'; end if;
  select * into b from bookings where id = p_booking and client_id = c.id and status in ('marcada','caucao') and day >= current_date;
  if b.id is null then raise exception 'marcacao_inexistente'; end if;
  if b.status = 'marcada' and too_late(b.day, b.start_min) then raise exception 'antecedencia'; end if;
  select * into st from settings where id = 1;
  select minutes into m from services where id = b.service_id;
  e := p_start + coalesce(m, b.end_min - b.start_min);
  if p_day < current_date or p_day > current_date + 365 or extract(dow from p_day) = 0 then raise exception 'dia_invalido'; end if;
  if p_start < st.open_min or e > st.close_min or (p_start < st.lunch_end and e > st.lunch_start) then raise exception 'hora_invalida'; end if;
  if p_day = (now() at time zone 'Europe/Lisbon')::date
     and p_start <= extract(hour from now() at time zone 'Europe/Lisbon') * 60 + extract(minute from now() at time zone 'Europe/Lisbon') then
    raise exception 'hora_passada'; end if;
  begin
    update bookings set day = p_day, start_min = p_start, end_min = e + st.buffer_min,
      confirmed = true, email_sent_at = null, reminder_sent_at = null
    where id = b.id;
  exception when exclusion_violation then
    raise exception 'ocupado';
  end;
  return b.id;
end $$;

-- ---------- Galeria de trabalhos ----------
create table if not exists gallery (
  id uuid primary key default gen_random_uuid(),
  path text not null,
  caption text not null default '' check (length(caption) <= 80),
  ord int not null default 0,
  created_at timestamptz not null default now()
);
alter table gallery enable row level security;
drop policy if exists ver_todos on gallery;
create policy ver_todos on gallery for select to anon, authenticated using (true);
drop policy if exists admin_all on gallery;
create policy admin_all on gallery for all to authenticated using (is_admin()) with check (is_admin());
grant select on gallery to anon, authenticated;
grant insert, update, delete on gallery to authenticated;

-- fotos guardadas no Storage do Supabase (pasta pública "galeria"; só o estúdio pode pôr e apagar)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('galeria', 'galeria', true, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = true, file_size_limit = 5242880, allowed_mime_types = array['image/jpeg','image/png','image/webp'];
drop policy if exists galeria_admin_insert on storage.objects;
create policy galeria_admin_insert on storage.objects for insert to authenticated with check (bucket_id = 'galeria' and public.is_admin());
drop policy if exists galeria_admin_delete on storage.objects;
create policy galeria_admin_delete on storage.objects for delete to authenticated using (bucket_id = 'galeria' and public.is_admin());
drop policy if exists galeria_admin_select on storage.objects;
create policy galeria_admin_select on storage.objects for select to authenticated using (bucket_id = 'galeria' and public.is_admin());

-- ---------- Avaliações ----------
create table if not exists reviews (
  booking_id uuid primary key references bookings(id) on delete cascade,
  client_id uuid not null references clients(id) on delete cascade,
  stars int not null check (stars between 1 and 5),
  comment text not null default '' check (length(comment) <= 500),
  visible boolean not null default false,
  created_at timestamptz not null default now()
);
alter table reviews enable row level security;
drop policy if exists admin_all on reviews;
create policy admin_all on reviews for all to authenticated using (is_admin()) with check (is_admin());
grant select, insert, update, delete on reviews to authenticated;

-- a cliente avalia uma visita concluída (até 60 dias depois); pode corrigir a avaliação
create or replace function leave_review(p_token uuid, p_booking uuid, p_stars int, p_comment text)
returns void language plpgsql security definer set search_path = public as $$
declare b bookings;
begin
  select b2.* into b from bookings b2 join clients c on c.id = b2.client_id
  where c.token = p_token and b2.id = p_booking and b2.status = 'concluida' and b2.day >= current_date - 60;
  if b.id is null then raise exception 'marcacao_inexistente'; end if;
  if p_stars not between 1 and 5 then raise exception 'estrelas'; end if;
  insert into reviews(booking_id, client_id, stars, comment) values (b.id, b.client_id, p_stars, left(trim(coalesce(p_comment, '')), 500))
  on conflict (booking_id) do update set stars = excluded.stars, comment = excluded.comment;
end $$;
revoke all on function leave_review from public;
grant execute on function leave_review to anon, authenticated;

-- avaliações que escolheste mostrar na app (só primeiro nome e inicial)
create or replace function public_reviews() returns json
language sql stable security definer set search_path = public as $$
  select json_build_object(
    'avg', (select round(avg(stars)::numeric, 1) from reviews),
    'count', (select count(*) from reviews),
    'list', coalesce((select json_agg(x) from (
      select initcap(split_part(c.first_name, ' ', 1)) || ' ' || upper(left(c.last_name, 1)) || '.' as name, r.stars, r.comment, r.created_at::date as day
      from reviews r join clients c on c.id = r.client_id
      where r.visible order by r.created_at desc limit 12) x), '[]'::json));
$$;
revoke all on function public_reviews from public;
grant execute on function public_reviews to anon, authenticated;

create or replace function my_card(p_token uuid) returns json
language sql stable security definer set search_path = public as $$
  select json_build_object(
    'first_name', c.first_name, 'last_name', c.last_name,
    'stamps', c.stamps, 'last_visit', c.last_visit,
    'caucao', client_faltas(c.id) > (select max_faltas from settings where id = 1),
    'bookings', coalesce((select json_agg(json_build_object(
        'id', b.id, 'day', b.day, 'start_min', b.start_min, 'service', s.name,
        'price', b.price, 'discount', b.discount, 'status', b.status,
        'deposit_paid', b.deposit_paid_at is not null,
        'locked', b.status = 'marcada' and too_late(b.day, b.start_min)) order by b.day, b.start_min)
      from bookings b join services s on s.id = b.service_id
      where b.client_id = c.id and b.status in ('marcada','caucao') and b.day >= current_date), '[]'::json),
    'history', coalesce((select json_agg(h order by h.day desc, h.start_min desc) from (
        select b.id, b.day, b.start_min, s.name as service, b.price, b.discount, b.status, r.stars
        from bookings b join services s on s.id = b.service_id left join reviews r on r.booking_id = b.id
        where b.client_id = c.id and b.status in ('concluida','faltou')
        order by b.day desc, b.start_min desc limit 30) h), '[]'::json),
    'to_review', (select json_build_object('id', b.id, 'day', b.day, 'service', s.name)
        from bookings b join services s on s.id = b.service_id
        where b.client_id = c.id and b.status = 'concluida' and b.day >= current_date - 30
          and not exists (select 1 from reviews r where r.booking_id = b.id)
        order by b.day desc limit 1))
  from clients c where c.token = p_token;
$$;

select 'bloco 2 pronto' as resultado;
