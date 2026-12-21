-- 1) "Traz uma amiga": cada cliente tem um código; quando a amiga nova faz a primeira visita (concluída no painel),
--    as duas ganham +1 carimbo (no máximo 9, para a 10.ª continuar a ser a do desconto).
-- 2) Avisos no telemóvel (notificações): guarda os aparelhos das clientes e as chaves de envio.
-- Podes correr isto mais do que uma vez.

alter table clients add column if not exists ref_code text;
alter table clients add column if not exists referred_by uuid references clients(id) on delete set null;
alter table clients add column if not exists ref_rewarded_at timestamptz;

create or replace function new_ref_code() returns text
language plpgsql as $$
declare c text;
begin
  loop
    c := upper(substr(md5(gen_random_uuid()::text), 1, 6));
    exit when not exists (select 1 from clients where ref_code = c);
  end loop;
  return c;
end $$;

update clients set ref_code = new_ref_code() where ref_code is null;
alter table clients alter column ref_code set default new_ref_code();
create unique index if not exists clients_ref_code_key on clients(ref_code);

-- o código e o estado da cliente (só ela, com o seu código secreto)
create or replace function my_referral(p_token uuid) returns json
language sql stable security definer set search_path = public as $$
  select json_build_object(
    'code', c.ref_code,
    'rewarded', (select count(*) from clients r where r.referred_by = c.id and r.ref_rewarded_at is not null),
    'pending',  (select count(*) from clients r where r.referred_by = c.id and r.ref_rewarded_at is null),
    'applied',  c.referred_by is not null,
    'can_apply', c.referred_by is null and c.last_visit is null
                 and not exists (select 1 from bookings b where b.client_id = c.id and b.status = 'concluida'))
  from clients c where c.token = p_token;
$$;
grant execute on function my_referral(uuid) to anon, authenticated;

-- a cliente nova indica o código de uma amiga (só antes da primeira visita)
create or replace function apply_referral(p_token uuid, p_code text) returns text
language plpgsql security definer set search_path = public as $$
declare me clients; r clients;
begin
  select * into me from clients where token = p_token;
  if not found then raise exception 'sem_cartao'; end if;
  if me.referred_by is not null then raise exception 'ja_indicada'; end if;
  if me.last_visit is not null or exists (select 1 from bookings b where b.client_id = me.id and b.status = 'concluida') then
    raise exception 'ja_tem_visitas'; end if;
  select * into r from clients where ref_code = upper(trim(p_code));
  if not found then raise exception 'codigo_invalido'; end if;
  if r.id = me.id then raise exception 'proprio_codigo'; end if;
  update clients set referred_by = r.id where id = me.id;
  return 'ok';
end $$;
grant execute on function apply_referral(uuid, text) to anon, authenticated;

-- primeira visita da amiga concluída: +1 carimbo para as duas (uma só vez)
create or replace function ref_reward() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.referred_by is not null and new.ref_rewarded_at is null and old.last_visit is null and new.last_visit is not null then
    update clients set stamps = least(stamps + 1, 9) where id in (new.id, new.referred_by);
    update clients set ref_rewarded_at = now() where id = new.id;
  end if;
  return null;
end $$;
drop trigger if exists clients_ref_reward on clients;
create trigger clients_ref_reward after update of last_visit on clients
  for each row execute function ref_reward();

-- Avisos no telemóvel
create table if not exists push_subs (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references clients(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);
alter table push_subs enable row level security;
create table if not exists push_config (
  id int primary key default 1 check (id = 1),
  pub text not null,
  priv text not null
);
alter table push_config enable row level security;
revoke all on push_subs, push_config from anon, authenticated;

create or replace function save_push(p_token uuid, p_endpoint text, p_p256dh text, p_auth text) returns void
language sql security definer set search_path = public as $$
  insert into push_subs (client_id, endpoint, p256dh, auth)
  select c.id, p_endpoint, p_p256dh, p_auth from clients c where c.token = p_token
  on conflict (endpoint) do update set client_id = excluded.client_id, p256dh = excluded.p256dh, auth = excluded.auth;
$$;
grant execute on function save_push(uuid, text, text, text) to anon, authenticated;

create or replace function drop_push(p_token uuid, p_endpoint text) returns void
language sql security definer set search_path = public as $$
  delete from push_subs where endpoint = p_endpoint
    and client_id = (select id from clients where token = p_token);
$$;
grant execute on function drop_push(uuid, text) to anon, authenticated;

-- a função de emails (service_role) precisa de aceder às tabelas dos avisos
grant select, insert, update, delete on push_subs, push_config to service_role;
