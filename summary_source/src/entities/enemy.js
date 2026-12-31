import { CONFIG, CANNON_OFFSETS, ENEMY_TYPES } from '../config/config.js';
import { clamp, angle8 } from '../utils/math.js';
import { Bullet } from './bullet.js';

export class Enemy {
  /**
   * @param {number} x
   * @param {number} y
   * @param {{maxHp?: number, speed?: number, contactDamage?: number,
   *          attackCooldownDuration?: number, reward?: number,
   *          type?: 'chaser' | 'scout' | 'ranged'}} [opts]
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

    // Базовый (волновой) контактный урон до тип-множителя.
    // Нужен ranged-врагу: урон снаряда считается от базы, а не от
    // уже ослабленного контактного (contactDamageMult = 0.7).
    this.baseContactDamage = opts.contactDamage ?? 10;
    this.contactDamage = Math.round(this.baseContactDamage * typeDef.contactDamageMult);
    this.attackCooldown = 0;
    this.attackCooldownDuration = (opts.attackCooldownDuration ?? 0.5) * typeDef.attackCooldownMult;

    // Награда за уничтожение. Может быть переопределена через opts.reward
    // (например, для боссов/элиток из SpawnManager).
    this.reward = Math.max(0, Math.round(opts.reward ?? CONFIG.enemyReward));
    this.rewardClaimed = false;

    this.moving = false;
    this.bobPhase = 0;

    // Фаза «змейки» для scout и стрейфа для ranged. Инициализируется
    // случайно, чтобы несколько врагов не колебались синхронно.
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

  /**
   * @param {number} dt
   * @param {{width:number,height:number}} world
   * @param {Player} player
   * @param {EffectsManager} [effects]
   * @param {Bullet[]} [bullets] — массив снарядов игры (для ranged-стрельбы).
   *        Передаётся из Game._updateEnemies. Если не передан — ranged
   *        двигается/стрейфит, но не стреляет (безопасная деградация).
   */
  update(dt, world, player, effects, bullets) {
    if (this.hitFlash > 0) {
      this.hitFlash = Math.max(0, this.hitFlash - dt);
    }
    if (this.attackCooldown > 0) {
      this.attackCooldown = Math.max(0, this.attackCooldown - dt);
    }

    if (this.isDead) return;

    this.moving = false;

    // Фаза колебаний: у scout быстрее (змейка), у ranged медленнее (стрейф).
    if (this.type === 'scout') {
      this.weavePhase += dt * 6;
    } else if (this.type === 'ranged') {
      this.weavePhase += dt * 2.5;
    }

    if (player && !player.isDead) {
      const dx = player.x - this.x;
      const dy = player.y - this.y;
      const dist = Math.hypot(dx, dy);

      if (dist > 0.001) {
        this.angle = Math.atan2(dy, dx);
        this.facing8 = angle8(this.angle);

        const contactDist = (this.size + player.size) / 2;

        if (this.type === 'ranged') {
          this._updateRangedBehavior(dt, player, dist, dx, dy, contactDist, effects, bullets);
        } else if (dist > contactDist) {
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

  /**
   * Поведение ranged-врага:
   *  - движение: подойти до preferredDistance / отступить при < retreatDistance /
   *    стрейфить в «коридоре» между ними;
   *  - стрельба: при готовом attackCooldown и дистанции в [minShootDistance,
   *    maxShootDistance] — выпустить Bullet(owner='enemy') в сторону игрока;
   *  - контактная атака: слабая (contactDamageMult 0.7), если игрок вплотную.
   *
   * Стрельба и контактная атака делят один attackCooldown — это осознанно:
   * сразу после выстрела враг не может «наказать» контактом, что даёт
   * игроку окно для сближения.
   */
  _updateRangedBehavior(dt, player, dist, dx, dy, contactDist, effects, bullets) {
    const typeDef = ENEMY_TYPES.ranged;

    // --- Движение ---
    if (dist > typeDef.preferredDistance) {
      // Приближаемся, пока не выйдем на preferredDistance.
      const step = Math.min(this.speed * dt, dist - typeDef.preferredDistance);
      this.x += (dx / dist) * step;
      this.y += (dy / dist) * step;
      this.moving = true;
    } else if (dist < typeDef.retreatDistance) {
      // Слишком близко — отступаем от игрока.
      const step = Math.min(this.speed * dt, typeDef.retreatDistance - dist);
      this.x -= (dx / dist) * step;
      this.y -= (dy / dist) * step;
      this.moving = true;
    } else {
      // «Коридор» [retreatDistance, preferredDistance] — плавный стрейф
      // перпендикулярно направлению на игрока. Синус по weavePhase даёт
      // oscillation без резких разворотов.
      const perpX = -dy / dist;
      const perpY =  dx / dist;
      const strafe = Math.sin(this.weavePhase) * 0.5;
      const step = this.speed * dt * strafe;
      this.x += perpX * step;
      this.y += perpY * step;
      this.moving = true;
    }

    // --- Стрельба ---
    if (this.attackCooldown <= 0 &&
        dist >= typeDef.minShootDistance &&
        dist <= typeDef.maxShootDistance &&
        bullets) {
      // Небольшой разброс, чтобы очередь не была идеально точной.
      const spread = (Math.random() - 0.5) * 0.12;
      const a = this.angle + spread;
      const vx = Math.cos(a) * typeDef.projectileSpeed;
      const vy = Math.sin(a) * typeDef.projectileSpeed;

      // Урон снаряда — от базового волнового contactDamage, не от
      // ослабленного контактного (см. baseContactDamage в конструкторе).
      const dmg = Math.max(1, Math.round(this.baseContactDamage * typeDef.projectileDamageMult));

      // Снаряд вылетает из «пушки» врага (по направлению facing8).
      const c = CANNON_OFFSETS[this.facing8];
      const bx = this.x + c.x;
      const by = this.y + c.y;

      bullets.push(new Bullet(
        bx, by, vx, vy, dmg, 'enemy',
        typeDef.projectileLife, typeDef.projectileSize, typeDef.projectileColor
      ));

      this.attackCooldown = this.attackCooldownDuration;
    }

    // --- Контактная атака (слабая) ---
    if (dist <= contactDist && this.attackCooldown <= 0) {
      const dealt = player.takeDamage(this.contactDamage);
      if (dealt && effects) {
        effects.spawnPlayerHit(player.x, player.y, this.angle + Math.PI);
      }
      this.attackCooldown = this.attackCooldownDuration;
    }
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