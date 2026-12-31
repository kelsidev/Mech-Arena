import { CONFIG, CANNON_OFFSETS, ENEMY_TYPES } from '../config/config.js';
import { clamp, angle8 } from '../utils/math.js';
import { Bullet } from './bullet.js';

export class Enemy {
  /**
   * @param {number} x
   * @param {number} y
   * @param {{maxHp?: number, speed?: number, contactDamage?: number,
   *          attackCooldownDuration?: number, reward?: number,
   *          type?: 'chaser' | 'scout' | 'ranged' | 'heavy' | 'bomber'}} [opts]
   */
  constructor(x, y, opts = {}) {
    this.type = opts.type ?? 'chaser';
    const typeDef = ENEMY_TYPES[this.type] ?? ENEMY_TYPES.chaser;

    this.x = x;
    this.y = y;
    // Размер тела: round(enemySize * sizeMult). Для heavy — 24px (2× chaser),
    // для bomber — 14px. Округление до целого сохраняет пиксельную чётность
    // (half = size/2 — целое при чётном size), чтобы fillRect не давал
    // полупиксельных краёв.
    this.size = Math.round(CONFIG.enemySize * (typeDef.sizeMult ?? 1));
    this.speed = (opts.speed ?? CONFIG.enemySpeed) * typeDef.speedMult;

    this.maxHp = Math.round((opts.maxHp ?? CONFIG.enemyMaxHp) * typeDef.hpMult);
    this.hp = this.maxHp;
    this.hitFlash = 0;

    // Базовый (волновой) контактный урон до тип-множителя.
    // Нужен ranged-врагу (урон снаряда), heavy (урон слэма) и bomber
    // (урон взрыва) — все считают от базы, а не от уже ослабленного
    // контактного.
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

    // Heavy: таймер телеграфа слэма. > 0 — идёт замах (heavy стоит).
    this._slamWindup = 0;

    // Bomber: таймер горения фитиля. > 0 — поджиг идёт (bomber стоит).
    this._fuseTimer = 0;
    // Bomber: true после самоподрыва — Game не начисляет награду за убийство,
    // потому что игрок подрывника не уничтожал.
    this.selfDestructed = false;
    // Фаза мигания фитиля/корпуса (не зависит от bobPhase, который
    // сбрасывается в 0, когда враг стоит).
    this._blinkPhase = 0;
  }

  get isDead() {
    return this.hp <= 0;
  }

  takeDamage(amount) {
    if (this.isDead) return false;
    if (amount <= 0) return false;

    // Броня: тип-множитель входящего урона. Минимум 1 ед. за попадание —
    // броня не должна делать врага неуязвимым (иначе игрок «застревает»).
    const typeDef = ENEMY_TYPES[this.type] ?? ENEMY_TYPES.chaser;
    const damageTakenMult = typeDef.damageTakenMult ?? 1.0;
    const actual = Math.max(1, Math.round(amount * damageTakenMult));

    this.hp = clamp(this.hp - actual, 0, this.maxHp);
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
   * @param {SoundManager} [sound] — звук (слэм heavy, поджиг и взрыв
   *        фитиля bomber). Опционален: если не передан — атаки работают
   *        без звука.
   */
  update(dt, world, player, effects, bullets, sound) {
    if (this.hitFlash > 0) {
      this.hitFlash = Math.max(0, this.hitFlash - dt);
    }
    if (this.attackCooldown > 0) {
      this.attackCooldown = Math.max(0, this.attackCooldown - dt);
    }
    this._blinkPhase += dt;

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
        } else if (this.type === 'heavy') {
          this._updateHeavyBehavior(dt, player, dist, dx, dy, contactDist, effects, sound);
        } else if (this.type === 'bomber') {
          this._updateBomberBehavior(dt, player, dist, dx, dy, contactDist, effects, sound);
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

  /**
   * Поведение heavy-врага: медленное сближение + слэм (AoE).
   *
   * Цикл:
   *  1. attackCooldown > 0 — Heavy медленно идёт к игроку.
   *  2. attackCooldown <= 0 и dist <= slamRange — запускается замах
   *     (_slamWindup = slamWindup). Heavy останавливается (moving = false).
   *  3. Пока _slamWindup > 0 — Heavy стоит, таймер тикает. В render
   *     рисуется растущее кольцо-телеграф. Игрок может выйти из slamRadius.
   *  4. _slamWindup == 0 — _executeSlam: AoE-урон игроку (если он ещё в
   *     slamRadius), взрыв-эффект, звук. attackCooldown = attackCooldownDuration.
   *
   * Контактного урона у heavy нет — только слэм. Между слэмами Heavy
   * пассивен, что даёт игроку окно для урона.
   */
  _updateHeavyBehavior(dt, player, dist, dx, dy, contactDist, effects, sound) {
    const typeDef = ENEMY_TYPES.heavy;

    // Замах: heavy стоит, тикает таймер. По завершении — слэм.
    if (this._slamWindup > 0) {
      this._slamWindup = Math.max(0, this._slamWindup - dt);
      if (this._slamWindup <= 0) {
        this._executeSlam(player, effects, sound, typeDef);
        this.attackCooldown = this.attackCooldownDuration;
      }
      return; // не двигаемся во время замаха
    }

    // Запуск замаха: кулдаун готов и игрок в радиусе триггера.
    if (this.attackCooldown <= 0 && dist <= typeDef.slamRange) {
      this._slamWindup = typeDef.slamWindup;
      return;
    }

    // Медленно идёт к игроку (как chaser, но со своей скоростью).
    if (dist > contactDist) {
      const step = Math.min(this.speed * dt, dist - contactDist);
      this.x += (dx / dist) * step;
      this.y += (dy / dist) * step;
      this.moving = true;
    }
  }

  /**
   * Выполнить слэм: AoE-урон игроку в радиусе slamRadius + визуал/звук.
   * Урон — от baseContactDamage × slamDamageMult (волновой contactDamage),
   * чтобы масштабироваться с волной, как и остальные атаки.
   */
  _executeSlam(player, effects, sound, typeDef) {
    const damage = Math.max(1, Math.round(this.baseContactDamage * typeDef.slamDamageMult));
    const radius = typeDef.slamRadius;

    if (effects && typeof effects.spawnExplosion === 'function') {
      effects.spawnExplosion(this.x, this.y, 1);
    }
    if (sound && typeof sound.playExplosion === 'function') {
      sound.playExplosion();
    }

    if (player && !player.isDead) {
      const dist = Math.hypot(player.x - this.x, player.y - this.y);
      if (dist <= radius + player.size / 2) {
        player.takeDamage(damage);
      }
    }
  }

  /**
   * Поведение подрывника (bomber): сближение + поджиг фитиля + взрыв по площади.
   *
   * Цикл:
   *  1. _fuseTimer == 0 — быстро идёт к игроку.
   *  2. dist <= fuseRange — поджигает фитиль (_fuseTimer = fuseTime) и
   *     останавливается. В render рисуется зона blastRadius и мигает корпус.
   *  3. Пока фитиль горит, игрок может выйти из blastRadius или убить
   *     подрывника — тогда взрыва не будет (обезврежен).
   *  4. _fuseTimer == 0 — _detonate: AoE-урон игроку в blastRadius,
   *     эффект/звук взрыва; подрывник погибает (selfDestructed = true).
   *
   * Контактного урона нет — только взрыв. Урон — от baseContactDamage ×
   * blastDamageMult (масштабируется волной, как слэм heavy).
   */
  _updateBomberBehavior(dt, player, dist, dx, dy, contactDist, effects, sound) {
    const typeDef = ENEMY_TYPES.bomber;

    // Фитиль горит: подрывник стоит, таймер тикает. По завершении — взрыв.
    if (this._fuseTimer > 0) {
      this._fuseTimer = Math.max(0, this._fuseTimer - dt);
      if (this._fuseTimer <= 0) {
        this._detonate(player, effects, sound, typeDef);
      }
      return; // не двигаемся во время горения фитиля
    }

    // Запуск поджига: игрок в зоне триггера.
    if (dist <= typeDef.fuseRange) {
      this._fuseTimer = typeDef.fuseTime;
      if (sound && typeof sound.playFuse === 'function') {
        sound.playFuse();
      }
      return;
    }

    // Быстрое сближение с игроком (как chaser, но со своей скоростью).
    if (dist > contactDist) {
      const step = Math.min(this.speed * dt, dist - contactDist);
      this.x += (dx / dist) * step;
      this.y += (dy / dist) * step;
      this.moving = true;
    }
  }

  /**
   * Самоподрыв подрывника: AoE-урон игроку в радиусе blastRadius + визуал/звук.
   * Подрывник погибает; selfDestructed = true, чтобы Game не начислял
   * награду за убийство (игрок его не уничтожал).
   */
  _detonate(player, effects, sound, typeDef) {
    const damage = Math.max(1, Math.round(this.baseContactDamage * typeDef.blastDamageMult));
    const radius = typeDef.blastRadius;

    if (effects && typeof effects.spawnExplosion === 'function') {
      effects.spawnExplosion(this.x, this.y, 1.25);
    }
    if (sound && typeof sound.playExplosion === 'function') {
      sound.playExplosion();
    }

    if (player && !player.isDead) {
      const dist = Math.hypot(player.x - this.x, player.y - this.y);
      if (dist <= radius + player.size / 2) {
        player.takeDamage(damage);
      }
    }

    this.selfDestructed = true;
    this.hp = 0;
  }

  render(ctx) {
    if (this.isDead) return;

    const typeDef = ENEMY_TYPES[this.type] ?? ENEMY_TYPES.chaser;
    const x = Math.round(this.x);
    const baseY = Math.round(this.y);
    const half = this.size / 2;

    // Bomber: во время горения фитиля корпус мигает — предупреждение
    // о скором взрыве (в дополнение к кольцам зоны поражения).
    const bomberBlinkOn = this.type === 'bomber' && this._fuseTimer > 0 &&
      Math.floor(this._blinkPhase * 16) % 2 === 0;

    // Heavy: телеграф слэма — растущее кольцо под телом.
    // Рисуется до тела, чтобы кольцо было на «земле», а тело — поверх.
    if (this.type === 'heavy' && this._slamWindup > 0) {
      const total = typeDef.slamWindup;
      const t = 1 - this._slamWindup / total; // 0 → 1
      const r = typeDef.slamRadius * (0.25 + 0.75 * t);
      ctx.strokeStyle = `rgba(255, 180, 80, ${0.35 + 0.5 * t})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, baseY, r, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Bomber: телеграф взрыва — внешнее кольцо blastRadius (граница опасной
    // зоны) и растущее внутреннее кольцо-таймер. Рисуется до тела.
    if (this.type === 'bomber' && this._fuseTimer > 0) {
      const total = typeDef.fuseTime;
      const t = 1 - this._fuseTimer / total; // 0 → 1

      ctx.fillStyle = `rgba(255, 90, 40, ${0.06 + 0.10 * t})`;
      ctx.beginPath();
      ctx.arc(x, baseY, typeDef.blastRadius, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = `rgba(255, 120, 50, ${0.4 + 0.5 * t})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, baseY, typeDef.blastRadius, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = `rgba(255, 220, 140, ${0.5 + 0.4 * t})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(x, baseY, Math.max(1, typeDef.blastRadius * t), 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.fillRect(x - half + 2, baseY - half + 2, this.size, this.size);

    const bob = this.moving ? Math.round(Math.sin(this.bobPhase) * 1) : 0;
    const y = baseY + bob;

    const flashed = this.hitFlash > 0 || bomberBlinkOn;

    ctx.fillStyle = flashed ? '#ffcccc' : typeDef.bodyColor;
    ctx.fillRect(x - half, y - half, this.size, this.size);

    ctx.fillStyle = flashed ? '#ffffff' : typeDef.bodyColorInner;
    ctx.fillRect(x - half + 1, y - half + 1, this.size - 2, this.size - 2);

    // Heavy: угловые бронеплиты — отличают силуэт от других типов.
    if (this.type === 'heavy') {
      ctx.fillStyle = flashed ? '#ffffff' : typeDef.accentColor;
      const cs = Math.max(2, Math.round(this.size * 0.15));
      ctx.fillRect(x - half, y - half, cs, cs);
      ctx.fillRect(x + half - cs, y - half, cs, cs);
      ctx.fillRect(x - half, y + half - cs, cs, cs);
      ctx.fillRect(x + half - cs, y + half - cs, cs, cs);
    }

    // Bomber: предупреждающая полоса поперёк корпуса + искра фитиля
    // в верхнем левом углу (тускло мигает в покое, ярко и часто — при
    // горении). Отличают силуэт подрывника от остальных типов.
    if (this.type === 'bomber') {
      ctx.fillStyle = flashed ? '#ffffff' : typeDef.accentColor;
      const bandH = Math.max(2, Math.round(this.size * 0.2)); // 14px → 3px
      ctx.fillRect(x - half + 1, y - Math.floor(bandH / 2), this.size - 2, bandH);

      const fuseOn = this._fuseTimer > 0
        ? Math.floor(this._blinkPhase * 16) % 2 === 0
        : Math.floor(this._blinkPhase * 3) % 2 === 0;
      if (fuseOn) {
        ctx.fillStyle = this._fuseTimer > 0 ? '#fff2a8' : '#ffb04a';
      } else {
        ctx.fillStyle = '#8a3a12';
      }
      ctx.fillRect(x - half + 1, y - half + 1, 2, 2);
    }

    const c = CANNON_OFFSETS[this.facing8];
    ctx.fillStyle = typeDef.accentColor;
    ctx.fillRect(x + c.x - 2, y + c.y - 2, 4, 4);

    ctx.fillStyle = typeDef.eyeColor;
    ctx.fillRect(x + c.x - 1, y + c.y - 1, 2, 2);

    this._renderHealthBar(ctx, x, y - half - 5);
  }

  _renderHealthBar(ctx, x, y) {
    // Ширина полосы масштабируется с размером тела: для heavy (24px) — 29px,
    // для chaser (12px) — 14px (минимум).
    const barW = Math.max(14, Math.round(this.size * 1.2));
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