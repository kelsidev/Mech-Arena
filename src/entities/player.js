import { CONFIG, CANNON_OFFSETS } from '../config/config.js';
import { HULLS, DEFAULT_HULL_ID } from '../config/hulls.js';
import { clamp, angle8 } from '../utils/math.js';

// Длительность анимации отдачи пушки после выстрела (сек).
const RECOIL_TIME = 0.12;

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

    // Анимация корпуса: время жизни (мигание оптики, пульс щита),
    // шаг (покачивание при движении) и отдача пушки после выстрела.
    this.animTime = 0;
    this.moving = false;
    this.walkPhase = 0;
    this.recoil = 0;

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

  /** Запустить отдачу пушки (вызывается из Game при выстреле). */
  triggerRecoil() {
    this.recoil = RECOIL_TIME;
  }

  /** Продвинуть только визуальные таймеры (меню, гараж). */
  updateAnimation(dt) {
    this.animTime += dt;
    if (this.recoil > 0) this.recoil = Math.max(0, this.recoil - dt);
  }

  /** Сбросить позу (шаг/отдачу) — например, для превью в гараже. */
  resetAnimation() {
    this.moving = false;
    this.walkPhase = 0;
    this.recoil = 0;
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
    this.resetAnimation();
  }

  update(dt, input, world) {
    if (this.hitFlash > 0) {
      this.hitFlash = Math.max(0, this.hitFlash - dt);
    }
    this.updateAnimation(dt);

    if (this.isDead) {
      this.moving = false;
      return;
    }

    // Вращение дронов вокруг игрока (визуал, не зависит от движения).
    this.droneAngle += dt * CONFIG.repairDroneOrbitSpeed;
    if (this.droneAngle > Math.PI * 2) this.droneAngle -= Math.PI * 2;

    const move = input.getMoveVector();
    this.moving = move.magnitude > 0;

    if (move.magnitude > 0) {
      this.x += move.x * this.speed * move.magnitude * dt;
      this.y += move.y * this.speed * move.magnitude * dt;

      if (this.aimAngle === null) {
        this.angle = Math.atan2(move.y, move.x);
      }
    }

    // Фаза шага: покачивание корпуса при движении, сброс в покое.
    if (this.moving) {
      this.walkPhase += dt * 14;
      if (this.walkPhase > Math.PI * 2) this.walkPhase -= Math.PI * 2;
    } else {
      this.walkPhase = 0;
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
    const baseX = Math.round(this.x);
    const baseY = Math.round(this.y);
    const half = this.size / 2;

    if (this.isDead) {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
      ctx.fillRect(baseX - half + 2, baseY - half + 2, this.size, this.size);
      ctx.fillStyle = '#2a2a2a';
      ctx.fillRect(baseX - half, baseY - half, this.size, this.size);
      ctx.fillStyle = '#3a1414';
      ctx.fillRect(baseX - half + 1, baseY - half + 1, this.size - 2, this.size - 2);
      return;
    }

    // Шаг: корпус покачивается на 1px, тень остаётся на земле.
    const bob = this.moving ? Math.round(Math.sin(this.walkPhase)) : 0;
    const x = baseX;
    const y = baseY + bob;

    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.fillRect(baseX - half + 2, baseY - half + 2, this.size, this.size);

    const flashed = this.hitFlash > 0;
    const hull = HULLS[this.hullId] ?? HULLS[DEFAULT_HULL_ID];
    const colors = hull.colors;

    ctx.fillStyle = flashed ? '#a83a3a' : colors.body;
    ctx.fillRect(x - half, y - half, this.size, this.size);

    ctx.fillStyle = flashed ? '#d24a4a' : colors.inner;
    ctx.fillRect(x - half + 1, y - half + 1, this.size - 2, this.size - 2);

    // Пушка: отдача после выстрела смещает её к центру корпуса.
    const c = CANNON_OFFSETS[this.facing8];
    let cannonX = c.x;
    let cannonY = c.y;
    if (this.recoil > 0) {
      const len = Math.hypot(c.x, c.y) || 1;
      const shift = (this.recoil / RECOIL_TIME) * 2;
      cannonX = Math.round(c.x - (c.x / len) * shift);
      cannonY = Math.round(c.y - (c.y / len) * shift);
    }

    ctx.fillStyle = colors.accent;
    ctx.fillRect(x + cannonX - 2, y + cannonY - 2, 4, 4);

    // В покое оптика периодически «мигает» (короткое прищуривание
    // примерно раз в 3 секунды) — робот не выглядит застывшим.
    const idleBlink = !this.moving && (this.animTime % 3) > 2.82;
    ctx.fillStyle = flashed ? '#ffcccc' : (idleBlink ? colors.accent : colors.eye);
    ctx.fillRect(x + cannonX - 1, y + cannonY - 1, 2, 2);

    // Индикатор щита — пульсирующая синяя рамка вокруг корпуса.
    if (this.shield > 0) {
      const alpha = (0.62 + 0.22 * Math.sin(this.animTime * 6)).toFixed(3);
      ctx.strokeStyle = `rgba(74, 157, 232, ${alpha})`;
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