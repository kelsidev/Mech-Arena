# Контекст проекта `Mech Arena`

_Сгенерировано: 2027-01-02 13:27:33_
_Корневая папка: `D:\Новая папка\gamedev\Mech Arena`_

> Описания файлов приблизительные и предназначены для предварительного выбора модулей. Это не замена чтению исходного кода.

## 1. Документация проекта

Содержимое документов не дублируется. Прикладывай нужную документацию отдельно, если задача зависит от неё:

- `project.txt` — 28.7 KB, строк: 417

## 2. Структура проекта

```text
Mech Arena/
├── .obsidian/
│   ├── app.json (2.0 B)
│   ├── appearance.json (48.0 B)
│   ├── core-plugins.json (666.0 B)
│   └── workspace.json (5.3 KB)
├── src/
│   ├── audio/
│   │   └── sound-manager.js (20.3 KB)
│   ├── config/
│   │   ├── arenas.js (6.0 KB)
│   │   ├── config.js (22.4 KB)
│   │   ├── hulls.js (2.0 KB)
│   │   ├── items.js (18.5 KB)
│   │   ├── spawn-points.js (1015.0 B)
│   │   ├── waves.js (11.0 KB)
│   │   └── weapons.js (4.8 KB)
│   ├── entities/
│   │   ├── bullet.js (2.0 KB)
│   │   ├── enemy.js (63.4 KB)
│   │   ├── item-pickup.js (1.9 KB)
│   │   ├── mine.js (2.7 KB)
│   │   ├── player.js (11.6 KB)
│   │   └── weapon.js (5.9 KB)
│   ├── fx/
│   │   ├── effects-manager.js (10.5 KB)
│   │   ├── environment-effects.js (16.0 KB)
│   │   ├── particle.js (1.3 KB)
│   │   └── shockwave.js (727.0 B)
│   ├── game/
│   │   ├── game.js (75.0 KB)
│   │   ├── spawn-manager.js (15.7 KB)
│   │   └── wave-manager.js (10.4 KB)
│   ├── input/
│   │   └── input-manager.js (5.9 KB)
│   ├── render/
│   │   ├── arena-renderer.js (17.1 KB)
│   │   ├── garage-renderer.js (24.7 KB)
│   │   ├── hud-renderer.js (30.0 KB)
│   │   ├── menu-renderer.js (18.5 KB)
│   │   ├── pause-renderer.js (5.9 KB)
│   │   ├── results-renderer.js (10.0 KB)
│   │   ├── screen-manager.js (2.6 KB)
│   │   ├── shop-renderer.js (16.4 KB)
│   │   └── tutorial-renderer.js (12.8 KB)
│   ├── systems/
│   │   ├── equipment-system.js (4.2 KB)
│   │   ├── item-system.js (3.1 KB)
│   │   ├── modifier-system.js (2.4 KB)
│   │   ├── parts-pool.js (4.7 KB)
│   │   └── save-system.js (6.7 KB)
│   ├── utils/
│   │   ├── math.js (272.0 B)
│   │   └── ui-layout.js (10.7 KB)
│   └── main.js (1.5 KB)
├── summary_source/
│   ├── .obsidian/
│   │   ├── app.json (2.0 B)
│   │   ├── appearance.json (48.0 B)
│   │   ├── core-plugins.json (666.0 B)
│   │   └── workspace.json (5.3 KB)
│   ├── js/
│   │   └── main.js (56.9 KB)
│   ├── src/
│   │   ├── audio/
│   │   │   └── sound-manager.js (20.3 KB)
│   │   ├── config/
│   │   │   ├── arenas.js (6.0 KB)
│   │   │   ├── config.js (22.4 KB)
│   │   │   ├── hulls.js (2.0 KB)
│   │   │   ├── items.js (18.5 KB)
│   │   │   ├── spawn-points.js (1015.0 B)
│   │   │   ├── waves.js (11.0 KB)
│   │   │   └── weapons.js (4.8 KB)
│   │   ├── entities/
│   │   │   ├── bullet.js (2.0 KB)
│   │   │   ├── enemy.js (63.4 KB)
│   │   │   ├── item-pickup.js (1.9 KB)
│   │   │   ├── mine.js (2.7 KB)
│   │   │   ├── player.js (11.6 KB)
│   │   │   └── weapon.js (5.9 KB)
│   │   ├── fx/
│   │   │   ├── effects-manager.js (10.5 KB)
│   │   │   ├── environment-effects.js (16.0 KB)
│   │   │   ├── particle.js (1.3 KB)
│   │   │   └── shockwave.js (727.0 B)
│   │   ├── game/
│   │   │   ├── game.js (75.0 KB)
│   │   │   ├── spawn-manager.js (15.7 KB)
│   │   │   └── wave-manager.js (10.4 KB)
│   │   ├── input/
│   │   │   └── input-manager.js (5.9 KB)
│   │   ├── render/
│   │   │   ├── arena-renderer.js (17.1 KB)
│   │   │   ├── garage-renderer.js (24.7 KB)
│   │   │   ├── hud-renderer.js (30.0 KB)
│   │   │   ├── menu-renderer.js (18.5 KB)
│   │   │   ├── pause-renderer.js (5.9 KB)
│   │   │   ├── results-renderer.js (10.0 KB)
│   │   │   ├── screen-manager.js (2.6 KB)
│   │   │   ├── shop-renderer.js (16.4 KB)
│   │   │   └── tutorial-renderer.js (12.8 KB)
│   │   ├── systems/
│   │   │   ├── equipment-system.js (4.2 KB)
│   │   │   ├── item-system.js (3.1 KB)
│   │   │   ├── modifier-system.js (2.4 KB)
│   │   │   ├── parts-pool.js (4.7 KB)
│   │   │   └── save-system.js (6.7 KB)
│   │   ├── utils/
│   │   │   ├── math.js (272.0 B)
│   │   │   └── ui-layout.js (10.7 KB)
│   │   └── main.js (1.5 KB)
│   ├── index.html (1.0 KB)
│   ├── make_summary.py (23.8 KB)
│   └── style.css (1.3 KB)
├── .gitattributes (66.0 B)
├── .gitignore (37.0 B)
├── AGENTS.md (20.9 KB)
├── index.html (1.0 KB)
├── LICENSE (1.1 KB)
├── make_summary.py (23.8 KB)
├── project.txt (28.7 KB)
├── style.css (1.3 KB)
└── summary.md (35.7 KB)
```

## 3. Карта модулей и назначение файлов

Описание берётся из комментария в начале файла, если он есть; иначе используется эвристика по имени, пути и объявлениям.

### `.obsidian/app.json`
- **Назначение:** Файл структурированных данных или настроек.
- **Основание:** тип файла
- **Размер:** 2.0 B; строк: 1

### `.obsidian/appearance.json`
- **Назначение:** Файл структурированных данных или настроек.
- **Основание:** тип файла
- **Размер:** 48.0 B; строк: 4

### `.obsidian/core-plugins.json`
- **Назначение:** Файл структурированных данных или настроек.
- **Основание:** тип файла
- **Размер:** 666.0 B; строк: 32

### `.obsidian/workspace.json`
- **Назначение:** Файл структурированных данных или настроек.
- **Основание:** тип файла
- **Размер:** 5.3 KB; строк: 196

### `index.html`
- **Назначение:** Входной или индексный файл; вероятно, подключает основные части проекта.
- **Основание:** эвристика по имени и расположению
- **Размер:** 1.0 KB; строк: 30

### `make_summary.py`
- **Назначение:** !/usr/bin/env python3 -*- coding: utf-8 -*-
- **Основание:** комментарий в начале файла
- **Размер:** 23.8 KB; строк: 478
- **Обнаруженные функции/классы:** `human_size`, `should_skip_file`, `is_ignored_path`, `read_text`, `build_tree`, `walk`, `collect_descriptions`, `collect_code_files`, `sha256_file`, `make_source_snapshot`, `leading_comment`, `static_imports`, `static_symbols`, `describe_file`, `resolve_local_imports`, `build_summary`, `main`
- **Импорты:** `datetime`, `pathlib`, `argparse`, `hashlib`, `os`, `re`, `sys`

### `src/audio/sound-manager.js`
- **Назначение:** Звуковое сопровождение и управление аудио.
- **Основание:** эвристика по имени и расположению
- **Размер:** 20.3 KB; строк: 619
- **Обнаруженные функции/классы:** `midiToFreq`, `SoundManager`
- **Локальные зависимости:** `src/config/config.js`

### `src/config/arenas.js`
- **Назначение:** Реестр арен Mega Arena. Новые арены добавляются сюда и в ARENA_ORDER; общие системы (рендер, спавн, сохранение, выбор в гараже) читают данные из этого файла. Поля арены: id, name, desc        — идентификатор и подписи для интерфейса; spawnPoints           — точки появления противников (мировые px); hazards               — периодические опасности окружения (может быть пусто); theme                 
- **Основание:** комментарий в начале файла
- **Размер:** 6.0 KB; строк: 152
- **Обнаруженные функции/классы:** `getArenaDefinition`, `DEFAULT_ARENA_ID`, `ARENAS`, `ARENA_ORDER`
- **Локальные зависимости:** `src/config/spawn-points.js`

### `src/config/config.js`
- **Назначение:** Настройки и конфигурация проекта.
- **Основание:** эвристика по имени и расположению
- **Размер:** 22.4 KB; строк: 379
- **Обнаруженные функции/классы:** `CONFIG`, `CANNON_OFFSETS`, `ENEMY_TYPES`

### `src/config/hulls.js`
- **Назначение:** Корпуса робота игрока. Три стартовых архетипа из project.txt: scout    — высокая скорость и низкая прочность; standard — сбалансированные характеристики (по умолчанию); tank     — низкая скорость и высокая прочность + снижение входящего урона. stats — базовые характеристики игрока до модификаторов предметов (применяются в Game._getPlayerBaseStats через ModifierSystem). colors — палитра отрисовки к
- **Основание:** комментарий в начале файла
- **Размер:** 2.0 KB; строк: 65
- **Обнаруженные функции/классы:** `HULLS`, `HULL_ORDER`, `DEFAULT_HULL_ID`
- **Локальные зависимости:** `src/config/config.js`

### `src/config/items.js`
- **Назначение:** Каталог предметов и модификаторов для Mech Arena. Модификатор: { target, op, value, weaponKey? }. target — путь в статах (weapon.* или player.*). op: add | mult | clamp | clampMin | set. weaponKey (опционально): если задан — модификатор применяется только к указанному стволу (например, 'shotgun'). Без weaponKey — ко всем стволам. Стаки: add умножается на стаки, mult прибавляет (value - 1) за кажды
- **Основание:** комментарий в начале файла
- **Размер:** 18.5 KB; строк: 429
- **Обнаруженные функции/классы:** `ITEM_RARITY`, `ITEMS`, `UNLOCK_COSTS`, `DEFAULT_UNLOCKED_ITEMS`, `SYNERGIES`

### `src/config/spawn-points.js`
- **Назначение:** Точки появления противников на арене. Координаты в мировых пикселях. Границы безопасной зоны на арене 40×24 тайлов (640×384): минимум  = wallThickness + enemySize/2 = 16 + 6 = 22 максимум X = 640 - 22 = 618 максимум Y = 384 - 22 = 362 Точки расставлены вдоль периметра арены (углы + середина сторон), чтобы противники появлялись «из-за края» и шли к игроку.
- **Основание:** комментарий в начале файла
- **Размер:** 1015.0 B; строк: 21
- **Обнаруженные функции/классы:** `SPAWN_POINTS`

### `src/config/waves.js`
- **Назначение:** Определения волн для Mech Arena. Волны генерируются из WAVE_SCALING по формуле от номера волны. Длина WAVE_DEFINITIONS = WAVE_SCALING.totalWaves (используется WaveManager как totalWaves). Поля определения волны: enemies               — общее количество врагов в волне scoutCount            — сколько из них — разведчики (scout) rangedCount           — сколько из них — дальнобойные (ranged) sniperCou
- **Основание:** комментарий в начале файла
- **Размер:** 11.0 KB; строк: 188
- **Обнаруженные функции/классы:** `getWaveDefinition`, `WAVE_SCALING`, `WAVE_DEFINITIONS`

### `src/config/weapons.js`
- **Назначение:** Настройки и конфигурация проекта.
- **Основание:** эвристика по имени и расположению
- **Размер:** 4.8 KB; строк: 143
- **Обнаруженные функции/классы:** `WEAPONS`, `WEAPON_UNLOCK_COSTS`, `DEFAULT_UNLOCKED_WEAPONS`
- **Локальные зависимости:** `src/config/config.js`

### `src/entities/bullet.js`
- **Назначение:** Логика пуль или других боевых снарядов.
- **Основание:** эвристика по имени и расположению
- **Размер:** 2.0 KB; строк: 71
- **Обнаруженные функции/классы:** `Bullet`
- **Локальные зависимости:** `src/config/config.js`

### `src/entities/enemy.js`
- **Назначение:** Логика, состояние или поведение противников.
- **Основание:** эвристика по имени и расположению
- **Размер:** 63.4 KB; строк: 1499
- **Обнаруженные функции/классы:** `Enemy`
- **Локальные зависимости:** `src/config/config.js`, `src/utils/math.js`, `src/entities/bullet.js`

### `src/entities/item-pickup.js`
- **Назначение:** Предмет на арене: дроп с врага, подбирается игроком.
- **Основание:** комментарий в начале файла
- **Размер:** 1.9 KB; строк: 61
- **Обнаруженные функции/классы:** `ItemPickup`
- **Локальные зависимости:** `src/config/items.js`

### `src/entities/mine.js`
- **Назначение:** Мина — размещаемый на земле объект-ловушка. Жизненный цикл: 1. Установлена игроком → armTimer (задержка взвода). 2. После взвода — проверяет ближайших врагов в triggerRadius. 3. При срабатывании возвращает данные взрыва (позиция, радиус, урон). Фактическое применение взрыва (урон, VFX, SFX) — в Game._applyExplosionAt.
- **Основание:** комментарий в начале файла
- **Размер:** 2.7 KB; строк: 87
- **Обнаруженные функции/классы:** `Mine`

### `src/entities/player.js`
- **Назначение:** Логика, состояние или поведение игрока.
- **Основание:** эвристика по имени и расположению
- **Размер:** 11.6 KB; строк: 327
- **Обнаруженные функции/классы:** `Player`
- **Локальные зависимости:** `src/config/config.js`, `src/config/hulls.js`, `src/utils/math.js`

### `src/entities/weapon.js`
- **Назначение:** Оружие, его параметры и поведение.
- **Основание:** эвристика по имени и расположению
- **Размер:** 5.9 KB; строк: 161
- **Обнаруженные функции/классы:** `Weapon`
- **Локальные зависимости:** `src/entities/bullet.js`

### `src/fx/effects-manager.js`
- **Назначение:** Визуальные или игровые эффекты.
- **Основание:** эвристика по имени и расположению
- **Размер:** 10.5 KB; строк: 358
- **Обнаруженные функции/классы:** `EffectsManager`
- **Локальные зависимости:** `src/fx/particle.js`, `src/fx/shockwave.js`

### `src/fx/environment-effects.js`
- **Назначение:** Визуальные эффекты окружения (атмосфера арены). Не влияют на геймплей и читаемость боя: рисуются под игровыми объектами с низкой прозрачностью и только в пределах видимой области. Анимация детерминирована (позиции и фазы задаются хешем от индекса), время передаётся снаружи, поэтому пауза естественно останавливает эффекты.
- **Основание:** комментарий в начале файла
- **Размер:** 16.0 KB; строк: 476
- **Обнаруженные функции/классы:** `hash`, `wrap`, `isVisible`, `renderEnvironmentEffects`, `drawDustMotes`, `renderScrapyardAmbient`, `drawScrapyardWindStreaks`, `drawScrapyardSparks`, `renderFactoryAmbient`, `drawFactoryBeacons`, `drawFactorySteam`, `renderUndergroundAmbient`, `drawUndergroundPuddleRipples`, `drawUndergroundPipeDrips`
- **Локальные зависимости:** `src/config/config.js`, `src/config/arenas.js`

### `src/fx/particle.js`
- **Назначение:** Система частиц и визуальных эффектов.
- **Основание:** эвристика по имени и расположению
- **Размер:** 1.3 KB; строк: 50
- **Обнаруженные функции/классы:** `Particle`

### `src/fx/shockwave.js`
- **Назначение:** Содержит объявления: Shockwave.
- **Основание:** названия объявлений в коде
- **Размер:** 727.0 B; строк: 28
- **Обнаруженные функции/классы:** `Shockwave`

### `src/game/game.js`
- **Назначение:** Игровая логика или управление игровым процессом.
- **Основание:** эвристика по имени и расположению
- **Размер:** 75.0 KB; строк: 2372
- **Обнаруженные функции/классы:** `Game`
- **Локальные зависимости:** `src/config/config.js`, `src/config/weapons.js`, `src/config/items.js`, `src/config/hulls.js`, `src/config/arenas.js`, `src/utils/math.js`, `src/utils/ui-layout.js`, `src/entities/player.js`, `src/entities/weapon.js`, `src/entities/item-pickup.js`, `src/entities/mine.js`, `src/fx/effects-manager.js`, `src/fx/environment-effects.js`, `src/render/arena-renderer.js`, `src/render/hud-renderer.js`, `src/render/menu-renderer.js`, `src/render/garage-renderer.js`, `src/render/shop-renderer.js`, `src/render/results-renderer.js`, `src/render/pause-renderer.js`, `src/render/tutorial-renderer.js`, `src/game/spawn-manager.js`, `src/game/wave-manager.js`, `src/systems/modifier-system.js`, `src/systems/item-system.js`, `src/systems/parts-pool.js`, `src/systems/equipment-system.js`

### `src/game/spawn-manager.js`
- **Назначение:** Создание и размещение игровых объектов.
- **Основание:** эвристика по имени и расположению
- **Размер:** 15.7 KB; строк: 361
- **Обнаруженные функции/классы:** `SpawnManager`
- **Локальные зависимости:** `src/config/config.js`, `src/config/spawn-points.js`, `src/entities/enemy.js`

### `src/game/wave-manager.js`
- **Назначение:** Игровая логика или управление игровым процессом.
- **Основание:** эвристика по имени и расположению
- **Размер:** 10.4 KB; строк: 249
- **Обнаруженные функции/классы:** `WaveManager`, `WAVE_STATE`
- **Локальные зависимости:** `src/config/config.js`, `src/config/waves.js`

### `src/input/input-manager.js`
- **Назначение:** Обработка пользовательского ввода и управляющих действий.
- **Основание:** эвристика по имени и расположению
- **Размер:** 5.9 KB; строк: 201
- **Обнаруженные функции/классы:** `InputManager`
- **Локальные зависимости:** `src/config/config.js`

### `src/main.js`
- **Назначение:** Точка входа: запускает приложение и связывает основные компоненты.
- **Основание:** эвристика по имени и расположению
- **Размер:** 1.5 KB; строк: 44
- **Обнаруженные функции/классы:** `enterFullscreenAndLock`
- **Локальные зависимости:** `src/config/config.js`, `src/config/weapons.js`

### `src/render/arena-renderer.js`
- **Назначение:** Отрисовка сцены или графических объектов.
- **Основание:** эвристика по имени и расположению
- **Размер:** 17.1 KB; строк: 494
- **Обнаруженные функции/классы:** `renderArena`, `getVisibleTileBounds`, `renderScrapyardArena`, `drawScrapyardDecorations`, `drawScrapyardScrapHeap`, `renderFactoryArena`, `drawFactoryFloorMarkings`, `drawFactoryHazardStrip`, `drawFactoryVent`, `renderUndergroundArena`, `drawUndergroundPipes`, `drawUndergroundVent`
- **Локальные зависимости:** `src/config/config.js`, `src/config/arenas.js`

### `src/render/garage-renderer.js`
- **Назначение:** Отрисовка сцены или графических объектов.
- **Основание:** эвристика по имени и расположению
- **Размер:** 24.7 KB; строк: 822
- **Обнаруженные функции/классы:** `GarageRenderer`
- **Локальные зависимости:** `src/config/config.js`, `src/config/items.js`, `src/config/hulls.js`, `src/config/arenas.js`, `src/systems/equipment-system.js`, `src/utils/ui-layout.js`, `src/render/arena-renderer.js`

### `src/render/hud-renderer.js`
- **Назначение:** Отрисовка сцены или графических объектов.
- **Основание:** эвристика по имени и расположению
- **Размер:** 30.0 KB; строк: 953
- **Обнаруженные функции/классы:** `HudRenderer`
- **Локальные зависимости:** `src/config/config.js`, `src/config/items.js`, `src/utils/ui-layout.js`, `src/game/wave-manager.js`

### `src/render/menu-renderer.js`
- **Назначение:** Отрисовка сцены или графических объектов.
- **Основание:** эвристика по имени и расположению
- **Размер:** 18.5 KB; строк: 594
- **Обнаруженные функции/классы:** `renderSoundSettingsPanel`, `_drawSoundPanelButton`, `MenuRenderer`
- **Локальные зависимости:** `src/config/config.js`, `src/utils/ui-layout.js`, `src/render/arena-renderer.js`

### `src/render/pause-renderer.js`
- **Назначение:** Отрисовка сцены или графических объектов.
- **Основание:** эвристика по имени и расположению
- **Размер:** 5.9 KB; строк: 208
- **Обнаруженные функции/классы:** `PauseRenderer`
- **Локальные зависимости:** `src/config/config.js`, `src/utils/ui-layout.js`, `src/render/menu-renderer.js`

### `src/render/results-renderer.js`
- **Назначение:** Отрисовка сцены или графических объектов.
- **Основание:** эвристика по имени и расположению
- **Размер:** 10.0 KB; строк: 323
- **Обнаруженные функции/классы:** `ResultsRenderer`
- **Локальные зависимости:** `src/config/config.js`, `src/utils/ui-layout.js`, `src/render/arena-renderer.js`

### `src/render/screen-manager.js`
- **Назначение:** Отрисовка сцены или графических объектов.
- **Основание:** эвристика по имени и расположению
- **Размер:** 2.6 KB; строк: 75
- **Обнаруженные функции/классы:** `ScreenManager`
- **Локальные зависимости:** `src/config/config.js`

### `src/render/shop-renderer.js`
- **Назначение:** Отрисовка сцены или графических объектов.
- **Основание:** эвристика по имени и расположению
- **Размер:** 16.4 KB; строк: 558
- **Обнаруженные функции/классы:** `ShopRenderer`
- **Локальные зависимости:** `src/config/config.js`, `src/config/items.js`, `src/config/weapons.js`, `src/utils/ui-layout.js`, `src/render/arena-renderer.js`

### `src/render/tutorial-renderer.js`
- **Назначение:** Отрисовка сцены или графических объектов.
- **Основание:** эвристика по имени и расположению
- **Размер:** 12.8 KB; строк: 440
- **Обнаруженные функции/классы:** `TutorialRenderer`, `TUTORIAL_PAGE_COUNT`
- **Локальные зависимости:** `src/config/config.js`, `src/utils/ui-layout.js`

### `src/systems/equipment-system.js`
- **Назначение:** Система слотов оборудования. Слоты определяют, какие предметы активны: экипированные предметы дают свои модификаторы в полном объёме (с учётом стаков из ItemSystem). Предметы в инвентаре (не экипированные) не влияют на статы.
- **Основание:** комментарий в начале файла
- **Размер:** 4.2 KB; строк: 114
- **Обнаруженные функции/классы:** `EquipmentSystem`, `SLOT_DEFINITIONS`
- **Локальные зависимости:** `src/config/items.js`

### `src/systems/item-system.js`
- **Назначение:** Инвентарь предметов. Хранит состояние owned/stacks. Выбор наград (взвешенный, без повторов) — в PartsPool.
- **Основание:** комментарий в начале файла
- **Размер:** 3.1 KB; строк: 96
- **Обнаруженные функции/классы:** `ItemSystem`
- **Локальные зависимости:** `src/config/items.js`

### `src/systems/modifier-system.js`
- **Назначение:** Разрешение модификаторов в итоговые статы. Одна точка правды для применения бонусов от предметов. Модификатор: { target: 'weapon.damage', op: 'mult', value: 1.25 } Порядок операций детерминированный: add → mult → clamp → clampMin → set.
- **Основание:** комментарий в начале файла
- **Размер:** 2.4 KB; строк: 72
- **Обнаруженные функции/классы:** `ModifierSystem`

### `src/systems/parts-pool.js`
- **Назначение:** Пул доступных деталей — единая точка правды для выдачи наград. Определяет, какие детали могут быть предложены игроку: - pickRandom(count) — выбор улучшений между волнами (без повторов) - pickDrop()        — случайный дроп с врага Пул = все детали из ITEMS, у которых не достигнут maxStacks. Взвешивание по редкости: сначала выбирается редкость по весу ITEM_RARITY[rarity].weight, затем равновероятно 
- **Основание:** комментарий в начале файла
- **Размер:** 4.7 KB; строк: 112
- **Обнаруженные функции/классы:** `PartsPool`
- **Локальные зависимости:** `src/config/items.js`

### `src/systems/save-system.js`
- **Назначение:** Хранилище постоянного прогресса игрока (localStorage). Постоянные данные (металлолом, разблокированные предметы и оружие) отделены от временного состояния забега и переживают перезапуск игры. При недоступном или повреждённом хранилище используется безопасное значение по умолчанию.
- **Основание:** комментарий в начале файла
- **Размер:** 6.7 KB; строк: 196
- **Обнаруженные функции/классы:** `normalizeScrap`, `normalizeSoundVolume`, `normalizeSoundMuted`, `normalizeTutorialCompleted`, `normalizeUnlocked`, `normalizeHull`, `normalizeArena`, `normalizeUnlockedWeapons`, `createEmptyLoadout`, `normalizeGarageLoadout`, `SaveSystem`
- **Локальные зависимости:** `src/config/items.js`, `src/config/hulls.js`, `src/config/weapons.js`, `src/config/arenas.js`, `src/config/config.js`, `src/systems/equipment-system.js`

### `src/utils/math.js`
- **Назначение:** Общие вспомогательные функции.
- **Основание:** эвристика по имени и расположению
- **Размер:** 272.0 B; строк: 8
- **Обнаруженные функции/классы:** `clamp`, `angle8`

### `src/utils/ui-layout.js`
- **Назначение:** Геометрия HUD-элементов в base-единицах. Одна точка правды для рендера (HudRenderer) и hit-теста (Game).
- **Основание:** комментарий в начале файла
- **Размер:** 10.7 KB; строк: 345
- **Обнаруженные функции/классы:** `getWeaponSlotRect`, `getChoiceRect`, `getEquipSlotRect`, `getInventoryCellRect`, `getMineSlotRect`, `getMineButtonRect`, `getVolumeSegmentRect`, `getGarageSlotRect`, `getGarageCatalogRect`, `getGarageHullRect`, `getGarageArenaRect`, `getShopTabRect`, `getShopOfferRect`, `HUD_LAYOUT`, `WEAPON_BAR`, `CHOICE_BAR`, `EQUIPMENT_PANEL`, `INVENTORY_GRID`
- **Локальные зависимости:** `src/config/config.js`

### `style.css`
- **Назначение:** Назначение автоматически не определено; требуется просмотр содержимого.
- **Основание:** недостаточно признаков
- **Размер:** 1.3 KB; строк: 68

## 4. Реестр исходников

Всего файлов: **46**.

| Файл | Размер | Строк | SHA-256 (первые 12 символов) |
|---|---:|---:|---|
| `.obsidian/app.json` | 2.0 B | 1 | `44136fa355b3` |
| `.obsidian/appearance.json` | 48.0 B | 4 | `ebcd1ca2c711` |
| `.obsidian/core-plugins.json` | 666.0 B | 32 | `79985eff638a` |
| `.obsidian/workspace.json` | 5.3 KB | 196 | `450ad4b75a05` |
| `index.html` | 1.0 KB | 30 | `3f052fddd399` |
| `make_summary.py` | 23.8 KB | 478 | `cff24709d734` |
| `src/audio/sound-manager.js` | 20.3 KB | 619 | `94241fe5efcb` |
| `src/config/arenas.js` | 6.0 KB | 152 | `40469988768d` |
| `src/config/config.js` | 22.4 KB | 379 | `ba565bb9f0c0` |
| `src/config/hulls.js` | 2.0 KB | 65 | `f16870447339` |
| `src/config/items.js` | 18.5 KB | 429 | `45784130c8c5` |
| `src/config/spawn-points.js` | 1015.0 B | 21 | `2c25da8f3b29` |
| `src/config/waves.js` | 11.0 KB | 188 | `aa3ccf6aa737` |
| `src/config/weapons.js` | 4.8 KB | 143 | `19dab4e798c2` |
| `src/entities/bullet.js` | 2.0 KB | 71 | `2ce730af8ffb` |
| `src/entities/enemy.js` | 63.4 KB | 1499 | `21613e1dc1df` |
| `src/entities/item-pickup.js` | 1.9 KB | 61 | `0f9e1428e303` |
| `src/entities/mine.js` | 2.7 KB | 87 | `c0dc73315a81` |
| `src/entities/player.js` | 11.6 KB | 327 | `8a691c375e7f` |
| `src/entities/weapon.js` | 5.9 KB | 161 | `ae161394f784` |
| `src/fx/effects-manager.js` | 10.5 KB | 358 | `200c52d68e10` |
| `src/fx/environment-effects.js` | 16.0 KB | 476 | `f48eea528273` |
| `src/fx/particle.js` | 1.3 KB | 50 | `3a868287d96a` |
| `src/fx/shockwave.js` | 727.0 B | 28 | `67ee7e7e1a65` |
| `src/game/game.js` | 75.0 KB | 2372 | `f475025f632b` |
| `src/game/spawn-manager.js` | 15.7 KB | 361 | `75ee3db0b246` |
| `src/game/wave-manager.js` | 10.4 KB | 249 | `c93fd579aedd` |
| `src/input/input-manager.js` | 5.9 KB | 201 | `6a2e1c38177c` |
| `src/main.js` | 1.5 KB | 44 | `525b23a2bab0` |
| `src/render/arena-renderer.js` | 17.1 KB | 494 | `2582bc7d8fd6` |
| `src/render/garage-renderer.js` | 24.7 KB | 822 | `cfe80db5fc48` |
| `src/render/hud-renderer.js` | 30.0 KB | 953 | `e10e1c765174` |
| `src/render/menu-renderer.js` | 18.5 KB | 594 | `0828e1f78843` |
| `src/render/pause-renderer.js` | 5.9 KB | 208 | `7e44f627bfeb` |
| `src/render/results-renderer.js` | 10.0 KB | 323 | `79b1a6e1672d` |
| `src/render/screen-manager.js` | 2.6 KB | 75 | `1c6eab4df159` |
| `src/render/shop-renderer.js` | 16.4 KB | 558 | `774dd0f32b8b` |
| `src/render/tutorial-renderer.js` | 12.8 KB | 440 | `82620a0ce7f2` |
| `src/systems/equipment-system.js` | 4.2 KB | 114 | `9332894cd6ce` |
| `src/systems/item-system.js` | 3.1 KB | 96 | `625b0aa1c716` |
| `src/systems/modifier-system.js` | 2.4 KB | 72 | `02b94d6bd198` |
| `src/systems/parts-pool.js` | 4.7 KB | 112 | `04391aab7b03` |
| `src/systems/save-system.js` | 6.7 KB | 196 | `3732eaa05dcd` |
| `src/utils/math.js` | 272.0 B | 8 | `2b10d2cb189d` |
| `src/utils/ui-layout.js` | 10.7 KB | 345 | `5494563b4c64` |
| `style.css` | 1.3 KB | 68 | `93a96f7bc190` |

## 5. Снимок исходников

- Папка со снимком: `D:\Новая папка\gamedev\Mech Arena\summary_source`
- Успешно скопировано файлов: **46 из 46**
- Общий размер снимка: **512.6 KB**
- Исходники копируются без программного обрезания.

## 6. Инструкция для AI-ассистента

- Используй карту модулей только для предварительного выбора файлов.
- Перед изменением обязательно читай актуальный исходный код выбранных файлов.
- Учитывай локальные зависимости; не ограничивайся файлом, название которого совпало с задачей.
- Не считай эвристические описания гарантированно точными.
- Не придумывай содержимое функций и файлов, которых нет в доступных материалах.
- Если нужный файл отсутствует, запроси его, а не реконструируй по догадкам.
