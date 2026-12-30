-- O que é o brinde das 10 visitas seguidas (aparece na app; muda-se no painel).
-- Já foi corrido no Supabase do estúdio. Pode correr-se mais do que uma vez.
alter table settings add column if not exists gift_name text not null default 'Conjunto para o cuidado corporal' check (char_length(gift_name) <= 60);
