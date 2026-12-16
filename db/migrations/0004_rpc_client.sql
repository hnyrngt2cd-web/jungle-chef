-- Jungle Chef: Christmas Rescue — серверные RPC для клиента и админ-панели
-- Выполнить после 0001–0003. Полностью заменяет определения из 0002 (create or replace).

begin;

-- Триггер: хеш access_code берём из отпечатка (наш bcrypt), чтобы не было неоднозначности
create or replace function public.hash_access_code(p_code text)
returns text
language sql
volatile
set search_path = public, pg_temp
as $$
  select crypt(public.code_fingerprint(p_code), gen_salt('bf', 10));
$$;

create or replace function public.check_access_code(p_code text, p_hash text)
returns boolean
language sql
volatile
set search_path = public, pg_temp
as $$
  select crypt(public.code_fingerprint(p_code), p_hash) = p_hash;
$$;

-- ---------------------------------------------------------------------------
-- 1. Создание игрока: код показывается один раз, в БД только bcrypt
-- ---------------------------------------------------------------------------

create or replace function public.player_create(p_ip text default null, p_user_agent text default null)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_code text;
  v_player public.players;
  v_token text;
  v_settings public.event_settings;
  v_n int := 0;
begin
  select * into v_settings from public.event_settings where id = 1;
  if v_settings is null or not v_settings.is_open then
    raise exception 'ЗАКРЫТО: событие не открыто' using errcode = 'P0001';
  end if;

  if not public.rate_limit(p_ip, 20, interval '1 hour') then
    raise exception 'ПОВТОР: слишком много попыток, повторите позже' using errcode = 'P0001';
  end if;

  loop
    v_n := v_n + 1;
    v_code := public.generate_access_code();
    begin
      insert into public.players (access_code_hash, access_code_hint)
      values (public.hash_access_code(v_code), substr(v_code, 1, 4))
      returning * into v_player;
      exit;
    exception when unique_violation then
      if v_n >= 10 then
        raise exception 'ВНУТРЕННЯЯ: не удалось сгенерировать уникальный код' using errcode = 'P0001';
      end if;
    end;
  end loop;

  insert into public.wallets (player_id) values (v_player.id);
  insert into public.player_energy (player_id, current_value, max_value)
  values (v_player.id, v_settings.energy_max, v_settings.energy_max);
  insert into public.player_streaks (player_id) values (v_player.id);

  v_token := encode(gen_random_bytes(24), 'hex');
  insert into public.sessions (player_id, token_hash, user_agent, ip_hash, expires_at)
  values (v_player.id, encode(digest(v_token, 'sha256'), 'hex'), p_user_agent,
          public.hash_ip(p_ip), now() + interval '30 days');

  insert into public.session_attempts (ip_hash, code_hint, ok)
  values (public.hash_ip(p_ip), substr(v_code, 1, 4), true);

  return jsonb_build_object(
    'code', v_code,
    'token', v_token,
    'expiresAt', now() + interval '30 days',
    'publicId', v_player.public_id
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- 2. Вход по коду
-- ---------------------------------------------------------------------------

create or replace function public.session_create(
  p_code text,
  p_ip text default null,
  p_user_agent text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_norm text;
  v_player public.players;
  v_token text;
  v_session public.sessions;
  v_settings public.event_settings;
begin
  v_norm := upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
  if length(v_norm) <> 8 then
    raise exception 'КОД: неверный формат, нужно 8 символов' using errcode = '22023';
  end if;

  select * into v_settings from public.event_settings where id = 1;
  if v_settings is null or not v_settings.is_open then
    raise exception 'ЗАКРЫТО: событие не открыто' using errcode = 'P0001';
  end if;

  if not public.rate_limit(p_ip) then
    raise exception 'ПОВТОР: слишком много попыток, повторите через 15 минут' using errcode = 'P0001';
  end if;

  select * into v_player
  from public.players
  where public.check_access_code(v_norm, access_code_hash)
  limit 1;

  if v_player.id is null then
    insert into public.session_attempts (ip_hash, code_hint, ok)
    values (public.hash_ip(p_ip), substring(v_norm, 1, 4), false);
    raise exception 'КОД: код не найден' using errcode = 'P0001';
  end if;

  if v_player.is_blocked then
    insert into public.session_attempts (ip_hash, code_hint, ok)
    values (public.hash_ip(p_ip), substring(v_norm, 1, 4), false);
    raise exception 'БЛОК: доступ закрыт, обратитесь к администратору' using errcode = 'P0001';
  end if;

  insert into public.session_attempts (ip_hash, code_hint, ok)
  values (public.hash_ip(p_ip), substring(v_norm, 1, 4), true);

  v_token := encode(gen_random_bytes(24), 'hex');
  insert into public.sessions (player_id, token_hash, user_agent, ip_hash, expires_at)
  values (v_player.id, encode(digest(v_token, 'sha256'), 'hex'), p_user_agent,
          public.hash_ip(p_ip), now() + interval '30 days')
  returning * into v_session;

  update public.players set last_seen_at = now() where id = v_player.id;

  return jsonb_build_object(
    'token', v_token,
    'expiresAt', v_session.expires_at,
    'publicId', v_player.public_id
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- 3. Проверка сессии
-- ---------------------------------------------------------------------------

create or replace function public.session_auth(p_token text)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_id uuid;
begin
  select s.player_id into v_id
  from public.sessions s
  join public.players p on p.id = s.player_id
  where s.token_hash = encode(digest(coalesce(p_token, ''), 'sha256'), 'hex')
    and s.revoked_at is null
    and s.expires_at > now()
    and not p.is_blocked
  limit 1;

  if v_id is null then
    raise exception 'СЕССИЯ: сессия неактивна' using errcode = 'P0001';
  end if;

  update public.sessions
  set last_used_at = now(),
      expires_at = greatest(expires_at, now() + interval '30 days')
  where token_hash = encode(digest(coalesce(p_token, ''), 'sha256'), 'hex')
    and revoked_at is null;

  update public.players set last_seen_at = now() where id = v_id;
  return v_id;
end;
$$;

create or replace function public.session_sign_out(p_token text)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  update public.sessions set revoked_at = now()
  where token_hash = encode(digest(coalesce(p_token, ''), 'sha256'), 'hex')
    and revoked_at is null;
end;
$$;

-- ---------------------------------------------------------------------------
-- 4. Энергия
-- ---------------------------------------------------------------------------

create or replace function public.recalc_energy(p_player uuid)
returns public.player_energy
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_settings public.event_settings;
  v_energy public.player_energy;
  v_gained int;
begin
  select * into v_settings from public.event_settings where id = 1;
  if v_settings is null then
    raise exception 'КОНФИГ: настройки события не заданы' using errcode = '02000';
  end if;

  select * into v_energy from public.player_energy where player_id = p_player for update;
  if v_energy.player_id is null then
    insert into public.player_energy (player_id, current_value, max_value)
    values (p_player, v_settings.energy_max, v_settings.energy_max)
    returning * into v_energy;
    return v_energy;
  end if;

  if v_energy.current_value >= v_settings.energy_max then
    update public.player_energy
    set current_value = v_settings.energy_max, max_value = v_settings.energy_max,
        next_point_at = null, updated_at = now()
    where player_id = p_player
    returning * into v_energy;
    return v_energy;
  end if;

  if v_energy.next_point_at is null then
    update public.player_energy
    set next_point_at = now() + make_interval(secs => v_settings.energy_refill_seconds),
        updated_at = now()
    where player_id = p_player
    returning * into v_energy;
    return v_energy;
  end if;

  v_gained := floor(extract(epoch from (now() - v_energy.next_point_at))
                    / v_settings.energy_refill_seconds)::int;
  if v_gained <= 0 then
    return v_energy;
  end if;

  v_gained := least(v_gained, v_settings.energy_max - v_energy.current_value);

  update public.player_energy
  set current_value = current_value + v_gained,
      next_point_at = case
        when current_value + v_gained >= v_settings.energy_max then null
        else next_point_at + make_interval(secs => v_gained * v_settings.energy_refill_seconds)
      end,
      updated_at = now()
  where player_id = p_player
  returning * into v_energy;

  insert into public.energy_events (player_id, delta, reason)
  values (p_player, v_gained, 'refill');

  return v_energy;
end;
$$;

create or replace function public.spend_energy(p_player uuid, p_amount int, p_reason text default 'game')
returns public.player_energy
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_settings public.event_settings;
  v_energy public.player_energy;
begin
  if p_amount is null or p_amount <= 0 then
    raise exception 'ЭНЕРГИЯ: некорректная сумма' using errcode = '22023';
  end if;

  perform public.recalc_energy(p_player);
  select * into v_energy from public.player_energy where player_id = p_player for update;
  select * into v_settings from public.event_settings where id = 1;

  if v_energy.current_value < p_amount then
    raise exception 'ЭНЕРГИЯ: не хватает энергии' using errcode = 'P0001';
  end if;

  update public.player_energy
  set current_value = current_value - p_amount,
      next_point_at = coalesce(next_point_at,
                               now() + make_interval(secs => v_settings.energy_refill_seconds)),
      updated_at = now()
  where player_id = p_player
  returning * into v_energy;

  insert into public.energy_events (player_id, delta, reason)
  values (p_player, -p_amount, p_reason);

  return v_energy;
end;
$$;

-- ---------------------------------------------------------------------------
-- 5. Валюта и украшения
-- ---------------------------------------------------------------------------

create or replace function public.ensure_wallet(p_player uuid)
returns public.wallets
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_wallet public.wallets;
begin
  insert into public.wallets (player_id) values (p_player) on conflict (player_id) do nothing;
  select * into v_wallet from public.wallets where player_id = p_player for update;
  return v_wallet;
end;
$$;

create or replace function public.credit_coins(
  p_player uuid, p_amount bigint, p_reason text, p_ref uuid default null
)
returns bigint
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_balance bigint;
begin
  if p_amount is null or p_amount < 0 then
    raise exception 'ВАЛЮТА: некорректная сумма' using errcode = '22023';
  end if;
  if p_amount = 0 then
    select coins into v_balance from public.ensure_wallet(p_player);
    return v_balance;
  end if;
  if p_reason is null or length(trim(p_reason)) = 0 then
    raise exception 'ВАЛЮТА: не указана причина' using errcode = '22023';
  end if;

  perform public.ensure_wallet(p_player);

  if p_ref is not null and exists (
    select 1 from public.wallet_transactions
    where player_id = p_player and reason = p_reason and ref_id = p_ref
  ) then
    select coins into v_balance from public.wallets where player_id = p_player;
    return v_balance;
  end if;

  update public.wallets set coins = coins + p_amount, updated_at = now()
  where player_id = p_player
  returning coins into v_balance;

  insert into public.wallet_transactions (player_id, currency, amount, balance_after, reason, ref_id)
  values (p_player, 'coins', p_amount, v_balance, p_reason, p_ref);

  return v_balance;
end;
$$;

create or replace function public.spend_coins(
  p_player uuid, p_amount bigint, p_reason text, p_ref uuid default null
)
returns bigint
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_balance bigint;
begin
  if p_amount is null or p_amount <= 0 then
    raise exception 'ВАЛЮТА: некорректная сумма' using errcode = '22023';
  end if;
  if p_reason is null or length(trim(p_reason)) = 0 then
    raise exception 'ВАЛЮТА: не указана причина' using errcode = '22023';
  end if;

  perform public.ensure_wallet(p_player);
  select coins into v_balance from public.wallets where player_id = p_player for update;

  if v_balance < p_amount then
    raise exception 'ВАЛЮТА: недостаточно монет' using errcode = 'P0001';
  end if;

  update public.wallets set coins = coins - p_amount, updated_at = now()
  where player_id = p_player
  returning coins into v_balance;

  insert into public.wallet_transactions (player_id, currency, amount, balance_after, reason, ref_id)
  values (p_player, 'coins', -p_amount, v_balance, p_reason, p_ref);

  return v_balance;
end;
$$;

create or replace function public.grant_item(p_player uuid, p_decoration text, p_level uuid default null)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  insert into public.player_decorations (player_id, decoration_id, level_id)
  select p_player, d.id, p_level
  from public.decorations d
  where d.code = p_decoration
  on conflict (player_id, decoration_id) do nothing;
end;
$$;

-- ---------------------------------------------------------------------------
-- 6. Ежедневный бонус
-- ---------------------------------------------------------------------------

create or replace function public.player_today(p_player uuid)
returns date
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select (now() at time zone coalesce(
            (select timezone from public.event_settings where id = 1), 'Europe/Moscow'))::date;
$$;

create or replace function public.claim_daily(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_player uuid;
  v_today date;
  v_streak public.player_streaks;
  v_next int;
  v_reward public.daily_bonuses;
  v_claim_id uuid;
begin
  v_player := public.session_auth(p_token);
  v_today := public.player_today(v_player);

  insert into public.player_streaks (player_id) values (v_player) on conflict (player_id) do nothing;
  select * into v_streak from public.player_streaks where player_id = v_player for update;

  if v_streak.last_claim_date = v_today then
    raise exception 'БОНУС: уже получен сегодня' using errcode = 'P0001';
  end if;

  v_next := case
    when v_streak.last_claim_date = v_today - 1 and v_streak.day_number > 0
      then least(v_streak.day_number + 1, 7)
    else 1
  end;

  select * into v_reward from public.daily_bonuses where day_number = v_next and is_active;
  if v_reward is null then
    raise exception 'БОНУС: награды не настроены' using errcode = 'P0001';
  end if;

  insert into public.daily_claims (player_id, claim_date, day_number, reward_coins)
  values (v_player, v_today, v_next, v_reward.reward_coins)
  on conflict (player_id, claim_date) do nothing;

  if not found then
    raise exception 'БОНУС: уже получен сегодня' using errcode = 'P0001';
  end if;

  update public.player_streaks
  set day_number = v_next, last_claim_date = v_today, updated_at = now()
  where player_id = v_player;

  v_claim_id := gen_random_uuid();
  perform public.credit_coins(v_player, v_reward.reward_coins,
                              'daily_bonus:' || v_today::text, v_claim_id);

  return jsonb_build_object(
    'reward', v_reward.reward_coins,
    'day', v_next,
    'claimedOn', v_today
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- 7. Снимок состояния
-- ---------------------------------------------------------------------------

create or replace function public.get_snapshot(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_player_id uuid;
  v_public_id text;
  v_wallet public.wallets;
  v_energy public.player_energy;
  v_streak public.player_streaks;
  v_today date;
  v_daily jsonb;
  v_map jsonb;
  v_owned jsonb;
  v_decorations jsonb;
  v_categories jsonb;
  v_items jsonb;
begin
  v_player_id := public.session_auth(p_token);
  select public_id into v_public_id from public.players where id = v_player_id;
  select * into v_wallet from public.ensure_wallet(v_player_id);
  v_energy := public.recalc_energy(v_player_id);
  select * into v_streak from public.player_streaks where player_id = v_player_id;
  v_today := public.player_today(v_player_id);

  select jsonb_build_object(
    'rewards', coalesce(jsonb_agg(b.reward_coins order by b.day_number), '[]'::jsonb),
    'currentDay', case
      when v_streak.last_claim_date = v_today then v_streak.day_number
      when v_streak.last_claim_date = v_today - 1 then least(v_streak.day_number + 1, 7)
      else 1 end,
    'claimedToday', v_streak.last_claim_date = v_today
  ) into v_daily
  from public.daily_bonuses b where b.is_active;

  select coalesce(jsonb_agg(jsonb_build_object(
    'engine', b.engine,
    'status', case
      when not b.is_active then 'locked'
      when b.unlock_after_point is not null
        and (prev.levels_done is null or prev.levels_done < b.unlock_after_levels) then 'locked'
      when coalesce(pp.levels_done, 0) >= b.total_levels and b.total_levels > 0 then 'completed'
      when coalesce(pp.levels_done, 0) > 0 then 'active'
      else 'available' end,
    'levelsDone', coalesce(pp.levels_done, 0),
    'levelsTotal', b.total_levels,
    'energyCost', b.energy_cost,
    'lockedReason', case
      when not b.is_active then 'Точка временно отключена'
      when b.unlock_after_point is not null
        and (prev.levels_done is null or prev.levels_done < b.unlock_after_levels)
        then 'Пройди ' || b.unlock_after_levels || ' уровней в «'
             || coalesce(prev.point_title, 'другой точке') || '»'
      else null end
  ) order by b.position), '[]'::jsonb) into v_map
  from (
    select g.*,
           (select count(*) from public.levels l where l.point_id = g.id and l.is_active) as total_levels
    from public.game_points g
  ) b
  left join public.player_point_progress pp on pp.point_id = b.id and pp.player_id = v_player_id
  left join lateral (
    select p2.levels_done, g2.title as point_title
    from public.player_point_progress p2
    join public.game_points g2 on g2.id = p2.point_id
    where p2.player_id = v_player_id and g2.code = b.unlock_after_point
  ) prev on true;

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', d.code, 'title', d.title, 'description', d.description,
    'assetId', d.asset_id, 'slot', d.slot, 'accent', d.accent
  ) order by d.sort_order), '[]'::jsonb) into v_decorations
  from public.decorations d where d.is_active;

  select coalesce(jsonb_agg(d.code order by d.sort_order), '[]'::jsonb) into v_owned
  from public.player_decorations pd
  join public.decorations d on d.id = pd.decoration_id
  where pd.player_id = v_player_id;

  select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'title', c.title) order by c.sort_order), '[]'::jsonb)
  into v_categories
  from public.shop_categories c where c.is_active;

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', i.code, 'categoryId', i.category_id, 'title', i.title, 'description', i.description,
    'terms', i.terms, 'priceCoins', i.price_coins, 'stockLeft', i.stock_left, 'assetId', i.asset_id
  ) order by i.sort_order), '[]'::jsonb) into v_items
  from public.shop_items i
  where i.is_active and i.stock_left > 0;

  return jsonb_build_object(
    'player', jsonb_build_object('publicId', v_public_id),
    'coins', v_wallet.coins,
    'energy', jsonb_build_object(
      'current', v_energy.current_value,
      'max', v_energy.max_value,
      'nextPointAt', case when v_energy.next_point_at is null then null
        else (extract(epoch from v_energy.next_point_at) * 1000)::bigint end),
    'daily', v_daily,
    'map', v_map,
    'decorations', v_decorations,
    'ownedDecorationIds', v_owned,
    'shopCategories', v_categories,
    'shopItems', v_items,
    'orders', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'id', o.id, 'itemId', o.snapshot ->> 'code', 'title', o.snapshot ->> 'title',
        'claimCode', o.claim_code, 'priceCoins', o.price_coins, 'status', o.status,
        'createdAt', o.created_at) order by o.created_at desc), '[]'::jsonb)
      from public.orders o where o.player_id = v_player_id
    ),
    'stats', jsonb_build_object(
      'levelsCompleted', (select count(*) from public.player_level_progress l
                          where l.player_id = v_player_id and l.completed_at is not null),
      'bestStreak', coalesce((select max(best_streak) from public.player_point_progress
                              where player_id = v_player_id), 0),
      'ordersCount', (select count(*) from public.orders where player_id = v_player_id)
    ),
    'serverTime', (extract(epoch from now()) * 1000)::bigint
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- 8. Заказ из магазина (расход монет и остатка — атомарно, на сервере)
-- ---------------------------------------------------------------------------

create or replace function public.create_order(p_token text, p_item_code text)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_player uuid;
  v_item public.shop_items;
  v_order public.orders;
  v_code text;
begin
  v_player := public.session_auth(p_token);

  select * into v_item from public.shop_items
  where code = p_item_code and is_active
  for update;

  if v_item.id is null then
    raise exception 'МАГАЗИН: товар не найден' using errcode = 'P0002';
  end if;
  if v_item.stock_left <= 0 then
    raise exception 'МАГАЗИН: товар закончился' using errcode = 'P0001';
  end if;

  perform public.spend_coins(v_player, v_item.price_coins, 'order:' || v_item.code, null);

  update public.shop_items
  set stock_left = stock_left - 1, updated_at = now()
  where id = v_item.id;

  v_code := upper(substr(encode(gen_random_bytes(3), 'hex'), 1, 6));

  insert into public.orders (player_id, item_id, claim_code, price_coins, snapshot)
  values (v_player, v_item.id, v_code, v_item.price_coins,
          jsonb_build_object('code', v_item.code, 'title', v_item.title))
  returning * into v_order;

  return jsonb_build_object(
    'id', v_order.id,
    'claimCode', v_order.claim_code,
    'priceCoins', v_order.price_coins,
    'createdAt', v_order.created_at
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- 9. Права клиента
-- ---------------------------------------------------------------------------

revoke all on function public.make_admin(text, text) from anon, authenticated, public;
revoke all on function public.session_auth(text) from anon, authenticated, public;
revoke all on function public.recalc_energy(uuid) from anon, authenticated, public;
revoke all on function public.spend_energy(uuid, int, text) from anon, authenticated, public;
revoke all on function public.ensure_wallet(uuid) from anon, authenticated, public;
revoke all on function public.credit_coins(uuid, bigint, text, uuid) from anon, authenticated, public;
revoke all on function public.spend_coins(uuid, bigint, text, uuid) from anon, authenticated, public;
revoke all on function public.grant_item(uuid, text, uuid) from anon, authenticated, public;
revoke all on function public.player_today(uuid) from anon, authenticated, public;
revoke all on function public.check_access_code(text, text) from anon, authenticated, public;
revoke all on function public.hash_access_code(text) from anon, authenticated, public;
revoke all on function public.code_fingerprint(text) from anon, authenticated, public;

grant execute on function public.player_create(text, text)        to anon, authenticated;
grant execute on function public.session_create(text, text, text) to anon, authenticated;
grant execute on function public.session_sign_out(text)           to anon, authenticated;
grant execute on function public.get_snapshot(text)               to anon, authenticated;
grant execute on function public.claim_daily(text)                to anon, authenticated;
grant execute on function public.create_order(text, text)         to anon, authenticated;

comment on function public.get_snapshot(text)
  is 'Единственный источник состояния игрока: токен → сессия → данные. Правила экономики здесь';
comment on function public.create_order(text, text)
  is 'Атомарно: списание монет, остаток склада, заказ с кодом получения';

commit;
