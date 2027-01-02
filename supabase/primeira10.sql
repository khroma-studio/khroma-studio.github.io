-- Código promocional PRIMEIRA10: desconto na primeira visita, só para clientes novas.
-- Corre no Supabase: SQL Editor > New query > Run. Pode correr-se mais de uma vez; não apaga dados
-- nem volta a pôr a percentagem ou o ligado/desligado que tiveres escolhido no painel.
-- Corre-o depois de todos os outros ficheiros desta pasta.

-- ---------- 1. campos ----------
alter table settings add column if not exists promo_code text    not null default 'PRIMEIRA10' check (promo_code ~ '^[A-Z0-9]{4,20}$');
alter table settings add column if not exists promo_pct  int     not null default 10 check (promo_pct between 1 and 90);
alter table settings add column if not exists promo_on   boolean not null default true;
alter table clients  add column if not exists promo_code text;          -- código que a cliente aplicou
alter table clients  add column if not exists promo_at   timestamptz;   -- quando
alter table bookings add column if not exists promo_pct  int not null default 0;  -- percentagem que esta marcação levou

-- contactos que já gastaram o código (fica mesmo que a ficha seja apagada).
-- Guarda só uma «impressão digital» do telemóvel e do email, nunca o contacto em si.
create table if not exists promo_uses (
  contact text primary key,
  used_at timestamptz not null default now()
);
alter table promo_uses enable row level security;
revoke all on promo_uses from public, anon, authenticated;

-- ---------- 2. contas ----------
-- telemóvel: só os últimos 9 algarismos (sem espaços nem indicativo); email: em minúsculas
create or replace function promo_keys(p_phone text, p_email text) returns text[]
language sql immutable set search_path = public as $$
  select coalesce(array_agg(encode(sha256(convert_to(k, 'UTF8')), 'hex')), '{}') from (
    select 't:' || right(regexp_replace(p_phone, '\D', '', 'g'), 9) as k where length(regexp_replace(p_phone, '\D', '', 'g')) >= 9
    union all
    select 'e:' || lower(regexp_replace(p_email, '\s', '', 'g')) where p_email like '%@%') x;
$$;

-- esta ficha já teve visitas? (os carimbos dados à mão são de clientes de antes da app)
create or replace function promo_old(p_client uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from clients c where c.id = p_client and (c.last_visit is not null or c.stamps > 0))
      or exists (select 1 from bookings b where b.client_id = p_client and b.status = 'concluida');
$$;

-- porque é que esta cliente não pode ter o código (vazio = pode)
create or replace function promo_block(p_client uuid) returns text
language plpgsql stable security definer set search_path = public as $$
declare c clients; k text[]; o record;
begin
  select * into c from clients where id = p_client;
  k := promo_keys(c.phone, c.email);
  if exists (select 1 from promo_uses u where u.contact = any(k)) then return 'promo_usada'; end if;
  if promo_old(c.id) then return 'promo_so_novas'; end if;
  -- outra ficha com o mesmo telemóvel ou email
  for o in select x.id, x.promo_code from clients x where x.id <> c.id and promo_keys(x.phone, x.email) && k loop
    if o.promo_code is not null then return 'promo_usada'; end if;
    if promo_old(o.id) then return 'promo_so_novas'; end if;
  end loop;
  return null;
end $$;

-- a próxima marcação desta cliente leva o desconto?
create or replace function promo_open(p_client uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select s.promo_on and c.promo_code is not null and c.referred_by is null
      and not exists (select 1 from bookings b where b.client_id = c.id and b.promo_pct > 0 and b.status in ('marcada', 'caucao', 'concluida'))
      and promo_block(c.id) is null
    from clients c, settings s where c.id = p_client and s.id = 1), false);
$$;

-- painel: clientes com o código por usar
create or replace function promo_clients() returns setof uuid
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'sem_permissao'; end if;
  return query select c.id from clients c where c.promo_code is not null and promo_open(c.id);
end $$;

-- ---------- 3. aplicar o código (o mesmo campo serve para o código de uma amiga) ----------
create or replace function apply_referral(p_token uuid, p_code text) returns text
language plpgsql security definer set search_path = public as $$
declare me clients; r clients; st settings; v text := upper(regexp_replace(coalesce(p_code, ''), '^\s+|\s+$', '', 'g')); why text;
begin
  select * into st from settings where id = 1;
  -- um de cada vez: duas fichas com o mesmo contacto não podem aplicar o código ao mesmo tempo
  if v = st.promo_code then perform pg_advisory_xact_lock(hashtext('khroma_promo')); end if;
  select * into me from clients where token = p_token for update;
  if not found then raise exception 'sem_cartao'; end if;

  if v = st.promo_code then
    if me.promo_code is not null then
      raise exception '%', case when promo_old(me.id) then 'promo_usada' else 'promo_ja_aplicada' end; end if;
    if not st.promo_on then raise exception 'promo_inativa'; end if;
    if me.referred_by is not null then raise exception 'promo_com_amiga'; end if;
    why := promo_block(me.id);
    if why is not null then raise exception '%', why; end if;
    update clients set promo_code = v, promo_at = now() where id = me.id;
    return 'promo';
  end if;

  if me.promo_code is not null then raise exception 'amiga_com_promo'; end if;
  if me.referred_by is not null then raise exception 'ja_indicada'; end if;
  if me.last_visit is not null or exists (select 1 from bookings b where b.client_id = me.id and b.status = 'concluida') then
    raise exception 'ja_tem_visitas'; end if;
  select * into r from clients where ref_code = v;
  if not found then raise exception 'codigo_invalido'; end if;
  if r.id = me.id then raise exception 'proprio_codigo'; end if;
  update clients set referred_by = r.id where id = me.id;
  return 'ok';
end $$;

-- ---------- 4. marcações ----------
-- Nova marcação (feita pela cliente ou no painel). Corre depois de booking_loyal e antes de booking_ref_use
-- (o Postgres segue a ordem alfabética dos nomes). Só mexe no preço dos serviços, nunca na deslocação.
create or replace function booking_promo_use() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.promo_pct := 0;
  if new.discount or new.status not in ('marcada', 'caucao') then return new; end if;
  perform 1 from clients where id = new.client_id for update; -- dois pedidos ao mesmo tempo: o segundo espera
  if promo_open(new.client_id) then
    select promo_pct into new.promo_pct from settings where id = 1;
    new.price := round((new.price - coalesce(new.home_fee, 0)) * (100 - new.promo_pct) / 100.0, 2) + coalesce(new.home_fee, 0);
  end if;
  return new;
end $$;
drop trigger if exists booking_promo_use on bookings;
create trigger booking_promo_use before insert on bookings for each row execute function booking_promo_use();

-- Marcação que já tem o desconto: devolve-o, guarda que foi gasto, ou refaz a conta
create or replace function booking_promo_back() returns trigger
language plpgsql security definer set search_path = public as $$
declare fee numeric := coalesce(old.home_fee, 0);
begin
  if old.promo_pct = 0 then return new; end if;
  if new.status in ('cancelada', 'faltou') and old.status in ('marcada', 'caucao') then
    new.promo_pct := 0; -- volta a ficar disponível
  elsif new.discount and not old.discount then
    -- afinal é a 6.ª visita: fica só o desconto da 6.ª, sobre o preço inteiro
    new.price := round(round((old.price - fee) / (1 - old.promo_pct / 100.0), 2) * (100 - (select loyal_pct from settings where id = 1)) / 100.0, 2) + fee;
    new.promo_pct := 0;
  elsif (new.service_id, new.extra_ids) is distinct from (old.service_id, old.extra_ids) and new.price = old.price then
    -- mudaram os serviços e ninguém escreveu outro preço: o mesmo desconto, sobre os serviços novos
    new.price := round((select sum(s.price) from services s where s.id = new.service_id or s.id = any(new.extra_ids)) * (100 - old.promo_pct) / 100.0, 2) + coalesce(new.home_fee, 0);
  end if;
  if new.status = 'concluida' and old.status <> 'concluida' and new.promo_pct > 0 then
    insert into promo_uses(contact) select unnest(promo_keys(c.phone, c.email)) from clients c where c.id = new.client_id
    on conflict do nothing;
  end if;
  return new;
end $$;
drop trigger if exists booking_promo_back on bookings;
create trigger booking_promo_back before update of status, discount, service_id, extra_ids on bookings for each row execute function booking_promo_back();

-- o desconto de «Traz uma amiga» não se gasta numa marcação que já leva o da primeira visita
create or replace function booking_ref_use() returns trigger
language plpgsql security definer set search_path = public as $$
declare p int;
begin
  new.ref_pct := 0;
  if new.discount or new.promo_pct > 0 or new.status not in ('marcada', 'caucao') then return new; end if;
  update clients set ref_credits = ref_credits - 1 where id = new.client_id and ref_credits > 0;
  if found then
    select ref_pct into p from settings where id = 1;
    new.ref_pct := p;
    new.price := round((new.price - coalesce(new.home_fee, 0)) * (100 - p) / 100.0, 2) + coalesce(new.home_fee, 0);
  end if;
  return new;
end $$;

-- ---------- 5. o que a app da cliente lê (igual a antes, com o código promocional a mais) ----------
create or replace function my_referral(p_token uuid) returns json
language sql stable security definer set search_path = public as $$
  select json_build_object(
    'code', c.ref_code,
    'pct', (select ref_pct from settings where id = 1),
    'credits', c.ref_credits,
    'booked', coalesce((select json_agg(b.id) from bookings b where b.client_id = c.id and b.ref_pct > 0
                        and b.status in ('marcada', 'caucao') and b.day >= current_date), '[]'::json),
    'rewarded', (select count(*) from clients r where r.referred_by = c.id and r.ref_rewarded_at is not null),
    'pending',  (select count(*) from clients r where r.referred_by = c.id and r.ref_rewarded_at is null),
    'applied',  c.referred_by is not null,
    'can_apply', c.referred_by is null and c.promo_code is null and c.last_visit is null
                 and not exists (select 1 from bookings b where b.client_id = c.id and b.status = 'concluida'),
    'promo', c.promo_code,
    'promo_pct', (select promo_pct from settings where id = 1),
    'promo_open', promo_open(c.id),
    'promo_booked', coalesce((select json_object_agg(b.id, b.promo_pct) from bookings b where b.client_id = c.id and b.promo_pct > 0
                        and b.status in ('marcada', 'caucao') and b.day >= current_date), '{}'::json))
  from clients c where c.token = p_token;
$$;

-- ---------- 6. permissões ----------
-- As clientes não leem nem escrevem nas tabelas: só usam estas duas funções, com o seu código de acesso.
revoke all on settings, clients, bookings from anon;
revoke all on function promo_keys(text, text), promo_old(uuid), promo_block(uuid), promo_open(uuid), promo_clients(),
  booking_promo_use(), booking_promo_back() from public, anon, authenticated;
grant execute on function promo_clients() to authenticated;
grant execute on function apply_referral(uuid, text), my_referral(uuid) to anon, authenticated;

notify pgrst, 'reload schema';
