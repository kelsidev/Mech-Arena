import { CONFIG, CANNON_OFFSETS, ENEMY_TYPES } from '../config/config.js';
import { clamp, angle8 } from '../utils/math.js';
import { Bullet } from './bullet.js';

export class Enemy {
  /**
   * @param {number} x
   * @param {number} y
   * @param {{maxHp?: number, speed?: number, contactDamage?: number,
   *          attackCooldownDuration?: number, reward?: number,
   *          type?: 'chaser' | 'scout' | 'ranged' | 'heavy' | 'bomber' |
   *                 'charger' | 'sniper' | 'boss' | 'bossArtillery'}} [opts]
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
    // Нужен ranged/sniper (урон снаряда), heavy (урон слэма), bomber
    // (урон взрыва) и charger (урон рывка) — все считают от базы, а не от
    // уже ослабленного контактного.
    this.baseContactDamage = opts.contactDamage ?? 10;
    this.contactDamage = Math.round(this.baseContactDamage * typeDef.contactDamageMult);
    this.attackCooldown = 0;
    this.attackCooldownDuration = (opts.attackCooldownDuration ?? 0.5) * typeDef.attackCooldownMult;

    // Награда за уничтожение. Может быть переопределена через opts.reward
    // (например, для боссов/элиток из SpawnManager); тип-множитель rewardMult
    // (у босса — повышенная награда).
    this.reward = Math.max(0, Math.round(
      (opts.reward ?? CONFIG.enemyReward) * (typeDef.rewardMult ?? 1)
    ));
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

    // Boss: таймер телеграфа залпа (>0 — заряжает залп, стоит) и
    // состояние второй фазы (ярость после падения HP ниже порога).
    this._volleyWindup = 0;
    this._bossEnraged = false;
    this._enragePulse = 0;

    // Boss «Гроза»: таймер телеграфа миномётного залпа и активные зоны
    // поражения (с задержкой перед взрывом).
    this._barrageWindup = 0;
    this._artilleryStrikes = [];

    // Sniper: таймер прицеливания (>0 — стоит и целится, телеграф-линия).
    this._aimTimer = 0;

    // Charger: конечный автомат рывка.
    // 'idle' → подход, 'windup' → замах с телеграфом, 'dash' → рывок,
    // 'stun' → оглушение после удара в стену.
    this._chargeState = 'idle';
    this._chargeTimer = 0;
    this._chargeDirX = 0;
    this._chargeDirY = 0;
    this._chargeHit = false;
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
   * @param {Bullet[]} [bullets] — массив снарядов игры (для ranged/sniper
   *        стрельбы). Передаётся из Game._updateEnemies. Если не передан —
   *        ranged/sniper двигается, но не стреляет (безопасная деградация).
   * @param {SoundManager} [sound] — звук (слэм heavy, поджиг и взрыв
   *        фитиля bomber, рывок charger, выстрел sniper). Опционален: если
   *        не передан — атаки работают без звука.
   */
  update(dt, world, player, effects, bullets, sound) {
    if (this.hitFlash > 0) {
      this.hitFlash = Math.max(0, this.hitFlash - dt);
    }
    if (this.attackCooldown > 0) {
      this.attackCooldown = Math.max(0, this.attackCooldown - dt);
    }
    if (this._enragePulse > 0) {
      this._enragePulse = Math.max(0, this._enragePulse - dt);
    }
    this._blinkPhase += dt;

    if (this.isDead) return;

    this.moving = false;

    // Фаза колебаний: у scout быстрее (змейка), у ranged и sniper медленнее
    // (стрейф).
    if (this.type === 'scout') {
      this.weavePhase += dt * 6;
    } else if (this.type === 'ranged') {
      this.weavePhase += dt * 2.5;
    } else if (this.type === 'sniper') {
      this.weavePhase += dt * 1.8;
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
        } else if (this.type === 'sniper') {
          this._updateSniperBehavior(dt, player, dist, dx, dy, contactDist, effects, bullets, sound);
        } else if (this.type === 'charger') {
          this._updateChargerBehavior(dt, world, player, dist, dx, dy, contactDist, effects, sound);
        } else if (this.type === 'heavy') {
          this._updateHeavyBehavior(dt, player, dist, dx, dy, contactDist, effects, sound);
        } else if (this.type === 'bomber') {
          this._updateBomberBehavior(dt, player, dist, dx, dy, contactDist, effects, sound);
        } else if (this.type === 'boss') {
          this._updateBossBehavior(dt, player, dist, dx, dy, contactDist, effects, bullets, sound);
        } else if (this.type === 'bossArtillery') {
          this._updateBossArtilleryBehavior(
            dt, world, player, dist, dx, dy, contactDist, effects, sound
          );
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
   * Поведение снайпера (sniper): держит дальнюю дистанцию и стреляет
   * редким, но мощным точным снарядом с телеграфом-линией прицеливания.
   *
   * Цикл:
   *  1. Держит preferredDistance / отступает при dist < retreatDistance /
   *     медленно стрейфит в коридоре (как ranged, но дальше и медленнее).
   *  2. attackCooldown готов и игрок в [minShootDistance, maxShootDistance] —
   *     останавливается на aimTime (в render рисуется линия прицеливания,
   *     направление на игрока обновляется в update, пока идёт прицеливание).
   *  3. По завершении прицеливания выпускает один быстрый снаряд по
   *     текущему направлению; attackCooldown = attackCooldownDuration.
   *  4. Вплотную — слабая контактная атака (общий кулдаун с выстрелом).
   *
   * Контр-игра: снайпер медленный и хрупкий; сближение заставляет его
   * отступать, а во время прицеливания он стоит на месте.
   */
  _updateSniperBehavior(dt, player, dist, dx, dy, contactDist, effects, bullets, sound) {
    const typeDef = ENEMY_TYPES.sniper;

    // Прицеливание: стоит на месте, таймер тикает. По завершении — выстрел.
    if (this._aimTimer > 0) {
      this._aimTimer = Math.max(0, this._aimTimer - dt);
      if (this._aimTimer <= 0) {
        this._fireSniperShot(bullets, typeDef, sound);
        this.attackCooldown = this.attackCooldownDuration;
      }
      return; // не двигаемся во время прицеливания
    }

    // --- Движение ---
    if (dist > typeDef.preferredDistance) {
      const step = Math.min(this.speed * dt, dist - typeDef.preferredDistance);
      this.x += (dx / dist) * step;
      this.y += (dy / dist) * step;
      this.moving = true;
    } else if (dist < typeDef.retreatDistance) {
      const step = Math.min(this.speed * dt, typeDef.retreatDistance - dist);
      this.x -= (dx / dist) * step;
      this.y -= (dy / dist) * step;
      this.moving = true;
    } else {
      const perpX = -dy / dist;
      const perpY =  dx / dist;
      const strafe = Math.sin(this.weavePhase) * 0.35;
      const step = this.speed * dt * strafe;
      this.x += perpX * step;
      this.y += perpY * step;
      this.moving = true;
    }

    // --- Прицеливание (запуск) ---
    if (this.attackCooldown <= 0 &&
        bullets &&
        dist >= typeDef.minShootDistance &&
        dist <= typeDef.maxShootDistance) {
      this._aimTimer = typeDef.aimTime;
      if (sound && typeof sound.playFuse === 'function') {
        sound.playFuse();
      }
      return;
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

  /** Выпустить точный снаряд снайпера по текущему углу на игрока. */
  _fireSniperShot(bullets, typeDef, sound) {
    if (!bullets) return;

    const a = this.angle;
    const dmg = Math.max(1, Math.round(this.baseContactDamage * typeDef.projectileDamageMult));
    const spawnOffset = this.size / 2 + 2;
    const bx = this.x + Math.cos(a) * spawnOffset;
    const by = this.y + Math.sin(a) * spawnOffset;

    bullets.push(new Bullet(
      bx, by,
      Math.cos(a) * typeDef.projectileSpeed,
      Math.sin(a) * typeDef.projectileSpeed,
      dmg, 'enemy',
      typeDef.projectileLife, typeDef.projectileSize, typeDef.projectileColor
    ));

    if (sound && typeof sound.playSniperShot === 'function') {
      sound.playSniperShot();
    }
  }

  /**
   * Поведение штурмовика-тарана (charger): сближение + телеграфируемый
   * рывок по прямой с оглушением после удара в стену.
   *
   * Цикл:
   *  1. 'idle' — идёт к игроку; при готовом кулдауне и dist <= chargeRange
   *     останавливается на chargeWindup (телеграф — пунктирная линия).
   *  2. 'windup' — стоит, цель отслеживается (angle обновляется в update).
   *     По завершении фиксирует направление рывка.
   *  3. 'dash' — летит по прямой chargeSpeed × chargeDuration; один раз
   *     наносит chargeDamageMult при попадании (тогда рывок прерывается).
   *     При выходе за стену — оглушение 'stun' на chargeStunTime.
   *  4. 'stun' — стоит, уязвим для игрока; затем снова 'idle' с кулдауном.
   */
  _updateChargerBehavior(dt, world, player, dist, dx, dy, contactDist, effects, sound) {
    const typeDef = ENEMY_TYPES.charger;

    // Оглушение после удара в стену: стоит, тикает таймер.
    if (this._chargeState === 'stun') {
      this._chargeTimer = Math.max(0, this._chargeTimer - dt);
      if (this._chargeTimer <= 0) this._chargeState = 'idle';
      return;
    }

    // Замах: стоит на месте, по завершении фиксирует направление рывка.
    if (this._chargeState === 'windup') {
      this._chargeTimer = Math.max(0, this._chargeTimer - dt);
      if (this._chargeTimer <= 0) {
        this._chargeDirX = Math.cos(this.angle);
        this._chargeDirY = Math.sin(this.angle);
        this._chargeTimer = typeDef.chargeDuration;
        this._chargeState = 'dash';
        this._chargeHit = false;
        if (sound && typeof sound.playDash === 'function') {
          sound.playDash();
        }
      }
      return; // не двигаемся во время замаха
    }

    // Рывок по прямой.
    if (this._chargeState === 'dash') {
      this.angle = Math.atan2(this._chargeDirY, this._chargeDirX);
      this.facing8 = angle8(this.angle);

      this.x += this._chargeDirX * typeDef.chargeSpeed * dt;
      this.y += this._chargeDirY * typeDef.chargeSpeed * dt;
      this.moving = true;
      this._chargeTimer -= dt;

      // Попадание по игроку — не более одного раза за рывок.
      if (!this._chargeHit && player && !player.isDead) {
        const pd = Math.hypot(player.x - this.x, player.y - this.y);
        if (pd <= contactDist + typeDef.chargeHitRadius) {
          this._chargeHit = true;
          const dmg = Math.max(1, Math.round(
            this.baseContactDamage * typeDef.chargeDamageMult
          ));
          const dealt = player.takeDamage(dmg);
          if (dealt && effects) {
            effects.spawnPlayerHit(
              player.x, player.y,
              Math.atan2(this._chargeDirY, this._chargeDirX) + Math.PI
            );
          }
          this._endCharge();
          return;
        }
      }

      // Удар в стену: прижимаем к границе и оглушаем.
      const half = this.size / 2;
      const minX = CONFIG.wallThickness + half;
      const maxX = world.width  - CONFIG.wallThickness - half;
      const minY = CONFIG.wallThickness + half;
      const maxY = world.height - CONFIG.wallThickness - half;
      if (this.x < minX || this.x > maxX || this.y < minY || this.y > maxY) {
        const hx = clamp(this.x, minX, maxX);
        const hy = clamp(this.y, minY, maxY);
        this.x = hx;
        this.y = hy;
        if (effects && typeof effects.spawnHitSpark === 'function') {
          effects.spawnHitSpark(hx, hy, Math.atan2(-this._chargeDirY, -this._chargeDirX));
        }
        if (sound && typeof sound.playHit === 'function') {
          sound.playHit();
        }
        this._chargeState = 'stun';
        this._chargeTimer = typeDef.chargeStunTime;
        this.attackCooldown = this.attackCooldownDuration;
        return;
      }

      if (this._chargeTimer <= 0) {
        this._endCharge();
      }
      return;
    }

    // 'idle': запуск рывка или обычное сближение.
    if (this.attackCooldown <= 0 && dist <= typeDef.chargeRange) {
      this._chargeState = 'windup';
      this._chargeTimer = typeDef.chargeWindup;
      if (sound && typeof sound.playFuse === 'function') {
        sound.playFuse();
      }
      return;
    }

    if (dist > contactDist) {
      const step = Math.min(this.speed * dt, dist - contactDist);
      this.x += (dx / dist) * step;
      this.y += (dy / dist) * step;
      this.moving = true;
    }
  }

  /** Завершить рывок: вернуться в 'idle' и запустить кулдаун. */
  _endCharge() {
    this._chargeState = 'idle';
    this._chargeTimer = 0;
    this._chargeHit = false;
    this.attackCooldown = this.attackCooldownDuration;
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
    const enrageMult = (typeDef.isBoss && this._bossEnraged)
      ? (typeDef.enrageDamageMult ?? 1)
      : 1;
    const damage = Math.max(1, Math.round(
      this.baseContactDamage * typeDef.slamDamageMult * enrageMult
    ));
    const radius = typeDef.slamRadius;

    if (effects && typeof effects.spawnExplosion === 'function') {
      effects.spawnExplosion(this.x, this.y, typeDef.slamEffectScale ?? 1);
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

  /**
   * Включить вторую фазу босса при падении HP до порога типа.
   * Общая логика для обоих боссов: импульс, взрыв и звук смены фазы.
   * @returns {boolean} true, если фаза включилась в этом вызове
   */
  _enterBossEnrageIfNeeded(typeDef, effects, sound) {
    if (this._bossEnraged || this.maxHp <= 0 ||
        this.hp / this.maxHp > (typeDef.enrageThreshold ?? 0.6)) {
      return false;
    }

    this._bossEnraged = true;
    this._enragePulse = typeDef.enragePulseTime ?? 0.5;
    if (effects && typeof effects.spawnExplosion === 'function') {
      effects.spawnExplosion(this.x, this.y, 1.5);
    }
    if (sound && typeof sound.playExplosion === 'function') {
      sound.playExplosion();
    }
    return true;
  }

  /**
   * Поведение босса «Бастион»: две атаки + смена фазы по HP.
   *
   * Атаки:
   *  - слэм (slamRange): останавливается на slamWindup, затем AoE-урон
   *    в slamRadius (телеграф — растущее кольцо, как у heavy, но крупнее);
   *  - залп (volleyRange / volleyMinDistance): останавливается на
   *    volleyWindup, затем выпускает веер снарядов в сторону игрока.
   *    В ярости веер заменяется круговым обстрелом с вращением.
   *
   * Фаза 2 включается один раз при hp/maxHp <= enrageThreshold:
   * ускоряется движение, сокращается перезарядка, растёт урон; на смене
   * фазы — взрыв-импульс и звук.
   *
   * Ближний слэм приоритетнее залпа; между атаками босс медленно идёт
   * к игроку. Контактного урона нет — только атаки.
   */
  _updateBossBehavior(dt, player, dist, dx, dy, contactDist, effects, bullets, sound) {
    const typeDef = ENEMY_TYPES.boss;

    // Переход во вторую фазу.
    this._enterBossEnrageIfNeeded(typeDef, effects, sound);

    const cooldownMult = this._bossEnraged ? (typeDef.enrageCooldownMult ?? 1) : 1;
    const cooldown = this.attackCooldownDuration * cooldownMult;

    // Замах слэма.
    if (this._slamWindup > 0) {
      this._slamWindup = Math.max(0, this._slamWindup - dt);
      if (this._slamWindup <= 0) {
        this._executeSlam(player, effects, sound, typeDef);
        this.attackCooldown = cooldown;
      }
      return;
    }

    // Зарядка залпа.
    if (this._volleyWindup > 0) {
      this._volleyWindup = Math.max(0, this._volleyWindup - dt);
      if (this._volleyWindup <= 0) {
        this._fireBossVolley(bullets, typeDef);
        this.attackCooldown = cooldown;
      }
      return;
    }

    // Выбор атаки при готовом кулдауне.
    if (this.attackCooldown <= 0) {
      if (dist <= typeDef.slamRange) {
        this._slamWindup = typeDef.slamWindup;
        return;
      }
      if (bullets &&
          dist >= typeDef.volleyMinDistance &&
          dist <= typeDef.volleyRange) {
        this._volleyWindup = typeDef.volleyWindup;
        if (sound && typeof sound.playFuse === 'function') {
          sound.playFuse();
        }
        return;
      }
    }

    // Сближение (в ярости быстрее).
    const speed = this.speed *
      (this._bossEnraged ? (typeDef.enrageSpeedMult ?? 1) : 1);
    if (dist > contactDist) {
      const step = Math.min(speed * dt, dist - contactDist);
      this.x += (dx / dist) * step;
      this.y += (dy / dist) * step;
      this.moving = true;
    }
  }

  /**
   * Выпустить залп босса.
   * Фаза 1 — веер из volleyCount снарядов с общим углом volleySpread
   * вокруг направления на игрока. Фаза 2 — кольцо из enragedRingCount
   * снарядов, повёрнутое на угол от _blinkPhase (рисунок вращается).
   */
  _fireBossVolley(bullets, typeDef) {
    if (!bullets) return;

    const enraged = this._bossEnraged;
    const damageMult = typeDef.projectileDamageMult *
      (enraged ? (typeDef.enrageDamageMult ?? 1) : 1);
    const damage = Math.max(1, Math.round(this.baseContactDamage * damageMult));
    const speed = typeDef.projectileSpeed *
      (enraged ? (typeDef.enrageProjectileSpeedMult ?? 1) : 1);
    const spawnRadius = this.size / 2 + typeDef.projectileSize;
    const life = typeDef.projectileLife;
    const size = typeDef.projectileSize;
    const color = typeDef.projectileColor;

    if (enraged) {
      const count = Math.max(3, typeDef.enragedRingCount ?? 10);
      const offset = this._blinkPhase * (typeDef.ringRotationSpeed ?? 0.8);
      for (let i = 0; i < count; i++) {
        const a = offset + (Math.PI * 2 * i) / count;
        const cos = Math.cos(a);
        const sin = Math.sin(a);
        bullets.push(new Bullet(
          this.x + cos * spawnRadius,
          this.y + sin * spawnRadius,
          cos * speed,
          sin * speed,
          damage, 'enemy', life, size, color
        ));
      }
      return;
    }

    const count = Math.max(1, typeDef.volleyCount ?? 5);
    const spread = typeDef.volleySpread ?? 0.6;
    for (let i = 0; i < count; i++) {
      const t = count > 1 ? (i / (count - 1)) - 0.5 : 0;
      const a = this.angle + t * spread;
      const cos = Math.cos(a);
      const sin = Math.sin(a);
      bullets.push(new Bullet(
        this.x + cos * spawnRadius,
        this.y + sin * spawnRadius,
        cos * speed,
        sin * speed,
        damage, 'enemy', life, size, color
      ));
    }
  }

  /**
   * Поведение второго босса «Гроза»: миномётный залп + ближний слэм.
   *
   * Атаки:
   *  - миномётный залп (barrageRange): останавливается на barrageWindup,
   *    затем создаёт несколько зон поражения вокруг игрока. Зоны
   *    взрываются по истечении strikeDelay; телеграф — круги на земле.
   *  - слэм (slamRange): как у «Бастиона», но с собственными радиусом
   *    и замахом; приоритетнее залпа вблизи.
   *
   * Фаза 2 (HP <= enrageThreshold): ускоряется, чаще атакует, наносит
   * больше урона, увеличивает число зон залпа и сокращает задержку
   * взрыва. Активные зоны продолжают тикать независимо от действий
   * босса (замах/кулдаун/движение).
   */
  _updateBossArtilleryBehavior(dt, world, player, dist, dx, dy, contactDist, effects, sound) {
    const typeDef = ENEMY_TYPES.bossArtillery;

    // Уже запущенные миномётные удары тикают в любом состоянии босса.
    this._updateArtilleryStrikes(dt, player, effects, sound);

    // Переход во вторую фазу.
    this._enterBossEnrageIfNeeded(typeDef, effects, sound);

    const cooldownMult = this._bossEnraged ? (typeDef.enrageCooldownMult ?? 1) : 1;
    const cooldown = this.attackCooldownDuration * cooldownMult;

    // Замах слэма.
    if (this._slamWindup > 0) {
      this._slamWindup = Math.max(0, this._slamWindup - dt);
      if (this._slamWindup <= 0) {
        this._executeSlam(player, effects, sound, typeDef);
        this.attackCooldown = cooldown;
      }
      return;
    }

    // Зарядка миномётного залпа.
    if (this._barrageWindup > 0) {
      this._barrageWindup = Math.max(0, this._barrageWindup - dt);
      if (this._barrageWindup <= 0) {
        this._launchArtilleryBarrage(world, player, typeDef);
        this.attackCooldown = cooldown;
      }
      return;
    }

    // Выбор атаки при готовом кулдауне.
    if (this.attackCooldown <= 0) {
      if (dist <= typeDef.slamRange) {
        this._slamWindup = typeDef.slamWindup;
        return;
      }
      if (dist <= typeDef.barrageRange) {
        this._barrageWindup = typeDef.barrageWindup;
        if (sound && typeof sound.playFuse === 'function') {
          sound.playFuse();
        }
        return;
      }
    }

    // Сближение (в ярости быстрее).
    const speed = this.speed *
      (this._bossEnraged ? (typeDef.enrageSpeedMult ?? 1) : 1);
    if (dist > contactDist) {
      const step = Math.min(speed * dt, dist - contactDist);
      this.x += (dx / dist) * step;
      this.y += (dy / dist) * step;
      this.moving = true;
    }
  }

  /**
   * Запустить миномётный залп: создать зоны поражения вокруг текущей
   * позиции игрока. Первая зона — точно под игроком, остальные — по
   * кольцу радиуса barrageSpread (равномерно, с медленным вращением
   * рисунка от _blinkPhase). Зоны ограничены внутренними границами
   * арены с учётом своего радиуса.
   */
  _launchArtilleryBarrage(world, player, typeDef) {
    if (!player || player.isDead) return;

    const enraged = this._bossEnraged;
    const count = Math.max(1, enraged
      ? (typeDef.enrageBarrageCount ?? 5)
      : (typeDef.barrageCount ?? 3));
    const damageMult = (typeDef.strikeDamageMult ?? 1) *
      (enraged ? (typeDef.enrageDamageMult ?? 1) : 1);
    const damage = Math.max(1, Math.round(this.baseContactDamage * damageMult));
    const delayBase = (typeDef.strikeDelay ?? 1.25) *
      (enraged ? (typeDef.enrageStrikeDelayMult ?? 1) : 1);
    const stagger = typeDef.strikeStagger ?? 0.12;
    const spread = typeDef.barrageSpread ?? 46;
    const radius = typeDef.strikeRadius ?? 34;
    const effectScale = typeDef.strikeEffectScale ?? 1;

    // Держим центры зон внутри арены, чтобы маркер не уходил за стену.
    const margin = CONFIG.wallThickness + radius;
    const maxX = world ? Math.max(margin, world.width - margin) : Infinity;
    const maxY = world ? Math.max(margin, world.height - margin) : Infinity;

    for (let i = 0; i < count; i++) {
      let sx = player.x;
      let sy = player.y;

      if (i > 0) {
        const around = count - 1;
        const a = (Math.PI * 2 * (i - 1)) / around + this._blinkPhase * 0.4;
        sx += Math.cos(a) * spread;
        sy += Math.sin(a) * spread;
      }

      if (world) {
        sx = clamp(sx, margin, maxX);
        sy = clamp(sy, margin, maxY);
      }

      const delayTotal = delayBase + i * stagger;
      this._artilleryStrikes.push({
        x: sx,
        y: sy,
        delay: delayTotal,
        delayTotal,
        radius,
        damage,
        effectScale,
      });
    }
  }

  /** Обновить активные зоны миномётного залпа и взорвать созревшие. */
  _updateArtilleryStrikes(dt, player, effects, sound) {
    if (!this._artilleryStrikes || this._artilleryStrikes.length === 0) return;

    for (let i = this._artilleryStrikes.length - 1; i >= 0; i--) {
      const strike = this._artilleryStrikes[i];
      strike.delay -= dt;
      if (strike.delay > 0) continue;

      this._artilleryStrikes.splice(i, 1);
      this._detonateArtilleryStrike(strike, player, effects, sound);
    }
  }

  /** Взорвать одну зону миномётного залпа: AoE-урон игроку + эффекты. */
  _detonateArtilleryStrike(strike, player, effects, sound) {
    if (effects && typeof effects.spawnExplosion === 'function') {
      effects.spawnExplosion(strike.x, strike.y, strike.effectScale ?? 1);
    }
    if (sound && typeof sound.playExplosion === 'function') {
      sound.playExplosion();
    }

    if (!player || player.isDead) return;
    const dist = Math.hypot(player.x - strike.x, player.y - strike.y);
    if (dist <= strike.radius + player.size / 2) {
      player.takeDamage(strike.damage);
    }
  }

  render(ctx) {
    if (this.isDead) return;

    const typeDef = ENEMY_TYPES[this.type] ?? ENEMY_TYPES.chaser;
    const x = Math.round(this.x);
    const baseY = Math.round(this.y);
    const half = this.size / 2;

    const isBoss = !!typeDef.isBoss;
    const bossEnraged = isBoss && this._bossEnraged;
    const bodyColor = bossEnraged
      ? (typeDef.enragedBodyColor ?? typeDef.bodyColor)
      : typeDef.bodyColor;
    const bodyColorInner = bossEnraged
      ? (typeDef.enragedBodyColorInner ?? typeDef.bodyColorInner)
      : typeDef.bodyColorInner;
    const accentColor = bossEnraged
      ? (typeDef.enragedAccentColor ?? typeDef.accentColor)
      : typeDef.accentColor;

    // Мигание оптики в покое: короткое «прищуривание» раз в ~2.8 с.
    // У боссов своя пульсация ядра/сенсора, поэтому им мигание не нужно.
    const eyeBlink = !typeDef.isBoss && (this._blinkPhase % 2.8) > 2.66;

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

    // Boss: телеграф слэма — растущее кольцо радиуса поражения
    // (крупнее, чем у heavy) + внешняя граница опасной зоны.
    if (isBoss && this._slamWindup > 0) {
      const total = typeDef.slamWindup;
      const t = 1 - this._slamWindup / total;
      const r = typeDef.slamRadius * (0.25 + 0.75 * t);

      ctx.fillStyle = `rgba(255, 110, 60, ${0.06 + 0.08 * t})`;
      ctx.beginPath();
      ctx.arc(x, baseY, r, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = `rgba(255, 150, 80, ${0.4 + 0.5 * t})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, baseY, r, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(255, 220, 160, 0.35)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(x, baseY, typeDef.slamRadius, 0, Math.PI * 2);
      ctx.stroke();
    }

    // «Бастион»: телеграф залпа — пульсирующее кольцо вокруг корпуса и
    // маркеры-направления заряда.
    if (this.type === 'boss' && this._volleyWindup > 0) {
      const total = typeDef.volleyWindup;
      const t = 1 - this._volleyWindup / total;
      const r = half + 6 + 10 * t;

      ctx.strokeStyle = `rgba(255, 140, 70, ${0.35 + 0.5 * t})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, baseY, r, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = `rgba(255, 220, 140, ${0.4 + 0.5 * t})`;
      for (let i = 0; i < 8; i++) {
        const a = (Math.PI * 2 * i) / 8;
        const px = Math.round(x + Math.cos(a) * (half + 4));
        const py = Math.round(baseY + Math.sin(a) * (half + 4));
        ctx.fillRect(px - 1, py - 1, 2, 2);
      }
    }

    // Boss: импульс смены фазы — расходящееся кольцо.
    if (isBoss && this._enragePulse > 0) {
      const total = typeDef.enragePulseTime ?? 0.5;
      const t = 1 - this._enragePulse / total;
      const r = half + 6 + 26 * t;
      ctx.strokeStyle = `rgba(255, 80, 40, ${0.7 * (1 - t)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, baseY, r, 0, Math.PI * 2);
      ctx.stroke();
    }

    // «Гроза»: телеграф миномётного залпа — пунктирное кольцо вокруг
    // корпуса и угловые маркеры наведения.
    if (this.type === 'bossArtillery' && this._barrageWindup > 0) {
      const total = typeDef.barrageWindup;
      const t = 1 - this._barrageWindup / total;
      const r = half + 6 + 12 * t;

      ctx.save();
      ctx.strokeStyle = `rgba(110, 220, 255, ${0.35 + 0.5 * t})`;
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.arc(x, baseY, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = `rgba(190, 245, 255, ${0.45 + 0.5 * t})`;
      for (let i = 0; i < 4; i++) {
        const a = Math.PI / 4 + (Math.PI * 2 * i) / 4;
        const px = Math.round(x + Math.cos(a) * (half + 5));
        const py = Math.round(baseY + Math.sin(a) * (half + 5));
        ctx.fillRect(px - 1, py - 1, 2, 2);
      }
      ctx.restore();
    }

    // «Гроза»: маркеры будущих миномётных ударов на земле. Рисуются до
    // тела, чтобы корпус и снаряды оставались поверх предупреждений.
    if (this.type === 'bossArtillery' && this._artilleryStrikes.length > 0) {
      this._renderArtilleryStrikes(ctx);
    }

    // Sniper: телеграф прицеливания — пунктирная линия в направлении
    // выстрела и яркая точка заряда у ствола. Длина линии = дистанция
    // полёта снаряда (projectileSpeed × projectileLife).
    if (this.type === 'sniper' && this._aimTimer > 0) {
      const total = typeDef.aimTime;
      const t = 1 - this._aimTimer / total; // 0 → 1
      const len = typeDef.projectileSpeed * typeDef.projectileLife;
      const cos = Math.cos(this.angle);
      const sin = Math.sin(this.angle);
      const sx = Math.round(x + cos * (half + 2));
      const sy = Math.round(baseY + sin * (half + 2));
      const ex = Math.round(x + cos * len);
      const ey = Math.round(baseY + sin * len);

      ctx.save();
      ctx.globalAlpha = 0.25 + 0.55 * t;
      ctx.strokeStyle = typeDef.projectileColor;
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(ex, ey);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.globalAlpha = 0.45 + 0.55 * t;
      ctx.fillStyle = '#eaffc0';
      ctx.fillRect(sx - 1, sy - 1, 2, 2);
      ctx.restore();
    }

    // Charger: пунктирная линия рывка на замахе и шлейф во время рывка.
    if (this.type === 'charger') {
      if (this._chargeState === 'windup') {
        const total = typeDef.chargeWindup;
        const t = 1 - this._chargeTimer / total; // 0 → 1
        const len = typeDef.chargeSpeed * typeDef.chargeDuration;
        const ex = x + Math.cos(this.angle) * len;
        const ey = baseY + Math.sin(this.angle) * len;

        ctx.save();
        ctx.strokeStyle = `rgba(100, 170, 255, ${0.25 + 0.55 * t})`;
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.moveTo(x, baseY);
        ctx.lineTo(ex, ey);
        ctx.stroke();
        ctx.restore();

        ctx.fillStyle = `rgba(184, 220, 255, ${0.4 + 0.5 * t})`;
        ctx.fillRect(Math.round(ex) - 2, Math.round(ey) - 2, 4, 4);
      } else if (this._chargeState === 'dash') {
        ctx.save();
        ctx.globalAlpha = 0.35;
        ctx.fillStyle = accentColor;
        for (let i = 1; i <= 3; i++) {
          const px = Math.round(x - this._chargeDirX * (half + i * 5));
          const py = Math.round(baseY - this._chargeDirY * (half + i * 5));
          ctx.fillRect(px - 2, py - 2, 4, 4);
        }
        ctx.restore();
      }
    }

    // Тень остаётся на земле, тело смещается относительно неё.
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.fillRect(x - half + 2, baseY - half + 2, this.size, this.size);

    // Шаг: амплитуда покачивания растёт с размером тела (1px → 2px).
    const bobAmp = Math.max(1, Math.min(2, Math.round(this.size / 12)));
    const bob = this.moving ? Math.round(Math.sin(this.bobPhase) * bobAmp) : 0;

    // Замах атак: корпус мелко дрожит, пока копится удар/рывок/залп.
    const windingUp =
      this._slamWindup > 0 ||
      this._volleyWindup > 0 ||
      this._barrageWindup > 0 ||
      this._fuseTimer > 0 ||
      this._aimTimer > 0 ||
      this._chargeState === 'windup';
    const shakeX = windingUp ? Math.round(Math.sin(this._blinkPhase * 46)) : 0;
    const shakeY = windingUp ? Math.round(Math.cos(this._blinkPhase * 46)) : 0;

    // Charger в рывке чуть вытягивается вперёд по направлению движения.
    let dashX = 0;
    let dashY = 0;
    if (this.type === 'charger' && this._chargeState === 'dash') {
      const lean = Math.max(1, Math.round(this.size * 0.11));
      dashX = Math.round(this._chargeDirX * lean);
      dashY = Math.round(this._chargeDirY * lean);
    }

    ctx.save();
    ctx.translate(shakeX + dashX, bob + shakeY + dashY);

    const y = baseY;

    const flashed = this.hitFlash > 0 || bomberBlinkOn;

    ctx.fillStyle = flashed ? '#ffcccc' : bodyColor;
    ctx.fillRect(x - half, y - half, this.size, this.size);

    ctx.fillStyle = flashed ? '#ffffff' : bodyColorInner;
    ctx.fillRect(x - half + 1, y - half + 1, this.size - 2, this.size - 2);

    // Heavy: угловые бронеплиты — отличают силуэт от других типов.
    if (this.type === 'heavy') {
      ctx.fillStyle = flashed ? '#ffffff' : accentColor;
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
      ctx.fillStyle = flashed ? '#ffffff' : accentColor;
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

    // Charger: верхняя и нижняя бронеполосы — отличают силуэт тарана
    // от угловых плит heavy и поперечной полосы bomber.
    if (this.type === 'charger') {
      ctx.fillStyle = flashed ? '#ffffff' : accentColor;
      const sh = Math.max(2, Math.round(this.size * 0.14));
      ctx.fillRect(x - half + 1, y - half + 1, this.size - 2, sh);
      ctx.fillRect(x - half + 1, y + half - 1 - sh, this.size - 2, sh);

      // Оглушение: «звёздочки» вокруг корпуса — сигнал окна для урона.
      if (this._chargeState === 'stun') {
        ctx.save();
        ctx.globalAlpha = 0.85;
        ctx.fillStyle = '#ffe066';
        for (let i = 0; i < 3; i++) {
          const a = this._blinkPhase * 7 + (Math.PI * 2 * i) / 3;
          const sx = Math.round(x + Math.cos(a) * (half + 3));
          const sy = Math.round(baseY + Math.sin(a) * (half + 3));
          ctx.fillRect(sx - 1, sy - 1, 2, 2);
        }
        ctx.restore();
      }
    }

    // «Бастион»: угловые бронеплиты + центральное ядро-реактор. В ярости
    // корпус меняет цвет, а ядро пульсирует.
    if (this.type === 'boss') {
      ctx.fillStyle = flashed ? '#ffffff' : accentColor;
      const cs = Math.max(4, Math.round(this.size * 0.18));
      ctx.fillRect(x - half, y - half, cs, cs);
      ctx.fillRect(x + half - cs, y - half, cs, cs);
      ctx.fillRect(x - half, y + half - cs, cs, cs);
      ctx.fillRect(x + half - cs, y + half - cs, cs, cs);

      const core = Math.max(6, Math.round(this.size * 0.24));
      const halfCore = Math.floor(core / 2);
      const coreOn = !bossEnraged || Math.floor(this._blinkPhase * 10) % 2 === 0;
      ctx.fillStyle = flashed ? '#ffffff' : accentColor;
      ctx.fillRect(x - halfCore, y - halfCore, core, core);

      const innerCore = Math.max(2, core - 4);
      ctx.fillStyle = flashed ? '#ffffff' : (coreOn ? typeDef.eyeColor : accentColor);
      ctx.fillRect(
        x - Math.floor(innerCore / 2),
        y - Math.floor(innerCore / 2),
        innerCore,
        innerCore
      );
    }

    // «Гроза»: боковые пусковые блоки, поперечный визор и пульсирующий
    // сенсор — силуэт отличается от угловых плит «Бастиона».
    if (this.type === 'bossArtillery') {
      ctx.fillStyle = flashed ? '#ffffff' : accentColor;

      const podW = Math.max(4, Math.round(this.size * 0.16));
      const podH = Math.max(8, Math.round(this.size * 0.34));
      const podY = y - Math.floor(podH / 2);
      ctx.fillRect(x - half + 2, podY, podW, podH);
      ctx.fillRect(x + half - 2 - podW, podY, podW, podH);

      const visorH = Math.max(2, Math.round(this.size * 0.1));
      ctx.fillRect(
        x - half + 4,
        y - Math.floor(visorH / 2),
        this.size - 8,
        visorH
      );

      const eye = Math.max(4, Math.round(this.size * 0.14));
      const eyeOn = !bossEnraged || Math.floor(this._blinkPhase * 10) % 2 === 0;
      ctx.fillStyle = flashed ? '#ffffff' : (eyeOn ? typeDef.eyeColor : accentColor);
      ctx.fillRect(x - Math.floor(eye / 2), y - Math.floor(eye / 2), eye, eye);
    }

    const c = CANNON_OFFSETS[this.facing8];
    if (this.type === 'boss') {
      // Крупное орудие на краю корпуса в направлении взгляда.
      const len = Math.hypot(c.x, c.y) || 1;
      const dist = half - 5;
      const bx = Math.round(x + (c.x / len) * dist);
      const by = Math.round(y + (c.y / len) * dist);
      ctx.fillStyle = flashed ? '#ffffff' : accentColor;
      ctx.fillRect(bx - 4, by - 4, 8, 8);

      ctx.fillStyle = typeDef.eyeColor;
      ctx.fillRect(bx - 2, by - 2, 4, 4);
    } else if (this.type === 'bossArtillery') {
      // Парные миномётные стволы по бокам от направления взгляда.
      const len = Math.hypot(c.x, c.y) || 1;
      const nx = c.x / len;
      const ny = c.y / len;
      const px = -ny;
      const py = nx;
      const dist = half - 4;
      const sep = Math.max(5, Math.round(this.size * 0.15));

      for (const side of [-1, 1]) {
        const bx = Math.round(x + nx * dist + px * sep * side);
        const by = Math.round(y + ny * dist + py * sep * side);
        ctx.fillStyle = flashed ? '#ffffff' : accentColor;
        ctx.fillRect(bx - 2, by - 2, 4, 4);
        ctx.fillStyle = typeDef.eyeColor;
        ctx.fillRect(bx - 1, by - 1, 2, 2);
      }
    } else if (this.type === 'sniper') {
      // Длинный ствол, выступающий за корпус в направлении взгляда.
      const len = Math.hypot(c.x, c.y) || 1;
      const nx = c.x / len;
      const ny = c.y / len;
      const bx = Math.round(x + nx * (half + 3));
      const by = Math.round(y + ny * (half + 3));
      ctx.fillStyle = flashed ? '#ffffff' : accentColor;
      ctx.fillRect(bx - 2, by - 2, 4, 4);

      ctx.fillStyle = eyeBlink ? accentColor : typeDef.eyeColor;
      ctx.fillRect(bx - 1, by - 1, 2, 2);
    } else {
      ctx.fillStyle = accentColor;
      ctx.fillRect(x + c.x - 2, y + c.y - 2, 4, 4);

      ctx.fillStyle = eyeBlink ? accentColor : typeDef.eyeColor;
      ctx.fillRect(x + c.x - 1, y + c.y - 1, 2, 2);
    }

    this._renderHealthBar(ctx, x, y - half - 5);
    ctx.restore();
  }

  /**
   * Отрисовка зон миномётного залпа «Грозы»: граница опасной зоны,
   * прицельные засечки и сжимающееся внутреннее кольцо-таймер.
   */
  _renderArtilleryStrikes(ctx) {
    for (const strike of this._artilleryStrikes) {
      const sx = Math.round(strike.x);
      const sy = Math.round(strike.y);
      const total = strike.delayTotal > 0 ? strike.delayTotal : 1;
      const t = Math.max(0, Math.min(1, 1 - strike.delay / total));
      const r = strike.radius;

      ctx.fillStyle = `rgba(70, 190, 235, ${0.05 + 0.10 * t})`;
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = `rgba(120, 225, 255, ${0.45 + 0.45 * t})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.stroke();

      // Прицельные засечки по четырём сторонам круга.
      const gap = r + 2;
      const tick = 6;
      ctx.strokeStyle = `rgba(120, 225, 255, ${0.35 + 0.45 * t})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(sx - gap - tick, sy);
      ctx.lineTo(sx - gap, sy);
      ctx.moveTo(sx + gap, sy);
      ctx.lineTo(sx + gap + tick, sy);
      ctx.moveTo(sx, sy - gap - tick);
      ctx.lineTo(sx, sy - gap);
      ctx.moveTo(sx, sy + gap);
      ctx.lineTo(sx, sy + gap + tick);
      ctx.stroke();

      // Сжимающееся кольцо — момент взрыва.
      const innerR = Math.max(1, r * (1 - t));
      ctx.strokeStyle = `rgba(255, 230, 150, ${0.55 + 0.35 * t})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(sx, sy, innerR, 0, Math.PI * 2);
      ctx.stroke();
    }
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

    // Boss: отметка порога смены фазы на полосе здоровья.
    const typeDef = ENEMY_TYPES[this.type];
    if (typeDef?.isBoss) {
      const threshold = typeDef.enrageThreshold ?? 0.6;
      const markX = Math.round(barX + barW * threshold);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.75)';
      ctx.fillRect(markX, barY, 1, barH);
    }
  }
}