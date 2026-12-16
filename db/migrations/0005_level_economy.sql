-- Jungle Chef: Christmas Rescue — экономика уровня: запуск и завершение уровня
-- Выполнить после 0004_rpc_client.sql. Идемпотентен (create or replace).

begin;

-- 1. Запуск уровня: проверить сессию, списать энергию, создать level_run, выдать seed
create or replace function public.start_level(
  p_token text,
  p_level_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_player uuid;
  v_level public.levels;
  v_point public.game_points;
  v_energy public.player_energy;
  v_run public.level_runs;
  v_seed bigint;
begin
  v_player := public.session_auth(p_token);

  select * into v_level from public.levels
  where id = p_level_id and is_active
  for update;

  if v_level.id is null then
    raise exception 'УРОВЕНЬ: не найден' using errcode = 'P0002';
  end if;

  select * into v_point from public.game_points
  where id = v_level.point_id and is_active
  for update;

  if v_point.id is null then
    raise exception 'ТОЧКА: не найдена или отключена' using errcode = 'P0002';
  end if;

  perform 1 from public.players where id = v_player for update;
  if v_point.unlock_after_point is not null and not exists (
    select 1 from public.game_points g join public.player_point_progress pp on pp.point_id = g.id
    where g.code = v_point.unlock_after_point and pp.player_id = v_player
      and pp.levels_done >= v_point.unlock_after_levels
  ) then raise exception 'ТОЧКА: ещё не открыта'; end if;
  if (public.next_level(p_token, v_point.code)->>'levelId')::uuid <> p_level_id then
    raise exception 'УРОВЕНЬ: нарушен порядок прохождения';
  end if;
  select * into v_run from public.level_runs where player_id = v_player
    and level_id = p_level_id and status = 'started'
    order by created_at desc limit 1;
  if found then
    v_energy := public.recalc_energy(v_player);
    v_seed := v_run.seed;
  else
    if v_point.energy_cost = 0 then
      v_energy := public.recalc_energy(v_player);
    else
      v_energy := public.spend_energy(v_player, v_point.energy_cost, 'level_start:' || p_level_id::text);
    end if;

  -- Детерминированный seed для уровня (основа для game-core)
  v_seed := (extract(epoch from now()) * 1000)::bigint + (random() * 999999)::bigint;

  insert into public.level_runs (player_id, level_id, seed, status, energy_spent)
  values (v_player, p_level_id, v_seed, 'started', v_point.energy_cost)
  returning * into v_run;
  end if;

  return jsonb_build_object(
    'levelRunId', v_run.id,
    'seed', v_seed,
    'levelId', p_level_id::text,
    'energyCurrent', v_energy.current_value,
    'energyMax', v_energy.max_value,
    'nextPointAt', case when v_energy.next_point_at is null then null
      else (extract(epoch from v_energy.next_point_at) * 1000)::bigint end
  );
end;
$$;

-- 2. Завершение уровня: валидация пробега, начисление монет, украшение, прогресс точки
create or replace function public.complete_level(
  p_token text,
  p_level_run_id uuid,
  p_score int default 0,
  p_actions jsonb default '[]'::jsonb,
  p_completed boolean default false
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_player uuid;
  v_run public.level_runs;
  v_level public.levels;
  v_point public.game_points;
  v_coins_earned bigint := 0;
  v_decoration_granted text := null;
  v_point_completed boolean := false;
  v_point_unlocked text := null;
  v_total_levels int;
  v_levels_done int := 0;
  v_already_completed boolean := false;
begin
  v_player := public.session_auth(p_token);

  perform 1 from public.players where id = v_player for update;
  select * into v_run from public.level_runs
  where id = p_level_run_id and player_id = v_player
  for update;

  if v_run.id is null then
    raise exception 'ПРОХОЖДЕНИЕ: не найдено' using errcode = 'P0002';
  end if;
  if v_run.status <> 'started' then
    raise exception 'ПРОХОЖДЕНИЕ: уже завершено' using errcode = 'P0001';
  end if;

  select * into v_level from public.levels where id = v_run.level_id;
  select * into v_point from public.game_points where id = v_level.point_id;

  if p_score is null or p_score < 0 or jsonb_typeof(p_actions) is distinct from 'array' then
    raise exception 'ПРОХОЖДЕНИЕ: некорректный результат';
  end if;
  p_completed := coalesce(p_completed and v_level.is_active and v_point.is_active
    and p_score >= v_level.target_score
    and (coalesce(v_level.move_limit, 0) <= 0 or jsonb_array_length(p_actions) <= v_level.move_limit)
    and (coalesce(v_level.time_limit_sec, 0) <= 0 or now() <= v_run.created_at + make_interval(secs => v_level.time_limit_sec)), false);

  -- Закрываем пробег
  update public.level_runs
  set status = case when p_completed then 'completed' else 'failed' end,
      score = p_score,
      actions = p_actions,
      finished_at = now()
  where id = p_level_run_id
  returning * into v_run;

  if p_completed then
    -- Награда выдаётся один раз за уровень: повторные прохождения — только статистика
    select exists (select 1 from public.player_level_progress
      where player_id = v_player and level_id = v_level.id and completed_at is not null)
    into v_already_completed;

    if v_already_completed then
      update public.player_level_progress
      set attempts = attempts + 1,
          best_score = greatest(best_score, p_score),
          updated_at = now()
      where player_id = v_player and level_id = v_level.id;
    else
      insert into public.player_level_progress
        (player_id, level_id, attempts, best_score, stars, completed_at)
      values (v_player, v_level.id, 1, p_score,
              case when p_score >= v_level.target_score then 1 else 0 end, now())
      on conflict (player_id, level_id) do update
        set attempts = player_level_progress.attempts + 1,
            best_score = greatest(player_level_progress.best_score, excluded.best_score),
            completed_at = now(),
            updated_at = now();
    end if;

    -- Прогресс точки: +1 пройденный уровень только при первом прохождении уровня
    if not v_already_completed then
      insert into public.player_point_progress
        (player_id, point_id, levels_done, best_streak)
      values (v_player, v_point.id, 1, 1)
      on conflict (player_id, point_id) do update
        set levels_done = player_point_progress.levels_done + 1,
            best_streak = greatest(player_point_progress.best_streak,
                                   player_point_progress.levels_done + 1),
            updated_at = now()
      returning levels_done into v_levels_done;
    end if;

    -- Награды: монеты и украшение комнаты — только на сервере, один раз
    if not v_already_completed then
      if v_level.reward_coins > 0 then
        v_coins_earned := v_level.reward_coins;
        perform public.credit_coins(
          v_player, v_level.reward_coins,
          'level_complete:' || v_level.id::text, v_run.id
        );
      end if;

      if v_level.reward_decoration_id is not null then
        select d.code into v_decoration_granted
        from public.decorations d where d.id = v_level.reward_decoration_id;
        perform public.grant_item(v_player, v_decoration_granted, v_level.id);
      end if;
    end if;

    -- Проверка: в текущей точке пройдены все активные уровни -> открыть следующую точку
    select count(*) into v_total_levels
    from public.levels l where l.point_id = v_point.id and l.is_active;

    select levels_done into v_levels_done from public.player_point_progress
      where player_id = v_player and point_id = v_point.id;
    v_point_completed := coalesce(v_total_levels > 0 and v_levels_done >= v_total_levels, false);
    if not v_already_completed then

      -- Следующая точка открыта, когда её unlock_after_levels набраны на предыдущей
      select g.code into v_point_unlocked
      from public.game_points g
      where g.unlock_after_point = v_point.code and g.is_active
        and greatest(1, g.unlock_after_levels) = v_levels_done
      order by g.position limit 1;
    end if;
  end if;

  return jsonb_build_object(
    'completed', p_completed,
    'coinsEarned', v_coins_earned,
    'decorationGranted', v_decoration_granted,
    'pointCompleted', v_point_completed,
    'pointUnlocked', v_point_unlocked,
    'levelRunId', v_run.id
  );
end;
$$;

-- 3. Следующий непройденный уровень точки. Клиент не выбирает уровень сам:
-- сервер ведёт по линейной цепочке, повтор — самый последний уровень точки.
create or replace function public.next_level(
  p_token text,
  p_point_code text
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_player uuid;
  v_level_id uuid;
  v_level public.levels;
begin
  v_player := public.session_auth(p_token);

  select l.id into v_level_id
  from public.levels l
  join public.game_points p on p.id = l.point_id
  where p.code = p_point_code and l.is_active and p.is_active
    and not exists (
      select 1 from public.player_level_progress plp
      where plp.player_id = v_player and plp.level_id = l.id and plp.completed_at is not null
    )
  order by l.number
  limit 1;

  -- Все уровни точки пройдены: повторное прохождение — последний по счёту
  if v_level_id is null then
    select l.id into v_level_id
    from public.levels l
    join public.game_points p on p.id = l.point_id
    where p.code = p_point_code and l.is_active and p.is_active
    order by l.number desc
    limit 1;
  end if;

  if v_level_id is null then
    raise exception 'УРОВЕНЬ: в точке нет активных уровней' using errcode = 'P0002';
  end if;

  select * into v_level from public.levels where id = v_level_id;

  return jsonb_build_object(
    'levelId', v_level.id::text,
    'number', v_level.number,
    'title', v_level.title,
    'targetScore', v_level.target_score,
    'moveLimit', v_level.move_limit,
    'timeLimitSec', v_level.time_limit_sec,
    'energyCost', (select energy_cost from public.game_points where id = v_level.point_id)
  );
end;
$$;

-- Права для клиента (вызываются из браузера через anon key)
grant execute on function public.start_level(text, uuid) to anon, authenticated;
grant execute on function public.complete_level(text, uuid, int, jsonb, boolean) to anon, authenticated;
grant execute on function public.next_level(text, text) to anon, authenticated;

comment on function public.start_level(text, uuid)
  is 'Запуск уровня: списывает энергию, создаёт пробег, выдаёт seed. Только сервер.';
comment on function public.complete_level(text, uuid, int, jsonb, boolean)
  is 'Завершение уровня: начисляет монеты, украшение, обновляет прогресс точки. Только сервер.';
comment on function public.next_level(text, text)
  is 'Следующий непройденный уровень точки с параметрами уровня. Только сервер.';

commit;
