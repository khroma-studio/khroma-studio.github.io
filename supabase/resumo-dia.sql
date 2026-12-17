-- Resumo do dia por email: todas as manhãs o estúdio recebe no Gmail a lista das marcações de hoje.
-- Corre no SQL Editor DEPOIS de atualizares a função confirmar-marcacao. Pode correr-se mais de uma vez.
-- Hora: 07:00 UTC = 07:00 no inverno e 08:00 no verão (hora de Lisboa).
create extension if not exists pg_cron;
create extension if not exists pg_net;

select cron.unschedule(jobid) from cron.job where jobname = 'resumo-dia';
select cron.schedule('resumo-dia', '0 7 * * *', $$
  select net.http_post(
    url := 'https://elyothgtjqknxwzxrxxh.supabase.co/functions/v1/confirmar-marcacao',
    body := '{"resumo": true}'::jsonb,
    headers := '{"Content-Type": "application/json"}'::jsonb,
    timeout_milliseconds := 60000);
$$);

select jobname, schedule from cron.job where jobname = 'resumo-dia';
