import { CONFIG } from '../config/config.js';
import { WEAPONS } from '../config/weapons.js';
import { clamp } from '../utils/math.js';
import { getWeaponSlotRect } from '../utils/ui-layout.js';
import { Player } from '../entities/player.js';
import { Weapon } from '../entities/weapon.js';
import { EffectsManager } from '../fx/effects-manager.js';
import { renderArena } from '../render/arena-renderer.js';
import { HudRenderer } from '../render/hud-renderer.js';
import { SpawnManager } from './spawn-manager.js';
import { WaveManager } from './wave-manager.js';

export class Game {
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

    this.weapons = {
      machineGun: new Weapon(WEAPONS.machineGun),
      heavyMG:    new Weapon(WEAPONS.heavyMG),
      shotgun:    new Weapon(WEAPONS.shotgun),
      laser:      new Weapon(WEAPONS.laser),
    };
    this.weaponOrder = ['machineGun', 'heavyMG', 'shotgun', 'laser'];
    this.currentWeaponKey = 'machineGun';

    this._registerWeaponSlotButtons();

    this.bullets = [];
    this.muzzleFlash = 0;

    this.enemies = [];

    // Награда за забег (металлолом).
    this.scrap = 0;

    // Низкоуровневый спавнер и высокоуровневый менеджер волн.
    this.spawnManager = new SpawnManager();
    this.waveManager = new WaveManager({
      spawnManager: this.spawnManager,
      onWaveStart:         (n, def) => this._onWaveStart(n, def),
      onWaveComplete:      (n)      => this._onWaveComplete(n),
      onAllWavesComplete:  ()       => this._onAllWavesComplete(),
      onIntermissionStart: (next)   => this._onIntermissionStart(next),
      onIntermissionEnd:   (next)   => this._onIntermissionEnd(next),
    });

    this.effects = new EffectsManager();
    this.hud = new HudRenderer(this);

    this.deathTimer = 0;

    // Финал забега (победа).
    this.victoryTimer = 0;
    this._victoryFireLatch = false;
    this.runTime = 0;
    this.kills = 0;

    this.lastTime = performance.now();
    this.raf = this.raf.bind(this);
    requestAnimationFrame(this.raf);
  }

  get weapon() {
    return this.weapons[this.currentWeaponKey];
  }

  _registerWeaponSlotButtons() {
    for (let i = 0; i < this.weaponOrder.length; i++) {
      const key = this.weaponOrder[i];
      const r = getWeaponSlotRect(i);
      this.input.addUIButton(r.x, r.y, r.w, r.h, () => {
        this.switchWeapon(key);
      });
    }
  }

  switchWeapon(key) {
    if (!this.weapons[key]) return false;
    if (key === this.currentWeaponKey) return false;

    const prev = this.weapons[this.currentWeaponKey];
    if (prev.reloading) {
      prev.reloading = false;
      prev.reloadTimer = 0;
    }

    this.currentWeaponKey = key;
    this.muzzleFlash = 0;
    return true;
  }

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
    // Забег завершён (победа): замораживаем геймплей и ждём перезапуска.
    if (this.waveManager.isComplete) {
      this._updateVictory(dt);
      this.effects.update(dt);
      this.input.endFrame();
      return;
    }

    this.runTime += dt;

    const playerHpBefore = this.player.hp;
    const wasPlayerDead = this.player.isDead;

    // [Stage 10] отладочные клавиши — убрать/вынести в debug-режим
    if (this.input.wasPressed('KeyH')) this.player.takeDamage(10);
    if (this.input.wasPressed('KeyJ')) this.player.heal(10);
    if (this.input.wasPressed('KeyK')) this.player.takeDamage(this.player.maxHp);
    if (this.input.wasPressed('KeyP')) this.restartRun();

    if (this.input.wasPressed('KeyR') || this.input.wasPressed('KeyE')) {
      if (!this.player.isDead) {
        this.weapon.startReload();
      }
    }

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
        this.restartRun();
      }
    } else {
      this.deathTimer = 0;
    }

    for (const w of Object.values(this.weapons)) {
      w.update(dt);
    }

    this.player.setAimAngle(this._computeAimAngle());
    this.player.update(dt, this.input, this.world);

    this._updateSpawning(dt);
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

  _updateSpawning(dt) {
    const spawned = this.waveManager.update(
      dt, this.world, this.player, this.enemies, this.effects
    );
    for (const e of spawned) this.enemies.push(e);
  }

  /**
   * Обновление состояния победы: ждём, пока игрок нажмёт «Новый забег».
   * Не двигает игрока/врагов/пули — только считает таймер и слушает ввод.
   */
  _updateVictory(dt) {
    this.victoryTimer += dt;

    // Любой активный ввод указателя (огонь или джойстик движения) считаем «тапом».
    const pointerActive = this.input.isFiring() || !!this.input.getJoystick();
    if (!pointerActive) this._victoryFireLatch = false;

    if (this.victoryTimer < CONFIG.victoryRestartDelay) return;

    const keyboardRestart =
      this.input.wasPressed('Enter') ||
      this.input.wasPressed('Space') ||
      this.input.wasPressed('KeyP');

    const pointerRestart = pointerActive && !this._victoryFireLatch;

    if (keyboardRestart || pointerRestart) {
      this._victoryFireLatch = true;
      this.restartRun();
    }
  }

  // --- Колбэки WaveManager ---

  _onWaveStart(waveNum, def) {
    const label = def?.label ? ` — ${def.label}` : '';
    console.log(`[Wave] Старт волны ${waveNum}/${this.waveManager.totalWaves}${label}`);
    // TODO: HUD-баннер «Волна N» / звук. Для боссовой волны — def.isBoss.
  }

  _onWaveComplete(waveNum) {
    console.log(`[Wave] Волна ${waveNum} зачищена.`);
    // Волна зачищена. Что дальше — решают onIntermissionStart / onAllWavesComplete.
  }

  _onAllWavesComplete() {
    console.log('[Wave] Все волны пройдены — победа!');
    this.victoryTimer = 0;
    // Если игрок держит огонь/джойстик в момент победы — это не считается нажатием «Заново».
    this._victoryFireLatch = this.input.isFiring() || !!this.input.getJoystick();
    this.sound.playVictory();
  }

  _onIntermissionStart(nextWaveNum) {
    console.log(`[Wave] Пауза перед волной ${nextWaveNum}. Открыть UI выбора улучшений.`);
    // TODO: открыть UI выбора улучшений (3 случайных модификации).
    //       По выбору — this.waveManager.endIntermission().
    //       Либо ждать конца таймера (CONFIG.waveIntermission).
  }

  _onIntermissionEnd(nextWaveNum) {
    console.log(`[Wave] Пауза окончена, старт волны ${nextWaveNum}.`);
    // TODO: закрыть UI выбора улучшений, если он был открыт.
  }

  // --- Внутреннее ---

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
      const e = this.enemies[i];
      if (e.isDead) {
        this._awardEnemyKill(e);
        this.enemies.splice(i, 1);
      }
    }
  }

  /**
   * Начислить награду за уничтоженного врага.
   * Единственная точка начисления: вызывается при удалении мёртвого врага
   * из массива, поэтому срабатывает ровно один раз на врага.
   */
  _awardEnemyKill(enemy) {
    if (!enemy || enemy.rewardClaimed) return;
    enemy.rewardClaimed = true;

    this.kills += 1;

    const amount = Math.max(0, enemy.reward ?? CONFIG.enemyReward);
    if (amount > 0) this.scrap += amount;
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

  /**
   * Полный перезапуск забега: волна → 0, враги/пули/эффекты очищены,
   * игрок в центре с полным HP, всё оружие с полным магазином.
   */
  restartRun() {
    // 1. Очистка мира.
    this.enemies.length = 0;
    this.bullets.length = 0;
    this.effects.clear();

    // 2. Игрок — в центр, полное HP, дефолтный угол.
    this.player.revive();
    this.player.x = this.world.width / 2;
    this.player.y = this.world.height / 2;
    this.player.angle = 0;
    this.player.facing8 = 0;
    this.player.aimAngle = null;

    // 3. Локальные таймеры/флаги Game.
    this.deathTimer = 0;
    this.muzzleFlash = 0;
    this.scrap = 0;
    this.runTime = 0;
    this.kills = 0;
    this.victoryTimer = 0;
    this._victoryFireLatch = false;

    // 4. Оружие — полные магазины, без перезарядки, дефолтное в руках.
    for (const w of Object.values(this.weapons)) {
      w.reset();
    }
    this.currentWeaponKey = 'machineGun';

    // 5. Волны — полный сброс (INITIAL_DELAY, waveNumber = 0, спавнер сброшен).
    this.waveManager.reset();
  }

  /** Обратная совместимость: старое имя метода. */
  respawn() {
    this.restartRun();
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
    renderArena(ctx, camX, camY, viewW, viewH);
    this.spawnManager.render(ctx);  // отладочные точки спавна
    this.renderEnemies(ctx);
    this.player.render(ctx);
    this.renderBullets(ctx);
    this.effects.render(ctx);
    this.renderMuzzleFlash(ctx);
    ctx.restore();

    this.hud.render(ctx);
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
}