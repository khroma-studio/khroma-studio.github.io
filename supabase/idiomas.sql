-- Idiomas: cada cliente recebe os emails na língua que usa na app (PT, EN ou ES),
-- e os serviços novos podem ter nome e descrição em inglês e espanhol (editáveis no painel).
-- Podes correr isto mais do que uma vez.

alter table clients add column if not exists lang text not null default 'pt';
alter table clients drop constraint if exists clients_lang_chk;
alter table clients add constraint clients_lang_chk check (lang in ('pt','en','es'));

alter table services add column if not exists name_en text not null default '';
alter table services add column if not exists name_es text not null default '';
alter table services add column if not exists description_en text not null default '';
alter table services add column if not exists description_es text not null default '';

-- a cliente (com o seu código secreto) guarda a língua que está a usar
create or replace function set_lang(p_token uuid, p_lang text) returns void
language sql security definer set search_path = public as $$
  update clients set lang = p_lang where token = p_token and p_lang in ('pt','en','es') and lang <> p_lang;
$$;
grant execute on function set_lang(uuid, text) to anon, authenticated;

-- traduções dos serviços ativos (a app das clientes usa isto para mostrar os nomes na língua escolhida)
create or replace function service_translations() returns json
language sql stable security definer set search_path = public as $$
  select coalesce(json_agg(json_build_object('name', name, 'description', description,
           'name_en', name_en, 'name_es', name_es, 'description_en', description_en, 'description_es', description_es)), '[]'::json)
  from services where active;
$$;
grant execute on function service_translations() to anon, authenticated;
