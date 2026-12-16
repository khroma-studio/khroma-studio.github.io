-- Vários serviços na mesma marcação.
-- Corre uma vez no SQL Editor (pode correr-se mais de uma vez sem estragar nada).
-- O 1.º serviço escolhido fica em service_id; os outros ficam em extra_ids.
-- A marcação dura a soma dos tempos e custa a soma dos preços.

alter table bookings add column if not exists extra_ids int[] not null default '{}';

-- Nome de todos os serviços de uma marcação, pela ordem escolhida (ex.: "Gelinho + Nail art")
create or replace function svc_label(p_main int, p_extra int[]) returns text
language sql stable security definer set search_path = public as $$
  select string_agg(s.name, ' + ' order by u.o)
  from unnest(array[p_main] || coalesce(p_extra, '{}')) with ordinality u(id, o)
  join services s on s.id = u.id;
$$;
-- Minutos de todos os serviços de uma marcação
create or replace function svc_minutes(p_main int, p_extra int[]) returns int
language sql stable security definer set search_path = public as $$
  select coalesce(sum(s.minutes), 0)::int
  from unnest(array[p_main] || coalesce(p_extra, '{}')) u(id)
  join services s on s.id = u.id;
$$;
revoke all on function svc_label, svc_minutes from public;
grant execute on function svc_label, svc_minutes to authenticated, service_role;

-- A app das clientes só mostra a escolha de vários serviços depois disto estar feito
create or replace function public_info() returns json
language sql stable security definer set search_path = public as $$
  select json_build_object(
    'multi', true,
    'settings', (select row_to_json(s) from settings s where id = 1),
    'services', coalesce((select json_agg(x order by x.ord) from
                 (select id, name, description, minutes, price, ord from services where active) x), '[]'::json));
$$;

-- Marcar: p_extra são os serviços a mais (pode ficar vazio)
drop function if exists book(uuid, date, int, int);
create or replace function book(p_token uuid, p_day date, p_start int, p_service int, p_extra int[] default '{}')
returns uuid language plpgsql security definer set search_path = public as $$
declare c clients; s services; st settings; e int; n int; bid uuid; disc boolean; dep boolean;
        ex int[]; mins int; total numeric;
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
  e := p_start + mins;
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
    insert into bookings(client_id, service_id, extra_ids, day, start_min, end_min, price, discount, status, confirmed)
    values (c.id, s.id, ex, p_day, p_start, e + st.buffer_min, case when disc then round(total / 2, 2) else total end, disc,
            case when dep then 'caucao' else 'marcada' end, true)
    returning id into bid;
  exception when exclusion_violation then
    raise exception 'ocupado';
  end;
  return bid;
end $$;
revoke all on function book(uuid, date, int, int, int[]) from public;
grant execute on function book(uuid, date, int, int, int[]) to anon, authenticated;

-- Mudar o horário mantém a duração de todos os serviços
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
  m := svc_minutes(b.service_id, b.extra_ids);
  e := p_start + case when m > 0 then m else b.end_min - b.start_min end;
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

-- Cartão da cliente: mostra todos os serviços de cada marcação e quanto tempo dura
create or replace function my_card(p_token uuid) returns json
language sql stable security definer set search_path = public as $$
  select json_build_object(
    'first_name', c.first_name, 'last_name', c.last_name,
    'stamps', c.stamps, 'last_visit', c.last_visit,
    'caucao', client_faltas(c.id) > (select max_faltas from settings where id = 1),
    'bookings', coalesce((select json_agg(json_build_object(
        'id', b.id, 'day', b.day, 'start_min', b.start_min, 'service', svc_label(b.service_id, b.extra_ids),
        'minutes', svc_minutes(b.service_id, b.extra_ids),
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
        order by b.day desc limit 1))
  from clients c where c.token = p_token;
$$;

-- Stock: ao concluir a visita desconta o que gastam todos os serviços
create or replace function stock_on_complete() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update products p set qty = greatest(0, p.qty - x.amt)
  from (select sp.product_id, sum(sp.amount) as amt from service_products sp
        where sp.service_id = any(array[new.service_id] || coalesce(new.extra_ids, '{}'))
        group by sp.product_id) x
  where x.product_id = p.id;
  return new;
end $$;
