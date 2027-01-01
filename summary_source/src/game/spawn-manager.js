import { CONFIG } from '../config/config.js';
import { SPAWN_POINTS } from '../config/spawn-points.js';
import { Enemy } from '../entities/enemy.js';

/**
 * SpawnManager — низкоуровневый спавнер врагов.
 *
 * НЕ управляет волнами: за состав волн, прогрессию и переходы
 * отвечает WaveManager (src/game/wave-manager.js).
 *
 * SpawnManager получает «спецификацию волны» (spec) и выдаёт врагов
 * по одному с интервалом spec.spawnIntervalMult * CONFIG.waveSpawnInterval,
 * выбирая безопасную точку (не рядом с игроком и не поверх других врагов).
 *
 * Поддерживает типы врагов через spec.scoutCount, spec.rangedCount,
 * spec.sniperCount, spec.chargerCount, spec.bomberCount, spec.heavyCount
 * и spec.bossCount (тип босса — spec.bossType, по умолчанию 'boss'):
 *  - до bossCount    — боссы, появляются первыми в волне;
 *  - до scoutCount   — разведчики (scout);
 *  - до rangedCount  — дальнобойные (ranged);
 *  - до sniperCount  — снайперы (sniper);
 *  - до chargerCount — штурмовики-тараны (charger);
 *  - до bomberCount  — подрывники (bomber);
 *  - до heavyCount   — тяжёлые (heavy);
 *  - остальные       — chaser.
 * Выбор типа — вероятностный, с форсированием квоты к концу волны.
 * Квоты не пересекаются: scoutCount + rangedCount + sniperCount +
 * chargerCount + bomberCount + heavyCount + bossCount <= enemies
 * (это гарантирует getWaveDefinition в waves.js).
 *
 * Не мутирует массив enemies — возвращает массив созданных Enemy.
 *
 * Интерфейс:
 *   - startWave(spec, waveNumber, totalWaves) — задать спеку текущей волны
 *   - update(dt, world, player, enemies, effects) → Enemy[]
 *   - isWaveSpawned — true, когда все враги волны уже выданы
 *   - isSpawning    — true, пока есть кого спавнить
 *   - enemiesRemaining — сколько ещё не выдано
 *   - reset()       — сброс (например, перед новым забегом)
 *   - softReset()   — мягкий сброс таймера спавна
 *   - render(ctx)   — отладка: рисовать точки спавна
 */
export class SpawnManager {
  /**
   * @param {{points?: Array<{x:number,y:number}>}} [options]
   */
  constructor(options = {}) {
    this.points = options.points ?? SPAWN_POINTS;
    this.enabled = true;
    this.reset();
  }

  /** Задать точки появления выбранной арены. */
  setPoints(points) {
    this.points = Array.isArray(points) ? points : SPAWN_POINTS;
  }

  /** Полный сброс: спека снята, счётчики обнулены. */
  reset() {
    this.activeSpec = null;
    this.waveNumber = 0;     // совместимость со старым API
    this.totalWaves = 0;     // совместимость со старым API
    this.totalToSpawn = 0;
    this.enemiesToSpawn = 0;
    this.scoutsToSpawn = 0;  // сколько ещё разведчиков осталось выдать
    this.rangedToSpawn = 0;  // сколько ещё дальнобойных осталось выдать
    this.snipersToSpawn = 0; // сколько ещё снайперов осталось выдать
    this.chargersToSpawn = 0; // сколько ещё штурмовиков-таранов осталось выдать
    this.bombersToSpawn = 0; // сколько ещё подрывников осталось выдать
    this.heavyToSpawn = 0;   // сколько ещё тяжёлых осталось выдать
    this.bossToSpawn = 0;    // сколько ещё боссов осталось выдать
    this.spawnTimer = 0;
    this.spawnInterval = CONFIG.waveSpawnInterval;
  }

  /** Мягкий сброс таймера спавна (например, после респавна игрока). */
  softReset() {
    if (this.isSpawning) {
      this.spawnTimer = this.spawnInterval;
    }
  }

  /**
   * Задать спеку текущей волны.
   * @param {{enemies:number, scoutCount?:number, rangedCount?:number,
   *          sniperCount?:number, chargerCount?:number,
   *          bomberCount?:number, heavyCount?:number, bossCount?:number,
   *          bossType?:string, hpMult?:number, speedMult?:number,
   *          spawnIntervalMult?:number, contactDamage?:number,
   *          attackCooldownDuration?:number, isBoss?:boolean, label?:string}} spec
   * @param {number} [waveNumber=0]
   * @param {number} [totalWaves=0]
   */
  startWave(spec, waveNumber = 0, totalWaves = 0) {
    this.activeSpec = spec;
    this.waveNumber = waveNumber;
    this.totalWaves = totalWaves;
    this.totalToSpawn = spec.enemies ?? 0;
    this.enemiesToSpawn = this.totalToSpawn;
    this.scoutsToSpawn = Math.min(this.totalToSpawn, spec.scoutCount ?? 0);
    // ranged-квота не должна превышать остаток слотов после scout.
    this.rangedToSpawn = Math.min(
      this.totalToSpawn - this.scoutsToSpawn,
      spec.rangedCount ?? 0
    );
    // sniper-квота не должна превышать остаток слотов после scout и ranged.
    this.snipersToSpawn = Math.min(
      this.totalToSpawn - this.scoutsToSpawn - this.rangedToSpawn,
      spec.sniperCount ?? 0
    );
    // charger-квота не должна превышать остаток слотов после предыдущих типов.
    this.chargersToSpawn = Math.min(
      this.totalToSpawn - this.scoutsToSpawn - this.rangedToSpawn - this.snipersToSpawn,
      spec.chargerCount ?? 0
    );
    // bomber-квота не должна превышать остаток слотов после предыдущих типов.
    this.bombersToSpawn = Math.min(
      this.totalToSpawn - this.scoutsToSpawn - this.rangedToSpawn -
        this.snipersToSpawn - this.chargersToSpawn,
      spec.bomberCount ?? 0
    );
    // heavy-квота не должна превышать остаток слотов после предыдущих типов.
    this.heavyToSpawn = Math.min(
      this.totalToSpawn - this.scoutsToSpawn - this.rangedToSpawn -
        this.snipersToSpawn - this.chargersToSpawn - this.bombersToSpawn,
      spec.heavyCount ?? 0
    );
    // boss-квота не должна превышать остаток слотов после остальных типов.
    this.bossToSpawn = Math.min(
      this.totalToSpawn - this.scoutsToSpawn - this.rangedToSpawn -
        this.snipersToSpawn - this.chargersToSpawn - this.bombersToSpawn -
        this.heavyToSpawn,
      spec.bossCount ?? 0
    );

    // Свой интервал на волну (меньше 1 = спавн плотнее).
    const mult = spec.spawnIntervalMult ?? 1;
    this.spawnInterval = Math.max(0.05, CONFIG.waveSpawnInterval * mult);
    this.spawnTimer = this.spawnInterval; // первый враг — на следующем тике
  }

  /** Все враги текущей волны уже выданы? */
  get isWaveSpawned() {
    return this.activeSpec !== null && this.enemiesToSpawn <= 0;
  }

  /** Есть ли ещё кого спавнить в текущей волне? */
  get isSpawning() {
    return this.activeSpec !== null && this.enemiesToSpawn > 0;
  }

  get enemiesRemaining() { return this.enemiesToSpawn; }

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
    if (!this.enabled) return [];
    if (!this.activeSpec) return [];
    if (this.enemiesToSpawn <= 0) return [];

    // Пока игрок мёртв — не спавним.
    if (player && player.isDead) return [];

    this.spawnTimer += dt;
    if (this.spawnTimer < this.spawnInterval) return [];

    // Safety-cap: если живых врагов уже слишком много — придерживаем спавн.
    if (this._countAlive(enemies) >= CONFIG.spawnMaxEnemies) {
      this.spawnTimer = this.spawnInterval;
      return [];
    }

    const point = this._pickPoint(player, enemies, world);
    if (!point) return [];

    // Тип выбираем ДО декремента enemiesToSpawn, чтобы вероятность
    // считалась от полного числа оставшихся слотов (включая текущий).
    const type = this._pickEnemyType();
    if (type === 'scout') this.scoutsToSpawn--;
    else if (type === 'ranged') this.rangedToSpawn--;
    else if (type === 'sniper') this.snipersToSpawn--;
    else if (type === 'charger') this.chargersToSpawn--;
    else if (type === 'bomber') this.bombersToSpawn--;
    else if (type === 'heavy') this.heavyToSpawn--;
    else if (type === 'boss') this.bossToSpawn--;

    this.spawnTimer = 0;
    this.enemiesToSpawn--;

    const enemy = this._createEnemy(point.x, point.y, type);

    if (effects && typeof effects.spawnSpawnFlash === 'function') {
      effects.spawnSpawnFlash(point.x, point.y);
    }

    return [enemy];
  }

  /**
   * Выбор типа врага для очередного спавна
   * (8 типов: boss / scout / ranged / sniper / charger / bomber / heavy / chaser).
   *
   * Логика:
   *  - есть невыданный босс → boss (босс появляется первым);
   *  - нет квот → chaser;
   *  - оставшихся слотов <= суммарной квоте → обязаны выбрать из квоты
   *    (иначе квоты не будут выполнены к концу волны);
   *  - иначе — вероятностный выбор пропорционально квоте/remaining.
   *
   * Инвариант: scoutsToSpawn + rangedToSpawn + snipersToSpawn +
   * chargersToSpawn + bombersToSpawn + heavyToSpawn + bossToSpawn <=
   * enemiesToSpawn. Он поддерживается корректным декрементом и начальной
   * установкой квот.
   */
  _pickEnemyType() {
    const remaining = this.enemiesToSpawn;
    const scoutLeft = this.scoutsToSpawn;
    const rangedLeft = this.rangedToSpawn;
    const sniperLeft = this.snipersToSpawn;
    const chargerLeft = this.chargersToSpawn;
    const bomberLeft = this.bombersToSpawn;
    const heavyLeft = this.heavyToSpawn;
    const bossLeft = this.bossToSpawn;

    // Босс — первым в своей волне (драматичное появление и сразу угроза).
    if (bossLeft > 0) return 'boss';

    const quotaLeft = scoutLeft + rangedLeft + sniperLeft + chargerLeft +
      bomberLeft + heavyLeft;

    if (quotaLeft <= 0) return 'chaser';

    // Все оставшиеся слоты — квотные: форсируем выбор из квоты
    // пропорционально оставшимся долям.
    if (remaining <= quotaLeft) {
      let r = Math.random() * quotaLeft;
      if (r < scoutLeft) return 'scout';
      r -= scoutLeft;
      if (r < rangedLeft) return 'ranged';
      r -= rangedLeft;
      if (r < sniperLeft) return 'sniper';
      r -= sniperLeft;
      if (r < chargerLeft) return 'charger';
      r -= chargerLeft;
      if (r < bomberLeft) return 'bomber';
      return 'heavy';
    }

    // Вероятностный выбор пропорционально квоте.
    // r >= quotaLeft → chaser (доля remaining - quotaLeft).
    let r = Math.random() * remaining;
    if (r < scoutLeft) return 'scout';
    r -= scoutLeft;
    if (r < rangedLeft) return 'ranged';
    r -= rangedLeft;
    if (r < sniperLeft) return 'sniper';
    r -= sniperLeft;
    if (r < chargerLeft) return 'charger';
    r -= chargerLeft;
    if (r < bomberLeft) return 'bomber';
    r -= bomberLeft;
    if (r < heavyLeft) return 'heavy';
    return 'chaser';
  }

  /** Создание врага с учётом множителей текущей волны и типа. */
  _createEnemy(x, y, type = 'chaser') {
    const spec = this.activeSpec;
    const maxHp = CONFIG.enemyMaxHp * (spec.hpMult ?? 1);
    const speed = CONFIG.enemySpeed * (spec.speedMult ?? 1);

    // Тип-множители (speedMult/hpMult/sizeMult/damageTakenMult/...) применяются
    // в Enemy конструкторе поверх уже переданных волновых значений.
    // Здесь передаём только type.
    // Для боссовой квоты '_pickEnemyType' возвращает общий слот 'boss',
    // а конкретный тип босса берётся из spec.bossType (например,
    // 'boss' для 5-й волны или 'bossArtillery' для финальной 10-й).
    const resolvedType = type === 'boss'
      ? (spec.bossType ?? 'boss')
      : type;
    const opts = { maxHp, speed, type: resolvedType };
    if (spec.contactDamage != null) opts.contactDamage = spec.contactDamage;
    if (spec.attackCooldownDuration != null) {
      opts.attackCooldownDuration = spec.attackCooldownDuration;
    }

    return new Enemy(x, y, opts);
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