-- =====================================================================
-- Marcações + cartão fidelidade · base de dados (Supabase / Postgres)
-- Corre este ficheiro inteiro no Supabase: SQL Editor > New query > Run.
-- ANTES de correr, troca O-TEU-EMAIL@exemplo.pt (fim do ficheiro) pelo
-- email com que vais entrar no painel do estúdio.
-- =====================================================================

create extension if not exists btree_gist;

-- Definições do estúdio (uma só linha)
create table if not exists settings (
  id int primary key default 1 check (id = 1),
  name text not null default 'Nail & Beauty | Andy Zanotty',
  reminder_days int not null default 21,
  prize text not null default '50% de desconto',
  open_min int not null default 540,      -- 09:00
  close_min int not null default 1140,    -- 19:00
  lunch_start int not null default 780,   -- 13:00
  lunch_end int not null default 840,     -- 14:00
  slot_step int not null default 30       -- de 30 em 30 minutos
);
insert into settings (id) values (1) on conflict do nothing;
update settings set name = 'Nail & Beauty | Andy Zanotty' where id = 1 and name in ('[NOME DO ESTÚDIO]', 'Nail & beauty | Andy Zanotty');

-- Serviços e preços
create table if not exists services (
  id serial primary key,
  name text not null,
  description text not null default '',
  minutes int not null check (minutes between 15 and 300),
  price numeric(7,2) not null check (price >= 0),
  active boolean not null default true,
  ord int not null default 0
);
insert into services (name, description, minutes, price, ord)
select * from (values
  ('Manutenção de gel', 'Reforço e reequilíbrio das tuas unhas de gel, com cor à escolha.', 60, 25, 1),
  ('Verniz gel', 'Cor resistente e brilhante sobre a unha natural, sem extensão.', 45, 18, 2),
  ('Unhas de gel novas', 'Aplicação completa em gel, com forma e comprimento à tua escolha.', 90, 30, 3),
  ('Manutenção de gel + nail art', 'Manutenção completa com uma decoração personalizada.', 90, 35, 4),
  ('Unhas de gel novas + nail art', 'Aplicação completa em gel com uma decoração personalizada.', 120, 40, 5)
) v where not exists (select 1 from services);

-- Clientes (o token fica só no telemóvel da cliente)
create table if not exists clients (
  id uuid primary key default gen_random_uuid(),
  token uuid not null unique default gen_random_uuid(),
  first_name text not null check (length(first_name) between 1 and 60),
  last_name text not null check (length(last_name) between 1 and 60),
  phone text not null check (phone ~ '^[0-9]{9,15}$'),
  email text not null unique check (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  stamps int not null default 0 check (stamps between 0 and 9),
  last_visit date,
  created_at timestamptz not null default now()
);

-- Marcações: duas marcações ativas nunca se sobrepõem (garantido pela base de dados)
create table if not exists bookings (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references clients(id) on delete cascade,
  service_id int not null references services(id),
  day date not null,
  start_min int not null,
  end_min int not null,
  price numeric(7,2) not null,
  discount boolean not null default false,
  status text not null default 'marcada'
    check (status in ('marcada','concluida','faltou','cancelada')),
  created_at timestamptz not null default now(),
  check (end_min > start_min),
  constraint sem_sobreposicao exclude using gist
    (day with =, int4range(start_min, end_min) with &&)
    where (status in ('marcada','concluida'))
);
-- Confirmação enviada à cliente por WhatsApp (marcada no painel)
alter table bookings add column if not exists confirmed boolean not null default false;

create index if not exists bookings_day on bookings(day);
create index if not exists bookings_client on bookings(client_id);

-- Quem pode entrar no painel do estúdio
create table if not exists admins (email text primary key);

create or replace function is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from admins where lower(email) = lower(coalesce(auth.jwt() ->> 'email', '')));
$$;

-- Acesso às tabelas pela API (as regras RLS abaixo decidem quem vê o quê)
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on settings, services, clients, bookings to authenticated;
grant select on admins to authenticated;
grant usage, select on all sequences in schema public to authenticated;
revoke all on settings, services, clients, bookings, admins from anon;

-- Segurança: as clientes NÃO leem tabelas diretamente; só o estúdio (admin)
alter table settings enable row level security;
alter table services enable row level security;
alter table clients enable row level security;
alter table bookings enable row level security;
alter table admins enable row level security;

drop policy if exists admin_all on settings;  create policy admin_all on settings  for all to authenticated using (is_admin()) with check (is_admin());
drop policy if exists admin_all on services;  create policy admin_all on services  for all to authenticated using (is_admin()) with check (is_admin());
drop policy if exists admin_all on clients;   create policy admin_all on clients   for all to authenticated using (is_admin()) with check (is_admin());
drop policy if exists admin_all on bookings;  create policy admin_all on bookings  for all to authenticated using (is_admin()) with check (is_admin());
drop policy if exists admin_read on admins;   create policy admin_read on admins   for select to authenticated using (is_admin());

-- ---------------------------------------------------------------------
-- Funções públicas usadas pela app da cliente (nunca expõem dados de outras clientes)
-- ---------------------------------------------------------------------

-- Nome do estúdio, horário e serviços ativos
create or replace function public_info() returns json
language sql stable security definer set search_path = public as $$
  select json_build_object(
    'settings', (select row_to_json(s) from settings s where id = 1),
    'services', coalesce((select json_agg(x order by x.ord) from
                 (select id, name, description, minutes, price, ord from services where active) x), '[]'::json));
$$;

-- Horas ocupadas (só dia e minutos, sem nomes)
create or replace function taken_slots(d1 date, d2 date)
returns table(day date, start_min int, end_min int)
language sql stable security definer set search_path = public as $$
  select b.day, b.start_min, b.end_min from bookings b
  where b.day between d1 and least(d2, d1 + 366) and b.status in ('marcada','concluida');
$$;

-- Registo (se o email já existir, devolve o mesmo cartão)
create or replace function register_client(p_first text, p_last text, p_phone text, p_email text)
returns uuid language plpgsql security definer set search_path = public as $$
declare t uuid; ph text := regexp_replace(coalesce(p_phone,''), '\D', '', 'g');
begin
  if length(ph) = 9 then ph := '351' || ph; end if;
  select token into t from clients where lower(email) = lower(trim(p_email));
  if t is not null then return t; end if;
  insert into clients(first_name, last_name, phone, email)
  values (trim(p_first), trim(p_last), ph, lower(trim(p_email)))
  returning token into t;
  return t;
end $$;

-- O cartão e as marcações futuras da própria cliente
create or replace function my_card(p_token uuid) returns json
language sql stable security definer set search_path = public as $$
  select json_build_object(
    'first_name', c.first_name, 'last_name', c.last_name,
    'stamps', c.stamps, 'last_visit', c.last_visit,
    'bookings', coalesce((select json_agg(json_build_object(
        'id', b.id, 'day', b.day, 'start_min', b.start_min, 'service', s.name,
        'price', b.price, 'discount', b.discount) order by b.day, b.start_min)
      from bookings b join services s on s.id = b.service_id
      where b.client_id = c.id and b.status = 'marcada' and b.day >= current_date), '[]'::json))
  from clients c where c.token = p_token;
$$;

-- Marcar: a base de dados recusa se a hora já estiver ocupada
create or replace function book(p_token uuid, p_day date, p_start int, p_service int)
returns uuid language plpgsql security definer set search_path = public as $$
declare c clients; s services; st settings; e int; n int; bid uuid; disc boolean;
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
  select count(*) into n from bookings where client_id = c.id and status = 'marcada' and day >= current_date;
  if n >= 2 then raise exception 'limite_marcacoes'; end if;
  disc := c.stamps >= 9 and n = 0;
  begin
    insert into bookings(client_id, service_id, day, start_min, end_min, price, discount)
    values (c.id, s.id, p_day, p_start, e, case when disc then round(s.price / 2, 2) else s.price end, disc)
    returning id into bid;
  exception when exclusion_violation then
    raise exception 'ocupado';
  end;
  return bid;
end $$;

-- Cancelar a própria marcação
create or replace function cancel_booking(p_token uuid, p_booking uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  update bookings b set status = 'cancelada'
  from clients c where c.token = p_token and b.client_id = c.id and b.id = p_booking and b.status = 'marcada';
end $$;

-- Estúdio: concluir visita (dá carimbo, ou usa o desconto e recomeça o cartão)
create or replace function complete_visit(p_booking uuid) returns int
language plpgsql security definer set search_path = public as $$
declare b bookings; c clients; ns int;
begin
  if not is_admin() then raise exception 'sem_permissao'; end if;
  select * into b from bookings where id = p_booking for update;
  if b.status <> 'marcada' then raise exception 'ja_tratada'; end if;
  select * into c from clients where id = b.client_id for update;
  if c.stamps >= 9 then
    ns := 0;
    if not b.discount then
      update bookings set discount = true, price = round(price / 2, 2) where id = b.id;
    end if;
  else
    ns := c.stamps + 1;
  end if;
  update bookings set status = 'concluida' where id = b.id;
  update clients set stamps = ns, last_visit = b.day where id = c.id;
  return ns;
end $$;

revoke all on function register_client, my_card, book, cancel_booking, complete_visit, public_info, taken_slots from public;
grant execute on function public_info, taken_slots, register_client, my_card, book, cancel_booking to anon, authenticated;
grant execute on function complete_visit, is_admin to authenticated;

-- >>> TROCA PELO TEU EMAIL <<<
insert into admins(email) values ('O-TEU-EMAIL@exemplo.pt') on conflict do nothing;


-- Dias fechados (feriados, férias, folgas). Corre no SQL Editor; pode correr-se mais de uma vez.
create table if not exists closed_days (
  day date primary key,
  reason text not null default 'Fechado' check (length(reason) <= 60)
);
alter table closed_days enable row level security;
drop policy if exists admin_all on closed_days;
create policy admin_all on closed_days for all to authenticated using (is_admin()) with check (is_admin());
grant select, insert, update, delete on closed_days to authenticated;
grant select on closed_days to service_role;

-- As clientes veem quais os dias fechados (só a data e o motivo)
create or replace function closed_days_list(d1 date, d2 date)
returns table(day date, reason text)
language sql stable security definer set search_path = public as $$
  select c.day, c.reason from closed_days c where c.day between d1 and least(d2, d1 + 400) order by c.day;
$$;
revoke all on function closed_days_list from public;
grant execute on function closed_days_list to anon, authenticated;

-- Ninguém consegue marcar num dia fechado (nem pela app, nem pelo painel)
create or replace function reject_closed_day() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'marcada' and exists (select 1 from closed_days where day = new.day) then
    raise exception 'dia_fechado';
  end if;
  return new;
end $$;
drop trigger if exists booking_closed_day on bookings;
create trigger booking_closed_day before insert or update of day, status on bookings
  for each row execute function reject_closed_day();

-- Feriados nacionais de 2026 a 2028 (no painel podes acrescentar os anos seguintes)
insert into closed_days(day, reason) values
('2026-01-01', 'Ano Novo'),
('2026-04-03', 'Sexta-feira Santa'),
('2026-04-05', 'Páscoa'),
('2026-04-25', '25 de Abril'),
('2026-05-01', 'Dia do Trabalhador'),
('2026-06-04', 'Corpo de Deus'),
('2026-06-10', 'Dia de Portugal'),
('2026-08-15', 'Assunção de Nossa Senhora'),
('2026-10-05', 'Implantação da República'),
('2026-11-01', 'Todos os Santos'),
('2026-12-01', 'Restauração da Independência'),
('2026-12-08', 'Imaculada Conceição'),
('2026-12-25', 'Natal'),
('2027-01-01', 'Ano Novo'),
('2027-03-26', 'Sexta-feira Santa'),
('2027-03-28', 'Páscoa'),
('2027-04-25', '25 de Abril'),
('2027-05-01', 'Dia do Trabalhador'),
('2027-05-27', 'Corpo de Deus'),
('2027-06-10', 'Dia de Portugal'),
('2027-08-15', 'Assunção de Nossa Senhora'),
('2027-10-05', 'Implantação da República'),
('2027-11-01', 'Todos os Santos'),
('2027-12-01', 'Restauração da Independência'),
('2027-12-08', 'Imaculada Conceição'),
('2027-12-25', 'Natal'),
('2028-01-01', 'Ano Novo'),
('2028-04-14', 'Sexta-feira Santa'),
('2028-04-16', 'Páscoa'),
('2028-04-25', '25 de Abril'),
('2028-05-01', 'Dia do Trabalhador'),
('2028-06-15', 'Corpo de Deus'),
('2028-06-10', 'Dia de Portugal'),
('2028-08-15', 'Assunção de Nossa Senhora'),
('2028-10-05', 'Implantação da República'),
('2028-11-01', 'Todos os Santos'),
('2028-12-01', 'Restauração da Independência'),
('2028-12-08', 'Imaculada Conceição'),
('2028-12-25', 'Natal')
on conflict (day) do nothing;

-- Lembrete por email na véspera (ver supabase/lembretes.sql)
alter table bookings add column if not exists reminder_sent_at timestamptz;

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

-- Alterar o horário pela app (ver supabase/alterar-horario.sql)
create or replace function reschedule_booking(p_token uuid, p_booking uuid, p_day date, p_start int)
returns uuid language plpgsql security definer set search_path = public as $$
declare c clients; b bookings; st settings; e int;
begin
  select * into c from clients where token = p_token;
  if c.id is null then raise exception 'cliente_desconhecida'; end if;
  select * into b from bookings where id = p_booking and client_id = c.id and status = 'marcada' and day >= current_date;
  if b.id is null then raise exception 'marcacao_inexistente'; end if;
  select * into st from settings where id = 1;
  e := p_start + (b.end_min - b.start_min);
  if p_day < current_date or p_day > current_date + 365 or extract(dow from p_day) = 0 then raise exception 'dia_invalido'; end if;
  if p_start < st.open_min or e > st.close_min or (p_start < st.lunch_end and e > st.lunch_start) then raise exception 'hora_invalida'; end if;
  if p_day = (now() at time zone 'Europe/Lisbon')::date
     and p_start <= extract(hour from now() at time zone 'Europe/Lisbon') * 60 + extract(minute from now() at time zone 'Europe/Lisbon') then
    raise exception 'hora_passada'; end if;
  begin
    -- volta a "por confirmar" no painel e a cliente recebe novo email e novo lembrete
    update bookings set day = p_day, start_min = p_start, end_min = e,
      confirmed = false, email_sent_at = null, reminder_sent_at = null
    where id = b.id;
  exception when exclusion_violation then
    raise exception 'ocupado';
  end;
  return b.id;
end $$;
revoke all on function reschedule_booking from public;
grant execute on function reschedule_booking to anon, authenticated;

-- Clientes bloqueadas também não conseguem mudar o horário pela app
drop trigger if exists booking_blocked on bookings;
create trigger booking_blocked before insert or update of day, start_min on bookings
  for each row execute function reject_blocked_client();

-- Email de confirmação com o novo horário
drop trigger if exists booking_email_moved on bookings;
create trigger booking_email_moved after update of day, start_min on bookings
  for each row when (new.status = 'marcada' and (old.day, old.start_min) is distinct from (new.day, new.start_min))
  execute function notify_booking_email();


-- Confirmação automática e caução por faltas (ver supabase/faltas-caucao.sql)

alter table bookings alter column confirmed set default true;
update bookings set confirmed = true where status = 'marcada' and day >= current_date and not confirmed;

-- novo estado 'caucao' (reserva a hora, mas ainda não está confirmada)
alter table bookings drop constraint if exists bookings_status_check;
alter table bookings add constraint bookings_status_check check (status in ('marcada','concluida','faltou','cancelada','caucao'));
alter table bookings drop constraint if exists sem_sobreposicao;
alter table bookings add constraint sem_sobreposicao exclude using gist
  (day with =, int4range(start_min, end_min) with &&) where (status in ('marcada','concluida','caucao'));
alter table bookings add column if not exists deposit_paid_at timestamptz;

-- limite de faltas (com mais do que isto, pede caução) e "perdoar faltas" por cliente
alter table settings add column if not exists max_faltas int not null default 3;
alter table clients add column if not exists faltas_desde date;

create or replace function client_faltas(p_client uuid) returns int
language sql stable security definer set search_path = public as $$
  select count(*)::int from bookings b join clients c on c.id = b.client_id
  where b.client_id = p_client and b.status = 'faltou' and (c.faltas_desde is null or b.day >= c.faltas_desde);
$$;
revoke all on function client_faltas from public;
grant execute on function client_faltas to authenticated;

create or replace function taken_slots(d1 date, d2 date)
returns table(day date, start_min int, end_min int)
language sql stable security definer set search_path = public as $$
  select b.day, b.start_min, b.end_min from bookings b
  where b.day between d1 and least(d2, d1 + 366) and b.status in ('marcada','concluida','caucao');
$$;

create or replace function my_card(p_token uuid) returns json
language sql stable security definer set search_path = public as $$
  select json_build_object(
    'first_name', c.first_name, 'last_name', c.last_name,
    'stamps', c.stamps, 'last_visit', c.last_visit,
    'caucao', client_faltas(c.id) > (select max_faltas from settings where id = 1),
    'bookings', coalesce((select json_agg(json_build_object(
        'id', b.id, 'day', b.day, 'start_min', b.start_min, 'service', s.name,
        'price', b.price, 'discount', b.discount, 'status', b.status,
        'deposit_paid', b.deposit_paid_at is not null) order by b.day, b.start_min)
      from bookings b join services s on s.id = b.service_id
      where b.client_id = c.id and b.status in ('marcada','caucao') and b.day >= current_date), '[]'::json))
  from clients c where c.token = p_token;
$$;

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
    values (c.id, s.id, p_day, p_start, e, case when disc then round(s.price / 2, 2) else s.price end, disc,
            case when dep then 'caucao' else 'marcada' end, true)
    returning id into bid;
  exception when exclusion_violation then
    raise exception 'ocupado';
  end;
  return bid;
end $$;

create or replace function cancel_booking(p_token uuid, p_booking uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  update bookings b set status = 'cancelada'
  from clients c where c.token = p_token and b.client_id = c.id and b.id = p_booking and b.status in ('marcada','caucao');
end $$;

create or replace function reschedule_booking(p_token uuid, p_booking uuid, p_day date, p_start int)
returns uuid language plpgsql security definer set search_path = public as $$
declare c clients; b bookings; st settings; e int;
begin
  select * into c from clients where token = p_token;
  if c.id is null then raise exception 'cliente_desconhecida'; end if;
  select * into b from bookings where id = p_booking and client_id = c.id and status in ('marcada','caucao') and day >= current_date;
  if b.id is null then raise exception 'marcacao_inexistente'; end if;
  select * into st from settings where id = 1;
  e := p_start + (b.end_min - b.start_min);
  if p_day < current_date or p_day > current_date + 365 or extract(dow from p_day) = 0 then raise exception 'dia_invalido'; end if;
  if p_start < st.open_min or e > st.close_min or (p_start < st.lunch_end and e > st.lunch_start) then raise exception 'hora_invalida'; end if;
  if p_day = (now() at time zone 'Europe/Lisbon')::date
     and p_start <= extract(hour from now() at time zone 'Europe/Lisbon') * 60 + extract(minute from now() at time zone 'Europe/Lisbon') then
    raise exception 'hora_passada'; end if;
  begin
    -- fica logo confirmada; a cliente recebe novo email e novo lembrete
    update bookings set day = p_day, start_min = p_start, end_min = e,
      confirmed = true, email_sent_at = null, reminder_sent_at = null
    where id = b.id;
  exception when exclusion_violation then
    raise exception 'ocupado';
  end;
  return b.id;
end $$;

-- dias fechados e clientes bloqueadas também valem para as reservas a aguardar caução
create or replace function reject_closed_day() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.status in ('marcada','caucao') and exists (select 1 from closed_days where day = new.day) then
    raise exception 'dia_fechado';
  end if;
  return new;
end $$;
create or replace function reject_blocked_client() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.status in ('marcada','caucao') and not is_admin() and exists (
    select 1 from clients c join blocked_contacts b on b.value in (contact_key(c.email), contact_key(c.phone))
    where c.id = new.client_id) then
    raise exception 'bloqueada';
  end if;
  return new;
end $$;

-- quando o estúdio liberta a caução, a cliente recebe o email de confirmação
drop trigger if exists booking_email_deposit on bookings;
create trigger booking_email_deposit after update of status on bookings
  for each row when (old.status = 'caucao' and new.status = 'marcada')
  execute function notify_booking_email();


-- Bloco 1 (ver supabase/bloco1.sql)

-- Ficha de cliente (só o estúdio vê: a tabela clients só é lida pelo painel)
alter table clients add column if not exists allergies text not null default '';
alter table clients add column if not exists prefs text not null default '';
alter table clients add column if not exists notes text not null default '';

-- Antecedência mínima para a cliente alterar ou cancelar pela app (em horas)
alter table settings add column if not exists min_notice_hours int not null default 24;

-- true se a marcação começa daqui a menos do que a antecedência mínima
create or replace function too_late(p_day date, p_start int) returns boolean
language sql stable security definer set search_path = public as $$
  select (p_day + make_interval(mins => p_start)) - (now() at time zone 'Europe/Lisbon')
         < make_interval(hours => (select min_notice_hours from settings where id = 1));
$$;
revoke all on function too_late from public;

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
        select b.day, b.start_min, s.name as service, b.price, b.discount, b.status
        from bookings b join services s on s.id = b.service_id
        where b.client_id = c.id and b.status in ('concluida','faltou')
        order by b.day desc, b.start_min desc limit 30) h), '[]'::json))
  from clients c where c.token = p_token;
$$;

create or replace function cancel_booking(p_token uuid, p_booking uuid) returns void
language plpgsql security definer set search_path = public as $$
declare b bookings;
begin
  select b2.* into b from bookings b2 join clients c on c.id = b2.client_id
  where c.token = p_token and b2.id = p_booking and b2.status in ('marcada','caucao');
  if b.id is null then return; end if;
  -- uma reserva à espera de caução pode ser cancelada sempre
  if b.status = 'marcada' and too_late(b.day, b.start_min) then raise exception 'antecedencia'; end if;
  update bookings set status = 'cancelada' where id = b.id;
end $$;

create or replace function reschedule_booking(p_token uuid, p_booking uuid, p_day date, p_start int)
returns uuid language plpgsql security definer set search_path = public as $$
declare c clients; b bookings; st settings; e int;
begin
  select * into c from clients where token = p_token;
  if c.id is null then raise exception 'cliente_desconhecida'; end if;
  select * into b from bookings where id = p_booking and client_id = c.id and status in ('marcada','caucao') and day >= current_date;
  if b.id is null then raise exception 'marcacao_inexistente'; end if;
  if b.status = 'marcada' and too_late(b.day, b.start_min) then raise exception 'antecedencia'; end if;
  select * into st from settings where id = 1;
  e := p_start + (b.end_min - b.start_min);
  if p_day < current_date or p_day > current_date + 365 or extract(dow from p_day) = 0 then raise exception 'dia_invalido'; end if;
  if p_start < st.open_min or e > st.close_min or (p_start < st.lunch_end and e > st.lunch_start) then raise exception 'hora_invalida'; end if;
  if p_day = (now() at time zone 'Europe/Lisbon')::date
     and p_start <= extract(hour from now() at time zone 'Europe/Lisbon') * 60 + extract(minute from now() at time zone 'Europe/Lisbon') then
    raise exception 'hora_passada'; end if;
  begin
    update bookings set day = p_day, start_min = p_start, end_min = e,
      confirmed = true, email_sent_at = null, reminder_sent_at = null
    where id = b.id;
  exception when exclusion_violation then
    raise exception 'ocupado';
  end;
  return b.id;
end $$;


-- Bloco 2 (ver supabase/bloco2.sql)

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


-- Controlo de stock (ver supabase/stock.sql)
create table if not exists products (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(name) between 1 and 80),
  unit text not null default 'un' check (length(unit) <= 12),
  qty numeric(10,2) not null default 0,
  min_qty numeric(10,2) not null default 0,
  ord int not null default 0,
  created_at timestamptz not null default now()
);
-- quanto cada serviço gasta de cada produto (por visita)
create table if not exists service_products (
  service_id int not null references services(id) on delete cascade,
  product_id uuid not null references products(id) on delete cascade,
  amount numeric(10,2) not null check (amount > 0),
  primary key (service_id, product_id)
);
alter table products enable row level security;
alter table service_products enable row level security;
drop policy if exists admin_all on products;
create policy admin_all on products for all to authenticated using (is_admin()) with check (is_admin());
drop policy if exists admin_all on service_products;
create policy admin_all on service_products for all to authenticated using (is_admin()) with check (is_admin());
grant select, insert, update, delete on products, service_products to authenticated;

-- ao concluir uma visita, desconta do stock o que esse serviço gasta
create or replace function stock_on_complete() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update products p set qty = greatest(0, p.qty - sp.amount)
  from service_products sp where sp.product_id = p.id and sp.service_id = new.service_id;
  return new;
end $$;
drop trigger if exists booking_stock on bookings;
create trigger booking_stock after update of status on bookings
  for each row when (new.status = 'concluida' and old.status is distinct from 'concluida')
  execute function stock_on_complete();

