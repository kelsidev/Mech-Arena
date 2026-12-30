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

  // Противник
  enemySize: 12,
  enemySpeed: 60,
  enemyMaxHp: 30,

  // Смерть
  respawnDelay: 1.5,

  // Джойстик
  joystickRadius: 44,
  joystickKnobRadius: 18,
  joystickDeadzone: 0.15,

  // Оружие
  weaponMuzzleOffset: 8,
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
//  ОРУЖИЕ
// ============================================================
const WEAPONS = {
  machineGun: {
    name: 'Machine Gun',
    fireRate: 10,
    damage: 5,
    bulletSpeed: 420,
    spread: 0.06,
    pellets: 1,
    bulletLife: 1.0,
    bulletSize: 3,
    color: '#ffdd55',
    muzzleOffset: CONFIG.weaponMuzzleOffset,
    magazineSize: 30,
    reloadTime: 1.5,
  },
  // Тяжёлый пулемёт — высокий темп, большой барабан, долгая перезарядка
  heavyMG: {
    name: 'Пулемёт',
    fireRate: 15,
    damage: 5,
    bulletSpeed: 380,
    spread: 0.15,
    pellets: 1,
    bulletLife: 0.85,
    bulletSize: 3,
    color: '#ff9933',
    muzzleOffset: CONFIG.weaponMuzzleOffset,
    magazineSize: 100,
    reloadTime: 2.8,
  },
  // Дробовик — залп из 8 дробин, широкий конус, короткая дальность
  shotgun: {
    name: 'Дробовик',
    fireRate: 1.6,
    damage: 5,
    bulletSpeed: 380,
    spread: 0.85,
    pellets: 8,
    bulletLife: 0.35,
    bulletSize: 3,
    color: '#ff5522',
    muzzleOffset: CONFIG.weaponMuzzleOffset,
    magazineSize: 5,
    reloadTime: 2.0,
  },
  // Лазер — пробивает противников насквозь, оставляет светящийся след
  laser: {
    name: 'Laser',
    fireRate: 6,
    damage: 14,
    bulletSpeed: 600,
    spread: 0.01,
    pellets: 1,
    bulletLife: 0.7,
    bulletSize: 3,
    color: '#00e5ff',
    muzzleOffset: CONFIG.weaponMuzzleOffset,
    magazineSize: 20,
    reloadTime: 2.0,
    pierce: true,
    pierceCount: 999,
  },
};

class Bullet {
  constructor(x, y, vx, vy, damage, owner, life, size, color, opts = {}) {
    this.x = x;
    this.y = y;
    this.vx = vx;
    this.vy = vy;
    this.damage = damage;
    this.owner = owner;
    this.life = life;
    this.size = size;
    this.color = color;
    this.alive = true;

    // Пробитие: сколько ещё противников может прошить снаряд
    this.pierce = !!opts.pierce;
    this.pierceCount = opts.pierceCount || 0;
    // Уже поражённые цели — чтобы не бить одного врага дважды
    this.hitTargets = new Set();
  }

  update(dt, world) {
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.life -= dt;

    const wt = CONFIG.wallThickness;
    if (this.x < wt || this.x > world.width - wt ||
        this.y < wt || this.y > world.height - wt) {
      this.alive = false;
      return;
    }

    if (this.life <= 0) this.alive = false;
  }

  render(ctx) {
    const half = this.size / 2;
    const x = Math.round(this.x);
    const y = Math.round(this.y);

    // Светящийся след лазера — несколько точек позади снаряда
    if (this.pierce) {
      const len = Math.hypot(this.vx, this.vy);
      if (len > 0) {
        const dx = this.vx / len;
        const dy = this.vy / len;
        const steps = 7;
        for (let i = 1; i <= steps; i++) {
          const dist = i * 2.2;
          const tx = Math.round(this.x - dx * dist);
          const ty = Math.round(this.y - dy * dist);
          const alpha = 0.8 * (1 - i / (steps + 1));
          ctx.globalAlpha = alpha;
          ctx.fillStyle = this.color;
          ctx.fillRect(tx - 1, ty - 1, 2, 2);
        }
        ctx.globalAlpha = 1;
      }
    }

    ctx.fillStyle = this.color;
    ctx.fillRect(x - half, y - half, this.size, this.size);

    ctx.fillStyle = '#fff6d0';
    ctx.fillRect(x - 1, y - 1, 2, 2);
  }
}

class Weapon {
  constructor(config) {
    this.name = config.name;
    this.fireRate = config.fireRate;
    this.damage = config.damage;
    this.bulletSpeed = config.bulletSpeed;
    this.spread = config.spread || 0;
    this.pellets = config.pellets || 1;
    this.bulletLife = config.bulletLife || 1.0;
    this.bulletSize = config.bulletSize || 3;
    this.color = config.color || '#ffdd55';
    this.muzzleOffset = config.muzzleOffset || 8;

    this.magazineSize = config.magazineSize || 30;
    this.reloadTime = config.reloadTime || 1.5;
    this.ammo = this.magazineSize;
    this.reloading = false;
    this.reloadTimer = 0;

    // Пробитие
    this.pierce = !!config.pierce;
    this.pierceCount = config.pierceCount || 0;

    this.cooldown = 0;
  }

  update(dt) {
    if (this.cooldown > 0) this.cooldown = Math.max(0, this.cooldown - dt);

    if (this.reloading) {
      this.reloadTimer -= dt;
      if (this.reloadTimer <= 0) {
        this.reloadTimer = 0;
        this.reloading = false;
        this.ammo = this.magazineSize;
      }
    }
  }

  canFire() {
    return this.cooldown <= 0 && !this.reloading && this.ammo > 0;
  }

  getReloadProgress() {
    if (!this.reloading) return 0;
    return 1 - this.reloadTimer / this.reloadTime;
  }

  startReload() {
    if (this.reloading) return false;
    if (this.ammo >= this.magazineSize) return false;
    this.reloading = true;
    this.reloadTimer = this.reloadTime;
    return true;
  }

  reset() {
    this.cooldown = 0;
    this.reloading = false;
    this.reloadTimer = 0;
    this.ammo = this.magazineSize;
  }

  fire(x, y, angle, owner, bullets) {
    if (!this.canFire()) return false;

    this.cooldown = 1 / this.fireRate;
    this.ammo--;

    const mx = x + Math.cos(angle) * this.muzzleOffset;
    const my = y + Math.sin(angle) * this.muzzleOffset;

    for (let i = 0; i < this.pellets; i++) {
      const a = angle + (Math.random() - 0.5) * this.spread;
      bullets.push(new Bullet(
        mx, my,
        Math.cos(a) * this.bulletSpeed,
        Math.sin(a) * this.bulletSpeed,
        this.damage,
        owner,
        this.bulletLife,
        this.bulletSize,
        this.color,
        { pierce: this.pierce, pierceCount: this.pierceCount }
      ));
    }

    if (this.ammo <= 0) {
      this.startReload();
    }

    return true;
  }
}

// ============================================================
//  ЗВУК (процедурный, Web Audio API)
// ============================================================
class SoundManager {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.initialized = false;
    this.enabled = true;
    this.noiseBuffer = null;

    const unlock = () => this.init();
    window.addEventListener('pointerdown', unlock, { once: true });
    window.addEventListener('keydown',     unlock, { once: true });
  }

  init() {
    if (this.initialized) return;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.7;
      this.masterGain.connect(this.ctx.destination);
      this.initialized = true;
      this._resume();
    } catch (e) {
      console.warn('Sound disabled:', e);
    }
  }

  _resume() {
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  _getNoise() {
    if (this.noiseBuffer) return this.noiseBuffer;
    const sr = this.ctx.sampleRate;
    const length = sr;
    const buffer = this.ctx.createBuffer(1, length, sr);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
    return buffer;
  }

  _playNoise(t, duration, gainValue, filterType, freqStart, freqEnd, q = 1) {
    const noise = this.ctx.createBufferSource();
    noise.buffer = this._getNoise();

    const filter = this.ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(freqStart, t);
    filter.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), t + duration);
    if (filterType === 'bandpass') filter.Q.value = q;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(gainValue, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + duration);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);

    const maxOffset = Math.max(0, this._getNoise().duration - duration);
    const offset = Math.random() * maxOffset;
    noise.start(t, offset, duration);
    noise.stop(t + duration + 0.01);
  }

  _playTone(t, type, freqStart, freqEnd, duration, gainValue) {
    const osc = this.ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), t + duration);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(gainValue, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + duration);

    osc.connect(gain);
    gain.connect(this.masterGain);

    osc.start(t);
    osc.stop(t + duration + 0.01);
  }

  playShoot() {
    if (!this.enabled) return;
    this.init();
    if (!this.ctx) return;
    this._resume();
    const t = this.ctx.currentTime;

    this._playNoise(t, 0.05, 0.45, 'bandpass', 2200, 700, 1.2);

    const baseFreq = 150 + Math.random() * 30;
    this._playTone(t, 'square', baseFreq, 50, 0.06, 0.18);
  }

  playHit() {
    if (!this.enabled) return;
    this.init();
    if (!this.ctx) return;
    this._resume();
    const t = this.ctx.currentTime;

    const baseFreq = 900 + Math.random() * 400;
    this._playTone(t, 'triangle', baseFreq, 300, 0.055, 0.3);
    this._playNoise(t, 0.03, 0.15, 'highpass', 2500, 2500);
  }

  playExplosion() {
    if (!this.enabled) return;
    this.init();
    if (!this.ctx) return;
    this._resume();
    const t = this.ctx.currentTime;

    this._playTone(t, 'sine', 90, 30, 0.45, 0.55);
    this._playNoise(t, 0.5, 0.55, 'lowpass', 2500, 200);
    this._playNoise(t, 0.15, 0.35, 'highpass', 1800, 600);
  }

  playPlayerHit() {
    if (!this.enabled) return;
    this.init();
    if (!this.ctx) return;
    this._resume();
    const t = this.ctx.currentTime;

    this._playTone(t, 'sawtooth', 220, 70, 0.16, 0.45);
    this._playNoise(t, 0.08, 0.2, 'bandpass', 1200, 400, 1.5);
  }

  playPlayerDeath() {
    if (!this.enabled) return;
    this.init();
    if (!this.ctx) return;
    this._resume();
    const t = this.ctx.currentTime;

    this._playTone(t, 'sine', 70, 25, 0.75, 0.75);
    this._playNoise(t, 0.8, 0.7, 'lowpass', 3500, 150);
    this._playNoise(t, 0.25, 0.45, 'highpass', 1600, 600);
    this._playTone(t + 0.12, 'sine', 55, 20, 0.6, 0.5);
  }
}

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

    this.justPressed = new Set();

    this.mouseScreenX = 0;
    this.mouseScreenY = 0;
    this.mouseEverMoved = false;
    this.mouseLeftDown = false;

    // UI-кнопки, тап по которым не создаёт джойстик
    this.uiButtons = [];

    window.addEventListener('keydown', (e) => {
      if (!this.keys.has(e.code)) {
        this.justPressed.add(e.code);
      }
      this.keys.add(e.code);
      if (['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Space','Tab'].includes(e.code)) {
        e.preventDefault();
      }
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => {
      this.keys.clear();
      this.pointers.clear();
      this.mouseLeftDown = false;
    });

    window.addEventListener('pointerdown', (e) => {
      // Сначала проверяем UI-кнопки
      const base = this.screen.clientToBase(e.clientX, e.clientY);
      const btn = this._hitUIButton(base.x, base.y);
      if (btn) {
        btn.onTap();
        return; // не создаём джойстик и не включаем стрельбу
      }

      if (e.pointerType === 'mouse') {
        if (e.button === 0) this.mouseLeftDown = true;
        return;
      }
      this.pointers.set(e.pointerId, {
        x: e.clientX, y: e.clientY,
        startX: e.clientX, startY: e.clientY,
      });
    });

    window.addEventListener('pointermove', (e) => {
      const p = this.pointers.get(e.pointerId);
      if (p) { p.x = e.clientX; p.y = e.clientY; }

      if (e.pointerType === 'mouse') {
        this.mouseScreenX = e.clientX;
        this.mouseScreenY = e.clientY;
        this.mouseEverMoved = true;
      }
    });

    const end = (e) => {
      if (e.pointerType === 'mouse') {
        this.mouseLeftDown = false;
        return;
      }
      this.pointers.delete(e.pointerId);
    };
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
  }

  // Регистрация UI-кнопки (координаты в base-единицах)
  addUIButton(x, y, w, h, onTap) {
    this.uiButtons.push({ x, y, w, h, onTap });
  }

  _hitUIButton(baseX, baseY) {
    for (const b of this.uiButtons) {
      if (baseX >= b.x && baseX <= b.x + b.w &&
          baseY >= b.y && baseY <= b.y + b.h) {
        return b;
      }
    }
    return null;
  }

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

  _computeJoystick(pointer) {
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

  getJoystick() {
    const pointer = this._findLeftPointer();
    return pointer ? this._computeJoystick(pointer) : null;
  }

  getAimJoystick() {
    const pointer = this._findRightPointer();
    return pointer ? this._computeJoystick(pointer) : null;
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

  hasMouseAim() {
    if (!this.mouseEverMoved) return false;
    const r = this.screen.rect;
    return this.mouseScreenX >= r.left && this.mouseScreenX <= r.left + r.width &&
           this.mouseScreenY >= r.top  && this.mouseScreenY <= r.top  + r.height;
  }

  getMouseBasePos() {
    return this.screen.clientToBase(this.mouseScreenX, this.mouseScreenY);
  }

  isFiring() {
    const aimJoy = this.getAimJoystick();
    if (aimJoy && aimJoy.magnitude > 0) return true;
    if (this.hasMouseAim() && this.mouseLeftDown) return true;
    if (this.keys.has('Space')) return true;
    return false;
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

    this.maxHp = CONFIG.playerMaxHp;
    this.hp = this.maxHp;
    this.invulnerable = false;
    this.hitFlash = 0;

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
      ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
      ctx.fillRect(x - half + 2, y - half + 2, this.size, this.size);
      ctx.fillStyle = '#2a2a2a';
      ctx.fillRect(x - half, y - half, this.size, this.size);
      ctx.fillStyle = '#3a1414';
      ctx.fillRect(x - half + 1, y - half + 1, this.size - 2, this.size - 2);
      return;
    }

    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.fillRect(x - half + 2, y - half + 2, this.size, this.size);

    const flashed = this.hitFlash > 0;

    ctx.fillStyle = flashed ? '#a83a3a' : '#2d3540';
    ctx.fillRect(x - half, y - half, this.size, this.size);

    ctx.fillStyle = flashed ? '#d24a4a' : '#3d4653';
    ctx.fillRect(x - half + 1, y - half + 1, this.size - 2, this.size - 2);

    const c = CANNON_OFFSETS[this.facing8];
    ctx.fillStyle = '#e8b44a';
    ctx.fillRect(x + c.x - 2, y + c.y - 2, 4, 4);

    ctx.fillStyle = '#fff6d0';
    ctx.fillRect(x + c.x - 1, y + c.y - 1, 2, 2);
  }
}

// ============================================================
//  ПРОТИВНИК
// ============================================================
class Enemy {
  constructor(x, y) {
    this.x = x;
    this.y = y;
    this.size = CONFIG.enemySize;
    this.speed = CONFIG.enemySpeed;

    this.maxHp = CONFIG.enemyMaxHp;
    this.hp = this.maxHp;
    this.hitFlash = 0;

    this.contactDamage = 10;
    this.attackCooldown = 0;
    this.attackCooldownDuration = 0.5;

    this.moving = false;
    this.bobPhase = 0;

    this.angle = Math.PI;
    this.facing8 = 4;
  }

  get isDead() {
    return this.hp <= 0;
  }

  takeDamage(amount) {
    if (this.isDead) return false;
    if (amount <= 0) return false;

    this.hp = clamp(this.hp - amount, 0, this.maxHp);
    this.hitFlash = 0.15;
    return true;
  }

  clampToWorld(world) {
    const half = this.size / 2;
    const minX = CONFIG.wallThickness + half;
    const maxX = world.width  - CONFIG.wallThickness - half;
    const minY = CONFIG.wallThickness + half;
    const maxY = world.height - CONFIG.wallThickness - half;

    this.x = clamp(this.x, minX, maxX);
    this.y = clamp(this.y, minY, maxY);
  }

  update(dt, world, player, effects) {
    if (this.hitFlash > 0) {
      this.hitFlash = Math.max(0, this.hitFlash - dt);
    }
    if (this.attackCooldown > 0) {
      this.attackCooldown = Math.max(0, this.attackCooldown - dt);
    }

    if (this.isDead) return;

    this.moving = false;

    if (player && !player.isDead) {
      const dx = player.x - this.x;
      const dy = player.y - this.y;
      const dist = Math.hypot(dx, dy);

      if (dist > 0.001) {
        this.angle = Math.atan2(dy, dx);
        this.facing8 = ((Math.round(this.angle / (Math.PI / 4)) % 8) + 8) % 8;

        const contactDist = (this.size + player.size) / 2;

        if (dist > contactDist) {
          const step = Math.min(this.speed * dt, dist - contactDist);
          this.x += (dx / dist) * step;
          this.y += (dy / dist) * step;
          this.moving = true;
        } else if (this.attackCooldown <= 0) {
          const dealt = player.takeDamage(this.contactDamage);
          if (dealt && effects) {
            effects.spawnPlayerHit(player.x, player.y, this.angle + Math.PI);
          }
          this.attackCooldown = this.attackCooldownDuration;
        }
      }
    }

    if (this.moving) {
      this.bobPhase += dt * 12;
    } else {
      this.bobPhase = 0;
    }

    this.clampToWorld(world);
  }

  render(ctx) {
    if (this.isDead) return;

    const x = Math.round(this.x);
    const baseY = Math.round(this.y);
    const half = this.size / 2;

    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.fillRect(x - half + 2, baseY - half + 2, this.size, this.size);

    const bob = this.moving ? Math.round(Math.sin(this.bobPhase) * 1) : 0;
    const y = baseY + bob;

    const flashed = this.hitFlash > 0;

    ctx.fillStyle = flashed ? '#ffcccc' : '#4a2d2d';
    ctx.fillRect(x - half, y - half, this.size, this.size);

    ctx.fillStyle = flashed ? '#ffffff' : '#5c3a3a';
    ctx.fillRect(x - half + 1, y - half + 1, this.size - 2, this.size - 2);

    const c = CANNON_OFFSETS[this.facing8];
    ctx.fillStyle = '#8c2d2d';
    ctx.fillRect(x + c.x - 2, y + c.y - 2, 4, 4);

    ctx.fillStyle = '#ffb0b0';
    ctx.fillRect(x + c.x - 1, y + c.y - 1, 2, 2);

    this._renderHealthBar(ctx, x, y - half - 5);
  }

  _renderHealthBar(ctx, x, y) {
    const barW = 14;
    const barH = 3;
    const barX = x - barW / 2;
    const barY = y;

    const ratio = this.maxHp > 0
      ? Math.max(0, Math.min(1, this.hp / this.maxHp))
      : 0;

    ctx.fillStyle = 'rgba(0, 0, 0, 0.75)';
    ctx.fillRect(barX - 1, barY - 1, barW + 2, barH + 2);

    ctx.fillStyle = '#3a1414';
    ctx.fillRect(barX, barY, barW, barH);

    let fillColor;
    if (ratio > 0.5)      fillColor = '#d24a4a';
    else if (ratio > 0.25) fillColor = '#e8b44a';
    else                  fillColor = '#ff3a3a';

    const fillW = Math.round(barW * ratio);
    if (fillW > 0) {
      ctx.fillStyle = fillColor;
      ctx.fillRect(barX, barY, fillW, barH);

      ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
      ctx.fillRect(barX, barY, fillW, 1);
    }
  }
}

// ============================================================
//  ЭФФЕКТЫ: ЧАСТИЦЫ, ИСКРЫ, ВЗРЫВЫ
// ============================================================

class Particle {
  constructor(x, y, opts) {
    this.x = x;
    this.y = y;
    this.vx = opts.vx || 0;
    this.vy = opts.vy || 0;
    this.life = opts.life || 0.4;
    this.maxLife = this.life;
    this.size = opts.size || 2;
    this.color = opts.color || '#ffffff';
    this.gravity = opts.gravity || 0;
    this.drag = opts.drag || 0;
    this.fade = opts.fade !== false;
    this.shrink = opts.shrink !== false;
    this.glow = !!opts.glow;
  }

  update(dt) {
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    if (this.gravity) this.vy += this.gravity * dt;
    if (this.drag > 0) {
      const f = Math.max(0, 1 - this.drag * dt);
      this.vx *= f;
      this.vy *= f;
    }
    this.life -= dt;
  }

  get alive() { return this.life > 0; }

  render(ctx) {
    const t = Math.max(0, this.life / this.maxLife);
    const alpha = this.fade ? t : 1;
    const s = this.shrink ? Math.max(1, Math.round(this.size * t)) : this.size;

    const rx = Math.round(this.x - s / 2);
    const ry = Math.round(this.y - s / 2);

    ctx.globalAlpha = alpha;
    ctx.fillStyle = this.color;
    ctx.fillRect(rx, ry, s, s);

    if (this.glow && s >= 2) {
      ctx.globalAlpha = alpha * 0.35;
      ctx.fillRect(rx - 1, ry - 1, s + 2, s + 2);
    }
    ctx.globalAlpha = 1;
  }
}

class Shockwave {
  constructor(x, y, maxRadius, life, color) {
    this.x = x;
    this.y = y;
    this.maxRadius = maxRadius;
    this.life = life;
    this.maxLife = life;
    this.color = color;
  }

  update(dt) { this.life -= dt; }
  get alive() { return this.life > 0; }

  render(ctx) {
    const t = 1 - this.life / this.maxLife;
    const eased = 1 - Math.pow(1 - t, 3);
    const r = Math.max(1, this.maxRadius * eased);
    const alpha = (1 - t) * 0.7;

    ctx.globalAlpha = alpha;
    ctx.strokeStyle = this.color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(Math.round(this.x), Math.round(this.y), r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
}

class EffectsManager {
  constructor() {
    this.particles = [];
    this.rings = [];

    this.shakeAmount = 0;
    this.shakeDuration = 0.001;
    this.shakeTime = 0;
  }

  _addParticle(x, y, opts) {
    if (this.particles.length > 900) return;
    this.particles.push(new Particle(x, y, opts));
  }

  spawnMuzzle(x, y, angle) {
    for (let i = 0; i < 4; i++) {
      const a = angle + (Math.random() - 0.5) * 0.7;
      const speed = 90 + Math.random() * 130;
      this._addParticle(x, y, {
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed,
        life: 0.08 + Math.random() * 0.08,
        size: 2,
        color: i % 2 === 0 ? '#ffe080' : '#fff6d0',
        drag: 6,
        glow: true,
      });
    }
    for (let i = 0; i < 2; i++) {
      const a = angle + (Math.random() - 0.5) * 1.0;
      const speed = 25 + Math.random() * 30;
      this._addParticle(x, y, {
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed,
        life: 0.22 + Math.random() * 0.1,
        size: 3,
        color: '#555555',
        drag: 3,
      });
    }
  }

  spawnHitSpark(x, y, hitAngle) {
    const count = 6;
    for (let i = 0; i < count; i++) {
      const a = hitAngle + Math.PI + (Math.random() - 0.5) * 1.4;
      const speed = 100 + Math.random() * 150;
      this._addParticle(x, y, {
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed,
        life: 0.1 + Math.random() * 0.14,
        size: 2,
        color: i % 3 === 0 ? '#fff6d0' : i % 3 === 1 ? '#ffcc44' : '#ff8833',
        drag: 5,
        glow: true,
      });
    }
    this.rings.push(new Shockwave(x, y, 9, 0.12, '#ffdd88'));
    this._addParticle(x, y, {
      vx: 0, vy: 0,
      life: 0.08,
      size: 4,
      color: '#ffffff',
      shrink: true,
    });
  }

  spawnExplosion(x, y, scale = 1) {
    const debrisCount = Math.round(12 * scale);
    for (let i = 0; i < debrisCount; i++) {
      const a = Math.random() * Math.PI * 2;
      const speed = 60 + Math.random() * 190 * scale;
      this._addParticle(x, y, {
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed,
        life: 0.4 + Math.random() * 0.55,
        size: 2 + Math.floor(Math.random() * 2),
        color: i % 2 === 0 ? '#3a1a1a' : '#5c3a3a',
        drag: 3,
        gravity: 220,
      });
    }

    const sparkCount = Math.round(18 * scale);
    for (let i = 0; i < sparkCount; i++) {
      const a = Math.random() * Math.PI * 2;
      const speed = 120 + Math.random() * 280 * scale;
      this._addParticle(x, y, {
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed,
        life: 0.25 + Math.random() * 0.32,
        size: 2,
        color: i % 3 === 0 ? '#fff6d0' : i % 3 === 1 ? '#ffcc44' : '#ff6622',
        drag: 4,
        gravity: 90,
        glow: true,
      });
    }

    const smokeCount = Math.round(6 * scale);
    for (let i = 0; i < smokeCount; i++) {
      const a = Math.random() * Math.PI * 2;
      const speed = 30 + Math.random() * 60;
      this._addParticle(x, y, {
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed,
        life: 0.6 + Math.random() * 0.6,
        size: 4 + Math.floor(Math.random() * 3),
        color: '#333333',
        drag: 2,
      });
    }

    this.rings.push(new Shockwave(x, y, 24 * scale, 0.35, '#ffdd88'));
    this.rings.push(new Shockwave(x, y, 16 * scale, 0.25, '#ffffff'));

    this.addShake(6 * scale, 0.35);
  }

  spawnPlayerHit(x, y, angle) {
    for (let i = 0; i < 8; i++) {
      const a = angle + (Math.random() - 0.5) * 2.2;
      const speed = 60 + Math.random() * 130;
      this._addParticle(x, y, {
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed,
        life: 0.15 + Math.random() * 0.16,
        size: 2,
        color: i % 2 === 0 ? '#ff4444' : '#ff8833',
        drag: 4,
        glow: true,
      });
    }
    this.rings.push(new Shockwave(x, y, 11, 0.15, '#ff4444'));
    this.addShake(3, 0.15);
  }

  spawnPlayerDeath(x, y) {
    this.spawnExplosion(x, y, 1.5);
    for (let i = 0; i < 20; i++) {
      const a = Math.random() * Math.PI * 2;
      const speed = 100 + Math.random() * 220;
      this._addParticle(x, y, {
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed,
        life: 0.4 + Math.random() * 0.5,
        size: 3,
        color: i % 2 === 0 ? '#ff2222' : '#aa0000',
        drag: 3,
        gravity: 110,
        glow: true,
      });
    }
    this.addShake(9, 0.55);
  }

  addShake(amount, duration) {
    if (amount >= this.shakeAmount || this.shakeTime <= 0) {
      this.shakeAmount = amount;
      this.shakeDuration = duration;
      this.shakeTime = duration;
    }
  }

  update(dt) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.update(dt);
      if (!p.alive) this.particles.splice(i, 1);
    }
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.update(dt);
      if (!r.alive) this.rings.splice(i, 1);
    }
    if (this.shakeTime > 0) {
      this.shakeTime = Math.max(0, this.shakeTime - dt);
      if (this.shakeTime <= 0) this.shakeAmount = 0;
    }
  }

  getShakeOffset() {
    if (this.shakeTime <= 0) return { x: 0, y: 0 };
    const k = this.shakeTime / this.shakeDuration;
    const s = this.shakeAmount * k;
    return {
      x: (Math.random() - 0.5) * 2 * s,
      y: (Math.random() - 0.5) * 2 * s,
    };
  }

  render(ctx) {
    for (const r of this.rings) r.render(ctx);
    for (const p of this.particles) p.render(ctx);
  }
}

// ============================================================
//  ИГРА
// ============================================================
class Game {
  constructor(screen, input, sound) {
    this.screen = screen;
    this.input = input;
    this.sound = sound;

    this.world = {
      width:  CONFIG.arenaCols * CONFIG.tileSize,
      height: CONFIG.arenaRows * CONFIG.tileSize,
    };

    this.player = new Player(this.world.width / 2, this.world.height / 2);
    this.camera = { x: 0, y: 0 };

    // Менеджер оружия: словарь + порядок слотов
    this.weapons = {
      machineGun: new Weapon(WEAPONS.machineGun),
      heavyMG:    new Weapon(WEAPONS.heavyMG),
      shotgun:    new Weapon(WEAPONS.shotgun),
      laser:      new Weapon(WEAPONS.laser),
    };
    this.weaponOrder = ['machineGun', 'heavyMG', 'shotgun', 'laser'];
    this.currentWeaponKey = 'machineGun';

    // Регистрируем кликабельные слоты оружия в HUD
    this._registerWeaponSlotButtons();

    this.bullets = [];
    this.muzzleFlash = 0;

    this.enemies = [];
    this.enemies.push(new Enemy(this.player.x + 100, this.player.y));

    this.effects = new EffectsManager();

    this.deathTimer = 0;

    this.lastTime = performance.now();
    this.raf = this.raf.bind(this);
    requestAnimationFrame(this.raf);
  }

  // Геттер активного оружия (совместимость с прежним API)
  get weapon() {
    return this.weapons[this.currentWeaponKey];
  }

  // Геометрия слотов в HUD (должна совпадать с renderWeaponBar)
  _getWeaponSlotRect(index) {
    const slotW = 58;
    const slotH = 22;
    const gap = 2;
    const startX = 6;
    const startY = 56;
    return {
      x: startX + index * (slotW + gap),
      y: startY,
      w: slotW,
      h: slotH,
    };
  }

  _registerWeaponSlotButtons() {
    for (let i = 0; i < this.weaponOrder.length; i++) {
      const key = this.weaponOrder[i];
      const r = this._getWeaponSlotRect(i);
      this.input.addUIButton(r.x, r.y, r.w, r.h, () => {
        this.switchWeapon(key);
      });
    }
  }

  // Переключение оружия по ключу
  switchWeapon(key) {
    if (!this.weapons[key]) return false;
    if (key === this.currentWeaponKey) return false;

    // Прерываем перезарядку у покидаемого оружия — так логичнее
    // (но не сбрасываем ammo: пусть игрок сам решает, перезарядить или нет)
    const prev = this.weapons[this.currentWeaponKey];
    if (prev.reloading) {
      prev.reloading = false;
      prev.reloadTimer = 0;
    }

    this.currentWeaponKey = key;
    this.muzzleFlash = 0;
    return true;
  }

  // Циклическое переключение (клавиша Q / Tab)
  cycleWeapon() {
    const idx = this.weaponOrder.indexOf(this.currentWeaponKey);
    const next = this.weaponOrder[(idx + 1) % this.weaponOrder.length];
    return this.switchWeapon(next);
  }

  raf(now) {
    const dt = Math.min((now - this.lastTime) / 1000, 0.1);
    this.lastTime = now;
    this.update(dt);
    this.render();
    requestAnimationFrame(this.raf);
  }

  update(dt) {
    const playerHpBefore = this.player.hp;
    const wasPlayerDead = this.player.isDead;

    if (this.input.wasPressed('KeyH')) this.player.takeDamage(10);
    if (this.input.wasPressed('KeyJ')) this.player.heal(10);
    if (this.input.wasPressed('KeyK')) this.player.takeDamage(this.player.maxHp);
    if (this.input.wasPressed('KeyP')) this.respawn();

    if (this.input.wasPressed('KeyR') || this.input.wasPressed('KeyE')) {
      if (!this.player.isDead) {
        this.weapon.startReload();
      }
    }

    // Переключение оружия с клавиатуры
    if (this.input.wasPressed('Digit1')) this.switchWeapon('machineGun');
    if (this.input.wasPressed('Digit2')) this.switchWeapon('heavyMG');
    if (this.input.wasPressed('Digit3')) this.switchWeapon('shotgun');
    if (this.input.wasPressed('Digit4')) this.switchWeapon('laser');
    if (this.input.wasPressed('KeyQ') || this.input.wasPressed('Tab')) {
      this.cycleWeapon();
    }

    if (this.player.isDead) {
      this.deathTimer += dt;
      if (this.deathTimer >= CONFIG.respawnDelay) {
        this.respawn();
      }
    } else {
      this.deathTimer = 0;
    }

    // Обновляем ВСЕ оружия (перезарядка продолжается в фоне)
    for (const w of Object.values(this.weapons)) {
      w.update(dt);
    }

    this.player.setAimAngle(this._computeAimAngle());

    this.player.update(dt, this.input, this.world);

    this._updateEnemies(dt);

    this._resolvePlayerEnemyOverlap();

    this._updateShooting();

    this._updateBullets(dt);

    if (this.muzzleFlash > 0) {
      this.muzzleFlash = Math.max(0, this.muzzleFlash - dt);
    }

    const viewW = CONFIG.baseWidth;
    const viewH = CONFIG.baseHeight;
    this.camera.x = clamp(this.player.x - viewW / 2, 0, this.world.width  - viewW);
    this.camera.y = clamp(this.player.y - viewH / 2, 0, this.world.height - viewH);

    const isNowDead = this.player.isDead;
    if (!wasPlayerDead && isNowDead) {
      this.effects.spawnPlayerDeath(this.player.x, this.player.y);
      this.sound.playPlayerDeath();
    } else if (!isNowDead && this.player.hp < playerHpBefore) {
      this.effects.spawnPlayerHit(
        this.player.x, this.player.y,
        Math.random() * Math.PI * 2
      );
      this.sound.playPlayerHit();
    }

    this.effects.update(dt);

    this.input.endFrame();
  }

  _computeAimAngle() {
    const aimJoy = this.input.getAimJoystick();
    if (aimJoy && aimJoy.magnitude > 0) {
      return Math.atan2(aimJoy.vectorY, aimJoy.vectorX);
    }

    if (this.input.hasMouseAim()) {
      const m = this.input.getMouseBasePos();
      const worldX = m.x + this.camera.x;
      const worldY = m.y + this.camera.y;
      const dx = worldX - this.player.x;
      const dy = worldY - this.player.y;
      if (dx * dx + dy * dy > 1) {
        return Math.atan2(dy, dx);
      }
    }

    return null;
  }

  _updateShooting() {
    if (this.player.isDead) return;

    const w = this.weapon;

    if (w.ammo <= 0 && !w.reloading) {
      w.startReload();
    }

    if (!this.input.isFiring()) return;

    const fired = w.fire(
      this.player.x, this.player.y, this.player.angle,
      'player', this.bullets
    );

    if (fired) {
      this.muzzleFlash = 0.07;

      const a = this.player.angle;
      const dist = w.muzzleOffset;
      const mx = this.player.x + Math.cos(a) * dist;
      const my = this.player.y + Math.sin(a) * dist;
      this.effects.spawnMuzzle(mx, my, a);

      this.sound.playShoot();
    }
  }

  _updateEnemies(dt) {
    for (const e of this.enemies) {
      e.update(dt, this.world, this.player, this.effects);
    }

    for (let i = 0; i < this.enemies.length; i++) {
      const a = this.enemies[i];
      if (a.isDead) continue;

      for (let j = i + 1; j < this.enemies.length; j++) {
        const b = this.enemies[j];
        if (b.isDead) continue;

        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy);
        const minDist = (a.size + b.size) / 2;

        if (dist > 0.001 && dist < minDist) {
          const overlap = (minDist - dist) / 2;
          const nx = dx / dist;
          const ny = dy / dist;

          a.x -= nx * overlap;
          a.y -= ny * overlap;
          b.x += nx * overlap;
          b.y += ny * overlap;
        }
      }
    }

    for (const e of this.enemies) {
      e.clampToWorld(this.world);
    }

    for (let i = this.enemies.length - 1; i >= 0; i--) {
      if (this.enemies[i].isDead) this.enemies.splice(i, 1);
    }
  }

  _resolvePlayerEnemyOverlap() {
    if (this.player.isDead) return;

    for (const e of this.enemies) {
      if (e.isDead) continue;

      const dx = this.player.x - e.x;
      const dy = this.player.y - e.y;
      const dist = Math.hypot(dx, dy);
      const minDist = (e.size + this.player.size) / 2;

      if (dist > 0.001 && dist < minDist) {
        const overlap = minDist - dist;
        const nx = dx / dist;
        const ny = dy / dist;
        this.player.x += nx * overlap;
        this.player.y += ny * overlap;
      }
    }

    const half = this.player.size / 2;
    this.player.x = clamp(
      this.player.x,
      CONFIG.wallThickness + half,
      this.world.width - CONFIG.wallThickness - half
    );
    this.player.y = clamp(
      this.player.y,
      CONFIG.wallThickness + half,
      this.world.height - CONFIG.wallThickness - half
    );
  }

  _updateBullets(dt) {
    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const b = this.bullets[i];
      b.update(dt, this.world);
      if (!b.alive) {
        this.bullets.splice(i, 1);
        continue;
      }

      if (b.owner === 'player') {
        let destroyed = false;
        for (const e of this.enemies) {
          if (e.isDead) continue;
          // Пробивной снаряд не должен бить одного и того же врага дважды
          if (b.hitTargets.has(e)) continue;

          if (this._bulletHitsEnemy(b, e)) {
            e.takeDamage(b.damage);
            b.hitTargets.add(e);

            const hitAngle = Math.atan2(b.vy, b.vx);
            this.effects.spawnHitSpark(b.x, b.y, hitAngle);

            this.sound.playHit();

            if (e.isDead) {
              this.effects.spawnExplosion(e.x, e.y, 1);
              this.sound.playExplosion();
            }

            // Пробитие: если запас пробитий исчерпан — снаряд погибает
            if (b.pierce && b.pierceCount > 0) {
              b.pierceCount--;
            } else {
              destroyed = true;
              break;
            }
          }
        }

        if (destroyed) {
          b.alive = false;
          this.bullets.splice(i, 1);
        }
      }
    }
  }

  _bulletHitsEnemy(b, e) {
    const bHalf = b.size / 2;
    const eHalf = e.size / 2;
    return Math.abs(b.x - e.x) <= bHalf + eHalf &&
           Math.abs(b.y - e.y) <= bHalf + eHalf;
  }

  respawn() {
    this.player.revive();
    this.player.x = this.world.width / 2;
    this.player.y = this.world.height / 2;
    this.deathTimer = 0;
    // Сбрасываем ВСЕ оружия
    for (const w of Object.values(this.weapons)) {
      w.reset();
    }
  }

  render() {
    const ctx = this.screen.ctx;
    const viewW = CONFIG.baseWidth;
    const viewH = CONFIG.baseHeight;

    const shake = this.effects.getShakeOffset();
    const camX = Math.round(clamp(this.camera.x + shake.x, 0, this.world.width  - viewW));
    const camY = Math.round(clamp(this.camera.y + shake.y, 0, this.world.height - viewH));

    ctx.fillStyle = '#343944';
    ctx.fillRect(0, 0, viewW, viewH);

    ctx.save();
    ctx.translate(-camX, -camY);
    this.renderArena(ctx, camX, camY, viewW, viewH);
    this.renderEnemies(ctx);
    this.player.render(ctx);
    this.renderBullets(ctx);
    this.effects.render(ctx);
    this.renderMuzzleFlash(ctx);
    ctx.restore();

    this.renderHUD(ctx);
    this.renderHealthBar(ctx);
    this.renderWeaponBar(ctx);
    this.renderWeaponStats(ctx);   // 🆕 панель характеристик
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

  renderEnemies(ctx) {
    for (const e of this.enemies) {
      e.render(ctx);
    }
  }

  renderBullets(ctx) {
    for (const b of this.bullets) {
      b.render(ctx);
    }
  }

  renderMuzzleFlash(ctx) {
    if (this.muzzleFlash <= 0) return;
    if (this.player.isDead) return;

    const angle = this.player.angle;
    const dist = this.weapon.muzzleOffset;
    const mx = this.player.x + Math.cos(angle) * dist;
    const my = this.player.y + Math.sin(angle) * dist;

    ctx.fillStyle = 'rgba(255, 221, 85, 0.55)';
    ctx.fillRect(mx - 4, my - 4, 8, 8);
    ctx.fillStyle = '#fff6d0';
    ctx.fillRect(mx - 2, my - 2, 4, 4);
  }

  renderHealthBar(ctx) {
    const barX = 6;
    const barY = 42;
    const barW = 120;
    const barH = 10;

    const hp = this.player.hp;
    const maxHp = this.player.maxHp;
    const ratio = maxHp > 0 ? hp / maxHp : 0;

    ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
    ctx.fillRect(barX - 1, barY - 1, barW + 2, barH + 2);

    ctx.fillStyle = '#3a1a1a';
    ctx.fillRect(barX, barY, barW, barH);

    let fillColor;
    if (ratio > 0.6)      fillColor = '#4ec36b';
    else if (ratio > 0.3) fillColor = '#e8b44a';
    else                  fillColor = '#d24a4a';

    ctx.fillStyle = fillColor;
    ctx.fillRect(barX, barY, Math.round(barW * ratio), barH);

    ctx.strokeStyle = '#0d0d12';
    ctx.lineWidth = 1;
    ctx.strokeRect(barX - 0.5, barY - 0.5, barW + 1, barH + 1);

    ctx.fillStyle = '#fff6d0';
    ctx.font = '8px monospace';
    ctx.textBaseline = 'top';
    ctx.fillText(`${Math.max(0, Math.round(hp))}/${maxHp}`, barX + 2, barY + 1);
  }

  // Отрисовка слотов оружия (4 слота)
  renderWeaponBar(ctx) {
    ctx.textBaseline = 'top';

    for (let i = 0; i < this.weaponOrder.length; i++) {
      const key = this.weaponOrder[i];
      const w = this.weapons[key];
      const isActive = key === this.currentWeaponKey;
      const r = this._getWeaponSlotRect(i);
      const { x, y, w: slotW, h: slotH } = r;

      // Фон слота
      ctx.fillStyle = isActive ? 'rgba(30, 25, 15, 0.85)' : 'rgba(0, 0, 0, 0.65)';
      ctx.fillRect(x, y, slotW, slotH);

      // Рамка (активный — янтарный, неактивный — серый)
      ctx.strokeStyle = isActive ? '#e8b44a' : '#3d4653';
      ctx.lineWidth = isActive ? 1.5 : 1;
      ctx.strokeRect(x - 0.5, y - 0.5, slotW + 1, slotH + 1);

      // Номер слота
      ctx.textAlign = 'left';
      ctx.font = 'bold 8px monospace';
      ctx.fillStyle = isActive ? '#e8b44a' : '#5a5f6a';
      ctx.fillText(`${i + 1}`, x + 3, y + 3);

      // Название
      ctx.font = '7px monospace';
      ctx.fillStyle = isActive ? '#fff6d0' : '#8a90a0';
      ctx.fillText(w.name.slice(0, 10), x + 12, y + 3);

      // Патроны / перезарядка
      ctx.textAlign = 'right';
      if (w.reloading) {
        ctx.fillStyle = '#e8b44a';
        ctx.fillText('RLD', x + slotW - 3, y + 13);

        const prog = w.getReloadProgress();
        ctx.fillStyle = '#3a1a1a';
        ctx.fillRect(x + 2, y + slotH - 5, slotW - 4, 3);
        ctx.fillStyle = '#e8b44a';
        ctx.fillRect(x + 2, y + slotH - 5, Math.round((slotW - 4) * prog), 3);
      } else {
        const low = w.ammo <= w.magazineSize * 0.25;
        ctx.fillStyle = w.ammo === 0  ? '#d24a4a'
                      : low           ? '#e8b44a'
                      : (isActive     ? '#cfd3dc' : '#8a90a0');
        ctx.fillText(`${w.ammo}/${w.magazineSize}`, x + slotW - 3, y + 13);
      }
      ctx.textAlign = 'left';
    }
  }

  // ============================================================
  //  🆕 ПАНЕЛЬ ХАРАКТЕРИСТИК АКТИВНОГО ОРУЖИЯ
  // ============================================================
  renderWeaponStats(ctx) {
    const w = this.weapon;

    const panelW  = 140;
    const panelX  = CONFIG.baseWidth - panelW - 6;
    const panelY  = 6;
    const rowH    = 9;
    const headerH = 12;

    // Строки характеристик
    const rows = [];
    rows.push(['УРОН',        String(w.damage)]);
    rows.push(['ТЕМП',        w.fireRate.toFixed(1) + '/с']);
    rows.push(['МАГАЗИН',     String(w.magazineSize)]);
    rows.push(['ПЕРЕЗАРЯДКА', w.reloadTime.toFixed(1) + 'с']);

    if (w.pellets > 1) {
      rows.push(['ДРОБЬ', w.pellets + '×']);
    }
    if (w.pierce) {
      rows.push(['ПРОБИТИЕ', '∞']);
    }

    if (w.spread > 0) {
      const deg = Math.round(w.spread * 180 / Math.PI);
      rows.push(['РАЗБРОС', deg + '°']);
    } else {
      rows.push(['РАЗБРОС', '—']);
    }

    const panelH = headerH + rows.length * rowH + 6;

    // Фон панели
    ctx.fillStyle = 'rgba(0, 0, 0, 0.6)';
    ctx.fillRect(panelX, panelY, panelW, panelH);

    // Внешняя рамка
    ctx.strokeStyle = '#3d4653';
    ctx.lineWidth = 1;
    ctx.strokeRect(panelX + 0.5, panelY + 0.5, panelW - 1, panelH - 1);

    // Шапка
    ctx.fillStyle = 'rgba(30, 25, 15, 0.85)';
    ctx.fillRect(panelX + 1, panelY + 1, panelW - 2, headerH - 1);

    // Цветная точка-индикатор в цвет оружия
    ctx.fillStyle = w.color;
    ctx.fillRect(panelX + 5, panelY + 4, 3, 3);

    // Название оружия
    ctx.fillStyle = w.color;
    ctx.font = 'bold 8px monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(w.name.toUpperCase(), panelX + 11, panelY + 3);

    // Разделитель
    ctx.fillStyle = '#3d4653';
    ctx.fillRect(panelX + 1, panelY + headerH, panelW - 2, 1);

    // Строки
    ctx.font = '7px monospace';
    for (let i = 0; i < rows.length; i++) {
      const ry = panelY + headerH + 3 + i * rowH;
      const label = rows[i][0];
      const value = rows[i][1];

      ctx.textAlign = 'left';
      ctx.fillStyle = '#8a90a0';
      ctx.fillText(label, panelX + 6, ry);

      ctx.textAlign = 'right';
      ctx.fillStyle = '#fff6d0';
      ctx.fillText(value, panelX + panelW - 6, ry);
    }

    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
  }

  renderJoystick(ctx) {
    const moveJoy = this.input.getJoystick();
    if (moveJoy) {
      this._drawJoystick(ctx, moveJoy,
        'rgba(232, 180, 74, 0.6)', '#e8b44a');
    }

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
    ctx.fillRect(0, 0, 180, 36);

    ctx.fillStyle = '#cfd3dc';
    ctx.font = '8px monospace';
    ctx.textBaseline = 'top';

    ctx.fillText(`POS ${Math.round(this.player.x)},${Math.round(this.player.y)}`, 6, 6);
    ctx.fillText(`CAM ${Math.round(this.camera.x)},${Math.round(this.camera.y)}`, 6, 16);
    ctx.fillText(`1/2/3/4/Q — оружие  R — перезарядка`, 6, 26);
  }

  renderDeathOverlay(ctx) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
    ctx.fillRect(0, 0, CONFIG.baseWidth, CONFIG.baseHeight);

    ctx.fillStyle = '#d24a4a';
    ctx.font = 'bold 24px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('РОБОТ УНИЧТОЖЕН', CONFIG.baseWidth / 2, CONFIG.baseHeight / 2 - 10);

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
  const sound  = new SoundManager();
  const game   = new Game(screen, input, sound);

  window.__game = { screen, input, game, sound, CONFIG, WEAPONS };
});