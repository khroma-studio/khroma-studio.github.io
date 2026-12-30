-- «Abrir só neste dia»: um dia que normalmente está fechado (ex.: um domingo) abre só nessa data, com horas próprias.
-- Faz-se no painel (Agenda ou Estúdio → Horário). Precisa do domingo.sql. Pode correr-se mais do que uma vez.
-- Formato: {"2027-01-17": {"o": 600, "c": 840}} (minutos desde a meia-noite)
alter table settings add column if not exists open_days jsonb not null default '{}'::jsonb check (jsonb_typeof(open_days) = 'object');

create or replace function domingo_fechado(p_day date) returns boolean
language sql stable security definer set search_path = public as $$
  select extract(dow from p_day) = 0 and coalesce(
    (select s.open_days -> to_char(p_day, 'YYYY-MM-DD') is null
        and (s.week -> '0' is null or (s.week -> '0' ->> 'x') is not null) from settings s where s.id = 1), true);
$$;
revoke all on function domingo_fechado(date) from public, anon, authenticated;

-- as definições, com as horas próprias desse dia (se tiver)
create or replace function settings_do_dia(st settings, p_day date) returns settings
language plpgsql stable set search_path = public as $$
declare h jsonb := st.open_days -> to_char(p_day, 'YYYY-MM-DD');
begin
  if h is not null then
    st.open_min := (h ->> 'o')::int; st.close_min := (h ->> 'c')::int; st.lunch_start := 0; st.lunch_end := 0;
  end if;
  return st;
end $$;
revoke all on function settings_do_dia(settings, date) from public, anon, authenticated;

do $do$
declare f record; d text; k text := 'select * into st from settings where id = 1;';
begin
  for f in select p.oid, p.proname from pg_proc p where p.pronamespace = 'public'::regnamespace
           and p.proname in ('book', 'reschedule_booking') loop
    d := pg_get_functiondef(f.oid);
    if position('settings_do_dia' in d) = 0 then
      if (length(d) - length(replace(d, k, ''))) / length(k) <> 1 then raise exception 'função inesperada: %', f.proname; end if;
      execute replace(d, k, k || ' st := settings_do_dia(st, p_day);');
    end if;
  end loop;
end $do$;

-- confirma cada marcação pelo horário do dia (primeiro o dia especial, depois o da semana)
create or replace function check_booking_hours() returns trigger
language plpgsql security definer set search_path = public as $$
declare st settings; dw jsonb; b int; o int; c int; ls int; le int; fim int;
begin
  if new.status not in ('marcada','caucao') then return new; end if;
  if exists (select 1 from blocked_slots k where k.day = new.day
             and k.start_min < new.end_min and k.end_min > new.start_min - coalesce(new.pre_min, 0)) then
    raise exception 'hora_bloqueada';
  end if;
  select * into st from settings where id = 1;
  dw := coalesce(st.open_days -> to_char(new.day, 'YYYY-MM-DD'), st.week -> (extract(dow from new.day))::int::text);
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
