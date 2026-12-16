# Архитектура (текущее состояние: каркас клиента)

## Принципы

- **Phaser не знает про сеть, React не знает правил игры.** Сцена получает данные только через
  `game.registry` (ключ `bridge`) и сообщает о событиях через `GameEventBus` (`ready`, `finish`, `quit`).
- **Клиенту нельзя доверять игровую экономику.** Итог сцены (`clientSummary`) не определяет монеты,
  энергию и награды. Это зона серверной логики следующих этапов.
- **Phaser грузится лениво:** отдельный чанк (~1,2 МБ), подгружается при открытии игры.
- **Код ссылается на ассеты по id** (`shared/assets/manifest.ts`). Плейсхолдер и финал взаимозаменяемы.
- **Позиции комнаты в долях сцены** (`shared/assets/stageLayout.ts`), сцена масштабируется на любом экране.

## Поток запуска игры

`PlayScreen` → `GameHost` (динамический импорт) → `createGame` → сцена из `games/registry.ts`
→ `bus.emit('ready')` → при завершении `bus.emit('finish', { clientSummary })` → оверлей в React.

## Стили

`shared/styles`: `tokens.css` (цвета, отступы, радиусы, безопасные зоны), `base.css`, `layout.css`
(каркас: колонка до 520 px, нижняя навигация, полноэкранная игра), `components.css`, `screens.css`
(экраны комнаты, карты, магазина, профиля, бонуса). `index.css` собирает их и подключает `room.css`.
Минимальная зона касания 48 px, поддержка `safe-area-inset-*`, `100dvh`, `prefers-reduced-motion`.

## Добавление новой игры

1. Добавить id в `GameEngineId` и запись в `GAME_LIST` (`games/registry.ts`).
2. Создать Phaser-сцену в `games/<engine>/` и указать её в `loadScene`.

## Слой данных (этап 2)

`shared/domain/types.ts` описывает данные, которые отдаёт сервер. UI читает их через `useGameState()`
(`GameStateProvider`), который работает только с интерфейсом `GameRepository`. Реализаций две:
демонстрационная (`shared/data/demo`, память страницы) и серверная (`shared/data/supabase`, RPC к Postgres).
Источник выбирается в `createRepository.ts` по `VITE_DATA_SOURCE`.
Клиент не вычисляет монеты, энергию и награды — их выдаёт сервер.

## Комната

Слои: `room.base` (фон), `room.tree_empty`, украшения, `room.gorilla`. Позиция украшения задаётся слотом
(`x, y, w, aspect, zIndex` в долях сцены 3:4). Украшение видно, только если его id есть в `ownedDecorationIds`.
