-- Alterar o horário de uma marcação pela app (o mesmo serviço e o mesmo preço). Pode correr-se mais de uma vez.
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

select 'alterar horário pronto' as resultado;
