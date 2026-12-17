-- Atendimento ao domicílio, só para as clientes que o estúdio autorizar.
-- Mesmo preço dos serviços + taxa de deslocação; mesmo horário do estúdio;
-- a visita ocupa a agenda, incluindo a viagem de ida (antes) e de volta (depois).
-- Corre uma vez no SQL Editor (pode correr-se mais de uma vez sem estragar nada).

-- Clientes: autorização e morada (preenchidas pelo estúdio no painel)
alter table clients add column if not exists home_ok boolean not null default false;
alter table clients add column if not exists address text not null default '';
alter table clients drop constraint if exists clients_address_len;
alter table clients add constraint clients_address_len check (length(address) <= 300);

-- Definições: taxa de deslocação (€) e tempo de viagem em cada sentido (minutos)
alter table settings add column if not exists home_fee numeric(7,2) not null default 5;
alter table settings add column if not exists home_travel_min int not null default 30;
alter table settings drop constraint if exists settings_home_travel_check;
alter table settings add constraint settings_home_travel_check check (home_travel_min between 0 and 120 and home_fee >= 0);

-- Marcações: se é ao domicílio, a taxa cobrada e os minutos de viagem antes da hora marcada
alter table bookings add column if not exists home boolean not null default false;
alter table bookings add column if not exists home_fee numeric(7,2) not null default 0;
alter table bookings add column if not exists pre_min int not null default 0;

-- A regra que impede marcações sobrepostas passa a contar também a viagem de ida
alter table bookings drop constraint if exists sem_sobreposicao;
alter table bookings add constraint sem_sobreposicao exclude using gist
  (day with =, int4range(start_min - pre_min, end_min) with &&) where (status in ('marcada','concluida','caucao'));

-- Horas ocupadas (a app das clientes): inclui a viagem de ida
create or replace function taken_slots(d1 date, d2 date)
returns table(day date, start_min int, end_min int)
language sql stable security definer set search_path = public as $$
  select b.day, b.start_min - b.pre_min, b.end_min from bookings b
  where b.day between d1 and least(d2, d1 + 366) and b.status in ('marcada','concluida','caucao');
$$;

-- Marcar: p_home = ao domicílio (só para clientes autorizadas)
drop function if exists book(uuid, date, int, int, int[]);
create or replace function book(p_token uuid, p_day date, p_start int, p_service int, p_extra int[] default '{}', p_home boolean default false)
returns uuid language plpgsql security definer set search_path = public as $$
declare c clients; s services; st settings; e int; n int; bid uuid; disc boolean; dep boolean;
        ex int[]; mins int; total numeric; pre int := 0; post int; fee numeric := 0;
begin
  select * into c from clients where token = p_token;
  if c.id is null then raise exception 'cliente_desconhecida'; end if;
  select * into s from services where id = p_service and active;
  if s.id is null then raise exception 'servico_invalido'; end if;
  ex := coalesce(p_extra, '{}');
  if cardinality(ex) > 3 then raise exception 'servicos_a_mais'; end if;
  if p_service = any(ex) or cardinality(ex) <> (select count(distinct x) from unnest(ex) x) then raise exception 'servico_invalido'; end if;
  if (select count(*) from services where id = any(ex) and active) <> cardinality(ex) then raise exception 'servico_invalido'; end if;
  mins := s.minutes + coalesce((select sum(minutes) from services where id = any(ex)), 0);
  total := s.price + coalesce((select sum(price) from services where id = any(ex)), 0);
  select * into st from settings where id = 1;
  post := st.buffer_min;
  if p_home then
    if not c.home_ok then raise exception 'domicilio_nao_autorizado'; end if;
    pre := st.home_travel_min; post := st.home_travel_min; fee := st.home_fee;
  end if;
  e := p_start + mins;
  if p_day < current_date or p_day > current_date + 365 or extract(dow from p_day) = 0 then raise exception 'dia_invalido'; end if;
  if p_start - pre < st.open_min or e + (case when p_home then post else 0 end) > st.close_min
     or (p_start - pre < st.lunch_end and e + (case when p_home then post else 0 end) > st.lunch_start) then raise exception 'hora_invalida'; end if;
  if p_day = (now() at time zone 'Europe/Lisbon')::date
     and p_start - pre <= extract(hour from now() at time zone 'Europe/Lisbon') * 60 + extract(minute from now() at time zone 'Europe/Lisbon') then
    raise exception 'hora_passada'; end if;
  select count(*) into n from bookings where client_id = c.id and status in ('marcada','caucao') and day >= current_date;
  if n >= 2 then raise exception 'limite_marcacoes'; end if;
  disc := c.stamps >= 9 and n = 0;
  dep := client_faltas(c.id) > st.max_faltas;
  begin
    insert into bookings(client_id, service_id, extra_ids, day, start_min, end_min, price, discount, status, confirmed, home, home_fee, pre_min)
    values (c.id, s.id, ex, p_day, p_start, e + post,
            (case when disc then round(total / 2, 2) else total end) + fee, disc,
            case when dep then 'caucao' else 'marcada' end, true, p_home, fee, pre)
    returning id into bid;
  exception when exclusion_violation then
    raise exception 'ocupado';
  end;
  return bid;
end $$;
revoke all on function book(uuid, date, int, int, int[], boolean) from public;
grant execute on function book(uuid, date, int, int, int[], boolean) to anon, authenticated;

-- Mudar o horário: mantém o domicílio (e a viagem) se a marcação for ao domicílio
create or replace function reschedule_booking(p_token uuid, p_booking uuid, p_day date, p_start int)
returns uuid language plpgsql security definer set search_path = public as $$
declare c clients; b bookings; st settings; e int; m int; post int;
begin
  select * into c from clients where token = p_token;
  if c.id is null then raise exception 'cliente_desconhecida'; end if;
  select * into b from bookings where id = p_booking and client_id = c.id and status in ('marcada','caucao') and day >= current_date;
  if b.id is null then raise exception 'marcacao_inexistente'; end if;
  if b.status = 'marcada' and too_late(b.day, b.start_min) then raise exception 'antecedencia'; end if;
  select * into st from settings where id = 1;
  m := svc_minutes(b.service_id, b.extra_ids);
  if m <= 0 then m := b.end_min - b.start_min; end if;
  post := case when b.home then b.pre_min else st.buffer_min end;
  e := p_start + m;
  if p_day < current_date or p_day > current_date + 365 or extract(dow from p_day) = 0 then raise exception 'dia_invalido'; end if;
  if p_start - b.pre_min < st.open_min or e + (case when b.home then post else 0 end) > st.close_min
     or (p_start - b.pre_min < st.lunch_end and e + (case when b.home then post else 0 end) > st.lunch_start) then raise exception 'hora_invalida'; end if;
  if p_day = (now() at time zone 'Europe/Lisbon')::date
     and p_start - b.pre_min <= extract(hour from now() at time zone 'Europe/Lisbon') * 60 + extract(minute from now() at time zone 'Europe/Lisbon') then
    raise exception 'hora_passada'; end if;
  begin
    update bookings set day = p_day, start_min = p_start, end_min = e + post,
      confirmed = true, email_sent_at = null, reminder_sent_at = null
    where id = b.id;
  exception when exclusion_violation then
    raise exception 'ocupado';
  end;
  return b.id;
end $$;

-- A app das clientes só mostra o domicílio depois disto estar feito
create or replace function public_info() returns json
language sql stable security definer set search_path = public as $$
  select json_build_object(
    'multi', true, 'waitlist', true, 'home', true,
    'settings', (select row_to_json(s) from settings s where id = 1),
    'services', coalesce((select json_agg(x order by x.ord) from
                 (select id, name, description, minutes, price, ord from services where active) x), '[]'::json));
$$;

-- Cartão da cliente: igual ao anterior, mais se pode marcar ao domicílio e se cada marcação é ao domicílio
create or replace function my_card(p_token uuid) returns json
language sql stable security definer set search_path = public as $$
  select json_build_object(
    'first_name', c.first_name, 'last_name', c.last_name,
    'stamps', c.stamps, 'last_visit', c.last_visit,
    'home_ok', c.home_ok,
    'caucao', client_faltas(c.id) > (select max_faltas from settings where id = 1),
    'bookings', coalesce((select json_agg(json_build_object(
        'id', b.id, 'day', b.day, 'start_min', b.start_min, 'service', svc_label(b.service_id, b.extra_ids),
        'minutes', svc_minutes(b.service_id, b.extra_ids), 'home', b.home,
        'price', b.price, 'discount', b.discount, 'status', b.status,
        'deposit_paid', b.deposit_paid_at is not null,
        'locked', b.status = 'marcada' and too_late(b.day, b.start_min)) order by b.day, b.start_min)
      from bookings b
      where b.client_id = c.id and b.status in ('marcada','caucao') and b.day >= current_date), '[]'::json),
    'history', coalesce((select json_agg(h order by h.day desc, h.start_min desc) from (
        select b.id, b.day, b.start_min, svc_label(b.service_id, b.extra_ids) as service, b.price, b.discount, b.status, r.stars
        from bookings b left join reviews r on r.booking_id = b.id
        where b.client_id = c.id and b.status in ('concluida','faltou')
        order by b.day desc, b.start_min desc limit 30) h), '[]'::json),
    'to_review', (select json_build_object('id', b.id, 'day', b.day, 'service', svc_label(b.service_id, b.extra_ids))
        from bookings b
        where b.client_id = c.id and b.status = 'concluida' and b.day >= current_date - 30
          and not exists (select 1 from reviews r where r.booking_id = b.id)
        order by b.day desc limit 1),
    'waitlist', coalesce((select json_agg(w.day order by w.day) from waitlist w
        where w.client_id = c.id and w.day >= current_date and w.notified_at is null), '[]'::json))
  from clients c where c.token = p_token;
$$;

-- Ao concluir uma visita com desconto de 10.ª visita, a taxa de deslocação não leva desconto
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
      update bookings set discount = true, price = round((price - home_fee) / 2, 2) + home_fee where id = b.id;
    end if;
  else
    ns := c.stamps + 1;
  end if;
  update bookings set status = 'concluida' where id = b.id;
  update clients set stamps = ns, last_visit = b.day where id = c.id;
  return ns;
end $$;
