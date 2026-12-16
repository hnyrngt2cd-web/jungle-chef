# PROGRESS

## Этап 2. Визуальная основа — завершён

Нумерация по вашей постановке. Игровые механики, БД, авторизация и серверная логика не реализованы.

### Что реализовано

1. **Главный экран с комнатой.** Модульная сцена (3:4) из слоёв: фон комнаты, ёлка, украшения, горилла.
2. **Горилла-маскот** в образе шефа Jungle Chef (поварской колпак, фартук). Дышит, подпрыгивает по тапу.
3. **Пустая комната и пустая ёлка** — начальное состояние. Украшения не рисуются, пока их нет у игрока.
4. **Карта: пять отдельных точек** с состояниями «Заблокирована / Доступна / Пройдена / Активна», тропа, шторка с описанием, прогрессом уровней и причиной блокировки.
5. **Профиль:** игрок, статистика, коллекция украшений, заказы, настройки (звук и музыка, только в памяти страницы), код доступа (заглушка).
6. **Магазин:** категории, карточки, остатки, «не хватает N монет», шторка товара. Кнопка обмена отключена до серверной части.
7. **Верхняя панель:** монеты, энергия (банан = единица, таймер до следующей), кнопка бонуса с красной точкой.
8. **Ежедневный бонус:** 7 дней серии, суммы по ТЗ (10/15/20/25/30/40/60), состояния «получен / сегодня / впереди», анимация получения.
9. **Навигация:** нижняя панель из четырёх разделов, бонус открывается из панели и баннера, игра открывается с карты.

### Модульность комнаты (главное требование)

- Каждое украшение: отдельный SVG-файл (`public/assets/room/deco/`) и запись `DecorationDef` со слотом (`x, y, w, aspect, zIndex` в долях сцены).
- Рисуется только если id есть в `ownedDecorationIds`. Новое украшение = новый файл + запись в каталоге, **без правок кода комнаты**.
- Анимация появления (прыжок и свечение) для только что полученных.
- Десять украшений: гирлянда, венок, огонь в камине, носок, свечи, огни на ёлке, красные и золотые шары, звезда, подарки.

### Отделение демо-данных от серверной логики

- `shared/domain/types.ts`: контракт данных (будущий API).
- `shared/data/repository.ts`: интерфейс `GameRepository`. UI знает только его.
- `shared/data/demo/`: ВСЯ демо-реализация (каталог и состояние в памяти). Удаляется при подключении API.
- `shared/data/createRepository.ts`: единственное место выбора источника (`VITE_DATA_SOURCE=demo`).
- В UI нет расчётов монет, энергии и наград. Исключения, только для отображения: таймер «+1 через мм:сс» и разница «не хватает N».
- Демо-панель на экране комнаты (`VITE_DEBUG`, по умолчанию только в dev) имитирует выдачу наград сервером.

### Графика

Все ассеты временные, векторные (SVG), в едином стиле (контур, палитра проекта), без эмодзи. 19 файлов, 120 КБ.
Описаны в `shared/assets/manifest.ts` (статус `placeholder`). Для замены на финальную графику: положить файл
по тому же пути или изменить `path` в манифесте, сохранив пропорции. Код не меняется.
Тестовая сцена Phaser тоже использует SVG гориллы вместо эмодзи.

### Проверено (реальный Chromium, скриншоты)

- Размеры экрана 320×640, 360×740, 390×844 и 1280×800: все 9 состояний экранов, без горизонтальной прокрутки, без ошибок в консоли.
- Сценарий: бонус, комната (пустая, с анимацией, полная), карта, шторка активной и закрытой точки, магазин, шторка товара, профиль, запуск Phaser и возврат.
- `npm run typecheck`, `npm run build`: успешно. `npm audit`: 0 уязвимостей.
- Найдены и исправлены в ходе проверки: ошибка эффекта сброса прокрутки (падение приложения), злое выражение гориллы, перенос подписей на карте, сдвиг дисков относительно тропы, эмодзи в сцене Phaser, переносы текста в кнопках.

### НЕ проверено

- Реальные устройства (iOS Safari, Android Chrome), касания, жесты, вырез и жестовая полоса (safe-area заложены, но не видны в эмуляции).
- Другие браузеры кроме Chromium (Safari, Firefox): возможны отличия у `container query units (cqw)`, `aspect-ratio`, `100dvh` на старых версиях.
- Читаемость при крупном системном шрифте.
- Доступность проверялась только базово (роли, подписи, фокус), без скринридера.

### Настройки

`.env.example` дополнен `VITE_DATA_SOURCE=demo`. `VITE_DEBUG` по умолчанию включён только в режиме dev (в `npm run build` демо-панель скрыта).

### Известные ограничения

- Состояние демо живёт в памяти: обновление страницы сбрасывает монеты, бонус и украшения.
- Бонус автоматически открывается один раз за загрузку страницы. Определять «новый день» будет сервер.
- Таймер энергии демонстрационный и остановится на 00:00 (восстановит сервер).
- Иллюстрации временные: после финального арта пересмотреть положение слотов украшений.
- Тексты, названия и цены товаров демонстрационные.
- Коллекция в профиле показывает цветные метки без миниатюр украшений (будущее улучшение с финальной графикой).
- Анимации заглушки (CSS), финальные эффекты получения награды потребуют доработки.

### Следующий этап (рекомендация)

PostgreSQL: схема, миграции, RLS, журнал транзакций, конфигурационный seed. Параллельно: инфраструктурный спайк (РФ) и трек экономики.

### Список созданных файлов этапа 2

```
.editorconfig
.env.example
.gitignore
.nvmrc
.prettierrc
PROGRESS.md
README.md
apps/api/.gitkeep
apps/web/index.html
apps/web/package.json
apps/web/public/assets/README.md
apps/web/public/assets/map/map_bg.svg
apps/web/public/assets/room/base/room_empty.svg
apps/web/public/assets/room/base/tree_empty.svg
apps/web/public/assets/room/char/gorilla.svg
apps/web/public/assets/room/deco/candles_table.svg
apps/web/public/assets/room/deco/fireplace_fire.svg
apps/web/public/assets/room/deco/garland_wall.svg
apps/web/public/assets/room/deco/gifts_under_tree.svg
apps/web/public/assets/room/deco/stocking_fireplace.svg
apps/web/public/assets/room/deco/tree_balls_gold.svg
apps/web/public/assets/room/deco/tree_balls_red.svg
apps/web/public/assets/room/deco/tree_lights.svg
apps/web/public/assets/room/deco/tree_star.svg
apps/web/public/assets/room/deco/wreath_window.svg
apps/web/public/assets/shop/combo.svg
apps/web/public/assets/shop/drink.svg
apps/web/public/assets/shop/gift.svg
apps/web/public/assets/shop/mug.svg
apps/web/public/assets/shop/shawarma.svg
apps/web/public/favicon.svg
apps/web/src/app/App.tsx
apps/web/src/app/AppShell.tsx
apps/web/src/app/NotFound.tsx
apps/web/src/features/daily/DailyScreen.tsx
apps/web/src/features/hud/Hud.tsx
apps/web/src/features/map/MapScreen.tsx
apps/web/src/features/map/mapLayout.ts
apps/web/src/features/map/pointIcons.tsx
apps/web/src/features/play/PlayScreen.tsx
apps/web/src/features/profile/ProfileScreen.tsx
apps/web/src/features/room/DemoPanel.tsx
apps/web/src/features/room/RoomScreen.tsx
apps/web/src/features/room/RoomStage.tsx
apps/web/src/features/room/room.css
apps/web/src/features/shop/ShopScreen.tsx
apps/web/src/games/host/GameHost.tsx
apps/web/src/games/host/createGame.ts
apps/web/src/games/host/eventBus.ts
apps/web/src/games/host/types.ts
apps/web/src/games/registry.ts
apps/web/src/games/sandbox/SandboxScene.ts
apps/web/src/main.tsx
apps/web/src/shared/api/.gitkeep
apps/web/src/shared/assets/manifest.ts
apps/web/src/shared/config/env.ts
apps/web/src/shared/data/GameStateProvider.tsx
apps/web/src/shared/data/createRepository.ts
apps/web/src/shared/data/demo/demoCatalog.ts
apps/web/src/shared/data/demo/demoRepository.ts
apps/web/src/shared/data/repository.ts
apps/web/src/shared/domain/types.ts
apps/web/src/shared/hooks/useCountdown.ts
apps/web/src/shared/styles/base.css
apps/web/src/shared/styles/components.css
apps/web/src/shared/styles/index.css
apps/web/src/shared/styles/layout.css
apps/web/src/shared/styles/screens.css
apps/web/src/shared/styles/tokens.css
apps/web/src/shared/ui/Asset.tsx
apps/web/src/shared/ui/BottomSheet.tsx
apps/web/src/shared/ui/Button.tsx
apps/web/src/shared/ui/ScreenHead.tsx
apps/web/src/shared/ui/icons.tsx
apps/web/src/vite-env.d.ts
apps/web/tsconfig.json
apps/web/tsconfig.node.json
apps/web/vite.config.ts
db/migrations/.gitkeep
docs/architecture.md
package.json
packages/game-core/.gitkeep
```

### Изменённые файлы этапа 2 (относительно этапа 1)

`.env.example`, `README.md`, `docs/architecture.md`, `apps/web/src/app/{App,AppShell}.tsx`,
`apps/web/src/features/{map,shop,profile,room}/*Screen.tsx`, `apps/web/src/features/room/room.css`,
`apps/web/src/features/play/PlayScreen.tsx`, `apps/web/src/games/sandbox/SandboxScene.ts`,
`apps/web/src/shared/{config/env.ts,assets/manifest.ts,ui/icons.tsx}`,
`apps/web/src/shared/styles/{index,layout,components}.css`, `apps/web/src/vite-env.d.ts`.
Удалён: `apps/web/src/features/room/roomSlots.ts` (позиции теперь в каталоге украшений).

---

## Этап 1. Каркас клиента — завершён (кратко)

Нумерация: это этап «каркас проекта» по вашей постановке. В плане v2 он соответствует клиентской
части этапа 0. БД, миграции и авторизация остаются отдельными следующими этапами.

### Что реализовано

- Монорепозиторий (npm workspaces), клиент `apps/web`: React 18 + TypeScript (strict) + Vite 7.
- Маршрутизация (React Router 7): `/`, `/map`, `/shop`, `/profile`, `/play/:gameId`, 404.
- Общая система стилей: токены, база, каркас, компоненты. Шрифт Rubik (кириллица), раздаётся локально.
- Адаптивная основа: мобильный приоритет, колонка до 520 px на ПК, безопасные зоны, без горизонтальной прокрутки.
- Phaser 3 в React: `GameHost`, типизированная шина событий, ленивая загрузка, пауза при сворачивании,
  корректное уничтожение (в т.ч. StrictMode), адаптация под размер контейнера.
- Реестр пяти игр, тестовая сцена подключения (не игровая механика).
- Плейсхолдер комнаты со слотами в долях сцены (украшения не отображаются, как требует ТЗ).
- Манифест ассетов (пустой), конфиг окружения, `.env.example`, README, документация.

### Проверено

- `npm run typecheck`: без ошибок.
- `npm run build`: успешно. Первая загрузка: JS 189 КБ (63 КБ gzip). Phaser отдельным чанком 1,2 МБ
  (332 КБ gzip), не грузится до открытия игры.
- `npm audit`: 0 уязвимостей. Первоначальные React Router 6 и Vite 5 имели уязвимости,
  обновлены до React Router 7 и Vite 7.
- Dev-сервер отвечает 200 на `/`, `/map` и модули приложения.

### НЕ проверено (нужна ваша проверка)

- Визуальный вид и касания на реальном телефоне и в браузерах (iOS Safari, Android Chrome).
  Браузер я не запускал: проверены только сборка, типы и ответы сервера.

### Как проверить

См. раздел «Запуск локально» в README.md.

### Настройки

Скопировать `.env.example` в `.env`. Значений по умолчанию достаточно для запуска.

### Известные ограничения

- Эмодзи 🦍 в комнате и на сцене временные (заменятся ассетами по манифесту).
- Состояния точек карты и открытие игр не реализованы (нужен сервер).
- ESLint и CI не настроены (есть только `.prettierrc`): добавим вместе с тестами.
- Чанк Phaser велик; оптимизация на этапе производительности.

### Следующий этап (рекомендация)

Схема PostgreSQL, миграции, RLS, журнал транзакций, конфигурационный seed. Параллельно: инфраструктурный
спайк (доступность из РФ) и трек экономики по плану v2.

Изменённых файлов нет: это первый этап, проект создан с нуля.
