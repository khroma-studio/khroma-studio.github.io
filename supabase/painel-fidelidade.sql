-- Fidelidade toda no painel:
--  - o desconto por trazer uma amiga (15%) muda-se em Estúdio → Serviços → Estúdio e cartão;
--  - na ficha da cliente acertas à mão a contagem do brinde e os descontos de amiga por usar.
-- Corre depois de amiga-15.sql, sexta-visita-25.sql e brinde.sql. Podes correr isto mais do que uma vez.

alter table settings add column if not exists ref_pct int not null default 15 check (ref_pct between 5 and 90);
alter table clients add column if not exists gift_extra int not null default 0;   -- acerto feito à mão
alter table clients add column if not exists gift_extra_on date;                  -- dia do acerto

-- marcação nova: usa um desconto de amiga, com a percentagem das definições
create or replace function booking_ref_use() returns trigger
language plpgsql security definer set search_path = public as $$
declare p int;
begin
  new.ref_pct := 0;
  if new.discount or new.status not in ('marcada', 'caucao') then return new; end if;
  update clients set ref_credits = ref_credits - 1 where id = new.client_id and ref_credits > 0;
  if found then
    select ref_pct into p from settings where id = 1;
    new.ref_pct := p;
    new.price := round((new.price - coalesce(new.home_fee, 0)) * (100 - p) / 100.0, 2) + coalesce(new.home_fee, 0);
  end if;
  return new;
end $$;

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
    'can_apply', c.referred_by is null and c.last_visit is null
                 and not exists (select 1 from bookings b where b.client_id = c.id and b.status = 'concluida'))
  from clients c where c.token = p_token;
$$;

-- visitas concluídas desde a última falta por perdoar (sem o acerto à mão)
create or replace function gift_raw(p_client uuid) returns int
language sql stable security definer set search_path = public as $$
  select count(*)::int from bookings b
  where b.client_id = p_client and b.status = 'concluida'
    and not exists (
      select 1 from bookings f join clients c on c.id = f.client_id
      where f.client_id = p_client and f.status = 'faltou'
        and (c.faltas_desde is null or f.day >= c.faltas_desde)
        and (f.day, f.start_min) > (b.day, b.start_min));
$$;
revoke all on function gift_raw(uuid) from public, anon, authenticated;

-- contagem do brinde: visitas + acerto à mão (uma falta depois do acerto também o apaga)
create or replace function gift_count(p_client uuid) returns int
language sql stable security definer set search_path = public as $$
  select greatest(0, gift_raw(c.id) + case when exists (
      select 1 from bookings f where f.client_id = c.id and f.status = 'faltou'
        and (c.faltas_desde is null or f.day >= c.faltas_desde) and f.day > c.gift_extra_on) then 0 else c.gift_extra end)
  from clients c where c.id = p_client;
$$;
revoke all on function gift_count(uuid) from public, anon, authenticated;

-- acertar a contagem no painel
create or replace function set_gift(p_client uuid, p_n int) returns int
language plpgsql security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'sem_permissao'; end if;
  update clients set gift_extra = greatest(0, p_n) - gift_raw(id), gift_extra_on = current_date where id = p_client;
  return gift_count(p_client);
end $$;
revoke all on function set_gift(uuid, int) from public, anon;
grant execute on function set_gift(uuid, int) to authenticated;

select 'tudo certo: fidelidade toda no painel' as resultado;
