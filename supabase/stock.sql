-- Controlo de stock: produtos, gasto por serviço e desconto automático ao concluir a visita.
-- Só o estúdio vê e mexe. Pode correr-se mais de uma vez.
create table if not exists products (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(name) between 1 and 80),
  unit text not null default 'un' check (length(unit) <= 12),
  qty numeric(10,2) not null default 0,
  min_qty numeric(10,2) not null default 0,
  ord int not null default 0,
  created_at timestamptz not null default now()
);
-- quanto cada serviço gasta de cada produto (por visita)
create table if not exists service_products (
  service_id int not null references services(id) on delete cascade,
  product_id uuid not null references products(id) on delete cascade,
  amount numeric(10,2) not null check (amount > 0),
  primary key (service_id, product_id)
);
alter table products enable row level security;
alter table service_products enable row level security;
drop policy if exists admin_all on products;
create policy admin_all on products for all to authenticated using (is_admin()) with check (is_admin());
drop policy if exists admin_all on service_products;
create policy admin_all on service_products for all to authenticated using (is_admin()) with check (is_admin());
grant select, insert, update, delete on products, service_products to authenticated;

-- ao concluir uma visita, desconta do stock o que esse serviço gasta
create or replace function stock_on_complete() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update products p set qty = greatest(0, p.qty - sp.amount)
  from service_products sp where sp.product_id = p.id and sp.service_id = new.service_id;
  return new;
end $$;
drop trigger if exists booking_stock on bookings;
create trigger booking_stock after update of status on bookings
  for each row when (new.status = 'concluida' and old.status is distinct from 'concluida')
  execute function stock_on_complete();

select 'stock pronto' as resultado;
