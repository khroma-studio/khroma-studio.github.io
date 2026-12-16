-- Dias fechados (feriados, férias, folgas). Corre no SQL Editor; pode correr-se mais de uma vez.
create table if not exists closed_days (
  day date primary key,
  reason text not null default 'Fechado' check (length(reason) <= 60)
);
alter table closed_days enable row level security;
drop policy if exists admin_all on closed_days;
create policy admin_all on closed_days for all to authenticated using (is_admin()) with check (is_admin());
grant select, insert, update, delete on closed_days to authenticated;
grant select on closed_days to service_role;

-- As clientes veem quais os dias fechados (só a data e o motivo)
create or replace function closed_days_list(d1 date, d2 date)
returns table(day date, reason text)
language sql stable security definer set search_path = public as $$
  select c.day, c.reason from closed_days c where c.day between d1 and least(d2, d1 + 400) order by c.day;
$$;
revoke all on function closed_days_list from public;
grant execute on function closed_days_list to anon, authenticated;

-- Ninguém consegue marcar num dia fechado (nem pela app, nem pelo painel)
create or replace function reject_closed_day() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'marcada' and exists (select 1 from closed_days where day = new.day) then
    raise exception 'dia_fechado';
  end if;
  return new;
end $$;
drop trigger if exists booking_closed_day on bookings;
create trigger booking_closed_day before insert or update of day, status on bookings
  for each row execute function reject_closed_day();

-- Feriados nacionais de 2026 a 2028 (no painel podes acrescentar os anos seguintes)
insert into closed_days(day, reason) values
('2026-01-01', 'Ano Novo'),
('2026-04-03', 'Sexta-feira Santa'),
('2026-04-05', 'Páscoa'),
('2026-04-25', '25 de Abril'),
('2026-05-01', 'Dia do Trabalhador'),
('2026-06-04', 'Corpo de Deus'),
('2026-06-10', 'Dia de Portugal'),
('2026-08-15', 'Assunção de Nossa Senhora'),
('2026-10-05', 'Implantação da República'),
('2026-11-01', 'Todos os Santos'),
('2026-12-01', 'Restauração da Independência'),
('2026-12-08', 'Imaculada Conceição'),
('2026-12-25', 'Natal'),
('2027-01-01', 'Ano Novo'),
('2027-03-26', 'Sexta-feira Santa'),
('2027-03-28', 'Páscoa'),
('2027-04-25', '25 de Abril'),
('2027-05-01', 'Dia do Trabalhador'),
('2027-05-27', 'Corpo de Deus'),
('2027-06-10', 'Dia de Portugal'),
('2027-08-15', 'Assunção de Nossa Senhora'),
('2027-10-05', 'Implantação da República'),
('2027-11-01', 'Todos os Santos'),
('2027-12-01', 'Restauração da Independência'),
('2027-12-08', 'Imaculada Conceição'),
('2027-12-25', 'Natal'),
('2028-01-01', 'Ano Novo'),
('2028-04-14', 'Sexta-feira Santa'),
('2028-04-16', 'Páscoa'),
('2028-04-25', '25 de Abril'),
('2028-05-01', 'Dia do Trabalhador'),
('2028-06-15', 'Corpo de Deus'),
('2028-06-10', 'Dia de Portugal'),
('2028-08-15', 'Assunção de Nossa Senhora'),
('2028-10-05', 'Implantação da República'),
('2028-11-01', 'Todos os Santos'),
('2028-12-01', 'Restauração da Independência'),
('2028-12-08', 'Imaculada Conceição'),
('2028-12-25', 'Natal')
on conflict (day) do nothing;
