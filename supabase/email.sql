-- Email automático de confirmação: corre isto no SQL Editor DEPOIS de criares a função confirmar-marcacao.
-- 1) Colunas novas (não apagam nada)
alter table bookings add column if not exists confirmed boolean not null default false;
alter table bookings add column if not exists email_sent_at timestamptz;

-- Permissões para a função de email ler as marcações e marcar o email como enviado
grant usage on schema public to service_role;
grant select on settings, services, clients to service_role;
grant select, update on bookings to service_role;

-- 2) A cada marcação nova, a base de dados pede à função que envie o email
create extension if not exists pg_net;

create or replace function notify_booking_email() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform net.http_post(
    url := 'https://elyothgtjqknxwzxrxxh.supabase.co/functions/v1/confirmar-marcacao',
    body := jsonb_build_object('booking_id', new.id),
    headers := '{"Content-Type": "application/json"}'::jsonb,
    timeout_milliseconds := 30000);
  return new;
end $$;

drop trigger if exists booking_email on bookings;
create trigger booking_email after insert on bookings
  for each row when (new.status = 'marcada') execute function notify_booking_email();

-- 3) Envia já o email a quem tem marcação futura (cada pessoa recebe só um)
select net.http_post(
  url := 'https://elyothgtjqknxwzxrxxh.supabase.co/functions/v1/confirmar-marcacao',
  body := '{"pendentes": true}'::jsonb,
  headers := '{"Content-Type": "application/json"}'::jsonb,
  timeout_milliseconds := 120000);
