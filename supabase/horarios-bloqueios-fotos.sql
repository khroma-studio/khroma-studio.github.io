-- KHRÔMA · horários por dia, bloquear horas e fotos das unhas
-- Cola tudo isto no SQL Editor do Supabase e carrega em Run. Pode correr-se mais do que uma vez.

-- 1) Horário diferente por dia da semana (guardado em settings.week)
alter table settings add column if not exists week jsonb;

-- 2) Horas bloqueadas (ex.: consulta, formação, folga a meio do dia)
create table if not exists blocked_slots (
  id uuid primary key default gen_random_uuid(),
  day date not null,
  start_min int not null check (start_min >= 0 and start_min < 1440),
  end_min int not null check (end_min > start_min and end_min <= 1440),
  reason text not null default '',
  created_at timestamptz not null default now()
);
alter table blocked_slots enable row level security;
drop policy if exists admin_all on blocked_slots;
create policy admin_all on blocked_slots for all to authenticated using (is_admin()) with check (is_admin());
grant select, insert, update, delete on blocked_slots to authenticated;

-- as clientas deixam de ver como livres as horas bloqueadas
create or replace function taken_slots(d1 date, d2 date)
returns table(day date, start_min int, end_min int)
language sql stable security definer set search_path = public as $$
  select b.day, b.start_min - b.pre_min, b.end_min from bookings b
  where b.day between d1 and least(d2, d1 + 366) and b.status in ('marcada','concluida','caucao')
  union all
  select k.day, k.start_min, k.end_min from blocked_slots k
  where k.day between d1 and least(d2, d1 + 366);
$$;

-- 3) Ninguém marca em horas bloqueadas nem fora do horário desse dia
create or replace function check_booking_hours() returns trigger
language plpgsql security definer set search_path = public as $$
declare st settings; w jsonb; dw jsonb; b int; o int; c int; ls int; le int; fim int;
begin
  if new.status not in ('marcada','caucao') then return new; end if;
  if exists (select 1 from blocked_slots k where k.day = new.day
             and k.start_min < new.end_min and k.end_min > new.start_min - coalesce(new.pre_min, 0)) then
    raise exception 'hora_bloqueada';
  end if;
  select * into st from settings where id = 1;
  w := st.week;
  if w is null then return new; end if;
  dw := w -> (extract(dow from new.day))::int::text;
  if dw is null then return new; end if;
  if (dw ->> 'x') is not null then raise exception 'dia_fechado'; end if;
  o := (dw ->> 'o')::int; c := (dw ->> 'c')::int; ls := coalesce((dw ->> 'ls')::int, 0); le := coalesce((dw ->> 'le')::int, 0);
  b := case when new.home then 0 else coalesce(st.buffer_min, 0) end;
  fim := new.end_min - b;
  if new.start_min - coalesce(new.pre_min, 0) < o or fim > c
     or (le > ls and new.start_min - coalesce(new.pre_min, 0) < le and fim > ls) then
    raise exception 'hora_invalida';
  end if;
  return new;
end $$;
drop trigger if exists booking_hours_check on bookings;
create trigger booking_hours_check before insert or update of day, start_min, end_min, status on bookings
  for each row execute function check_booking_hours();

-- 4) Fotos das unhas na ficha (pasta PRIVADA: só o estúdio vê)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('fichas', 'fichas', false, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = false, file_size_limit = 5242880, allowed_mime_types = array['image/jpeg','image/png','image/webp'];
drop policy if exists fichas_admin_insert on storage.objects;
drop policy if exists fichas_admin_select on storage.objects;
drop policy if exists fichas_admin_delete on storage.objects;
create policy fichas_admin_insert on storage.objects for insert to authenticated with check (bucket_id = 'fichas' and public.is_admin());
create policy fichas_admin_select on storage.objects for select to authenticated using (bucket_id = 'fichas' and public.is_admin());
create policy fichas_admin_delete on storage.objects for delete to authenticated using (bucket_id = 'fichas' and public.is_admin());

create table if not exists client_photos (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references clients(id) on delete cascade,
  path text not null,
  note text not null default '',
  created_at timestamptz not null default now()
);
alter table client_photos enable row level security;
drop policy if exists admin_all on client_photos;
create policy admin_all on client_photos for all to authenticated using (is_admin()) with check (is_admin());
grant select, insert, update, delete on client_photos to authenticated;
