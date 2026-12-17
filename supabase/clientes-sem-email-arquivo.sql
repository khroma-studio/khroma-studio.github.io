-- Clientes sem email (basta email OU telemóvel) + arquivar clientes
-- Cola tudo no SQL Editor do Supabase e carrega em Run. Pode correr-se mais de uma vez.

alter table clients alter column email drop not null;
alter table clients alter column phone drop not null;

-- apaga as regras antigas (o nome pode variar) e põe as novas
do $$ declare r record; begin
  for r in select conname from pg_constraint
    where conrelid = 'clients'::regclass and contype = 'c'
      and (pg_get_constraintdef(oid) ilike '%phone%' or pg_get_constraintdef(oid) ilike '%email%')
  loop execute format('alter table clients drop constraint %I', r.conname); end loop;
end $$;

alter table clients add constraint clients_phone_ok check (phone is null or phone ~ '^[0-9]{9,15}$');
alter table clients add constraint clients_email_ok check (email is null or email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$');
alter table clients add constraint clients_contacto check (email is not null or phone is not null);

-- (o email continua único; vários clientes sem email são permitidos)

-- Arquivar
alter table clients add column if not exists archived_at timestamptz;

-- Lembretes de manutenção: não enviar a clientes arquivadas
create or replace function maint_claim() returns json
language plpgsql security definer set search_path = public as $$
declare st settings; r json;
begin
  select * into st from settings where id = 1;
  with due as (
    select c.id from clients c
    where c.last_visit is not null
      and c.email is not null
      and c.archived_at is null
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
