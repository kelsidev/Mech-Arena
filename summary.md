# Сводка проекта `Mech Arena`

_Сгенерировано: 2026-12-30 14:25_
_Путь: `D:\Новая папка\gamedev\Mech Arena`_

## 1. Описание проекта

### 📄 `project.txt`
```
1. Основные параметры игры
- [ ] Ориентация: горизонтальная (Landscape).
- [ ] Графика: 2D Pixel Art.
- [ ] Камера: Top-Down.
- [ ] Управление: виртуальный джойстик слева, кнопки способностей справа.
- [ ] Одна игровая сессия: 5–10 минут.
- [ ] Один забег: 10 волн противников.
- [ ] Между волнами: выбор улучшений.
- [ ] После смерти: возвращение в гараж с сохранением постоянного прогресса.

2. Главный игровой цикл: Гараж(Выбор корпуса, просмотр деталей и подготовка робота.) -> Арена(Сражение с волнами противников.) -> Награда(Металлолом, детали и ресурсы.) -> Улучшение(Выбор одной из трёх случайных модификаций.) -> Новый бой(Более сильный робот, более опасные противники.)
Цикл повторяется до победы над боссом или уничтожения робота.

3. Контент первой версии
Не нужно создавать сотни деталей. Для первого полноценного релиза достаточно следующего набора.
Оружие	Особенность
Machine Gun	Быстрая стрельба
Shotgun	Урон на близкой дистанции
Laser	Пробивает противников
Rocket Launcher	Взрывной урон
Railgun	Мощный одиночный выстрел
Дополнительные модули
Модуль	Эффект
Repair Bot	Постепенное лечение
Magnet	Притягивание ресурсов
Electric Core	Электрический урон
Overcharger	Увеличение скорострельности
Shield Generator	Периодический щит
Turbo Engine	Увеличение скорости
Explosive Core	Взрыв при уничтожении

Дополнительные модули
Модуль	Эффект
Repair Bot	Постепенное лечение
Magnet	Притягивание ресурсов
Electric Core	Электрический урон
Overcharger	Увеличение скорострельности
Shield Generator	Периодический щит
Turbo Engine	Увеличение скорости
Explosive Core	Взрыв при уничтожении

5. Арены и противники
Для первой версии хватит одной арены, но в перспективе можно сделать три тематические зоны.
Scrapyard - Стартовая арена. Металлолом и промышленные декорации.
Factory - Завод. Ловушки и более опасные враги
Underground - Подпольная арена с элитными противниками
Boss arena - Отдельная площадка для Боссов

6. Интерфейс
Нужно предусмотреть следующие экраны:
- Главное меню.
- Гараж.
- Выбор оборудования.
- Игровой HUD.
- Выбор улучшения между волнами.
- Пауза.
- Победа.
- Поражение.
- Магазин разблокировок.

7. При вайбкодинге нейросеть должна скидывать полные версии изменённых/созданных файлов.
```

## 2. Структура папок и файлов

```
Mech Arena/
├── .obsidian/
│   ├── app.json  (2.0B)
│   ├── appearance.json  (48.0B)
│   ├── core-plugins.json  (666.0B)
│   └── workspace.json  (5.3KB)
├── js/
│   └── main.js  (21.4KB)
├── .gitattributes  (66.0B)
├── .gitignore  (26.0B)
├── index.html  (1.0KB)
├── LICENSE  (1.1KB)
├── make_summary.py  (10.2KB)
├── project.txt  (3.7KB)
└── style.css  (1.4KB)
```

## 3. Исходный код (8 файлов)

### `.obsidian/app.json`  (2.0B)
```
{}
```

### `.obsidian/appearance.json`  (48.0B)
```
{
  "showRibbon": false,
  "theme": "obsidian"
}
```

### `.obsidian/core-plugins.json`  (666.0B)
```
{
  "file-explorer": true,
  "global-search": true,
  "switcher": true,
  "graph": true,
  "backlink": true,
  "canvas": true,
  "outgoing-link": true,
  "tag-pane": true,
  "footnotes": false,
  "properties": true,
  "page-preview": true,
  "daily-notes": true,
  "templates": true,
  "note-composer": true,
  "command-palette": true,
  "slash-command": false,
  "editor-status": true,
  "bookmarks": true,
  "zk-prefixer": false,
  "random-note": false,
  "outline": true,
  "word-count": true,
  "slides": false,
  "audio-recorder": false,
  "workspaces": false,
  "file-recovery": true,
  "publish": false,
  "sync": true,
  "bases": true,
  "webviewer": false
}
```

### `.obsidian/workspace.json`  (5.3KB)
```
{
  "main": {
    "id": "161051c3597aa57c",
    "type": "split",
    "children": [
      {
        "id": "8758ffccdb75be11",
        "type": "tabs",
        "children": [
          {
            "id": "6c0b639f91eef690",
            "type": "leaf",
            "state": {
              "type": "markdown",
              "state": {
                "file": "summary.md",
                "mode": "source",
                "source": false,
                "backlinks": null,
                "propertiesDisplay": null,
                "inlineTitle": null
              },
              "icon": "lucide-file",
              "title": "summary"
            }
          }
        ]
      }
    ],
    "direction": "vertical"
  },
  "left": {
    "id": "335d7c30e63e70ba",
    "type": "split",
    "children": [
      {
        "id": "d79c31d0f1f5b406",
        "type": "tabs",
        "children": [
          {
            "id": "36012535bf723607",
            "type": "leaf",
            "state": {
              "type": "file-explorer",
              "state": {
                "sortOrder": "alphabetical",
                "autoReveal": false,
                "showSearch": false,
                "searchQuery": ""
              },
              "icon": "lucide-folder-closed",
              "title": "Файловый менеджер"
            }
          },
          {
            "id": "946ed8f8eb1b50bb",
            "type": "leaf",
            "state": {
              "type": "search",
              "state": {
                "query": "",
                "matchingCase": false,
                "explainSearch": false,
                "collapseAll": false,
                "extraContext": false,
                "sortOrder": "byRelevance"
              },
              "icon": "lucide-search",
              "title": "Поиск"
            }
          },
          {
            "id": "ec0d1293cfd11d91",
            "type": "leaf",
            "state": {
              "type": "bookmarks",
              "state": {
                "showSearch": false,
                "searchQuery": ""
              },
              "icon": "lucide-bookmark",
              "title": "Закладки"
            }
          }
        ]
      }
    ],
    "direction": "horizontal",
    "width": 300
  },
  "right": {
    "id": "a120f7bdd61b1362",
    "type": "split",
    "children": [
      {
        "id": "53e25d256fec7964",
        "type": "tabs",
        "children": [
          {
            "id": "154e6ce40764c5d5",
            "type": "leaf",
            "state": {
              "type": "backlink",
              "state": {
                "file": "summary.md",
                "collapseAll": false,
                "extraContext": false,
                "sortOrder": "alphabetical",
                "showSearch": false,
                "searchQuery": "",
                "backlinkCollapsed": false,
                "unlinkedCollapsed": true
              },
              "icon": "links-coming-in",
              "title": "Обратные ссылки"
            }
          },
          {
            "id": "f567ef9aabeb1edd",
            "type": "leaf",
            "state": {
              "type": "outgoing-link",
              "state": {
                "file": "summary.md",
                "linksCollapsed": false,
                "unlinkedCollapsed": true
              },
              "icon": "links-going-out",
              "title": "Исходящие ссылки"
            }
          },
          {
            "id": "ec042be3ab4fe41b",
            "type": "leaf",
            "state": {
              "type": "tag",
              "state": {
                "sortOrder": "frequency",
                "useHierarchy": true,
                "showSearch": false,
                "searchQuery": ""
              },
              "icon": "lucide-tags",
              "title": "Теги"
            }
          },
          {
            "id": "f8b7728282777161",
            "type": "leaf",
            "state": {
              "type": "all-properties",
              "state": {
                "sortOrder": "frequency",
                "showSearch": false,
                "searchQuery": ""
              },
              "icon": "lucide-archive",
              "title": "Все свойства"
            }
          },
          {
            "id": "b983a8ef24f5a25b",
            "type": "leaf",
            "state": {
              "type": "outline",
              "state": {
                "file": "summary.md",
                "followCursor": false,
                "showSearch": false,
                "searchQuery": ""
              },
              "icon": "lucide-list",
              "title": "Структура"
            }
          }
        ]
      }
    ],
    "direction": "horizontal",
    "width": 300,
    "collapsed": true
  },
  "left-ribbon": {
    "hiddenItems": {
      "switcher:Меню быстрого перехода": false,
      "graph:Граф": false,
      "canvas:Создать новый холст": false,
      "daily-notes:Сегодняшняя заметка": false,
      "templates:Вставить шаблон": false,
      "command-palette:Открыть палитру команд": false,
      "bases:Создать новую базу": false
    }
  },
  "active": "6c0b639f91eef690",
  "lastOpenFiles": []
}
```

### `index.html`  (1.0KB)
```
<!DOCTYPE html>
<html lang="ru">
<head>
  <meta charset="utf-8">
  <meta name="viewport"
        content="width=device-width, initial-scale=1,
                 maximum-scale=1, user-scalable=no,
                 viewport-fit=cover">
  <meta name="apple-mobile-web-app-capable" content="yes">
  <meta name="mobile-web-app-capable" content="yes">
  <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
  <meta name="theme-color" content="#000000">
  <title>Game</title>
  <link rel="stylesheet" href="style.css">
</head>
<body>
  <div id="app">
    <canvas id="game"></canvas>
  </div>

  <!-- Показывается, пока устройство в портретной ориентации -->
  <div id="rotate-overlay">
    <div class="rotate-icon">📱</div>
    <p>Поверните устройство горизонтально</p>
  </div>

  <noscript>Требуется включённый JavaScript.</noscript>
  <script src="js/main.js" defer></script>
</body>
</html>
```

### `js/main.js`  (21.4KB)
```
'use strict';

// ============================================================
//  КОНФИГУРАЦИЯ
// ============================================================
const CONFIG = {
  baseWidth: 480,
  baseHeight: 270,
  portraitRatio: 1.0,

  // Арена
  tileSize: 16,
  arenaCols: 40,
  arenaRows: 24,
  wallThickness: 16,

  // Игрок
  playerSize: 12,
  playerSpeed: 130,
  playerMaxHp: 100,

  // Смерть
  respawnDelay: 1.5,        // секунд до респавна (в будущем — возврат в гараж)

  // Джойстик
  joystickRadius: 44,
  joystickKnobRadius: 18,
  joystickDeadzone: 0.15,
};

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

const CANNON_OFFSETS = [
  { x:  7, y:  0 },
  { x:  5, y:  5 },
  { x:  0, y:  7 },
  { x: -5, y:  5 },
  { x: -7, y:  0 },
  { x: -5, y: -5 },
  { x:  0, y: -7 },
  { x:  5, y: -5 },
];

// ============================================================
//  ЭКРАН
// ============================================================
class ScreenManager {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });

    this.canvas.width  = CONFIG.baseWidth;
    this.canvas.height = CONFIG.baseHeight;
    this.ctx.imageSmoothingEnabled = false;

    this.scale = 1;
    this.rect = { left: 0, top: 0, width: 0, height: 0 };
    this.overlay = document.getElementById('rotate-overlay');

    this.onResize = this.onResize.bind(this);
    window.addEventListener('resize', this.onResize);
    window.addEventListener('orientationchange', this.onResize);
    if (screen.orientation) screen.orientation.addEventListener('change', this.onResize);
    if (window.visualViewport) window.visualViewport.addEventListener('resize', this.onResize);

    this.onResize();
  }

  get isPortrait() {
    return window.innerHeight > window.innerWidth * CONFIG.portraitRatio;
  }

  onResize() {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const scale = Math.min(vw / CONFIG.baseWidth, vh / CONFIG.baseHeight);
    this.scale = scale;

    this.canvas.style.width  = Math.floor(CONFIG.baseWidth  * scale) + 'px';
    this.canvas.style.height = Math.floor(CONFIG.baseHeight * scale) + 'px';
    this.overlay.classList.toggle('visible', this.isPortrait);

    const r = this.canvas.getBoundingClientRect();
    this.rect = { left: r.left, top: r.top, width: r.width, height: r.height };
  }

  clientToBase(clientX, clientY) {
    return {
      x: (clientX - this.rect.left) / this.scale,
      y: (clientY - this.rect.top)  / this.scale,
    };
  }
}

// ============================================================
//  ВВОД
// ============================================================
class InputManager {
  constructor(screen) {
    this.screen = screen;
    this.keys = new Set();
    this.pointers = new Map();

    // Клавиши, срабатывающие по нажатию (edge-triggered)
    this.justPressed = new Set();

    // --- Мышь (для прицеливания на десктопе) ---
    this.mouseScreenX = 0;
    this.mouseScreenY = 0;
    this.mouseEverMoved = false;

    window.addEventListener('keydown', (e) => {
      if (!this.keys.has(e.code)) {
        this.justPressed.add(e.code);
      }
      this.keys.add(e.code);
      if (['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Space'].includes(e.code)) {
        e.preventDefault();
      }
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => {
      this.keys.clear();
      this.pointers.clear();
    });

    window.addEventListener('pointerdown', (e) => {
      this.pointers.set(e.pointerId, {
        x: e.clientX, y: e.clientY,
        startX: e.clientX, startY: e.clientY,
      });
    });
    window.addEventListener('pointermove', (e) => {
      const p = this.pointers.get(e.pointerId);
      if (p) { p.x = e.clientX; p.y = e.clientY; }

      // Трекаем мышь (только pointerType === 'mouse', не touch)
      if (e.pointerType === 'mouse') {
        this.mouseScreenX = e.clientX;
        this.mouseScreenY = e.clientY;
        this.mouseEverMoved = true;
      }
    });
    const end = (e) => this.pointers.delete(e.pointerId);
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
  }

  // Вызывается из Game.update() в конце кадра — сбрасывает edge-состояния
  endFrame() {
    this.justPressed.clear();
  }

  wasPressed(code) {
    return this.justPressed.has(code);
  }

  isDown(dir) {
    switch (dir) {
      case 'left':  return this.keys.has('ArrowLeft')  || this.keys.has('KeyA');
      case 'right': return this.keys.has('ArrowRight') || this.keys.has('KeyD');
      case 'up':    return this.keys.has('ArrowUp')    || this.keys.has('KeyW');
      case 'down':  return this.keys.has('ArrowDown')  || this.keys.has('KeyS');
    }
    return false;
  }

  _findLeftPointer() {
    for (const p of this.pointers.values()) {
      if (p.startX < window.innerWidth / 2) return p;
    }
    return null;
  }

  _findRightPointer() {
    for (const p of this.pointers.values()) {
      if (p.startX >= window.innerWidth / 2) return p;
    }
    return null;
  }

  getJoystick() {
    const pointer = this._findLeftPointer();
    if (!pointer) return null;

    const base = this.screen.clientToBase(pointer.startX, pointer.startY);
    const cur  = this.screen.clientToBase(pointer.x, pointer.y);

    const dx = cur.x - base.x;
    const dy = cur.y - base.y;
    const len = Math.hypot(dx, dy);
    const maxR = CONFIG.joystickRadius;
    const clampedLen = Math.min(len, maxR);

    const knobOffsetX = len > 0 ? dx / len * clampedLen : 0;
    const knobOffsetY = len > 0 ? dy / len * clampedLen : 0;

    const active = len > maxR * CONFIG.joystickDeadzone;
...[пропущено 307 строк]...
    ctx.translate(-camX, -camY);
    this.renderArena(ctx, camX, camY, viewW, viewH);
    this.player.render(ctx);
    ctx.restore();

    this.renderHUD(ctx);
    this.renderHealthBar(ctx);
    this.renderJoystick(ctx);
    if (this.player.isDead) this.renderDeathOverlay(ctx);
  }

  renderArena(ctx, camX, camY, viewW, viewH) {
    const ts = CONFIG.tileSize;
    const cols = CONFIG.arenaCols;
    const rows = CONFIG.arenaRows;

    const startCol = Math.max(0, Math.floor(camX / ts));
    const endCol   = Math.min(cols, Math.ceil((camX + viewW) / ts));
    const startRow = Math.max(0, Math.floor(camY / ts));
    const endRow   = Math.min(rows, Math.ceil((camY + viewH) / ts));

    for (let row = startRow; row < endRow; row++) {
      for (let col = startCol; col < endCol; col++) {
        const isWall = row === 0 || row === rows - 1 || col === 0 || col === cols - 1;
        const even = ((row + col) & 1) === 0;

        let color;
        if (isWall) {
          color = even ? '#3d424d' : '#343944';
        } else {
          color = even ? '#242933' : '#20242d';
        }
        ctx.fillStyle = color;
        ctx.fillRect(col * ts, row * ts, ts, ts);

        if (!isWall && ((col * 7 + row * 11) % 13 === 0)) {
          ctx.fillStyle = '#1a1e26';
          ctx.fillRect(col * ts + ts / 2 - 1, row * ts + ts / 2 - 1, 2, 2);
        }
      }
    }

    ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
    ctx.fillRect(ts, ts, 2, (rows - 2) * ts);
    ctx.fillRect(ts, ts, (cols - 2) * ts, 2);

    ctx.strokeStyle = '#5a5f6a';
    ctx.lineWidth = 1;
    ctx.strokeRect(0.5, 0.5, cols * ts - 1, rows * ts - 1);
  }

  // Полоса здоровья в левом верхнем углу
  renderHealthBar(ctx) {
    const barX = 6;
    const barY = 42;   // под HUD-панелью
    const barW = 120;
    const barH = 10;

    const hp = this.player.hp;
    const maxHp = this.player.maxHp;
    const ratio = maxHp > 0 ? hp / maxHp : 0;

    // Фон
    ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
    ctx.fillRect(barX - 1, barY - 1, barW + 2, barH + 2);

    // Пустая шкала
    ctx.fillStyle = '#3a1a1a';
    ctx.fillRect(barX, barY, barW, barH);

    // Заполнение — цвет зависит от доли HP
    let fillColor;
    if (ratio > 0.6)      fillColor = '#4ec36b';
    else if (ratio > 0.3) fillColor = '#e8b44a';
    else                  fillColor = '#d24a4a';

    ctx.fillStyle = fillColor;
    ctx.fillRect(barX, barY, Math.round(barW * ratio), barH);

    // Обводка
    ctx.strokeStyle = '#0d0d12';
    ctx.lineWidth = 1;
    ctx.strokeRect(barX - 0.5, barY - 0.5, barW + 1, barH + 1);

    // Число HP
    ctx.fillStyle = '#fff6d0';
    ctx.font = '8px monospace';
    ctx.textBaseline = 'top';
    ctx.fillText(`${Math.max(0, Math.round(hp))}/${maxHp}`, barX + 2, barY + 1);
  }

  renderJoystick(ctx) {
    // Левый — движение (жёлтый)
    const moveJoy = this.input.getJoystick();
    if (moveJoy) {
      this._drawJoystick(ctx, moveJoy,
        'rgba(232, 180, 74, 0.6)', '#e8b44a');
    }

    // Правый — прицел (синий)
    const aimJoy = this.input.getAimJoystick();
    if (aimJoy) {
      this._drawJoystick(ctx, aimJoy,
        'rgba(74, 157, 232, 0.6)', '#4a9de8');
    }
  }

  _drawJoystick(ctx, joy, fillColor, strokeColor) {
    ctx.beginPath();
    ctx.arc(joy.baseX, joy.baseY, CONFIG.joystickRadius, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(joy.knobX, joy.knobY, CONFIG.joystickKnobRadius, 0, Math.PI * 2);
    ctx.fillStyle = fillColor;
    ctx.fill();
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  renderHUD(ctx) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
    ctx.fillRect(0, 0, 168, 36);

    ctx.fillStyle = '#cfd3dc';
    ctx.font = '8px monospace';
    ctx.textBaseline = 'top';

    ctx.fillText(`POS ${Math.round(this.player.x)},${Math.round(this.player.y)}`, 6, 6);
    ctx.fillText(`CAM ${Math.round(this.camera.x)},${Math.round(this.camera.y)}`, 6, 16);
    ctx.fillText(`H=dmg J=heal K=kill R=reset`, 6, 26);
  }

  renderDeathOverlay(ctx) {
    // Затемнение
    ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
    ctx.fillRect(0, 0, CONFIG.baseWidth, CONFIG.baseHeight);

    // Заголовок
    ctx.fillStyle = '#d24a4a';
    ctx.font = 'bold 24px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('РОБОТ УНИЧТОЖЕН', CONFIG.baseWidth / 2, CONFIG.baseHeight / 2 - 10);

    // Таймер до возврата
    const left = Math.max(0, CONFIG.respawnDelay - this.deathTimer);
    ctx.fillStyle = '#cfd3dc';
    ctx.font = '10px monospace';
    ctx.fillText(
      `Возврат через ${left.toFixed(1)}с…`,
      CONFIG.baseWidth / 2, CONFIG.baseHeight / 2 + 14
    );

    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
  }
}

// ============================================================
//  FULLSCREEN + LOCK ORIENTATION
// ============================================================
let enteredFullscreen = false;

async function enterFullscreenAndLock() {
  if (enteredFullscreen) return;
  enteredFullscreen = true;

  try {
    const el = document.documentElement;
    if (!document.fullscreenElement && el.requestFullscreen) {
      await el.requestFullscreen({ navigationUI: 'hide' });
    }
  } catch (_) {}

  try {
    if (screen.orientation && screen.orientation.lock) {
      await screen.orientation.lock('landscape');
    }
  } catch (_) {}
}

window.addEventListener('pointerdown', enterFullscreenAndLock, { once: true });

// ============================================================
//  BOOTSTRAP
// ============================================================
window.addEventListener('DOMContentLoaded', () => {
  const canvas = document.getElementById('game');
  const screen = new ScreenManager(canvas);
  const input  = new InputManager(screen);
  const game   = new Game(screen, input);

  window.__game = { screen, input, game, CONFIG };
});
```

### `make_summary.py`  (10.2KB)
```
#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
make_summary.py — собирает сводку проекта для передачи в чат DeepSeek.

Использование:
    python make_summary.py                # текущая папка
    python make_summary.py ./my_project   # указанная папка
    python make_summary.py -o summary.md  # записать в файл
"""

import argparse
import os
import sys
from datetime import datetime
from pathlib import Path

# --- Настройки ---
DESCRIPTION_FILES = ["project.txt", "README.md", "README.txt", "description.txt", "spec.txt"]
CODE_EXT = {
    ".py", ".js", ".ts", ".tsx", ".jsx", ".cs", ".cpp", ".c", ".h", ".hpp",
    ".java", ".kt", ".go", ".rs", ".rb", ".php", ".lua", ".gd", ".shader",
    ".sql", ".html", ".css", ".scss", ".sass", ".json", ".yaml", ".yml",
    ".toml", ".xml", ".sh", ".bat", ".ps1", ".gd", ".tscn", ".tres", ".unity",
}
IGNORE_DIRS = {
    ".git", ".svn", ".hg", "node_modules", "__pycache__", ".venv", "venv",
    "env", ".env", "dist", "build", "out", "bin", "obj", ".idea", ".vscode",
    ".vs", "Library", "Temp", "Logs", "obj", "gradle", ".gradle", ".next",
    ".nuxt", "coverage", ".pytest_cache", ".mypy_cache",
}
IGNORE_FILES = {
    ".DS_Store", "Thumbs.db", "*.pyc", "*.pyo", "*.class", "*.o", "*.obj",
    "*.log", "*.tmp", "*.cache",
}

MAX_FILE_BYTES = 200_000         # файлы больше этого — только метаданные
MAX_CODE_LINES = 400             # если файл длиннее — показываем первые/последние
MAX_TOTAL_CODE_BYTES = 800_000   # общий лимит на код, чтобы сводка не распухла


def human_size(n: int) -> str:
    for unit in ("B", "KB", "MB", "GB"):
        if n < 1024:
            return f"{n:.1f}{unit}"
        n /= 1024
    return f"{n:.1f}TB"


def should_skip_file(name: str) -> bool:
    for pat in IGNORE_FILES:
        if pat.startswith("*"):
            if name.endswith(pat[1:]):
                return True
        elif name == pat:
            return True
    return False


def build_tree(root: Path, prefix: str = "", is_last: bool = True,
               out: list | None = None, depth: int = 0, max_depth: int = 5):
    """Строит ASCII-дерево проекта."""
    if out is None:
        out = []
    if depth > max_depth:
        return out
    try:
        entries = sorted(
            [e for e in root.iterdir()
             if not (e.is_dir() and e.name in IGNORE_DIRS)
             and not (e.is_file() and should_skip_file(e.name))],
            key=lambda e: (not e.is_dir(), e.name.lower())
        )
    except PermissionError:
        out.append(f"{prefix}└── [нет доступа]")
        return out

    for i, entry in enumerate(entries):
        last = (i == len(entries) - 1)
        connector = "└── " if last else "├── "
        if entry.is_dir():
            out.append(f"{prefix}{connector}{entry.name}/")
            build_tree(entry, prefix + ("    " if last else "│   "),
                       last, out, depth + 1, max_depth)
        else:
            try:
                size = entry.stat().st_size
                out.append(f"{prefix}{connector}{entry.name}  ({human_size(size)})")
            except OSError:
                out.append(f"{prefix}{connector}{entry.name}")
    return out


def read_text(path: Path, max_bytes: int | None = None) -> str | None:
    """Пытается прочитать файл как UTF-8, иначе как cp1251."""
    try:
        data = path.read_bytes()
        if max_bytes is not None and len(data) > max_bytes:
            data = data[:max_bytes] + "\n...[обрезано]...".encode("utf-8")
        for enc in ("utf-8", "utf-8-sig", "cp1251", "latin-1"):
            try:
                return data.decode(enc)
            except UnicodeDecodeError:
                continue
    except OSError:
        return None
    return None


def clip_code(text: str, max_lines: int) -> str:
    lines = text.splitlines()
    if len(lines) <= max_lines:
        return text
    head = lines[: max_lines // 2]
    tail = lines[-(max_lines // 2):]
    return "\n".join(head + [f"...[пропущено {len(lines) - max_lines} строк]..."] + tail)


def collect_descriptions(root: Path) -> list[tuple[Path, str]]:
    """Ищет файлы описания проекта и возвращает (путь, содержимое)."""
    found = []
    # сначала в корне
    for name in DESCRIPTION_FILES:
        p = root / name
        if p.is_file():
            text = read_text(p)
            if text:
                found.append((p, text))
    # затем в подпапках (docs/, и т.п.), но без дублей по имени
    seen = {p.name.lower() for p, _ in found}
    for p in root.rglob("*"):
        if not p.is_file():
            continue
        if any(part in IGNORE_DIRS for part in p.parts):
            continue
        if p.name.lower() in {n.lower() for n in DESCRIPTION_FILES}:
            if p.name.lower() in seen:
                continue
            text = read_text(p)
            if text:
                found.append((p, text))
                seen.add(p.name.lower())
    return found


def collect_code_files(root: Path) -> list[Path]:
    files = []
    for p in root.rglob("*"):
        if not p.is_file():
            continue
        if any(part in IGNORE_DIRS for part in p.parts):
            continue
        if should_skip_file(p.name):
            continue
        if p.suffix.lower() in CODE_EXT:
            files.append(p)
    return sorted(files)


def build_summary(root: Path) -> str:
    root = root.resolve()
    lines: list[str] = []
    now = datetime.now().strftime("%Y-%m-%d %H:%M")

    lines.append(f"# Сводка проекта `{root.name}`")
    lines.append("")
    lines.append(f"_Сгенерировано: {now}_")
    lines.append(f"_Путь: `{root}`_")
    lines.append("")

    # --- 1. Описание проекта ---
    descriptions = collect_descriptions(root)
    if descriptions:
        lines.append("## 1. Описание проекта")
        for p, text in descriptions:
            rel = p.relative_to(root).as_posix()
            lines.append("")
            lines.append(f"### 📄 `{rel}`")
            lines.append("```")
            lines.append(text.rstrip())
            lines.append("```")
        lines.append("")
    else:
        lines.append("## 1. Описание проекта")
        lines.append("")
        lines.append("_Файл описания (project.txt / README.md) не найден._")
        lines.append("")

    # --- 2. Структура ---
    lines.append("## 2. Структура папок и файлов")
    lines.append("")
    lines.append("```")
    lines.append(f"{root.name}/")
    lines.extend(build_tree(root))
    lines.append("```")
    lines.append("")

    # --- 3. Код ---
    code_files = collect_code_files(root)
    lines.append(f"## 3. Исходный код ({len(code_files)} файлов)")
    lines.append("")

    total_bytes = 0
    skipped = []
    for p in code_files:
        rel = p.relative_to(root).as_posix()
        try:
            size = p.stat().st_size
        except OSError:
            continue

        if size > MAX_FILE_BYTES:
            skipped.append((rel, size))
            continue
        if total_bytes + size > MAX_TOTAL_CODE_BYTES:
            skipped.append((rel, size))
            continue

        text = read_text(p)
        if text is None:
            skipped.append((rel, size))
            continue

        total_bytes += size
        lines.append(f"### `{rel}`  ({human_size(size)})")
        lines.append("```")
        lines.append(clip_code(text.rstrip(), MAX_CODE_LINES))
        lines.append("```")
        lines.append("")

    if skipped:
        lines.append("### ⚠️ Файлы, не включённые в сводку (слишком большие)")
        lines.append("")
        for rel, size in skipped:
            lines.append(f"- `{rel}` ({human_size(size)})")
        lines.append("")

    # --- 4. Итог ---
    lines.append("## 4. Метаданные")
    lines.append("")
    lines.append(f"- Файлов кода: **{len(code_files)}**")
    lines.append(f"- Всего описаний проекта: **{len(descriptions)}**")
    lines.append(f"- Включено кода: **{human_size(total_bytes)}**")
    lines.append("")
    lines.append("---")
    lines.append("")
    lines.append("**Контекст для продолжения работы:**")
    lines.append("Продолжаем разработку проекта описанного выше. "
                 "Учитывай описание из раздела 1, существующую структуру из раздела 2 "
                 "и уже написанный код из раздела 3.")
    lines.append("")

    return "\n".join(lines)


def main():
    ap = argparse.ArgumentParser(description="Собрать сводку проекта для DeepSeek.")
    ap.add_argument("path", nargs="?", default=".", help="Папка проекта (по умолчанию текущая)")
    ap.add_argument("-o", "--output", default=None, help="Файл для записи (по умолчанию stdout)")
    ap.add_argument("--max-depth", type=int, default=5, help="Глубина дерева")
    args = ap.parse_args()

    root = Path(args.path)
    if not root.is_dir():
        print(f"Ошибка: не найдена папка {root}", file=sys.stderr)
        sys.exit(1)

    summary = build_summary(root)

    if args.output:
        out = Path(args.output)
        out.write_text(summary, encoding="utf-8")
        print(f"✅ Сводка записана: {out}  ({human_size(out.stat().st_size)})",
              file=sys.stderr)
        print(f"   Строк: {summary.count(chr(10)) + 1}", file=sys.stderr)
    else:
        sys.stdout.reconfigure(encoding="utf-8")
        print(summary)


if __name__ == "__main__":
    main()
```

### `style.css`  (1.4KB)
```
* {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
}

html, body {
  width: 100%;
  height: 100%;
  overflow: hidden;
  background: #000;
  touch-action: none;
  overscroll-behavior: none;
  -webkit-user-select: none;
  user-select: none;
  -webkit-tap-highlight-color: transparent;
  -webkit-touch-callout: none;
}

#app {
  position: fixed;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #000;
}

#game {
  display: block;
  background: #0d0d12;
  touch-action: none;
  /* Ключ к pixel-art: без сглаживания при апскейле */
  image-rendering: pixelated;
  image-rendering: crisp-edges;
}

/* Оверлей «поверни устройство» */
#rotate-overlay {
  position: fixed;
  inset: 0;
  display: none;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 24px;
  padding: 24px;
  background: #0d0d12;
  color: #cfd3dc;
  font-family: system-ui, -apple-system, sans-serif;
  font-size: 18px;
  text-align: center;
  z-index: 100;
}

#rotate-overlay.visible {
  display: flex;
}

.rotate-icon {
  font-size: 64px;
  line-height: 1;
  animation: rotate-hint 2s ease-in-out infinite;
}

@keyframes rotate-hint {
  0%, 100% { transform: rotate(0deg); }
  50%      { transform: rotate(90deg); }
}
```

## 4. Метаданные

- Файлов кода: **8**
- Всего описаний проекта: **1**
- Включено кода: **39.9KB**

---

**Контекст для продолжения работы:**
Продолжаем разработку проекта описанного выше. Учитывай описание из раздела 1, существующую структуру из раздела 2 и уже написанный код из раздела 3.
