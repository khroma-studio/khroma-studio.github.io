-- KHRÔMA · a cliente muda os serviços de uma marcação em «As minhas marcações», se houver tempo nessa hora
-- Corre no Supabase: SQL Editor > New query > Run. Pode correr-se mais de uma vez; não apaga nem muda dados.
-- Corre-o depois de primeira10.sql e de aviso-marcacao.sql. Sem ele, o botão não aparece na app das clientes.

-- Marcações que a cliente pode mudar: serviços, desconto (%) e minutos de viagem de cada uma
create or replace function my_booking_services(p_token uuid) returns json
language sql stable security definer set search_path = public as $$
  select coalesce(json_object_agg(b.id, json_build_object(
      'ids', array[b.service_id] || coalesce(b.extra_ids, '{}'),
      'pct', case when b.discount then b.loyal_pct when b.promo_pct > 0 then b.promo_pct else b.ref_pct end,
      'fee', coalesce(b.home_fee, 0), 'pre', b.pre_min)), '{}'::json)
  from bookings b join clients c on c.id = b.client_id
  where c.token = p_token and b.status in ('marcada', 'caucao') and b.day >= current_date
    and b.deposit_paid_at is null
    and not (b.status = 'marcada' and too_late(b.day, b.start_min))
    and not exists (select 1 from services s where s.id = any(array[b.service_id] || coalesce(b.extra_ids, '{}')) and not s.active);
$$;

-- Mudar os serviços: o dia e a hora ficam; a duração e o preço são calculados aqui, com o mesmo desconto.
-- Devolve o preço novo.
create or replace function change_booking_services(p_token uuid, p_booking uuid, p_services int[]) returns numeric
language plpgsql security definer set search_path = public as $$
declare c clients; b bookings; st settings; n int := coalesce(cardinality(p_services), 0); mins int; total numeric; pct int; e int; post int; p numeric;
begin
  select * into c from clients where token = p_token;
  if c.id is null then raise exception 'cliente_desconhecida'; end if;
  select * into b from bookings where id = p_booking and client_id = c.id and status in ('marcada', 'caucao') and day >= current_date for update;
  if b.id is null then raise exception 'marcacao_inexistente'; end if;
  if b.status = 'marcada' and too_late(b.day, b.start_min) then raise exception 'antecedencia'; end if;
  if b.deposit_paid_at is not null then raise exception 'caucao_paga'; end if;
  if n > 4 then raise exception 'servicos_a_mais'; end if;
  if n = 0 or n <> (select count(distinct x) from unnest(p_services) x)
     or n <> (select count(*) from services where id = any(p_services) and active) then raise exception 'servico_invalido'; end if;
  if p_services = array[b.service_id] || coalesce(b.extra_ids, '{}') then return b.price; end if;

  select sum(minutes), sum(price) into mins, total from services where id = any(p_services);
  select * into st from settings where id = 1; st := settings_do_dia(st, b.day);
  post := case when b.home then b.pre_min else st.buffer_min end;
  e := b.start_min + mins;
  if e + post > b.end_min and (e + (case when b.home then post else 0 end) > st.close_min
     or (b.start_min - b.pre_min < st.lunch_end and e + (case when b.home then post else 0 end) > st.lunch_start)) then
    raise exception 'sem_tempo'; end if;
  pct := case when b.discount then b.loyal_pct when b.promo_pct > 0 then b.promo_pct else b.ref_pct end;
  p := round(total * (100 - pct) / 100.0, 2) + coalesce(b.home_fee, 0);
  begin
    update bookings set service_id = p_services[1], extra_ids = p_services[2:], end_min = e + post, price = p,
      confirmed = true, email_sent_at = null, studio_notified_at = null
    where id = b.id;
  exception
    when exclusion_violation then raise exception 'sem_tempo';
    when raise_exception then
      if sqlerrm in ('hora_invalida', 'hora_bloqueada') then raise exception 'sem_tempo'; end if;
      raise;
  end;

  -- avisos por email (à cliente e ao estúdio): nunca podem impedir a mudança
  begin
    if b.status = 'marcada' then
      perform net.http_post(
        url := 'https://elyothgtjqknxwzxrxxh.supabase.co/functions/v1/confirmar-marcacao',
        body := jsonb_build_object('booking_id', b.id, 'servicos', true),
        headers := '{"Content-Type": "application/json"}'::jsonb, timeout_milliseconds := 30000);
    end if;
    if exists (select 1 from studio_notify where id = 1 and email <> '') then
      perform net.http_post(
        url := 'https://elyothgtjqknxwzxrxxh.supabase.co/functions/v1/avisar-estudio',
        body := jsonb_build_object('booking_id', b.id, 'alterada', true),
        headers := '{"Content-Type": "application/json"}'::jsonb, timeout_milliseconds := 30000);
    end if;
  exception when others then null;
  end;
  return p;
end $$;

revoke all on function my_booking_services(uuid), change_booking_services(uuid, uuid, int[]) from public;
grant execute on function my_booking_services(uuid), change_booking_services(uuid, uuid, int[]) to anon, authenticated;

notify pgrst, 'reload schema';
