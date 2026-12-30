-- Corrige «Ativar avisos» na app das clientes: a app passa a ler a chave PÚBLICA dos avisos diretamente daqui.
-- (A chave privada continua fechada: só a função de emails a usa.) Pode correr-se mais do que uma vez.
create or replace function push_key() returns text
language sql stable security definer set search_path = public as $$
  select pub from push_config where id = 1;
$$;
revoke all on function push_key() from public;
grant execute on function push_key() to anon, authenticated;
