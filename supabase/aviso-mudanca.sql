-- KHRÔMA · email para o estúdio quando uma cliente cancela ou muda a hora de uma marcação na app
-- Publica primeiro a função supabase/functions/avisar-estudio. Usa o mesmo email de «Regras e avisos» (vazio = desligado).
-- Precisa de supabase/aviso-marcacao.sql. Não altera marcações. Pode correr-se mais do que uma vez.
create or replace function notify_studio_change() returns trigger
language plpgsql security definer set search_path = public as $$
declare msg jsonb;
begin
  begin
    if new.status = 'cancelada' and old.status in ('marcada', 'caucao') and old.day >= current_date then
      msg := jsonb_build_object('booking_id', new.id, 'cancelada', true);
    elsif new.status in ('marcada', 'caucao') and (new.day, new.start_min) is distinct from (old.day, old.start_min) then
      msg := jsonb_build_object('booking_id', new.id, 'mudada', true, 'antes_dia', old.day, 'antes_min', old.start_min);
    end if;
    -- o que o estúdio faz no painel não avisa
    if msg is not null and not is_admin() and exists (select 1 from studio_notify where id = 1 and email <> '') then
      perform net.http_post(
        url := 'https://elyothgtjqknxwzxrxxh.supabase.co/functions/v1/avisar-estudio',
        body := msg, headers := '{"Content-Type": "application/json"}'::jsonb, timeout_milliseconds := 30000);
      new.studio_notified_at := null; -- deixa sair este aviso (a função volta a preencher)
    end if;
  exception when others then null; -- o aviso nunca pode impedir a mudança
  end;
  return new;
end $$;
revoke all on function notify_studio_change() from public, anon, authenticated;
drop trigger if exists booking_studio_change on bookings;
create trigger booking_studio_change before update of status, day, start_min on bookings
  for each row execute function notify_studio_change();
