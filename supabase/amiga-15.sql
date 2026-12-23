-- "Traz uma amiga": em vez de +1 carimbo, quem trouxe a amiga ganha 15% de desconto na próxima marcação.
--  - Só ganha depois de a amiga nova vir à primeira visita (visita concluída no painel).
--  - O desconto entra sozinho na marcação seguinte, feita na app ou no painel. Um desconto por marcação.
--  - Não se junta aos 50% da 6.ª visita: nessa visita valem os 50% e os 15% ficam guardados.
--  - Se a marcação for cancelada ou a cliente faltar, os 15% voltam para ela.
--  - A taxa de deslocação (ao domicílio) não leva desconto.
-- Podes correr isto mais do que uma vez. Não apaga nada; os carimbos já dados ficam.

alter table clients  add column if not exists ref_credits int not null default 0 check (ref_credits >= 0);
alter table bookings add column if not exists ref_pct int not null default 0;

-- 1) A amiga veio à primeira visita: +1 desconto para quem a trouxe (uma só vez)
create or replace function ref_reward() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.referred_by is not null and new.ref_rewarded_at is null and old.last_visit is null and new.last_visit is not null then
    update clients set ref_credits = ref_credits + 1 where id = new.referred_by;
    update clients set ref_rewarded_at = now() where id = new.id;
  end if;
  return null;
end $$;

-- 2) Marcação nova: usa um desconto, se houver (e se não for já a dos 50%)
create or replace function booking_ref_use() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.ref_pct := 0;
  if new.discount or new.status not in ('marcada', 'caucao') then return new; end if;
  update clients set ref_credits = ref_credits - 1 where id = new.client_id and ref_credits > 0;
  if found then
    new.ref_pct := 15;
    new.price := round((new.price - coalesce(new.home_fee, 0)) * 0.85, 2) + coalesce(new.home_fee, 0);
  end if;
  return new;
end $$;
drop trigger if exists booking_ref_use on bookings;
create trigger booking_ref_use before insert on bookings
  for each row execute function booking_ref_use();

-- 3) Cancelada ou faltou: devolve o desconto. Se afinal a visita for a dos 50%, valem os 50% (sobre o preço inteiro) e os 15% voltam.
create or replace function booking_ref_back() returns trigger
language plpgsql security definer set search_path = public as $$
declare fee numeric := coalesce(old.home_fee, 0);
begin
  if old.ref_pct = 0 then return new; end if;
  if new.status in ('cancelada', 'faltou') and old.status in ('marcada', 'caucao') then
    new.ref_pct := 0;
  elsif new.discount and not old.discount then
    new.price := round(round((old.price - fee) / (1 - old.ref_pct / 100.0), 2) / 2, 2) + fee;
    new.ref_pct := 0;
  else
    return new;
  end if;
  update clients set ref_credits = ref_credits + 1 where id = old.client_id;
  return new;
end $$;
drop trigger if exists booking_ref_back on bookings;
create trigger booking_ref_back before update of status, discount on bookings
  for each row execute function booking_ref_back();

-- 4) O que a cliente vê na app: descontos por usar e em que marcações já entraram
create or replace function my_referral(p_token uuid) returns json
language sql stable security definer set search_path = public as $$
  select json_build_object(
    'code', c.ref_code,
    'pct', 15,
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
grant execute on function my_referral(uuid) to anon, authenticated;

-- confirmação: deve aparecer uma linha com «tudo certo»
select 'tudo certo: 15% por amiga ativo' as resultado;
