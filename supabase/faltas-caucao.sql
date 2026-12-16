-- 1) Marcações feitas pela app ficam logo confirmadas (também quando a cliente altera o horário)
-- 2) Clientes com mais de 3 faltas: a marcação fica reservada "a aguardar caução" até o estúdio a libertar no painel.
-- Pode correr-se mais de uma vez.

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

select 'faltas e caução prontas' as resultado;
