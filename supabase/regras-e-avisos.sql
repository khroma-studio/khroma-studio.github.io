-- Regras e avisos editáveis no painel (Estúdio → Horário → "Regras e avisos").
-- Corre no SQL Editor. Pode correr-se mais de uma vez. Os valores de hoje ficam iguais.
alter table settings add column if not exists mbway text not null default '939 226 238';
alter table settings add column if not exists google_url text not null default 'https://maps.app.goo.gl/TSfDVgTfkLsQHtvB9';
alter table settings add column if not exists news_text text not null default 'Nail art de inverno ❄️ Vê os trabalhos mais recentes';
alter table settings drop constraint if exists settings_avisos_len;
alter table settings add constraint settings_avisos_len check (length(mbway) <= 30 and length(google_url) <= 300 and length(news_text) <= 120);
