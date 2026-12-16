-- Abre a agenda para 12 meses à frente (antes eram 60 dias). Pode correr-se mais de uma vez.
create or replace function taken_slots(d1 date, d2 date)
returns table(day date, start_min int, end_min int)
language sql stable security definer set search_path = public as $$
  select b.day, b.start_min, b.end_min from bookings b
  where b.day between d1 and least(d2, d1 + 366) and b.status in ('marcada','concluida');
$$;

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
