-- 1) Lembrete automático de manutenção por email
-- 2) Lista de espera para dias cheios
-- Corre uma vez no SQL Editor DEPOIS de atualizares a função confirmar-marcacao.
-- Pode correr-se mais de uma vez sem estragar nada.

create extension if not exists pg_cron;
create extension if not exists pg_net;

-- ===================== 1) Manutenção =====================
-- Guarda a data da última visita para a qual já saiu o lembrete (cada visita dá no máximo um lembrete)
alter table clients add column if not exists maint_sent_for date;

-- Clientes que hoje devem receber o lembrete. Marca-as logo como enviadas (nunca sai duas vezes).
-- Só quem: veio há pelo menos «reminder_days» dias (definição do painel), e há no máximo mais 45 dias
-- (não incomoda quem deixou de vir há muito), não tem marcação futura e não está bloqueada.
create or replace function maint_claim() returns json
language plpgsql security definer set search_path = public as $$
declare st settings; r json;
begin
  select * into st from settings where id = 1;
  with due as (
    select c.id from clients c
    where c.last_visit is not null
      and c.last_visit <= current_date - st.reminder_days
      and c.last_visit >= current_date - st.reminder_days - 45
      and c.maint_sent_for is distinct from c.last_visit
      and not exists (select 1 from bookings b where b.client_id = c.id and b.status in ('marcada','caucao') and b.day >= current_date)
      and not exists (select 1 from blocked_contacts x where x.value in (contact_key(c.email), contact_key(c.phone)))
  ), upd as (
    update clients c set maint_sent_for = c.last_visit from due
    where c.id = due.id and c.maint_sent_for is distinct from c.last_visit
    returning c.id, c.first_name, c.email, c.last_visit, c.stamps
  )
  select coalesce(json_agg(upd), '[]'::json) into r from upd;
  return r;
end $$;

-- Se o email falhar, volta a ficar por enviar (tenta outra vez no dia seguinte)
create or replace function maint_unclaim(p_client uuid) returns void
language sql security definer set search_path = public as $$
  update clients set maint_sent_for = null where id = p_client;
$$;
revoke all on function maint_claim, maint_unclaim from public, anon, authenticated;
grant execute on function maint_claim, maint_unclaim to service_role;

-- Todos os dias às 11h (12h no verão): envia os lembretes de manutenção
select cron.unschedule(jobid) from cron.job where jobname = 'manutencao-diaria';
select cron.schedule('manutencao-diaria', '0 11 * * *', $$
  select net.http_post(
    url := 'https://elyothgtjqknxwzxrxxh.supabase.co/functions/v1/confirmar-marcacao',
    body := '{"manutencao": true}'::jsonb,
    headers := '{"Content-Type": "application/json"}'::jsonb,
    timeout_milliseconds := 120000);
$$);

-- ===================== 2) Lista de espera =====================
create table if not exists waitlist (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references clients(id) on delete cascade,
  day date not null,
  created_at timestamptz not null default now(),
  pending boolean not null default false,   -- vagou uma hora: falta enviar o email
  notified_at timestamptz,                  -- quando recebeu o aviso
  unique (client_id, day)
);
create index if not exists waitlist_day on waitlist(day);
alter table waitlist enable row level security;
drop policy if exists admin_all on waitlist;
create policy admin_all on waitlist for all to authenticated using (is_admin()) with check (is_admin());
grant select, insert, update, delete on waitlist to authenticated;
grant select, update on waitlist to service_role;

-- A cliente entra na lista de espera de um dia (no máximo 3 dias ao mesmo tempo)
create or replace function join_waitlist(p_token uuid, p_day date) returns void
language plpgsql security definer set search_path = public as $$
declare c clients;
begin
  select * into c from clients where token = p_token;
  if c.id is null then raise exception 'cliente_desconhecida'; end if;
  if p_day < current_date or p_day > current_date + 365 or extract(dow from p_day) = 0
     or exists (select 1 from closed_days where day = p_day) then raise exception 'dia_invalido'; end if;
  if (select count(*) from waitlist where client_id = c.id and day >= current_date and notified_at is null and day <> p_day) >= 3
    then raise exception 'lista_espera_cheia'; end if;
  insert into waitlist(client_id, day) values (c.id, p_day)
  on conflict (client_id, day) do update set created_at = now(), pending = false, notified_at = null;
end $$;

create or replace function leave_waitlist(p_token uuid, p_day date) returns void
language sql security definer set search_path = public as $$
  delete from waitlist w using clients c where c.token = p_token and w.client_id = c.id and w.day = p_day;
$$;
revoke all on function join_waitlist, leave_waitlist from public;
grant execute on function join_waitlist, leave_waitlist to anon, authenticated;

-- Quando uma marcação é cancelada, apagada ou mudada para outro dia, a hora fica livre:
-- quem está à espera desse dia recebe um email (quem marcar primeiro fica com a hora)
create or replace function waitlist_on_free() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if old.status in ('marcada','caucao') and old.day >= current_date
     and (tg_op = 'DELETE' or new.status = 'cancelada' or new.day <> old.day) then
    update waitlist set pending = true where day = old.day and notified_at is null and not pending;
    if found then
      perform net.http_post(
        url := 'https://elyothgtjqknxwzxrxxh.supabase.co/functions/v1/confirmar-marcacao',
        body := '{"vagas": true}'::jsonb,
        headers := '{"Content-Type": "application/json"}'::jsonb,
        timeout_milliseconds := 60000);
    end if;
  end if;
  return null;
end $$;
drop trigger if exists booking_waitlist_free on bookings;
create trigger booking_waitlist_free after update of status, day or delete on bookings
  for each row execute function waitlist_on_free();

-- Quem marca para um dia sai da lista de espera desse dia
create or replace function waitlist_on_book() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  delete from waitlist where client_id = new.client_id and day = new.day;
  return null;
end $$;
drop trigger if exists booking_waitlist_book on bookings;
create trigger booking_waitlist_book after insert or update of day on bookings
  for each row when (new.status in ('marcada','caucao')) execute function waitlist_on_book();

-- A app das clientes só mostra a lista de espera depois disto estar feito
create or replace function public_info() returns json
language sql stable security definer set search_path = public as $$
  select json_build_object(
    'multi', true, 'waitlist', true,
    'settings', (select row_to_json(s) from settings s where id = 1),
    'services', coalesce((select json_agg(x order by x.ord) from
                 (select id, name, description, minutes, price, ord from services where active) x), '[]'::json));
$$;

-- Cartão da cliente: igual ao anterior, mais os dias em que está em lista de espera
create or replace function my_card(p_token uuid) returns json
language sql stable security definer set search_path = public as $$
  select json_build_object(
    'first_name', c.first_name, 'last_name', c.last_name,
    'stamps', c.stamps, 'last_visit', c.last_visit,
    'caucao', client_faltas(c.id) > (select max_faltas from settings where id = 1),
    'bookings', coalesce((select json_agg(json_build_object(
        'id', b.id, 'day', b.day, 'start_min', b.start_min, 'service', svc_label(b.service_id, b.extra_ids),
        'minutes', svc_minutes(b.service_id, b.extra_ids),
        'price', b.price, 'discount', b.discount, 'status', b.status,
        'deposit_paid', b.deposit_paid_at is not null,
        'locked', b.status = 'marcada' and too_late(b.day, b.start_min)) order by b.day, b.start_min)
      from bookings b
      where b.client_id = c.id and b.status in ('marcada','caucao') and b.day >= current_date), '[]'::json),
    'history', coalesce((select json_agg(h order by h.day desc, h.start_min desc) from (
        select b.id, b.day, b.start_min, svc_label(b.service_id, b.extra_ids) as service, b.price, b.discount, b.status, r.stars
        from bookings b left join reviews r on r.booking_id = b.id
        where b.client_id = c.id and b.status in ('concluida','faltou')
        order by b.day desc, b.start_min desc limit 30) h), '[]'::json),
    'to_review', (select json_build_object('id', b.id, 'day', b.day, 'service', svc_label(b.service_id, b.extra_ids))
        from bookings b
        where b.client_id = c.id and b.status = 'concluida' and b.day >= current_date - 30
          and not exists (select 1 from reviews r where r.booking_id = b.id)
        order by b.day desc limit 1),
    'waitlist', coalesce((select json_agg(w.day order by w.day) from waitlist w
        where w.client_id = c.id and w.day >= current_date and w.notified_at is null), '[]'::json))
  from clients c where c.token = p_token;
$$;

select jobname, schedule from cron.job where jobname in ('lembretes-vespera', 'manutencao-diaria');
