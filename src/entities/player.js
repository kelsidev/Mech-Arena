import { CONFIG, CANNON_OFFSETS } from '../config/config.js';
import { HULLS, DEFAULT_HULL_ID } from '../config/hulls.js';
import { clamp, angle8 } from '../utils/math.js';

export class Player {
  constructor(x, y) {
    this.x = x;
    this.y = y;
    this.size = CONFIG.playerSize;
    this.speed = CONFIG.playerSpeed;

    this.maxHp = CONFIG.playerMaxHp;
    this.hp = this.maxHp;
    this.armor = 0;                 // доля снижения входящего урона (0..0.8)
    this.hullId = DEFAULT_HULL_ID;  // визуальный корпус (цвета из HULLS)
    this.shield = 0;
    this.shieldMax = 0;
    this.invulnerable = false;
    this.hitFlash = 0;

    // Производные статы от модулей (заполняются applyStats).
    this.healPerSecond = 0;
    this.magnetRadius = 0;
    this.chainChance = 0;
    this.chainDamage = 0;
    this.chainRadius = 0;
    this.chainJumps = 0;
    this.explosiveDamage = 0;
    this.explosiveRadius = 0;
    this.healOnKill = 0;
    this.pulseDamage = 0;
    this.pulseRadius = 0;
    this.pulseRate = 0;
    this.droneCount = 0;   // кол-во Repair Bot дронов (визуал)

    // Анимация орбиты дронов.
    this.droneAngle = 0;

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

  /** Применить итоговые статы (из ModifierSystem). Сохраняет runtime. */
  applyStats(stats) {
    const prevMaxHp = this.maxHp;
    const prevShieldMax = this.shieldMax;

    this.speed = stats.speed ?? this.speed;
    this.maxHp = stats.maxHp ?? this.maxHp;
    this.armor = stats.armor ?? 0;
    this.hullId = stats.hullId && HULLS[stats.hullId] ? stats.hullId : this.hullId;
    this.shieldMax = stats.shieldMax ?? 0;

    // Производные статы от модулей — единый источник правды для любого кода.
    this.healPerSecond   = stats.healPerSecond   ?? 0;
    this.magnetRadius    = stats.magnetRadius    ?? 0;
    this.chainChance     = stats.chainChance     ?? 0;
    this.chainDamage     = stats.chainDamage     ?? 0;
    this.chainRadius     = stats.chainRadius     ?? 0;
    this.chainJumps      = stats.chainJumps      ?? 0;
    this.explosiveDamage = stats.explosiveDamage ?? 0;
    this.explosiveRadius = stats.explosiveRadius ?? 0;
    this.healOnKill      = stats.healOnKill      ?? 0;
    this.pulseDamage     = stats.pulseDamage     ?? 0;
    this.pulseRadius     = stats.pulseRadius     ?? 0;
    this.pulseRate       = stats.pulseRate       ?? 0;
    this.droneCount      = stats.droneCount      ?? 0;

    // Прирост максимального HP сразу лечит на дельту (feel-good при подборе).
    if (this.maxHp > prevMaxHp) {
      this.hp = Math.min(this.maxHp, this.hp + (this.maxHp - prevMaxHp));
    }
    this.hp = clamp(this.hp, 0, this.maxHp);

    // Прирост максимума щита сразу заполняет дельту (feel-good при подборе
    // Shield Generator — иначе первый щит появлялся бы только через 8 с).
    if (this.shieldMax > prevShieldMax) {
      this.addShield(this.shieldMax - prevShieldMax);
    }
    this.shield = Math.min(this.shield, this.shieldMax);
    if (this.shield < 0) this.shield = 0;
  }

  takeDamage(amount) {
    if (this.isDead) return false;
    if (this.invulnerable) return false;
    if (amount <= 0) return false;

    let remaining = amount;

    // Щит поглощает первым.
    if (this.shield > 0) {
      const absorbed = Math.min(this.shield, remaining);
      this.shield -= absorbed;
      remaining -= absorbed;
    }

    if (remaining > 0) {
      const reduction = clamp(this.armor, 0, 0.8);
      remaining *= (1 - reduction);
      this.hp = clamp(this.hp - remaining, 0, this.maxHp);
    }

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

  /** Дробное лечение (Repair Bot): без раннего выхода и без возврата. */
  applyHeal(amount) {
    if (this.isDead || amount <= 0) return;
    this.hp = clamp(this.hp + amount, 0, this.maxHp);
  }

  addShield(amount) {
    if (amount <= 0) return;
    this.shield = Math.min(this.shieldMax, this.shield + amount);
  }

  revive() {
    this.hp = this.maxHp;
    this.shield = 0;
    this.hitFlash = 0;
    this.invulnerable = false;
  }

  update(dt, input, world) {
    if (this.hitFlash > 0) {
      this.hitFlash = Math.max(0, this.hitFlash - dt);
    }

    if (this.isDead) return;

    // Вращение дронов вокруг игрока (визуал, не зависит от движения).
    this.droneAngle += dt * CONFIG.repairDroneOrbitSpeed;
    if (this.droneAngle > Math.PI * 2) this.droneAngle -= Math.PI * 2;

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

    this.facing8 = angle8(this.angle);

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
    const hull = HULLS[this.hullId] ?? HULLS[DEFAULT_HULL_ID];
    const colors = hull.colors;

    ctx.fillStyle = flashed ? '#a83a3a' : colors.body;
    ctx.fillRect(x - half, y - half, this.size, this.size);

    ctx.fillStyle = flashed ? '#d24a4a' : colors.inner;
    ctx.fillRect(x - half + 1, y - half + 1, this.size - 2, this.size - 2);

    const c = CANNON_OFFSETS[this.facing8];
    ctx.fillStyle = colors.accent;
    ctx.fillRect(x + c.x - 2, y + c.y - 2, 4, 4);

    ctx.fillStyle = flashed ? '#ffcccc' : colors.eye;
    ctx.fillRect(x + c.x - 1, y + c.y - 1, 2, 2);

    // Индикатор щита — синяя рамка вокруг корпуса.
    if (this.shield > 0) {
      ctx.strokeStyle = 'rgba(74, 157, 232, 0.8)';
      ctx.lineWidth = 1;
      ctx.strokeRect(x - half - 3 + 0.5, y - half - 3 + 0.5, this.size + 6 - 1, this.size + 6 - 1);
    }

    // Repair Bot дроны — визуальные спутники.
    if (this.droneCount > 0) {
      this._renderDrones(ctx);
    }
  }

  /**
   * Отрисовка дронов Repair Bot: орбита вокруг игрока.
   * Пульсирующий зелёный ореол — визуальный признак активного лечения.
   */
  _renderDrones(ctx) {
    const count = this.droneCount;
    const orbitRadius = CONFIG.repairDroneOrbitRadius;
    const healing = this.hp < this.maxHp && this.healPerSecond > 0;

    for (let i = 0; i < count; i++) {
      const a = this.droneAngle + (i * Math.PI * 2) / count;
      const px = Math.round(this.x + Math.cos(a) * orbitRadius);
      const py = Math.round(this.y + Math.sin(a) * orbitRadius);

      // Пульсирующий ореол при активном лечении.
      if (healing) {
        const pulse = 0.5 + 0.5 * Math.sin(this.droneAngle * 4 + i * Math.PI);
        const alpha = (0.15 + pulse * 0.2).toFixed(3);
        ctx.fillStyle = `rgba(78, 195, 107, ${alpha})`;
        ctx.fillRect(px - 3, py - 3, 7, 7);
      }

      // Тень.
      ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
      ctx.fillRect(px - 1, py - 1, 5, 5);

      // Корпус.
      ctx.fillStyle = '#2d3540';
      ctx.fillRect(px - 2, py - 2, 4, 4);
      ctx.fillStyle = '#3d4653';
      ctx.fillRect(px - 2, py - 2, 4, 1);

      // Зелёный «глаз» — признак лечения.
      ctx.fillStyle = '#4ec36b';
      ctx.fillRect(px - 1, py - 1, 2, 2);
    }
  }
}