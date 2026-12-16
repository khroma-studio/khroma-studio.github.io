-- Bloco 1: histórico da cliente, regra das 24h e ficha de cliente. Pode correr-se mais de uma vez.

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

select 'bloco 1 pronto' as resultado;
