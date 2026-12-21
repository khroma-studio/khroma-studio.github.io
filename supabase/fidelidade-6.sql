-- Cartão fidelidade com 6 visitas: 5 carimbos e a 6.ª visita tem 50% de desconto.
-- Corre uma só vez no SQL Editor. Não apaga nenhum cliente nem marcação.

-- 1) Ajusta as funções existentes (marcar, concluir visita e carimbo da amiga): 9 -> 5
do $$
declare r record; def text;
begin
  for r in select p.oid from pg_proc p
           where p.pronamespace = 'public'::regnamespace and p.proname in ('book', 'complete_visit') loop
    def := pg_get_functiondef(r.oid);
    if def like '%stamps >= 9%' then
      execute replace(def, 'stamps >= 9', 'stamps >= 5');
    end if;
  end loop;
  select pg_get_functiondef(p.oid) into def from pg_proc p
    where p.pronamespace = 'public'::regnamespace and p.proname = 'ref_reward';
  if def like '%least(stamps + 1, 9)%' then
    execute replace(def, 'least(stamps + 1, 9)', 'least(stamps + 1, 5)');
  end if;
end $$;

-- 2) Clientes que já tinham mais de 5 carimbos ficam com 5 (a próxima visita já tem -50%)
update clients set stamps = 5 where stamps > 5;
