-- Lembrete por email na véspera: todos os dias às 17h (18h no horário de verão)
-- envia um lembrete a quem tem marcação no dia seguinte. Cada marcação recebe só um.
-- Corre no SQL Editor DEPOIS de atualizares a função confirmar-marcacao. Pode correr-se mais de uma vez.
alter table bookings add column if not exists reminder_sent_at timestamptz;

create extension if not exists pg_cron;
create extension if not exists pg_net;

select cron.unschedule(jobid) from cron.job where jobname = 'lembretes-vespera';
select cron.schedule('lembretes-vespera', '0 17 * * *', $$
  select net.http_post(
    url := 'https://elyothgtjqknxwzxrxxh.supabase.co/functions/v1/confirmar-marcacao',
    body := '{"lembretes": true}'::jsonb,
    headers := '{"Content-Type": "application/json"}'::jsonb,
    timeout_milliseconds := 120000);
$$);

select jobname, schedule from cron.job where jobname = 'lembretes-vespera';
