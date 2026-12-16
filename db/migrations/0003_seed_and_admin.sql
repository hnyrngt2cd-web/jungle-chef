-- Jungle Chef: Christmas Rescue — сиды демо-контента и админ-панель: служебные функции
-- Выполнить после 0002_auth_rls.sql. Идемпотентен: on conflict do nothing / update.

begin;

-- ---------------------------------------------------------------------------
-- 1. Настройки события (одна строка)
-- ---------------------------------------------------------------------------

insert into public.event_settings (id) values (1) on conflict (id) do nothing;

update public.event_settings
set title = coalesce(nullif(title, ''), 'Jungle Chef: Christmas Rescue'),
    energy_max = 5,
    energy_refill_seconds = 900,
    daily_reset_hour = 4
where id = 1;

-- ---------------------------------------------------------------------------
-- 2. Награды ежедневной серии
-- ---------------------------------------------------------------------------

insert into public.daily_bonuses (day_number, reward_coins, label) values
  (1, 10, 'Первый день'),
  (2, 15, 'Второй день'),
  (3, 20, 'Третий день'),
  (4, 25, 'Четвёртый день'),
  (5, 30, 'Пятый день'),
  (6, 40, 'Шестой день'),
  (7, 60, 'Полная серия')
on conflict (day_number) do nothing;

-- ---------------------------------------------------------------------------
-- 3. Точки карты (пять мини-игр)
-- ---------------------------------------------------------------------------

insert into public.game_points (code, engine, title, description, position, energy_cost,
                                unlock_after_point, unlock_after_levels)
values
  ('match3', 'match3', 'Три в ряд', 'Собирай ряды украшений', 1, 1, null, 0),
  ('memory', 'memory', 'Игра на память', 'Находи пары карточек', 2, 1, null, 0),
  ('catch', 'catch', 'Поймай подарки', 'Лови подарки вместе с гориллой', 3, 1, null, 0),
  ('hidden', 'hidden', 'Поиск украшений', 'Найди спрятанное в комнате', 4, 1, 'catch', 5),
  ('kitchen', 'kitchen', 'Новогодняя кухня', 'Собери заказ Jungle Chef', 5, 1, 'hidden', 5)
on conflict (code) do update
  set title = excluded.title,
      description = excluded.description,
      position = excluded.position,
      energy_cost = excluded.energy_cost,
      unlock_after_point = excluded.unlock_after_point,
      unlock_after_levels = excluded.unlock_after_levels;

-- ---------------------------------------------------------------------------
-- 4. Украшения комнаты (слоты соответствуют demoCatalog.ts)
-- ---------------------------------------------------------------------------

insert into public.decorations (code, title, description, asset_id, accent, slot, sort_order)
values
  ('garland_wall', 'Гирлянда на стене', 'Хвойная гирлянда с бантами', 'deco.garland_wall', '#2f8a52',
   '{"x":0.04,"y":0.03,"w":0.92,"aspect":7.6667,"zIndex":2}', 1),
  ('wreath_window', 'Венок на окне', 'Рождественский венок', 'deco.wreath_window', '#4fb374',
   '{"x":0.107,"y":0.13,"w":0.17,"aspect":1,"zIndex":3}', 2),
  ('fireplace_fire', 'Огонь в камине', 'Тёплый огонь в очаге', 'deco.fireplace_fire', '#f57c2a',
   '{"x":0.742,"y":0.475,"w":0.142,"aspect":0.7083,"zIndex":3}', 3),
  ('stocking_fireplace', 'Носок у камина', 'Новогодний носок для подарков', 'deco.stocking_fireplace', '#d1323f',
   '{"x":0.72,"y":0.262,"w":0.1,"aspect":0.6,"zIndex":4}', 4),
  ('candles_table', 'Свечи на столике', 'Три свечи с хвоей', 'deco.candles_table', '#f4f7f2',
   '{"x":0.1,"y":0.7125,"w":0.117,"aspect":1,"zIndex":4}', 5),
  ('tree_lights', 'Огни на ёлке', 'Разноцветная гирлянда', 'deco.tree_lights', '#5fb3ff',
   '{"x":0.25,"y":0.499,"w":0.34,"aspect":0.6667,"zIndex":11}', 6),
  ('tree_balls_red', 'Красные шары', 'Шесть красных шаров', 'deco.tree_balls_red', '#d1323f',
   '{"x":0.25,"y":0.499,"w":0.34,"aspect":0.6667,"zIndex":12}', 7),
  ('tree_balls_gold', 'Золотые шары', 'Девять золотых шаров', 'deco.tree_balls_gold', '#f5b83d',
   '{"x":0.25,"y":0.499,"w":0.34,"aspect":0.6667,"zIndex":12}', 8),
  ('tree_star', 'Звезда на ёлке', 'Звезда на верхушке', 'deco.tree_star', '#f5b83d',
   '{"x":0.25,"y":0.499,"w":0.34,"aspect":0.6667,"zIndex":13}', 9),
  ('gifts_under_tree', 'Подарки под ёлкой', 'Четыре коробки с бантами', 'deco.gifts_under_tree', '#f5b83d',
   '{"x":0.15,"y":0.78,"w":0.5,"aspect":3,"zIndex":14}', 10)
on conflict (code) do update
  set title = excluded.title,
      description = excluded.description,
      asset_id = excluded.asset_id,
      accent = excluded.accent,
      slot = excluded.slot,
      sort_order = excluded.sort_order;

-- ---------------------------------------------------------------------------
-- 5. Уровни: 8 на точку, награды-украшения на 2, 4, 6, 8 уровне
-- ---------------------------------------------------------------------------

do $$
declare
  v_point record;
  v_n int;
  v_deco text;
  v_level uuid;
  v_prev text;
  v_rewards text[];
begin
  for v_point in
    select g.id, g.code, g.title,
           array_agg(d.code order by d.sort_order) as deco_codes
    from public.game_points g
    cross join public.decorations d
    group by g.id, g.code, g.title
    order by g.position
  loop
    v_n := 0;
    while v_n < 8 loop
      v_n := v_n + 1;

      -- Украшение выдаётся на 2/4/6/8 уровне своей точки
      v_deco := case when v_n in (2, 4, 6, 8) then v_point.deco_codes[(v_n / 2)::int] else null end;

      insert into public.levels (point_id, number, title, config, target_score, move_limit,
                                 time_limit_sec, reward_coins, reward_decoration_id)
      values (
        v_point.id, v_n, 'Уровень ' || v_n,
        jsonb_build_object('point', v_point.code, 'level', v_n, 'seedBase', v_n * 977),
        300 + v_n * 120,
        case when v_point.code = 'match3' then 20 + v_n else null end,
        case when v_point.code in ('catch', 'hidden') then 60 else null end,
        5 + v_n,
        (select id from public.decorations where code = v_deco)
      )
      on conflict (point_id, number) do update
        set title = excluded.title,
            config = excluded.config,
            target_score = excluded.target_score,
            move_limit = excluded.move_limit,
            time_limit_sec = excluded.time_limit_sec,
            reward_coins = excluded.reward_coins,
            reward_decoration_id = excluded.reward_decoration_id;
    end loop;
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- 6. Магазин
-- ---------------------------------------------------------------------------

insert into public.shop_categories (id, title, sort_order) values
  ('food', 'Еда', 1),
  ('drinks', 'Напитки', 2),
  ('combo', 'Комбо', 3),
  ('merch', 'Мерч', 4),
  ('special', 'Подарки', 5)
on conflict (id) do update set title = excluded.title, sort_order = excluded.sort_order;

insert into public.shop_items (code, category_id, title, description, terms, price_coins,
                                stock_left, asset_id, sort_order)
values
  ('demo-shawarma', 'food', 'Праздничная шаурма', 'Демо-позиция. Реальный ассортимент появится после расчёта экономики.',
   'Получить в заведении по коду заказа.', 120, 24, 'shop.shawarma', 1),
  ('demo-drink', 'drinks', 'Новогодний напиток', 'Демо-позиция для проверки карточки товара.',
   'Получить в заведении по коду заказа.', 80, 40, 'shop.drink', 2),
  ('demo-chocolate', 'drinks', 'Горячий шоколад', 'Демо-позиция с малым остатком.',
   'Получить в заведении по коду заказа.', 90, 3, 'shop.drink', 3),
  ('demo-combo', 'combo', 'Комбо «Горилла»', 'Демо-комбо: основное блюдо и напиток.',
   'Получить в заведении по коду заказа.', 200, 12, 'shop.combo', 4),
  ('demo-mug', 'merch', 'Фирменная кружка', 'Демо-позиция мерча.',
   'Выдаётся в заведении, пока есть в наличии.', 350, 8, 'shop.mug', 5),
  ('demo-gift', 'special', 'Подарочный набор', 'Демо-позиция главного приза.',
   'Количество ограничено. Выдача в заведении.', 600, 2, 'shop.gift', 6)
on conflict (code) do update
  set category_id = excluded.category_id,
      title = excluded.title,
      description = excluded.description,
      terms = excluded.terms,
      price_coins = excluded.price_coins,
      asset_id = excluded.asset_id,
      sort_order = excluded.sort_order;

-- ---------------------------------------------------------------------------
-- 7. Служебные вызовы админ-панели (защищены is_admin)
-- ---------------------------------------------------------------------------

create or replace function public.admin_issue_order(p_admin uuid, p_order uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_order public.orders;
begin
  if not public.is_staff(p_admin) then
    raise exception 'ДОСТУП: нужны права персонала' using errcode = '42501';
  end if;

  select * into v_order from public.orders where id = p_order for update;
  if v_order.id is null then
    raise exception 'ЗАКАЗ: не найден' using errcode = 'P0002';
  end if;
  if v_order.status <> 'new' then
    raise exception 'ЗАКАЗ: статус уже "%"' using errcode = 'P0001', detail = v_order.status;
  end if;

  update public.orders
  set status = 'issued', issued_at = now()
  where id = p_order
  returning * into v_order;

  return to_jsonb(v_order);
end;
$$;

create or replace function public.admin_cancel_order(p_admin uuid, p_order uuid, p_reason text default null)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_order public.orders;
begin
  if not public.is_staff(p_admin) then
    raise exception 'ДОСТУП: нужны права персонала' using errcode = '42501';
  end if;

  select * into v_order from public.orders where id = p_order for update;
  if v_order.id is null then
    raise exception 'ЗАКАЗ: не найден' using errcode = 'P0002';
  end if;
  if v_order.status = 'cancelled' then
    return to_jsonb(v_order);
  end if;
  if v_order.status = 'issued' then
    raise exception 'ЗАКАЗ: уже выдан, отменить нельзя' using errcode = 'P0001';
  end if;

  -- Возврат монет и остатка на склад
  perform public.credit_coins(v_order.player_id, v_order.price_coins, 'order_refund', v_order.id);
  update public.shop_items set stock_left = stock_left + 1, updated_at = now() where id = v_order.item_id;

  update public.orders
  set status = 'cancelled', cancelled_at = now(), cancel_reason = p_reason
  where id = p_order
  returning * into v_order;

  return to_jsonb(v_order);
end;
$$;

create or replace function public.admin_rotate_code(p_admin uuid, p_player uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_code text;
  v_n int := 0;
begin
  if not public.is_staff(p_admin) then
    raise exception 'ДОСТУП: нужны права персонала' using errcode = '42501';
  end if;

  loop
    v_n := v_n + 1;
    v_code := public.generate_access_code();
    begin
      update public.players
      set access_code_hash = public.hash_access_code(v_code),
          access_code_hint = substr(v_code, 1, 4),
          code_rotated_at = now(),
          updated_at = now()
      where id = p_player;
      exit;
    exception when unique_violation then
      if v_n >= 10 then
        raise exception 'ВНУТРЕННЯЯ: не удалось сгенерировать код' using errcode = 'P0001';
      end if;
    end;
  end loop;

  -- Все старые сессии отзываются: ротация кода = выход со всех устройств
  update public.sessions set revoked_at = now() where player_id = p_player and revoked_at is null;

  return jsonb_build_object('code', v_code);
end;
$$;

create or replace function public.admin_set_block(p_admin uuid, p_player uuid, p_blocked boolean, p_reason text default null)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if not public.is_admin(p_admin) then
    raise exception 'ДОСТУП: нужны права администратора' using errcode = '42501';
  end if;

  update public.players
  set is_blocked = p_blocked, block_reason = case when p_blocked then p_reason else null end
  where id = p_player;

  if p_blocked then
    update public.sessions set revoked_at = now() where player_id = p_player and revoked_at is null;
  end if;
end;
$$;

create or replace function public.admin_credit(p_admin uuid, p_player uuid, p_amount bigint, p_reason text)
returns bigint
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if not public.is_admin(p_admin) then
    raise exception 'ДОСТУП: нужны права администратора' using errcode = '42501';
  end if;
  if p_reason is null or length(trim(p_reason)) = 0 then
    raise exception 'ВАЛЮТА: нужна причина начисления' using errcode = '22023';
  end if;

  return public.credit_coins(p_player, p_amount, 'admin_grant:' || p_reason, null);
end;
$$;

-- ---------------------------------------------------------------------------
-- 8. Привязка первого администратора
-- ---------------------------------------------------------------------------
-- Порядок: создайте пользователя в Supabase Auth (Authentication → Users),
-- затем выполните:
--   insert into public.admins (user_id, role, display_name)
--   select id, 'owner', 'Гость' from auth.users where email = 'you@example.com';
-- Ниже — служебная функция, чтобы не искать uuid вручную (вызов только из SQL Editor).

create or replace function public.make_admin(p_email text, p_role text default 'owner')
returns uuid
language plpgsql
security definer
set search_path = public, auth, pg_temp
as $$
declare
  v_id uuid;
begin
  select id into v_id from auth.users where email = p_email;
  if v_id is null then
    raise exception 'АДМИН: пользователь с почтой % не найден в auth.users', p_email using errcode = 'P0002';
  end if;

  insert into public.admins (user_id, role, display_name)
  values (v_id, p_role, split_part(p_email, '@', 1))
  on conflict (user_id) do update set role = excluded.role;

  return v_id;
end;
$$;

-- Вызов make_admin только из SQL Editor (роль postgres), клиентам запрещён
revoke all on function public.make_admin(text, text) from anon, authenticated, public;

grant execute on function public.admin_issue_order(uuid, uuid)          to authenticated;
grant execute on function public.admin_cancel_order(uuid, uuid, text)   to authenticated;
grant execute on function public.admin_rotate_code(uuid, uuid)          to authenticated;
grant execute on function public.admin_set_block(uuid, uuid, boolean, text) to authenticated;
grant execute on function public.admin_credit(uuid, uuid, bigint, text) to authenticated;

commit;
