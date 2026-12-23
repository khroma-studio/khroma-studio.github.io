-- Cartão «Brinde»: à 10.ª visita seguida, sem faltas, a cliente ganha um brinde. Depois recomeça.
--  - Contam as visitas concluídas no painel (também as que já foram feitas antes de hoje).
--  - Uma falta faz recomeçar do zero, a não ser que carregues em «Perdoar faltas». Cancelar a tempo não conta como falta.
--  - O número de visitas (10) muda-se no painel: Estúdio → Serviços → Estúdio e cartão.
-- Não muda nenhuma marcação nem cliente. Podes correr isto mais do que uma vez.

alter table settings add column if not exists gift_goal int not null default 10 check (gift_goal between 3 and 24);

-- visitas concluídas desde a última falta por perdoar
create or replace function gift_count(p_client uuid) returns int
language sql stable security definer set search_path = public as $$
  select count(*)::int from bookings b
  where b.client_id = p_client and b.status = 'concluida'
    and not exists (
      select 1 from bookings f join clients c on c.id = f.client_id
      where f.client_id = p_client and f.status = 'faltou'
        and (c.faltas_desde is null or f.day >= c.faltas_desde)
        and (f.day, f.start_min) > (b.day, b.start_min));
$$;
revoke all on function gift_count(uuid) from public, anon, authenticated;

-- a própria cliente, com o seu código secreto
create or replace function my_gift(p_token uuid) returns int
language sql stable security definer set search_path = public as $$
  select gift_count(c.id) from clients c where c.token = p_token;
$$;
revoke all on function my_gift(uuid) from public;
grant execute on function my_gift(uuid) to anon, authenticated;

-- todas, só para o painel
create or replace function gift_counts() returns table(client_id uuid, n int)
language sql stable security definer set search_path = public as $$
  select c.id, gift_count(c.id) from clients c where is_admin();
$$;
revoke all on function gift_counts() from public, anon;
grant execute on function gift_counts() to authenticated;

select 'tudo certo: brinde à ' || gift_goal || '.ª visita' as resultado from settings where id = 1;
