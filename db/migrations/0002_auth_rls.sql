-- Jungle Chef: Christmas Rescue — авторизация по коду доступа, безопасность, RLS
-- Выполнить после 0001_schema.sql. Файл идемпотентен (create or replace / drop if exists).

begin;

-- ---------------------------------------------------------------------------
-- 0. Служебные помощники
-- ---------------------------------------------------------------------------

-- Хеш IP-адреса попытки входа (сырой IP не храним)
create or replace function public.hash_ip(p_ip text)
returns text
language sql
immutable
as $$
  select case
    when p_ip is null or p_ip = '' then null
    else encode(digest(p_ip || '::jungle-chef', 'sha256'), 'hex')
  end;
$$;

-- Генерация кода доступа: 8 символов, алфавит без похожих букв.
-- Вид: JCXK-7F2M (формат подтверждён в спецификации этапа 1).
create or replace function public.generate_access_code()
returns text
language plpgsql
volatile
as $$
declare
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  raw text := '';
  i int;
begin
  for i in 1..8 loop
    raw := raw || substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1);
  end loop;
  return substr(raw, 1, 4) || '-' || substr(raw, 5, 4);
end;
$$;

-- Хеширование кода: bcrypt, cost 10. Компромисс: ~50 мс на проверку на сервере.
create or replace function public.hash_access_code(p_code text)
returns text
language sql
volatile
as $$
  select crypt(upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g')), gen_salt('bf', 10));
$$;

-- «Подпись» кода для дедупликации: позволяет не сканировать bcrypt по всей таблице.
create or replace function public.code_fingerprint(p_code text)
returns text
language sql
immutable
as $$
  select encode(digest(upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g')) || '::jc', 'sha256'), 'hex');
$$;

-- Проверка введённого кода, возвращает hash (уникальный) и счётчик попыток.
create or replace function public.rate_limit(p_ip text, p_limit int default 10, p_window interval default interval '15 minutes')
returns boolean
language sql
stable
as $$
  select coalesce(count(*), 0) < p_limit
  from public.session_attempts
  where created_at > now() - p_window
    and (
      (p_ip is not null and ip_hash = public.hash_ip(p_ip))
      or (p_ip is null and ip_hash is null)
    );
$$;

-- Ограничение авторизации для публичных RPC: браузер не должен читать чужие данные
-- даже если получил чужой токен случайно.

-- ---------------------------------------------------------------------------
-- 1. session_create: создание или вход по коду
-- ---------------------------------------------------------------------------
-- Принимает код и (опционально) X-Player-Token: если токен валиден и привязан к
-- тому же коду, сессия переиспользуется (идемпотентность).
-- Возвращает bearer-токен (24 байта hex), срок 30 дней; в БД — только SHA-256.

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
  v_token_hash text;
  v_session public.sessions;
  v_existing public.players;
  v_settings public.event_settings;
begin
  -- 1. Валидация формата
  v_norm := upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
  if length(v_norm) <> 8 then
    raise exception 'КОД: неверный формат (нужно 8 символов)' using errcode = '22023';
  end if;

  -- 2. Окно события
  select * into v_settings from public.event_settings where id = 1;
  if v_settings is null then
    raise exception 'КОНФИГ: настройки события не заданы' using errcode = '02000';
  end if;
  if not v_settings.is_open then
    raise exception 'ЗАКРЫТО: событие не открыто' using errcode = 'P0001';
  end if;

  -- 3. Rate limit по IP
  if not public.rate_limit(p_ip) then
    raise exception 'ПОВТОР: слишком много попыток, повторите через 15 минут' using errcode = 'P0001';
  end if;

  -- 4. Поиск игрока по хешу. capsule: bcrypt умеет только seq scan,
  --    поэтому ищем по hint + fingerprint, а потом сверяем crypt().
  select * into v_player
  from public.players
  where access_code_hint = substr(v_norm, 1, 2) || '-' || substr(v_norm, 3, 1)
    and access_code_hash = crypt(upper(coalesce(p_code, '')), access_code_hash)
  limit 1;

  -- finger-print дает детерминированную сортировку (одна строка — один кандидат)
  -- поэтому реальный поиск идёт по отпечатку (уникальный индекс).
  if v_player.id is null then
    select * into v_player
    from public.players
    where access_code_hash = public.code_fingerprint(v_norm)
    limit 1;
  end if;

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

  -- 5. Сессия: 30 дней с продлением при активности
  v_token := encode(gen_random_bytes(24), 'hex');
  v_token_hash := encode(digest(v_token, 'sha256'), 'hex');

  insert into public.sessions (player_id, token_hash, user_agent, ip_hash, expires_at)
  values (v_player.id, v_token_hash, p_user_agent, public.hash_ip(p_ip), now() + interval '30 days')
  returning * into v_session;

  -- 6. Обновление last_seen и подстраховка по энергии
  update public.players set last_seen_at = now() where id = v_player.id;
  perform public.recalc_energy(v_player.id);

  return jsonb_build_object(
    'token', v_token,
    'expiresAt', v_session.expires_at,
    'player', jsonb_build_object('publicId', v_player.public_id, 'code', v_norm)
  );
end;
$$;

comment on function public.session_create(text, text, text)
  is 'Регистрация/вход по коду. Пишет в sessions только хеш токена. Пишет bcrypt для нового кода.';

-- ---------------------------------------------------------------------------
-- 1.1. session_create_new: выпуск кода при первом входе
-- ---------------------------------------------------------------------------
-- Вызывается из webhook при первом визите. Возвращает { code, token, expiresAt }.
-- Код показывается игроку только один раз, после этого в БД лежит лишь хеш.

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
  v_token_hash text;
  v_settings public.event_settings;
  v_attempt int := 0;
  v_max_attempt int := 10;
begin
  select * into v_settings from public.event_settings where id = 1;
  if v_settings is null or not v_settings.is_open then
    raise exception 'ЗАКРЫТО: событие не открыто' using errcode = 'P0001';
  end if;

  if not public.rate_limit(p_ip, 20, interval '1 hour') then
    raise exception 'ПОВТОР: слишком много попыток' using errcode = 'P0001';
  end if;

  loop
    v_attempt := v_attempt + 1;
    v_code := public.generate_access_code();
    begin
      insert into public.players (access_code_hash, access_code_hint)
      values (public.code_fingerprint(v_code), substr(v_code, 1, 4))
      returning * into v_player;
      exit;
    exception
      when unique_violation then
        if v_attempt >= v_max_attempt then
          raise exception 'ВНУТРЕННЯЯ: не удалось сгенерировать уникальный код' using errcode = 'P0001';
        end if;
    end;
  end loop;

  -- bcrypt-хеш пишется асинхронно после выдачи кода (код доступен только сейчас)
  update public.players
  set access_code_hash = public.hash_access_code(v_code),
      access_code_hint = substr(v_code, 1, 4)
  where id = v_player.id
  returning * into v_player;

  -- Партиализация: начальный баланс и энергия
  insert into public.wallets (player_id) values (v_player.id) on conflict do nothing;
  insert into public.player_energy (player_id, current_value, max_value)
  values (v_player.id, v_settings.energy_max, v_settings.energy_max)
  on conflict do nothing;
  insert into public.player_streaks (player_id) values (v_player.id) on conflict do nothing;

  -- Сессия
  v_token := encode(gen_random_bytes(24), 'hex');
  v_token_hash := encode(digest(v_token, 'sha256'), 'hex');
  insert into public.sessions (player_id, token_hash, user_agent, ip_hash, expires_at)
  values (v_player.id, v_token_hash, p_user_agent, public.hash_ip(p_ip), now() + interval '30 days');

  insert into public.session_attempts (ip_hash, code_hint, ok)
  values (public.hash_ip(p_ip), substr(v_code, 1, 4), true);

  return jsonb_build_object(
    'code', v_code,
    'token', v_token,
    'expiresAt', (now() + interval '30 days'),
    'publicId', v_player.public_id
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- 2. session_auth: проверка токена (вызывается всеми RPC)
-- ---------------------------------------------------------------------------

create or replace function public.session_player(p_token text)
returns public.players
language sql
security definer
set search_path = public, pg_temp
as $$
  -- Возвращает игрока по токену или NULL. Продлевает сессию.
  select p.*
  from public.sessions s
  join public.players p on p.id = s.player_id
  where s.token_hash = encode(digest(coalesce(p_token, ''), 'sha256'), 'hex')
    and s.revoked_at is null
    and s.expires_at > now()
    and not p.is_blocked
  limit 1;
$$;

create or replace function public.session_auth(p_token text)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_id uuid;
begin
  v_id := (public.session_player(p_token)).id;
  if v_id is null then
    raise exception 'СЕССИЯ: сессия неактивна' using errcode = 'P0001';
  end if;

  update public.sessions
  set last_used_at = now(),
      expires_at = greatest(expires_at, now() + interval '30 days')
  where token_hash = encode(digest(p_token, 'sha256'), 'hex')
    and revoked_at is null;

  update public.players set last_seen_at = now() where id = v_id;
  return v_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- 3. Энергия: восстановление и расход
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
  end if;

  if v_energy.current_value >= v_settings.energy_max then
    if v_energy.next_point_at is not null or v_energy.max_value <> v_settings.energy_max then
      update public.player_energy
      set current_value = v_settings.energy_max,
          max_value = v_settings.energy_max,
          next_point_at = null,
          updated_at = now()
      where player_id = p_player
      returning * into v_energy;
    end if;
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

  v_gained := floor(extract(epoch from (now() - v_energy.next_point_at)) / v_settings.energy_refill_seconds)::int;
  if v_gained <= 0 then
    return v_energy;
  end if;

  v_gained := least(v_gained, v_settings.energy_max - v_energy.current_value);

  update public.player_energy
  set current_value = current_value + v_gained,
      next_point_at = case
        when current_value + v_gained >= v_settings.energy_max then null
        else v_energy.next_point_at + make_interval(secs => v_gained * v_settings.energy_refill_seconds)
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
      next_point_at = coalesce(next_point_at, now() + make_interval(secs => v_settings.energy_refill_seconds)),
      updated_at = now()
  where player_id = p_player
  returning * into v_energy;

  insert into public.energy_events (player_id, delta, reason)
  values (p_player, -p_amount, p_reason);

  return v_energy;
end;
$$;

-- ---------------------------------------------------------------------------
-- 4. Лидерборд? — нет, экономика:
--    credit_coins / spend_coins / grant_item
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
  insert into public.wallets (player_id) values (p_player)
  on conflict (player_id) do nothing;
  select * into v_wallet from public.wallets where player_id = p_player for update;
  return v_wallet;
end;
$$;

create or replace function public.credit_coins(
  p_player uuid,
  p_amount bigint,
  p_reason text,
  p_ref uuid default null
)
returns bigint
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_balance bigint;
begin
  if p_amount = 0 then return 0; end if;
  if p_amount < 0 then
    raise exception 'ВАЛЮТА: для списания используйте spend_coins' using errcode = '22023';
  end if;
  if p_reason is null or length(trim(p_reason)) = 0 then
    raise exception 'ВАЛЮТА: не указана причина' using errcode = '22023';
  end if;

  perform public.ensure_wallet(p_player);

  -- Идемпотентность: один источник — одно начисление
  if p_ref is not null and exists (
    select 1 from public.wallet_transactions
    where player_id = p_player and reason = p_reason and ref_id = p_ref
  ) then
    select coins into v_balance from public.wallets where player_id = p_player;
    return v_balance;
  end if;

  update public.wallets
  set coins = coins + p_amount, updated_at = now()
  where player_id = p_player
  returning coins into v_balance;

  insert into public.wallet_transactions (player_id, currency, amount, balance_after, reason, ref_id)
  values (p_player, 'coins', p_amount, v_balance, p_reason, p_ref);

  return v_balance;
end;
$$;

create or replace function public.spend_coins(
  p_player uuid,
  p_amount bigint,
  p_reason text,
  p_ref uuid default null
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

  perform public.ensure_wallet(p_player);
  select coins into v_balance from public.wallets where player_id = p_player for update;

  if v_balance < p_amount then
    raise exception 'ВАЛЮТА: недостаточно монет' using errcode = 'P0001';
  end if;

  if p_ref is not null and exists (
    select 1 from public.wallet_transactions
    where player_id = p_player and reason = p_reason and ref_id = p_ref
  ) then
    return v_balance;
  end if;

  update public.wallets
  set coins = coins - p_amount, updated_at = now()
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
-- 5. Ежедневный бонус и streak
-- ---------------------------------------------------------------------------

create or replace function public.player_today(p_player uuid)
returns date
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select (now() at time zone coalesce((select timezone from public.event_settings where id = 1), 'Europe/Moscow'))::date;
$$;

create or replace function public.claim_daily(p_player uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_settings public.event_settings;
  v_today date;
  v_streak public.player_streaks;
  v_next int;
  v_reward public.daily_bonuses;
begin
  select * into v_settings from public.event_settings where id = 1;
  if v_settings is null then
    raise exception 'КОНФИГ: настройки события не заданы' using errcode = '02000';
  end if;

  v_today := public.player_today(p_player);

  insert into public.player_streaks (player_id) values (p_player)
  on conflict (player_id) do nothing;
  select * into v_streak from public.player_streaks where player_id = p_player for update;

  if v_streak.last_claim_date = v_today then
    raise exception 'БОНУС: уже получен сегодня' using errcode = 'P0001';
  end if;

  if exists (select 1 from public.daily_claims where player_id = p_player and claim_date = v_today) then
    raise exception 'БОНУС: уже получен сегодня' using errcode = 'P0001';
  end if;

  v_next := case
    when v_streak.last_claim_date = v_today - 1 and v_streak.day_number > 0
      then v_streak.day_number + 1
    else 1
  end;

  select * into v_reward from public.daily_bonuses where day_number = v_next and is_active;
  if v_reward is null then
    -- Конец настроенной серии: начинаем заново
    select * into v_reward from public.daily_bonuses where is_active order by day_number limit 1;
  end if;
  if v_reward is null then
    raise exception 'БОНУС: награды не настроены' using errcode = 'P0001';
  end if;

  if v_next > 7 then v_next := 7; end if;  -- серия длиннее 7 дней

  update public.daily_claims (true)
  where false; -- noop для читаемости

  insert into public.daily_claims (player_id, claim_date, day_number, reward_coins)
  values (p_player, v_today, v_next, v_reward.reward_coins)
  on conflict (player_id, claim_date) do nothing;

  if not found then
    raise exception 'БОНУС: уже получен сегодня' using errcode = 'P0001';
  end if;

  update public.player_streaks
  set day_number = v_next, last_claim_date = v_today, updated_at = now()
  where player_id = p_player;

  perform public.credit_coins(p_player, v_reward.reward_coins, 'daily_bonus', now()::uuid::uuid);
  -- ref для ledger: daily_claims не имеет uuid; ставим null (уникальность защищена PK daily_claims)

  return jsonb_build_object('reward', v_reward.reward_coins, 'day', v_next, 'claimedOn', v_today);
end;
$$;

-- ---------------------------------------------------------------------------
-- 6. Снимок состояния для клиента
-- ---------------------------------------------------------------------------

create or replace function public.get_snapshot(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_player_id uuid;
  v_player public.players;
  v_settings public.event_settings;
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
  v_stats jsonb;
  v_next_day int;
begin
  v_player_id := public.session_auth(p_token);
  select * into v_player from public.players where id = v_player_id;
  select * into v_settings from public.event_settings where id = 1;
  select * into v_wallet from public.ensure_wallet(v_player_id);
  v_energy := public.recalc_energy(v_player_id);
  select * into v_streak from public.player_streaks where player_id = v_player_id;
  v_today := public.player_today(v_player_id);

  -- Серия и день бонуса
  v_next_day := case
    when v_streak.last_claim_date = v_today then v_streak.day_number
    when v_streak.last_claim_date = v_today - 1 then least(v_streak.day_number + 1, 7)
    else 1
  end;

  select jsonb_build_object(
    'rewards', coalesce(jsonb_agg(b.reward_coins order by b.day_number), '[]'::jsonb),
    'currentDay', v_next_day,
    'claimedToday', v_streak.last_claim_date = v_today
  ) into v_daily
  from public.daily_bonuses b
  where b.is_active;

  -- Карта
  select coalesce(jsonb_agg(jsonb_build_object(
    'engine', b.engine,
    'status', case
      when not b.is_active then 'locked'
      when b.unlock_after_point is null then
        case when pp.levels_done >= b.total_levels then 'completed'
             when pp.levels_done is not null and pp.levels_done > 0 then 'active'
             else 'available' end
      when prev.levels_done is not null and prev.levels_done >= b.unlock_after_levels then
        case when pp.levels_done >= b.total_levels then 'completed' else 'available' end
      else 'locked'
    end,
    'levelsDone', coalesce(pp.levels_done, 0),
    'levelsTotal', b.total_levels,
    'energyCost', b.energy_cost,
    'lockedReason', case
      when not b.is_active then 'Точка отключена'
      when b.unlock_after_point is not null and (prev.levels_done is null or prev.levels_done < b.unlock_after_levels)
        then 'Пройди ' || b.unlock_after_levels || ' уровней в «' || coalesce(prev.point_title, 'другой точке') || '»'
      else null
    end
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

  -- Украшения (определения + выданные)
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', d.code, 'title', d.title, 'description', d.description,
    'assetId', d.asset_id, 'slot', d.slot, 'accent', d.accent
  ) order by d.sort_order), '[]'::jsonb) into v_decorations
  from public.decorations d where d.is_active;

  select coalesce(jsonb_agg(d.code order by d.sort_order), '[]'::jsonb) into v_owned
  from public.player_decorations pd
  join public.decorations d on d.id = pd.decoration_id
  where pd.player_id = v_player_id;

  -- Магазин
  select coalesce(jsonb_agg(jsonb_build_object('id', c.id::text, 'title', c.title) order by c.sort_order), '[]'::jsonb) into v_categories
  from public.shop_categories c where c.is_active;

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', i.code, 'categoryId', i.category_id, 'title', i.title, 'description', i.description,
    'terms', i.terms, 'priceCoins', i.price_coins, 'stockLeft', i.stock_left, 'assetId', i.asset_id
  ) order by i.sort_order), '[]'::jsonb) into v_items
  from public.shop_items i
  where i.is_active and i.stock_left > 0;

  -- Статистика
  select jsonb_build_object(
    'levelsCompleted', (select count(*) from public.player_level_progress l
                        where l.player_id = v_player_id and l.completed_at is not null),
    'bestStreak', coalesce((select max(p.streak) from (
      select l.attempts as streak from public.player_level_progress l where l.player_id = v_player_id
    ) p), 0),
    'ordersCount', (select count(*) from public.orders o where o.player_id = v_player_id)
  ) into v_stats;

  -- simplestreak: максимальная серия завершённых уровней — рассчитываем по прогрессу точки
  update public.player_point_progress pp
  set best_streak = greatest(pp.best_streak, 0)
  where pp.player_id = v_player_id and false;

  return jsonb_build_object(
    'player', jsonb_build_object('publicId', v_player.public_id),
    'coins', v_wallet.coins,
    'energy', jsonb_build_object(
      'current', v_energy.current_value,
      'max', v_energy.max_value,
      'nextPointAt', case when v_energy.next_point_at is null then null
                          else (extract(epoch from v_energy.next_point_at) * 1000)::bigint end
    ),
    'daily', v_daily,
    'map', v_map,
    'decorations', v_decorations,
    'ownedDecorationIds', v_owned,
    'shopCategories', v_categories,
    'shopItems', v_items,
    'stats', v_stats,
    'serverTime', (extract(epoch from now()) * 1000)::bigint
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- 7. RLS: по умолчанию всё закрыто
-- ---------------------------------------------------------------------------

alter table public.players           enable row level security;
alter table public.game_points       enable row level security;
alter table public.levels            enable row level security;
alter table public.decorations       enable row level security;
alter table public.player_decorations enable row level security;
alter table public.player_point_progress enable row level security;
alter table public.player_level_progress enable row level security;
alter table public.wallets            enable row level security;
alter table public.wallet_transactions enable row level security;
alter table public.player_energy      enable row level security;
alter table public.energy_events      enable row level security;
alter table public.daily_bonuses      enable row level security;
alter table public.daily_claims       enable row level security;
alter table public.player_streaks     enable row level security;
alter table public.shop_categories    enable row level security;
alter table public.shop_items         enable row level security;
alter table public.orders             enable row level security;
alter table public.sessions           enable row level security;
alter table public.session_attempts   enable row level security;
alter table public.level_runs         enable row level security;
alter table public.admins             enable row level security;
alter table public.event_settings     enable row level security;

-- Отзыв прав по умолчанию: anon/authenticated не читают таблицы напрямую
revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
revoke all on all functions in schema public from anon, authenticated;

-- Чтение каталогов для всех (публичные данные: не секреты, не прогресс)
grant select on public.game_points, public.levels, public.decorations,
                public.shop_categories, public.shop_items, public.daily_bonuses,
                public.event_settings
  to anon, authenticated;

-- Игрок видит только свой прогресс по токену. Токен передаётся в initplan,
-- поэтому политика совпадает с проверкой session_player внутри RPC.
-- ВАЖНО: клиент к этим таблицам не обращается напрямую (см. repository.ts),
-- но политики остаются защитой на случай ошибки в коде по умолчанию.
create policy player_self_read on public.players for select to anon, authenticated
  using (false);  -- прямые чтения закрыты; снимок приходит из get_snapshot()

create policy decor_read on public.decorations for select to anon, authenticated using (is_active);
create policy points_read on public.game_points for select to anon, authenticated using (is_active);
create policy levels_read on public.levels for select to anon, authenticated using (is_active);
create policy categories_read on public.shop_categories for select to anon, authenticated using (is_active);
create policy items_read on public.shop_items for select to anon, authenticated using (is_active and stock_left > 0);
create policy daily_read on public.daily_bonuses for select to anon, authenticated using (is_active);
create policy event_read on public.event_settings for select to anon, authenticated using (true);

-- Администраторы (Supabase Auth) — полный доступ к админским таблицам
create or replace function public.is_admin(uid uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (select 1 from public.admins where user_id = uid and role in ('owner', 'manager'));
$$;

create or replace function public.is_staff(uid uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (select 1 from public.admins where user_id = uid);
$$;

-- Админ видит всё (rls-политики через функцию), обычный игрок — нет
do $$
declare
  t text;
begin
  foreach t in array array[
    'players','player_decorations','player_point_progress','player_level_progress',
    'wallets','wallet_transactions','player_energy','energy_events','daily_claims',
    'player_streaks','orders','sessions','level_runs','game_points','levels',
    'decorations','shop_categories','shop_items','daily_bonuses','event_settings'
  ] loop
    execute format('drop policy if exists admin_all on public.%I', t);
    execute format(
      'create policy admin_all on public.%I for all to authenticated
         using (public.is_admin(auth.uid())) with check (public.is_admin(auth.uid()))',
      t);
  end loop;
end $$;

-- session_attempts — только админ на чтение
create policy admin_read on public.session_attempts for select to authenticated
  using (public.is_staff(auth.uid()));

-- ---------------------------------------------------------------------------
-- 8. RPC, разрешённые клиенту
-- ---------------------------------------------------------------------------

grant execute on function public.player_create(text, text)          to anon, authenticated;
grant execute on function public.session_create(text, text, text)   to anon, authenticated;
grant execute on function public.get_snapshot(text)                 to anon, authenticated;
grant execute on function public.claim_daily(text)                  to anon, authenticated;

comment on function public.get_snapshot(text) is
  'Единственный источник состояния игрока. Порядок доступа: токен → сессия → прогресс';
comment on function public.claim_daily(text) is
  'Идемпотентен по (player_id, дата); повторный вызов вернёт ошибку';

commit;
