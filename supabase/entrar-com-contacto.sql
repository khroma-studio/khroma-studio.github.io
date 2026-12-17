-- Entrar na app só com o telemóvel (para quem não tem email), igual ao que já acontece com o email.
-- Cola no SQL Editor do Supabase e carrega em Run.
create or replace function login_contact(p_contact text)
returns uuid language plpgsql security definer set search_path = public as $$
declare t uuid; n int; ph text := regexp_replace(coalesce(p_contact, ''), '\D', '', 'g');
begin
  if p_contact like '%@%' then
    select token into t from clients where lower(email) = lower(trim(p_contact));
  else
    if length(ph) = 9 then ph := '351' || ph; end if;
    if length(ph) < 9 then raise exception 'contacto invalido'; end if;
    select count(*), min(token::text)::uuid into n, t from clients where phone = ph;
    if n > 1 then raise exception 'contacto repetido'; end if;
  end if;
  if t is null then raise exception 'nao encontrado'; end if;
  return t;
end $$;
revoke all on function login_contact(text) from public;
grant execute on function login_contact(text) to anon, authenticated;
