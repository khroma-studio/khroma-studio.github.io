-- KHRÔMA · email para o estúdio sempre que uma cliente marca pela app
-- Precisa da função supabase/functions/avisar-estudio publicada. O endereço escreve-se no painel, em Regras e avisos (vazio = desligado).
-- Pode correr-se mais do que uma vez.

-- O endereço fica numa tabela à parte, porque as definições (settings) são lidas pela app das clientes
create table if not exists studio_notify (
  id int primary key default 1 check (id = 1),
  email text not null default '' check (email = '' or (length(email) <= 120 and email ~ '^[^[:space:]@,;<>]+@[^[:space:]@,;<>]+\.[^[:space:]@,;<>]+$'))
);
insert into studio_notify(id) values (1) on conflict (id) do nothing;
alter table studio_notify enable row level security;
revoke all on studio_notify from anon, authenticated;
grant select, update on studio_notify to authenticated;
grant select on studio_notify to service_role;
drop policy if exists admin_all on studio_notify;
create policy admin_all on studio_notify for all to authenticated using (is_admin()) with check (is_admin());

-- Para nunca sair o mesmo aviso duas vezes
alter table bookings add column if not exists studio_notified_at timestamptz;

-- Marcação nova feita por uma cliente (as que o estúdio faz no painel não avisam)
create or replace function notify_studio_booking() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  begin
    if not is_admin() and exists (select 1 from studio_notify where id = 1 and email <> '') then
      perform net.http_post(
        url := 'https://elyothgtjqknxwzxrxxh.supabase.co/functions/v1/avisar-estudio',
        body := jsonb_build_object('booking_id', new.id),
        headers := '{"Content-Type": "application/json"}'::jsonb,
        timeout_milliseconds := 30000);
    end if;
  exception when others then null; -- o aviso nunca pode impedir uma marcação
  end;
  return new;
end $$;
revoke all on function notify_studio_booking() from public, anon, authenticated;
drop trigger if exists booking_studio_email on bookings;
create trigger booking_studio_email after insert on bookings
  for each row when (new.status in ('marcada', 'caucao')) execute function notify_studio_booking();
