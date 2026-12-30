import { CONFIG } from '../config/config.js';
import { SPAWN_POINTS } from '../config/spawn-points.js';
import { Enemy } from '../entities/enemy.js';

export const SPAWN_STATE = {
  INITIAL_DELAY: 'initial_delay', // пауза перед 1-й волной
  SPAWNING:      'spawning',      // идёт выдача врагов текущей волны
  ACTIVE:        'active',        // все враги волны заспавнены, ждём зачистки
  INTERMISSION:  'intermission',  // пауза между волнами (окно под улучшение)
  COMPLETE:      'complete',      // все волны пройдены
};

/**
 * SpawnManager — управляет волнами противников (10 волн по ТЗ).
 *
 * Волновой конечный автомат:
 *   INITIAL_DELAY -> SPAWNING -> ACTIVE -> INTERMISSION -> SPAWNING -> ... -> COMPLETE
 *
 * Ответственности:
 *   - состав волны (кол-во врагов, масштаб HP/скорости);
 *   - интервал между спавнами внутри волны;
 *   - выбор безопасной точки (не рядом с игроком и не поверх других врагов);
 *   - пауза между волнами (для будущего UI выбора улучшений);
 *   - опциональная отрисовка точек (CONFIG.showSpawnPoints).
 *
 * Не мутирует массив enemies — возвращает массив созданных Enemy.
 * Вызывающая сторона (Game) сама кладёт их в свой массив.
 *
 * Колбэки (все опциональны):
 *   - onWaveStart(waveNumber)        — старт волны
 *   - onWaveComplete(waveNumber)     — волна зачищена
 *   - onAllWavesComplete()           — все волны пройдены
 */
export class SpawnManager {
  /**
   * @param {{points?: Array<{x:number,y:number}>,
   *          onWaveStart?: (n:number)=>void,
   *          onWaveComplete?: (n:number)=>void,
   *          onAllWavesComplete?: ()=>void}} [options]
   */
  constructor(options = {}) {
    this.points = options.points ?? SPAWN_POINTS;
    this.onWaveStart = options.onWaveStart ?? null;
    this.onWaveComplete = options.onWaveComplete ?? null;
    this.onAllWavesComplete = options.onAllWavesComplete ?? null;

    this.enabled = true;
    this.reset();
  }

  /** Полный сброс: волна 0, состояние INITIAL_DELAY. Для нового забега. */
  reset() {
    this.state = SPAWN_STATE.INITIAL_DELAY;
    this.stateTimer = CONFIG.waveInitialDelay;
    this.waveNumber = 0;                 // 0 — забег ещё не начат, 1..totalWaves — активная волна
    this.totalWaves = CONFIG.wavesTotal;
    this.enemiesToSpawn = 0;
    this.spawnTimer = 0;

    this._waveJustCompleted = false;
    this._allWavesJustCompleted = false;
  }

  /** Мягкий сброс таймера спавна внутри волны (для респавна игрока). */
  softReset() {
    if (this.state === SPAWN_STATE.SPAWNING) {
      this.spawnTimer = CONFIG.waveSpawnInterval;
    }
  }

  get currentWave()     { return this.waveNumber; }
  get enemiesRemaining(){ return this.enemiesToSpawn; }
  get isComplete()      { return this.state === SPAWN_STATE.COMPLETE; }

  /** true в кадре, когда волна только что зачищена. */
  get waveJustCompleted()    { return this._waveJustCompleted; }
  /** true в кадре, когда завершена финальная волна. */
  get allWavesJustCompleted(){ return this._allWavesJustCompleted; }

  /**
   * Обновление. Возвращает массив новых Enemy (может быть пустым).
   *
   * @param {number} dt
   * @param {{width:number,height:number}} world
   * @param {Player} player
   * @param {Enemy[]} enemies
   * @param {EffectsManager} [effects]
   * @returns {Enemy[]}
   */
  update(dt, world, player, enemies, effects) {
    this._waveJustCompleted = false;
    this._allWavesJustCompleted = false;

    if (!this.enabled) return [];

    // 1. Проверка зачистки волны (только когда все враги уже выданы).
    if ((this.state === SPAWN_STATE.SPAWNING || this.state === SPAWN_STATE.ACTIVE)
        && this.enemiesToSpawn === 0) {
      const alive = this._countAlive(enemies);
      if (alive === 0) {
        this._finishWave();
      }
    }

    if (this.state === SPAWN_STATE.COMPLETE) return [];

    // 2. Пауза перед первой волной.
    if (this.state === SPAWN_STATE.INITIAL_DELAY) {
      this.stateTimer -= dt;
      if (this.stateTimer <= 0) {
        this._startWave(1);
      }
      return [];
    }

    // 3. Пауза между волнами.
    if (this.state === SPAWN_STATE.INTERMISSION) {
      this.stateTimer -= dt;
      if (this.stateTimer <= 0) {
        this._startWave(this.waveNumber + 1);
      }
      return [];
    }

    // 4. Волна активна, но все враги уже выданы — просто ждём зачистки.
    if (this.state === SPAWN_STATE.ACTIVE) {
      return [];
    }

    // 5. Спавн внутри волны.
    if (this.state === SPAWN_STATE.SPAWNING) {
      // Пока игрок мёртв — не спавним.
      if (player && player.isDead) return [];

      this.spawnTimer += dt;
      if (this.spawnTimer < CONFIG.waveSpawnInterval) return [];

      // Safety-cap: если живых врагов уже слишком много — придерживаем спавн.
      if (this._countAlive(enemies) >= CONFIG.spawnMaxEnemies) {
        this.spawnTimer = CONFIG.waveSpawnInterval;
        return [];
      }

      const point = this._pickPoint(player, enemies, world);
      if (!point) return [];

      this.spawnTimer = 0;
      this.enemiesToSpawn--;

      const enemy = this._createEnemy(point.x, point.y);

      if (effects && typeof effects.spawnSpawnFlash === 'function') {
        effects.spawnSpawnFlash(point.x, point.y);
      }

      if (this.enemiesToSpawn === 0) {
        this.state = SPAWN_STATE.ACTIVE;
      }

      return [enemy];
    }

    return [];
  }

  /** Запуск волны N (1..totalWaves). */
  _startWave(waveNum) {
    this.waveNumber = waveNum;
    this.enemiesToSpawn = CONFIG.waveEnemyCountBase
      + (waveNum - 1) * CONFIG.waveEnemyCountGrowth;
    this.spawnTimer = CONFIG.waveSpawnInterval; // первый враг — на следующем тике
    this.state = SPAWN_STATE.SPAWNING;

    if (this.onWaveStart) this.onWaveStart(waveNum);
  }

  /** Волна зачищена. */
  _finishWave() {
    this._waveJustCompleted = true;
    if (this.onWaveComplete) this.onWaveComplete(this.waveNumber);

    if (this.waveNumber >= this.totalWaves) {
      this.state = SPAWN_STATE.COMPLETE;
      this._allWavesJustCompleted = true;
      if (this.onAllWavesComplete) this.onAllWavesComplete();
    } else {
      this.state = SPAWN_STATE.INTERMISSION;
      this.stateTimer = CONFIG.waveIntermission;
    }
  }

  /** Создание врага с учётом масштаба текущей волны. */
  _createEnemy(x, y) {
    const waveIdx = Math.max(0, this.waveNumber - 1);
    const hpMult    = 1 + waveIdx * CONFIG.waveHpGrowth;
    const speedMult = 1 + waveIdx * CONFIG.waveSpeedGrowth;

    return new Enemy(x, y, {
      maxHp: CONFIG.enemyMaxHp * hpMult,
      speed: CONFIG.enemySpeed * speedMult,
    });
  }

  _countAlive(enemies) {
    let n = 0;
    for (const e of enemies) if (!e.isDead) n++;
    return n;
  }

  _pickPoint(player, enemies, world) {
    const valid = [];

    for (const p of this.points) {
      // Защитная проверка: точка внутри арены.
      if (world) {
        const margin = CONFIG.wallThickness + CONFIG.enemySize / 2;
        if (p.x < margin || p.x > world.width  - margin ||
            p.y < margin || p.y > world.height - margin) {
          continue;
        }
      }

      // Не спавнить рядом с игроком.
      if (player && !player.isDead) {
        const dp = Math.hypot(p.x - player.x, p.y - player.y);
        if (dp < CONFIG.spawnMinDistanceFromPlayer) continue;
      }

      // Не спавнить поверх другого живого врага.
      let occupied = false;
      for (const e of enemies) {
        if (e.isDead) continue;
        const de = Math.hypot(p.x - e.x, p.y - e.y);
        if (de < CONFIG.spawnMinDistanceBetween) {
          occupied = true;
          break;
        }
      }
      if (occupied) continue;

      valid.push(p);
    }

    if (valid.length === 0) return null;
    return valid[Math.floor(Math.random() * valid.length)];
  }

  /** Отрисовка точек (только при CONFIG.showSpawnPoints = true). */
  render(ctx) {
    if (!CONFIG.showSpawnPoints) return;

    for (const p of this.points) {
      const x = Math.round(p.x);
      const y = Math.round(p.y);

      ctx.fillStyle = 'rgba(255, 80, 80, 0.25)';
      ctx.fillRect(x - 8, y - 8, 16, 16);

      ctx.strokeStyle = 'rgba(255, 80, 80, 0.8)';
      ctx.lineWidth = 1;
      ctx.strokeRect(x - 7.5, y - 7.5, 15, 15);

      ctx.fillStyle = 'rgba(255, 200, 200, 0.9)';
      ctx.fillRect(x - 1, y - 1, 2, 2);
    }
  }
}