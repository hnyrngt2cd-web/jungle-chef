-- Jungle Chef: Christmas Rescue — базовая схема ядра данных
-- Выполняется в Supabase SQL Editor (или `supabase db push`) от служебной роли.
-- Принцип: клиент не хранит ни нашего секрета, ни своих прав. Любое изменение
-- экономики (монеты, энергия, награды) возможно только через SECURITY DEFINER
-- функции из 0002/0003 — таблицы закрыты политиками RLS.

begin;

create extension if not exists pgcrypto;

-- Общие триггеры ------------------------------------------------------------

create or replace function public.tg_touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- 1. Игроки ----------------------------------------------------------------

create table if not exists public.players (
  id              uuid primary key default gen_random_uuid(),
  public_id       text not null unique
                  default ('JC-' || upper(substr(encode(gen_random_bytes(4), 'hex'), 1, 7))),
  display_name    text not null default 'Гость',
  -- Ключ входа: только хеш. Сам код в БД никогда не пишется.
  access_code_hash text not null unique,
  -- Первые символы кода — для поиска при ручной поддержке (не позволяет войти)
  access_code_hint text not null,
  code_rotated_at timestamptz not null default now(),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  last_seen_at    timestamptz not null default now(),
  -- Мягкая блокировка: проверяется в session_create
  is_blocked      boolean not null default false,
  block_reason    text
);

comment on table public.players is 'Игрок. Вход — только по коду, в БД лежит bcrypt-хеш кода';
comment on column public.players.access_code_hash is 'crypt(code, gen_salt(''bf'', 10)). Клиенту недоступно';
comment on column public.players.access_code_hint is 'Например JCXK-… — первые 5 символов, для поддержки';

create index if not exists players_created_idx on public.players (created_at);

create trigger players_touch before update on public.players
  for each row execute function public.tg_touch_updated_at();

-- 2. Игровые точки (пять мини-игр на карте) ---------------------------------

create table if not exists public.game_points (
  id           uuid primary key default gen_random_uuid(),
  code         text not null unique,          -- match3, memory, catch, hidden, kitchen
  engine       text not null,                 -- реализация в клиенте/ядре
  title        text not null,
  description  text not null default '',
  position     int  not null,                 -- порядок на карте
  energy_cost  int  not null default 1 check (energy_cost >= 0),
  -- Условие открытия: код точки, которую нужно пройти, и число уровней в ней
  unlock_after_point text references public.game_points (code) on delete set null,
  unlock_after_levels int not null default 0 check (unlock_after_levels >= 0),
  is_active    boolean not null default true,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

comment on table public.game_points is 'Точки на карте: пять мини-игр. Цены и условия открытия — данные, не код';

create trigger game_points_touch before update on public.game_points
  for each row execute function public.tg_touch_updated_at();

-- 3. Уровни ----------------------------------------------------------------

create table if not exists public.levels (
  id              uuid primary key default gen_random_uuid(),
  point_id        uuid not null references public.game_points (id) on delete cascade,
  number          int  not null check (number > 0),
  title           text not null default '',
  -- Параметры уровня для ядра игры (время, цели, размер поля, seed и т.п.)
  config          jsonb not null default '{}'::jsonb,
  target_score    int not null default 0 check (target_score >= 0),
  move_limit      int check (move_limit is null or move_limit > 0),
  time_limit_sec  int check (time_limit_sec is null or time_limit_sec > 0),
  reward_coins    int not null default 0 check (reward_coins >= 0),
  reward_decoration_id uuid,               -- заполняется ниже (FK из decorations)
  -- Смещение + требуемый уровень бота для серверной валидации ядра
  is_active       boolean not null default true,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  unique (point_id, number)
);

comment on table public.levels is 'Уровни точки. reward_decoration_id — украшение комнаты за прохождение';

create trigger levels_touch before update on public.levels
  for each row execute function public.tg_touch_updated_at();

create index if not exists levels_point_idx on public.levels (point_id, number);

-- 4. Украшения комнаты -----------------------------------------------------

create table if not exists public.decorations (
  id          uuid primary key default gen_random_uuid(),
  code        text not null unique,          -- garland_wall, tree_star, ...
  title       text not null,
  description text not null default '',
  asset_id    text not null,                 -- id в manifest.ts
  accent      text not null default '#4fb374',
  slot        jsonb not null,                -- {x,y,w,aspect,zIndex}
  sort_order  int not null default 0,
  is_active   boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

comment on table public.decorations is 'Модульные украшения комнаты (слоты по коду)';

create trigger decorations_touch before update on public.decorations
  for each row execute function public.tg_touch_updated_at();

alter table public.levels
  drop constraint if exists levels_reward_decoration_fk;
alter table public.levels
  add constraint levels_reward_decoration_fk
  foreign key (reward_decoration_id) references public.decorations (id) on delete set null;

-- 5. Полученные украшения (прогресс комнаты) -------------------------------

create table if not exists public.player_decorations (
  player_id     uuid not null references public.players (id) on delete cascade,
  decoration_id uuid not null references public.decorations (id) on delete cascade,
  level_id      uuid references public.levels (id) on delete set null,
  obtained_at   timestamptz not null default now(),
  primary key (player_id, decoration_id)
);

comment on table public.player_decorations is 'Выданные украшения. Пополняется только grant_item()/complete_level()';

-- 6. Прогресс по точкам и уровням -----------------------------------------

create table if not exists public.player_point_progress (
  player_id     uuid not null references public.players (id) on delete cascade,
  point_id      uuid not null references public.game_points (id) on delete cascade,
  levels_done   int not null default 0 check (levels_done >= 0),
  best_streak   int not null default 0 check (best_streak >= 0),
  updated_at    timestamptz not null default now(),
  primary key (player_id, point_id)
);

comment on table public.player_point_progress is 'Сколько уровней точки пройдено. Пересчитывается сервером';

create table if not exists public.player_level_progress (
  player_id     uuid not null references public.players (id) on delete cascade,
  level_id      uuid not null references public.levels (id) on delete cascade,
  attempts      int not null default 0 check (attempts >= 0),
  best_score    int not null default 0 check (best_score >= 0),
  stars         int not null default 0 check (stars between 0 and 3),
  completed_at  timestamptz,
  updated_at    timestamptz not null default now(),
  primary key (player_id, level_id)
);

comment on table public.player_level_progress is 'История прохождения уровня: попытки, лучший счёт, звёзды';

create index if not exists player_level_progress_completed_idx
  on public.player_level_progress (player_id, completed_at desc);

-- 7. Баланс и транзакции игровой валюты -----------------------------------

create table if not exists public.wallets (
  player_id  uuid primary key references public.players (id) on delete cascade,
  coins      bigint not null default 0 check (coins >= 0),
  gems       bigint not null default 0 check (gems >= 0),
  updated_at timestamptz not null default now()
);

comment on table public.wallets is 'Баланс. Изменяется только credit_coins()/spend_coins() с записью в ledger';

create table if not exists public.wallet_transactions (
  id          bigserial primary key,
  player_id   uuid not null references public.players (id) on delete cascade,
  currency    text not null default 'coins' check (currency in ('coins', 'gems')),
  -- + начисление, − списание
  amount      bigint not null check (amount <> 0),
  balance_after bigint not null check (balance_after >= 0),
  reason      text not null,
  ref_id      uuid,
  created_at  timestamptz not null default now()
);

comment on table public.wallet_transactions is 'Однородный журнал всех движений валюты (ledger). Только append';

create index if not exists wallet_transactions_player_idx
  on public.wallet_transactions (player_id, created_at desc);
-- Защита от двойного начисления за один и тот же источник (уровень, бонус, заказ)
create unique index if not exists wallet_transactions_unique_reason_ref
  on public.wallet_transactions (player_id, reason, ref_id)
  where ref_id is not null;

-- 8. Энергия ---------------------------------------------------------------

create table if not exists public.player_energy (
  player_id     uuid primary key references public.players (id) on delete cascade,
  current_value int  not null default 5 check (current_value >= 0),
  max_value     int  not null default 5 check (max_value > 0),
  -- Когда появится следующая единица (null — запас полон)
  next_point_at timestamptz,
  updated_at    timestamptz not null default now()
);

comment on table public.player_energy is 'Энергия. Восстановление считает recalc_energy() по времени, а не клиент';

create table if not exists public.energy_events (
  id         bigserial primary key,
  player_id  uuid not null references public.players (id) on delete cascade,
  delta      int  not null check (delta <> 0),
  reason     text not null,
  ref_id     uuid,
  created_at timestamptz not null default now()
);

comment on table public.energy_events is 'История расходов и восстановления энергии';

create index if not exists energy_events_player_idx on public.energy_events (player_id, created_at desc);

-- 9. Ежедневные бонусы -----------------------------------------------------

create table if not exists public.daily_bonuses (
  id           uuid primary key default gen_random_uuid(),
  day_number   int not null unique check (day_number > 0),
  reward_coins int not null check (reward_coins >= 0),
  label        text not null default '',
  is_active    boolean not null default true
);

comment on table public.daily_bonuses is 'Таблица наград серии дней (10/15/20/…/60)';

create table if not exists public.daily_claims (
  player_id   uuid not null references public.players (id) on delete cascade,
  claim_date  date not null,
  day_number  int  not null,
  reward_coins int not null check (reward_coins >= 0),
  claimed_at  timestamptz not null default now(),
  primary key (player_id, claim_date)
);

comment on table public.daily_claims is 'Один бонус в календарный день на игрока (PK). День серии считает сервер';

create table if not exists public.player_streaks (
  player_id    uuid primary key references public.players (id) on delete cascade,
  day_number   int not null default 0,
  last_claim_date date,
  updated_at   timestamptz not null default now()
);

comment on table public.player_streaks is 'Серия ежедневных входов. Сбрасывается при пропуске дня';

-- 10. Магазин --------------------------------------------------------------

create table if not exists public.shop_categories (
  id         text primary key,               -- food, drinks, combo, merch, special
  title      text not null,
  sort_order int not null default 0,
  is_active  boolean not null default true
);

create table if not exists public.shop_items (
  id          uuid primary key default gen_random_uuid(),
  code        text not null unique,
  category_id text not null references public.shop_categories (id) on delete restrict,
  title       text not null,
  description text not null default '',
  terms       text not null default '',
  price_coins int not null check (price_coins > 0),
  stock_left  int not null default 0 check (stock_left >= 0),
  asset_id    text not null default 'shop.gift',
  sort_order  int not null default 0,
  is_active   boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

comment on table public.shop_items is 'Товары магазина. price_coins — цена в монетах, stock_left — остаток на складе';

create trigger shop_items_touch before update on public.shop_items
  for each row execute function public.tg_touch_updated_at();

-- 11. Заказы ---------------------------------------------------------------

create table if not exists public.orders (
  id             uuid primary key default gen_random_uuid(),
  player_id      uuid not null references public.players (id) on delete cascade,
  item_id        uuid not null references public.shop_items (id) on delete restrict,
  -- Код получения в заведении (уникальный, показывается игроку)
  claim_code     text not null unique,
  price_coins    int  not null check (price_coins > 0),
  status         text not null default 'new'
                 check (status in ('new', 'issued', 'cancelled')),
  snapshot       jsonb not null default '{}'::jsonb,  -- title/description на момент покупки
  issued_at      timestamptz,
  cancelled_at   timestamptz,
  cancel_reason  text,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

comment on table public.orders is 'Заказ товара за монеты. Статус меняет только персонал/админ';

create trigger orders_touch before update on public.orders
  for each row execute function public.tg_touch_updated_at();

create index if not exists orders_player_idx on public.orders (player_id, created_at desc);
create index if not exists orders_status_idx on public.orders (status, created_at desc);

-- 12. Игровые сессии -------------------------------------------------------

create table if not exists public.sessions (
  id           uuid primary key default gen_random_uuid(),
  player_id    uuid not null references public.players (id) on delete cascade,
  -- На клиенте лежит token (32 байта hex); в БД — его SHA-256
  token_hash   text not null unique,
  user_agent   text,
  ip_hash      text,
  created_at   timestamptz not null default now(),
  last_used_at timestamptz not null default now(),
  expires_at   timestamptz not null,
  revoked_at   timestamptz
);

comment on table public.sessions is 'Сессии входа. Хранится только хеш токена; срок 30 дней с продлением';

create index if not exists sessions_player_idx on public.sessions (player_id, created_at desc);
create index if not exists sessions_active_idx on public.sessions (player_id)
  where revoked_at is null;

create table if not exists public.session_attempts (
  id         bigserial primary key,
  ip_hash    text,
  code_hint  text,
  ok         boolean not null,
  created_at timestamptz not null default now()
);

comment on table public.session_attempts is 'Журнал попыток входа; basis для rate_limit()';

create index if not exists session_attempts_lookup_idx
  on public.session_attempts (ip_hash, created_at desc);

-- 13. Прохождения уровней (журнал игровых сессий раунда) -------------------

create table if not exists public.level_runs (
  id           uuid primary key default gen_random_uuid(),
  player_id    uuid not null references public.players (id) on delete cascade,
  level_id     uuid not null references public.levels (id) on delete cascade,
  -- Опорный seed, выданный сервером при старте раунда (ядро детерминировано)
  seed         bigint not null,
  status       text not null default 'started'
               check (status in ('started', 'completed', 'failed', 'abandoned')),
  actions      jsonb not null default '[]'::jsonb,
  score        int not null default 0 check (score >= 0),
  energy_spent int not null default 0 check (energy_spent >= 0),
  reward_coins int not null default 0 check (reward_coins >= 0),
  started_at   timestamptz not null default now(),
  finished_at  timestamptz,
  created_at   timestamptz not null default now()
);

comment on table public.level_runs is 'История прохождения: seed, действия, результат. Антифрод-журнал';

create index if not exists level_runs_player_idx on public.level_runs (player_id, created_at desc);
create index if not exists level_runs_level_idx on public.level_runs (level_id, status);

-- 14. Администраторы -------------------------------------------------------

create table if not exists public.admins (
  -- Ссылка на Supabase Auth (auth.users). Админ входит по почте, не по коду
  user_id     uuid primary key references auth.users (id) on delete cascade,
  role        text not null default 'staff' check (role in ('owner', 'manager', 'staff')),
  display_name text not null default '',
  created_at  timestamptz not null default now()
);

comment on table public.admins is 'Админы и персонал. Проверяются is_admin()/is_staff()';

-- 15. Настройки события ----------------------------------------------------

create table if not exists public.event_settings (
  id            int primary key default 1 check (id = 1),
  title         text not null default 'Jungle Chef: Christmas Rescue',
  starts_at     timestamptz not null default now(),
  ends_at       timestamptz not null default now() + interval '60 days',
  timezone      text not null default 'Europe/Moscow',
  energy_max    int not null default 5 check (energy_max > 0),
  energy_refill_seconds int not null default 900 check (energy_refill_seconds > 0),
  daily_reset_hour int not null default 4 check (daily_reset_hour between 0 and 23),
  is_open       boolean not null default true,
  updated_at    timestamptz not null default now()
);

comment on table public.event_settings is 'Одна строка настроек события: сроки, энергия, сброс дня';

create trigger event_settings_touch before update on public.event_settings
  for each row execute function public.tg_touch_updated_at();

commit;
