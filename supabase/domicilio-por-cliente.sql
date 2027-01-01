-- Valor da deslocação ao domicílio diferente para cada cliente.
-- Vazio = usa a taxa normal das definições; 0 = sem taxa. As marcações já feitas não mudam.
-- Pode correr-se mais de uma vez sem estragar nada.
alter table public.clients add column if not exists home_fee numeric(6,2);
alter table public.clients drop constraint if exists clients_home_fee_ok;
alter table public.clients add constraint clients_home_fee_ok check (home_fee is null or (home_fee >= 0 and home_fee <= 500));

do $do$
declare d text;
begin
  -- marcação feita pela cliente: usa o valor dela, se houver
  d := pg_get_functiondef('public.book(uuid,date,integer,integer,integer[],boolean)'::regprocedure);
  if position('coalesce(c.home_fee, st.home_fee)' in d) = 0 then
    if position('fee := st.home_fee;' in d) = 0 then raise exception 'book: texto não encontrado'; end if;
    execute replace(d, 'fee := st.home_fee;', 'fee := coalesce(c.home_fee, st.home_fee);');
  end if;
  -- a app da cliente recebe o valor dela
  d := pg_get_functiondef('public.my_card(uuid)'::regprocedure);
  if position('''home_fee'', c.home_fee' in d) = 0 then
    if position('''home_ok'', c.home_ok,' in d) = 0 then raise exception 'my_card: texto não encontrado'; end if;
    execute replace(d, '''home_ok'', c.home_ok,', '''home_ok'', c.home_ok, ''home_fee'', c.home_fee,');
  end if;
end $do$;
