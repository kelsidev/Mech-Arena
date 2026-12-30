# Сводка проекта `Mech Arena`

_Сгенерировано: 2026-12-30 13:43_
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
```

## 2. Структура папок и файлов

```
Mech Arena/
├── js/
│   └── main.js  (18.0KB)
├── index.html  (1.0KB)
├── make_summary.py  (10.2KB)
├── project.txt  (3.5KB)
└── style.css  (1.4KB)
```

## 3. Исходный код (4 файлов)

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

### `js/main.js`  (18.0KB)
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

    return {
      baseX: base.x,
      baseY: base.y,
      knobX: base.x + knobOffsetX,
      knobY: base.y + knobOffsetY,
      vectorX: active ? dx / len : 0,
      vectorY: active ? dy / len : 0,
      magnitude: active ? Math.min(1, len / maxR) : 0,
    };
  }

  getMoveVector() {
    const joy = this.getJoystick();
    if (joy && joy.magnitude > 0) {
      return { x: joy.vectorX, y: joy.vectorY, magnitude: joy.magnitude };
    }

    let dx = 0, dy = 0;
...[пропущено 208 строк]...
  }

  render() {
    const ctx = this.screen.ctx;
    const viewW = CONFIG.baseWidth;
    const viewH = CONFIG.baseHeight;
    const camX = Math.round(this.camera.x);
    const camY = Math.round(this.camera.y);

    ctx.fillStyle = '#0d0d12';
    ctx.fillRect(0, 0, viewW, viewH);

    ctx.save();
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
    const joy = this.input.getJoystick();
    if (!joy) return;

    ctx.beginPath();
    ctx.arc(joy.baseX, joy.baseY, CONFIG.joystickRadius, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(joy.knobX, joy.knobY, CONFIG.joystickKnobRadius, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(232, 180, 74, 0.6)';
    ctx.fill();
    ctx.strokeStyle = '#e8b44a';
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

- Файлов кода: **4**
- Всего описаний проекта: **1**
- Включено кода: **30.6KB**

---

**Контекст для продолжения работы:**
Продолжаем разработку проекта описанного выше. Учитывай описание из раздела 1, существующую структуру из раздела 2 и уже написанный код из раздела 3.
