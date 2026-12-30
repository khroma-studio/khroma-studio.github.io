-- Permitir abrir ao domingo (liga-se no painel: Estúdio → Horário).
-- Enquanto o domingo não estiver ligado, continua fechado. Pode correr-se mais do que uma vez.
create or replace function domingo_fechado(p_day date) returns boolean
language sql stable security definer set search_path = public as $$
  select extract(dow from p_day) = 0 and coalesce(
    (select s.week -> '0' is null or (s.week -> '0' ->> 'x') is not null from settings s where s.id = 1), true);
$$;
revoke all on function domingo_fechado(date) from public, anon, authenticated;

-- marcar, mudar a hora e lista de espera: o domingo passa a depender do horário do painel
do $do$
declare f record; d text; n int := 0;
begin
  for f in select p.oid from pg_proc p where p.pronamespace = 'public'::regnamespace
           and p.proname in ('book', 'reschedule_booking', 'join_waitlist') loop
    d := pg_get_functiondef(f.oid);
    if position('extract(dow from p_day) = 0' in d) > 0 then
      execute replace(d, 'extract(dow from p_day) = 0', 'domingo_fechado(p_day)');
    end if;
    n := n + 1;
  end loop;
  if n <> 3 then raise exception 'esperava 3 funções, encontrei %', n; end if;
end $do$;
