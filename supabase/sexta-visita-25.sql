-- 6.ª visita: 25% de desconto em vez de 50%. A percentagem passa a mudar-se no painel (Estúdio → Serviços → Estúdio e cartão).
-- As 6.ªs visitas que já estavam marcadas a 50% ficam com o preço que a cliente viu.
-- Corre primeiro supabase/amiga-15.sql. Podes correr isto mais do que uma vez: não volta a pôr 25% se já o mudaste no painel.

do $$
begin
  if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'settings' and column_name = 'loyal_pct') then
    alter table settings add column loyal_pct int not null default 25 check (loyal_pct between 5 and 90);
    update settings set prize = '25% de desconto' where id = 1;
    alter table bookings add column loyal_pct int not null default 0;
    update bookings set loyal_pct = 50 where discount;
  end if;
end $$;

-- marcar e concluir: usam a percentagem das definições
do $$
declare r record; def text;
begin
  for r in select p.oid from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname in ('book', 'complete_visit') loop
    def := pg_get_functiondef(r.oid);
    def := replace(def, 'round(total / 2, 2)', 'round(total * (100 - st.loyal_pct) / 100.0, 2)');
    def := replace(def, 'round((price - home_fee) / 2, 2)', 'round((price - home_fee) * (100 - (select loyal_pct from settings where id = 1)) / 100.0, 2)');
    if def not like '%loyal_pct%' then raise exception 'Nada foi alterado: a função % é diferente do esperado. Manda uma captura disto.', r.oid::regprocedure; end if;
    execute def;
  end loop;
end $$;

-- cada marcação guarda a percentagem que levou (para a agenda e os emails)
create or replace function booking_loyal() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    new.loyal_pct := case when new.discount then (select loyal_pct from settings where id = 1) else 0 end;
  elsif new.discount and not old.discount then
    new.loyal_pct := (select loyal_pct from settings where id = 1);
  end if;
  return new;
end $$;
drop trigger if exists booking_loyal on bookings;
create trigger booking_loyal before insert or update of discount on bookings
  for each row execute function booking_loyal();

-- marcação com os 15% da amiga que afinal é a 6.ª visita: vale o desconto da 6.ª (sobre o preço inteiro) e os 15% voltam
create or replace function booking_ref_back() returns trigger
language plpgsql security definer set search_path = public as $$
declare fee numeric := coalesce(old.home_fee, 0);
begin
  if old.ref_pct = 0 then return new; end if;
  if new.status in ('cancelada', 'faltou') and old.status in ('marcada', 'caucao') then
    new.ref_pct := 0;
  elsif new.discount and not old.discount then
    new.price := round(round((old.price - fee) / (1 - old.ref_pct / 100.0), 2) * (100 - (select loyal_pct from settings where id = 1)) / 100.0, 2) + fee;
    new.ref_pct := 0;
  else
    return new;
  end if;
  update clients set ref_credits = ref_credits + 1 where id = old.client_id;
  return new;
end $$;

select 'tudo certo: 6.ª visita com ' || loyal_pct || '% de desconto' as resultado from settings where id = 1;
