# Контекст проекта `Mech Arena`

_Сгенерировано: 2026-12-30 18:43:20_
_Корневая папка: `D:\Новая папка\gamedev\Mech Arena`_

> Этот документ описывает проект и перечисляет исходники. Он не заменяет исходный код.

## 1. Документация проекта

Найдены следующие файлы документации. Их содержимое намеренно не дублируется в этой сводке: прикладывай нужные документы отдельно, если задача зависит от них.

- `project.txt` — 3.7 KB, строк: 61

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
│   │   └── sound-manager.js (4.4 KB)
│   ├── config/
│   │   ├── config.js (859.0 B)
│   │   └── weapons.js (859.0 B)
│   ├── entities/
│   │   ├── bullet.js (1.7 KB)
│   │   ├── enemy.js (4.2 KB)
│   │   ├── player.js (3.1 KB)
│   │   └── weapon.js (2.4 KB)
│   ├── fx/
│   │   ├── effects-manager.js (5.7 KB)
│   │   ├── particle.js (4.2 KB)
│   │   └── shockwave.js (727.0 B)
│   ├── game/
│   │   └── game.js (11.3 KB)
│   ├── input/
│   │   └── input-manager.js (5.3 KB)
│   ├── render/
│   │   ├── arena-renderer.js (1.6 KB)
│   │   ├── hud-renderer.js (1.6 KB)
│   │   └── screen-manager.js (1.6 KB)
│   ├── utils/
│   │   ├── math.js (859.0 B)
│   │   └── ui-layout.js (513.0 B)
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
│   │   │   └── sound-manager.js (4.4 KB)
│   │   ├── config/
│   │   │   ├── config.js (859.0 B)
│   │   │   └── weapons.js (859.0 B)
│   │   ├── entities/
│   │   │   ├── bullet.js (1.7 KB)
│   │   │   ├── enemy.js (4.2 KB)
│   │   │   ├── player.js (3.1 KB)
│   │   │   └── weapon.js (2.4 KB)
│   │   ├── fx/
│   │   │   ├── effects-manager.js (5.7 KB)
│   │   │   ├── particle.js (4.2 KB)
│   │   │   └── shockwave.js (727.0 B)
│   │   ├── game/
│   │   │   └── game.js (11.3 KB)
│   │   ├── input/
│   │   │   └── input-manager.js (5.3 KB)
│   │   ├── render/
│   │   │   ├── arena-renderer.js (1.6 KB)
│   │   │   ├── hud-renderer.js (1.6 KB)
│   │   │   └── screen-manager.js (1.6 KB)
│   │   ├── utils/
│   │   │   ├── math.js (859.0 B)
│   │   │   └── ui-layout.js (513.0 B)
│   │   └── main.js (1.5 KB)
│   ├── index.html (1.0 KB)
│   ├── make_summary.py (13.1 KB)
│   └── style.css (1.4 KB)
├── .gitattributes (66.0 B)
├── .gitignore (26.0 B)
├── index.html (1.0 KB)
├── LICENSE (1.1 KB)
├── make_summary.py (13.1 KB)
├── project.txt (3.7 KB)
├── style.css (1.4 KB)
└── summary.md (3.6 KB)
```

## 3. Реестр исходных файлов

Всего найдено файлов с поддерживаемыми расширениями: **25**.

| Файл | Размер | Строк | SHA-256 (первые 12 символов) |
|---|---:|---:|---|
| `.obsidian/app.json` | 2.0 B | 1 | `44136fa355b3` |
| `.obsidian/appearance.json` | 48.0 B | 4 | `ebcd1ca2c711` |
| `.obsidian/core-plugins.json` | 666.0 B | 32 | `79985eff638a` |
| `.obsidian/workspace.json` | 5.3 KB | 196 | `450ad4b75a05` |
| `index.html` | 1.0 KB | 30 | `fc1ccd2599bd` |
| `make_summary.py` | 13.1 KB | 311 | `366dfed5c4ba` |
| `src/audio/sound-manager.js` | 4.4 KB | 150 | `6227a9e1c405` |
| `src/config/config.js` | 859.0 B | 44 | `820c582fb618` |
| `src/config/weapons.js` | 859.0 B | 44 | `820c582fb618` |
| `src/entities/bullet.js` | 1.7 KB | 66 | `9ec55d78828a` |
| `src/entities/enemy.js` | 4.2 KB | 158 | `adf069a2397c` |
| `src/entities/player.js` | 3.1 KB | 120 | `cb7e5291de53` |
| `src/entities/weapon.js` | 2.4 KB | 95 | `d1b687a1e734` |
| `src/fx/effects-manager.js` | 5.7 KB | 200 | `79baab968cd1` |
| `src/fx/particle.js` | 4.2 KB | 158 | `adf069a2397c` |
| `src/fx/shockwave.js` | 727.0 B | 28 | `67ee7e7e1a65` |
| `src/game/game.js` | 11.3 KB | 404 | `371bdb61dc5c` |
| `src/input/input-manager.js` | 5.3 KB | 192 | `151e7c16b6a3` |
| `src/main.js` | 1.5 KB | 44 | `71851feb9aaf` |
| `src/render/arena-renderer.js` | 1.6 KB | 49 | `899ee0ef6b27` |
| `src/render/hud-renderer.js` | 1.6 KB | 49 | `899ee0ef6b27` |
| `src/render/screen-manager.js` | 1.6 KB | 49 | `899ee0ef6b27` |
| `src/utils/math.js` | 859.0 B | 44 | `820c582fb618` |
| `src/utils/ui-layout.js` | 513.0 B | 20 | `460a3fc74dff` |
| `style.css` | 1.4 KB | 69 | `d2022b4ce249` |

## 4. Снимок исходников

- Папка со снимком: `D:\Новая папка\gamedev\Mech Arena\summary_source`
- Успешно скопировано файлов: **25 из 25**
- Общий размер снимка: **73.9 KB**
- Файлы скопированы без обрезания и изменения содержимого.

## 5. Инструкция для AI-ассистента

- Не считай эту сводку полным исходным кодом.
- Перед изменением открывай актуальные исходные файлы из снимка или вложений.
- Не придумывай содержимое функций и файлов, которых нет в доступных материалах.
- Сохраняй существующую архитектуру и совместимость, если задача прямо не требует обратного.
- При исправлении проверяй связанные вызовы, состояния, события и зависимости.
- Если нужного файла или участка кода нет, сначала запроси его, а не реконструируй по догадкам.
