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

  getAimJoystick() {
    const pointer = this._findRightPointer();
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
    if (this.isDown('left'))  dx -= 1;
    if (this.isDown('right')) dx += 1;
    if (this.isDown('up'))    dy -= 1;
    if (this.isDown('down'))  dy += 1;

    if (dx === 0 && dy === 0) return { x: 0, y: 0, magnitude: 0 };

    const len = Math.hypot(dx, dy);
    return { x: dx / len, y: dy / len, magnitude: 1 };
  }

  // Мышь считается активным прицелом, только если курсор внутри canvas
  hasMouseAim() {
    if (!this.mouseEverMoved) return false;
    const r = this.screen.rect;
    return this.mouseScreenX >= r.left && this.mouseScreenX <= r.left + r.width &&
           this.mouseScreenY >= r.top  && this.mouseScreenY <= r.top  + r.height;
  }

  getMouseBasePos() {
    return this.screen.clientToBase(this.mouseScreenX, this.mouseScreenY);
  }
}

// ============================================================
//  РОБОТ (игрок)
// ============================================================
class Player {
  constructor(x, y) {
    this.x = x;
    this.y = y;
    this.size = CONFIG.playerSize;
    this.speed = CONFIG.playerSpeed;

    // --- Здоровье ---
    this.maxHp = CONFIG.playerMaxHp;
    this.hp = this.maxHp;
    this.invulnerable = false;   // i-frames (используем в будущем)
    this.hitFlash = 0;           // таймер визуальной вспышки при уроне

    // --- Поворот ---
    this.angle = 0;
    this.facing8 = 0;
    this.aimAngle = null;
  }

  get isDead() {
    return this.hp <= 0;
  }

  setAimAngle(angle) {
    this.aimAngle = angle;
  }

  // Возвращает true, если урон был применён
  takeDamage(amount) {
    if (this.isDead) return false;
    if (this.invulnerable) return false;
    if (amount <= 0) return false;

    this.hp = clamp(this.hp - amount, 0, this.maxHp);
    this.hitFlash = 0.15;
    return true;
  }

  heal(amount) {
    if (this.isDead) return false;
    if (amount <= 0) return false;
    const before = this.hp;
    this.hp = clamp(this.hp + amount, 0, this.maxHp);
    return this.hp > before;
  }

  revive() {
    this.hp = this.maxHp;
    this.hitFlash = 0;
    this.invulnerable = false;
  }

  update(dt, input, world) {
    if (this.hitFlash > 0) {
      this.hitFlash = Math.max(0, this.hitFlash - dt);
    }

    // Мёртвый робот не двигается
    if (this.isDead) return;

    const move = input.getMoveVector();

    if (move.magnitude > 0) {
      this.x += move.x * this.speed * move.magnitude * dt;
      this.y += move.y * this.speed * move.magnitude * dt;

      if (this.aimAngle === null) {
        this.angle = Math.atan2(move.y, move.x);
      }
    }

    if (this.aimAngle !== null) {
      this.angle = this.aimAngle;
    }

    this.facing8 = ((Math.round(this.angle / (Math.PI / 4)) % 8) + 8) % 8;

    const half = this.size / 2;
    const minX = CONFIG.wallThickness + half;
    const maxX = world.width  - CONFIG.wallThickness - half;
    const minY = CONFIG.wallThickness + half;
    const maxY = world.height - CONFIG.wallThickness - half;

    this.x = clamp(this.x, minX, maxX);
    this.y = clamp(this.y, minY, maxY);
  }

  render(ctx) {
    const x = Math.round(this.x);
    const y = Math.round(this.y);
    const half = this.size / 2;

    if (this.isDead) {
      // Потухший робот
      ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
      ctx.fillRect(x - half + 2, y - half + 2, this.size, this.size);
      ctx.fillStyle = '#2a2a2a';
      ctx.fillRect(x - half, y - half, this.size, this.size);
      ctx.fillStyle = '#3a1414';
      ctx.fillRect(x - half + 1, y - half + 1, this.size - 2, this.size - 2);
      return;
    }

    // Тень
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.fillRect(x - half + 2, y - half + 2, this.size, this.size);

    // Вспышка урона (перекрывает цвета корпуса)
    const flashed = this.hitFlash > 0;

    // Корпус
    ctx.fillStyle = flashed ? '#a83a3a' : '#2d3540';
    ctx.fillRect(x - half, y - half, this.size, this.size);

    // Внутренняя панель
    ctx.fillStyle = flashed ? '#d24a4a' : '#3d4653';
    ctx.fillRect(x - half + 1, y - half + 1, this.size - 2, this.size - 2);

    // Пушка
    const c = CANNON_OFFSETS[this.facing8];
    ctx.fillStyle = '#e8b44a';
    ctx.fillRect(x + c.x - 2, y + c.y - 2, 4, 4);

    // Блик
    ctx.fillStyle = '#fff6d0';
    ctx.fillRect(x + c.x - 1, y + c.y - 1, 2, 2);
  }
}

// ============================================================
//  ИГРА
// ============================================================
class Game {
  constructor(screen, input) {
    this.screen = screen;
    this.input = input;

    this.world = {
      width:  CONFIG.arenaCols * CONFIG.tileSize,
      height: CONFIG.arenaRows * CONFIG.tileSize,
    };

    this.player = new Player(this.world.width / 2, this.world.height / 2);
    this.camera = { x: 0, y: 0 };

    // Пауза перед респавном
    this.deathTimer = 0;

    this.lastTime = performance.now();
    this.raf = this.raf.bind(this);
    requestAnimationFrame(this.raf);
  }

  raf(now) {
    const dt = Math.min((now - this.lastTime) / 1000, 0.1);
    this.lastTime = now;
    this.update(dt);
    this.render();
    requestAnimationFrame(this.raf);
  }

  update(dt) {
    // --- Debug-клавиши ---
    if (this.input.wasPressed('KeyH')) this.player.takeDamage(10);
    if (this.input.wasPressed('KeyJ')) this.player.heal(10);
    if (this.input.wasPressed('KeyK')) this.player.takeDamage(this.player.maxHp);
    if (this.input.wasPressed('KeyR')) this.respawn();

    // --- Смерть / респавн ---
    if (this.player.isDead) {
      this.deathTimer += dt;
      if (this.deathTimer >= CONFIG.respawnDelay) {
        this.respawn();
      }
    } else {
      this.deathTimer = 0;
    }

    // --- Прицеливание (задача 5) ---
    this.player.setAimAngle(this._computeAimAngle());

    this.player.update(dt, this.input, this.world);

    const viewW = CONFIG.baseWidth;
    const viewH = CONFIG.baseHeight;
    this.camera.x = clamp(this.player.x - viewW / 2, 0, this.world.width  - viewW);
    this.camera.y = clamp(this.player.y - viewH / 2, 0, this.world.height - viewH);

    this.input.endFrame();
  }

  // Возвращает угол прицела (радианы) или null → поворот по движению
  _computeAimAngle() {
    // 1. Правый джойстик (тач / мышь-драг) — приоритет
    const aimJoy = this.input.getAimJoystick();
    if (aimJoy && aimJoy.magnitude > 0) {
      return Math.atan2(aimJoy.vectorY, aimJoy.vectorX);
    }

    // 2. Мышь: от игрока к курсору (мировые координаты)
    if (this.input.hasMouseAim()) {
      const m = this.input.getMouseBasePos();
      const worldX = m.x + this.camera.x;
      const worldY = m.y + this.camera.y;
      const dx = worldX - this.player.x;
      const dy = worldY - this.player.y;
      if (dx * dx + dy * dy > 1) {   // защита от atan2(0,0)
        return Math.atan2(dy, dx);
      }
    }

    return null;
  }

  respawn() {
    this.player.revive();
    this.player.x = this.world.width / 2;
    this.player.y = this.world.height / 2;
    this.deathTimer = 0;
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