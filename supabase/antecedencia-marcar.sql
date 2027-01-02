-- Antecedência mínima para marcar no próprio dia (30 minutos).
-- Corre no Supabase: SQL Editor > New query > Run. Pode correr-se mais de uma vez; não apaga dados.
-- Só conta para as clientes: no painel, o estúdio continua a poder marcar em cima da hora.
-- Para mudar: update settings set book_notice_min = 60 where id = 1;   (0 = sem mínimo)
alter table settings add column if not exists book_notice_min int not null default 30 check (book_notice_min between 0 and 1440);

create or replace function booking_notice_check() returns trigger
language plpgsql security definer set search_path = public as $$
declare agora timestamp := date_trunc('minute', now() at time zone 'Europe/Lisbon');
begin
  if new.status not in ('marcada', 'caucao') or is_admin() then return new; end if;
  -- mudar outras coisas numa marcação não conta; só marcar de novo ou mudar o dia/hora
  if tg_op = 'UPDATE' and (new.day, new.start_min) is not distinct from (old.day, old.start_min) then return new; end if;
  -- ao domicílio conta a hora de saída (pre_min é a viagem de ida)
  if new.day + make_interval(mins => new.start_min - coalesce(new.pre_min, 0))
     < agora + make_interval(mins => (select book_notice_min from settings where id = 1)) then
    raise exception 'muito_em_cima';
  end if;
  return new;
end $$;
revoke all on function booking_notice_check() from public, anon, authenticated;
drop trigger if exists booking_notice_check on bookings;
create trigger booking_notice_check before insert or update of day, start_min on bookings
  for each row execute function booking_notice_check();

notify pgrst, 'reload schema';
