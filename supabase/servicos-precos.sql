-- Acertos de serviços e preços (dezembro 2026).
-- Cola isto no SQL Editor do Supabase e carrega em "Run". Pode correr-se mais de uma vez sem duplicar.

-- 1) Pedicure: descrição própria (estava copiada da manutenção)
update services
   set description = 'Cuidado completo dos pés: unhas, cutículas e hidratação, com verniz gel à escolha.'
 where name = 'Pedicure';

-- 2) Manutenção de gel XL: sobe só 5 € em relação ao L (30 € -> 35 €)
update services set price = 35 where name = 'Manutenção de gel XL';

-- 3) Gel com fibra de vidro: passa a ter tamanhos e os mesmos preços da aplicação de gel
update services
   set name = 'Fibra de vidro S', description = 'Aplicação completa em fibra de vidro, com forma à tua escolha.', minutes = 90, price = 30
 where name = 'Gel com Fibra de Vidro';

insert into services (name, description, minutes, price, ord)
select v.name, 'Aplicação completa em fibra de vidro, com forma à tua escolha.', v.minutes, v.price,
       coalesce((select max(ord) from services), 0) + v.n
  from (values ('Fibra de vidro M', 90, 35, 1), ('Fibra de vidro L', 120, 40, 2), ('Fibra de vidro XL', 120, 45, 3)) as v(name, minutes, price, n)
 where not exists (select 1 from services s where s.name = v.name);
