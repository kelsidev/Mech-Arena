import { CONFIG, CANNON_OFFSETS, ENEMY_TYPES } from '../config/config.js';
import { clamp, angle8 } from '../utils/math.js';

export class Enemy {
  /**
   * @param {number} x
   * @param {number} y
   * @param {{maxHp?: number, speed?: number, contactDamage?: number,
   *          attackCooldownDuration?: number, reward?: number,
   *          type?: 'chaser' | 'scout'}} [opts]
   */
  constructor(x, y, opts = {}) {
    this.type = opts.type ?? 'chaser';
    const typeDef = ENEMY_TYPES[this.type] ?? ENEMY_TYPES.chaser;

    this.x = x;
    this.y = y;
    this.size = CONFIG.enemySize;
    this.speed = (opts.speed ?? CONFIG.enemySpeed) * typeDef.speedMult;

    this.maxHp = Math.round((opts.maxHp ?? CONFIG.enemyMaxHp) * typeDef.hpMult);
    this.hp = this.maxHp;
    this.hitFlash = 0;

    this.contactDamage = Math.round((opts.contactDamage ?? 10) * typeDef.contactDamageMult);
    this.attackCooldown = 0;
    this.attackCooldownDuration = (opts.attackCooldownDuration ?? 0.5) * typeDef.attackCooldownMult;

    // Награда за уничтожение. Может быть переопределена через opts.reward
    // (например, для боссов/элиток из SpawnManager).
    this.reward = Math.max(0, Math.round(opts.reward ?? CONFIG.enemyReward));
    this.rewardClaimed = false;

    this.moving = false;
    this.bobPhase = 0;

    // Фаза «змейки» для scout. Инициализируется случайно, чтобы
    // несколько разведчиков не колебались синхронно.
    this.weavePhase = Math.random() * Math.PI * 2;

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

    // Фаза «змейки» разведчика. Крутится всегда (независимо от движения),
    // чтобы при возобновлении движения не сбрасывалась в одну и ту же точку.
    if (this.type === 'scout') {
      this.weavePhase += dt * 6;
    }

    if (player && !player.isDead) {
      const dx = player.x - this.x;
      const dy = player.y - this.y;
      const dist = Math.hypot(dx, dy);

      if (dist > 0.001) {
        this.angle = Math.atan2(dy, dx);
        this.facing8 = angle8(this.angle);

        const contactDist = (this.size + player.size) / 2;

        if (dist > contactDist) {
          let dirX = dx / dist;
          let dirY = dy / dist;

          // Разведчик идёт «змейкой»: к направлению к игроку добавляется
          // боковое колебание. Даёт заметно отличающийся паттерн движения
          // от прямого преследования (chaser). Вектор нормализуется, чтобы
          // скорость шага оставалась предсказуемой.
          if (this.type === 'scout') {
            const wobble = Math.sin(this.weavePhase) * 0.5;
            const perpX = -dirY;
            const perpY =  dirX;
            dirX += perpX * wobble;
            dirY += perpY * wobble;
            const len = Math.hypot(dirX, dirY);
            if (len > 0.001) {
              dirX /= len;
              dirY /= len;
            }
          }

          const step = Math.min(this.speed * dt, dist - contactDist);
          this.x += dirX * step;
          this.y += dirY * step;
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

    const typeDef = ENEMY_TYPES[this.type] ?? ENEMY_TYPES.chaser;
    const x = Math.round(this.x);
    const baseY = Math.round(this.y);
    const half = this.size / 2;

    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.fillRect(x - half + 2, baseY - half + 2, this.size, this.size);

    const bob = this.moving ? Math.round(Math.sin(this.bobPhase) * 1) : 0;
    const y = baseY + bob;

    const flashed = this.hitFlash > 0;

    ctx.fillStyle = flashed ? '#ffcccc' : typeDef.bodyColor;
    ctx.fillRect(x - half, y - half, this.size, this.size);

    ctx.fillStyle = flashed ? '#ffffff' : typeDef.bodyColorInner;
    ctx.fillRect(x - half + 1, y - half + 1, this.size - 2, this.size - 2);

    const c = CANNON_OFFSETS[this.facing8];
    ctx.fillStyle = typeDef.accentColor;
    ctx.fillRect(x + c.x - 2, y + c.y - 2, 4, 4);

    ctx.fillStyle = typeDef.eyeColor;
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