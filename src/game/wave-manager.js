import { CONFIG } from '../config/config.js';
import { WAVE_DEFINITIONS } from '../config/waves.js';

export const WAVE_STATE = {
  INITIAL_DELAY: 'initial_delay', // пауза перед 1-й волной
  SPAWNING:      'spawning',      // идёт выдача врагов текущей волны
  ACTIVE:        'active',        // все враги волны заспавнены, ждём зачистки
  INTERMISSION:  'intermission',  // пауза между волнами (окно под улучшение)
  VICTORY:       'victory',       // все волны пройдены
};

/**
 * WaveManager — высокоуровневый менеджер волн.
 *
 * Отвечает за:
 *   - определения волн (состав, множители HP/скорости, флаг босса);
 *   - волновой FSM: INITIAL_DELAY → SPAWNING → ACTIVE → INTERMISSION → ... → VICTORY;
 *   - паузу между волнами (окно под выбор улучшения);
 *   - определение «волна зачищена» (по факту: все враги волны выданы И все мертвы);
 *   - финал забега (победа).
 *
 * Не занимается собственно спавном — делегирует низкоуровневому SpawnManager
 * (интервал, выбор точки, создание Enemy).
 *
 * Колбэки (все опциональны):
 *   - onWaveStart(waveNum, def)       — старт волны (def = определение волны)
 *   - onWaveComplete(waveNum)         — волна зачищена (для любой волны)
 *   - onIntermissionStart(nextWaveNum)— пауза перед следующей волной (UI улучшений)
 *   - onIntermissionEnd(nextWaveNum)  — пауза окончена, старт следующей
 *   - onAllWavesComplete()            — все волны пройдены (победа)
 */
export class WaveManager {
  /**
   * @param {{
   *   definitions?: Array<{enemies:number, hpMult?:number, speedMult?:number, isBoss?:boolean, label?:string, pauseAfter?:number}>,
   *   spawnManager?: SpawnManager,
   *   onWaveStart?: (n:number, def:object)=>void,
   *   onWaveComplete?: (n:number)=>void,
   *   onAllWavesComplete?: ()=>void,
   *   onIntermissionStart?: (nextWaveNum:number)=>void,
   *   onIntermissionEnd?: (nextWaveNum:number)=>void,
   * }} [options]
   */
  constructor(options = {}) {
    this.definitions = options.definitions ?? WAVE_DEFINITIONS;
    this.spawnManager = options.spawnManager ?? null;

    this.onWaveStart         = options.onWaveStart         ?? null;
    this.onWaveComplete      = options.onWaveComplete      ?? null;
    this.onAllWavesComplete  = options.onAllWavesComplete  ?? null;
    this.onIntermissionStart = options.onIntermissionStart ?? null;
    this.onIntermissionEnd   = options.onIntermissionEnd   ?? null;

    this.enabled = true;
    this.reset();
  }

  /** Полный сброс: волна 0, INITIAL_DELAY, таймеры, спавнер. Для нового забега. */
  reset() {
    this.state = WAVE_STATE.INITIAL_DELAY;
    this.stateTimer = CONFIG.waveInitialDelay;
    this.waveNumber = 0;
    this.totalWaves = this.definitions.length;

    this._waveJustCompleted = false;
    this._allWavesJustCompleted = false;

    if (this.spawnManager) this.spawnManager.reset();
  }

  // --- Геттеры ---

  get currentWave() { return this.waveNumber; }
  get isComplete()  { return this.state === WAVE_STATE.VICTORY; }

  /** Определение текущей волны или null (до старта/после финала). */
  get currentDefinition() {
    if (this.waveNumber < 1 || this.waveNumber > this.totalWaves) return null;
    return this.definitions[this.waveNumber - 1];
  }

  /** true в кадре, когда волна только что зачищена. */
  get waveJustCompleted()     { return this._waveJustCompleted; }
  /** true в кадре, когда завершена финальная волна. */
  get allWavesJustCompleted() { return this._allWavesJustCompleted; }

  /** true, пока идёт пауза между волнами (окно под выбор улучшения). */
  get isIntermission() { return this.state === WAVE_STATE.INTERMISSION; }

  /** Оставшееся время паузы между волнами (сек), 0 если не в интермиссии. */
  get intermissionRemaining() {
    return this.state === WAVE_STATE.INTERMISSION ? Math.max(0, this.stateTimer) : 0;
  }

  /** Досрочно завершить паузу между волнами (например, после выбора улучшения). */
  endIntermission() {
    if (this.state === WAVE_STATE.INTERMISSION) {
      this.stateTimer = 0;
    }
  }

  /** Мягкий сброс таймера спавна (например, после респавна игрока). */
  softReset() {
    if (this.spawnManager) this.spawnManager.softReset();
  }

  // --- Главный апдейт ---

  /**
   * @param {number} dt
   * @param {{width:number,height:number}} world
   * @param {Player} player
   * @param {Enemy[]} enemies
   * @param {EffectsManager} [effects]
   * @returns {Enemy[]} массив новых врагов (может быть пустым)
   */
  update(dt, world, player, enemies, effects) {
    this._waveJustCompleted = false;
    this._allWavesJustCompleted = false;

    if (!this.enabled) return [];
    if (this.state === WAVE_STATE.VICTORY) return [];

    // 1. Пауза перед первой волной.
    if (this.state === WAVE_STATE.INITIAL_DELAY) {
      this.stateTimer -= dt;
      if (this.stateTimer <= 0) this._startWave(1);
      return [];
    }

    // 2. Пауза между волнами (окно под выбор улучшения).
    if (this.state === WAVE_STATE.INTERMISSION) {
      this.stateTimer -= dt;
      if (this.stateTimer <= 0) {
        const nextWave = this.waveNumber + 1;
        if (this.onIntermissionEnd) this.onIntermissionEnd(nextWave);
        this._startWave(nextWave);
      }
      return [];
    }

    // 3. ACTIVE: все враги выданы — проверяем зачистку ДО возможного спавна.
    if (this.state === WAVE_STATE.ACTIVE) {
      if (this._countAlive(enemies) === 0) {
        this._finishWave();
        return [];
      }
    }

    // 4. Спавн (делегируется низкоуровневому SpawnManager).
    const spawned = this.spawnManager
      ? this.spawnManager.update(dt, world, player, enemies, effects)
      : [];

    // 5. Переход SPAWNING → ACTIVE, когда все враги волны выданы.
    if (this.state === WAVE_STATE.SPAWNING &&
        this.spawnManager && this.spawnManager.isWaveSpawned) {
      this.state = WAVE_STATE.ACTIVE;
    }

    return spawned;
  }

  // --- Внутреннее ---

  _startWave(waveNum) {
    this.waveNumber = waveNum;
    const def = this.definitions[waveNum - 1];

    if (!def) {
      // Защита: волн меньше, чем ожидалось — сразу победа.
      this.state = WAVE_STATE.VICTORY;
      this._allWavesJustCompleted = true;
      if (this.onAllWavesComplete) this.onAllWavesComplete();
      return;
    }

    if (this.spawnManager) {
      this.spawnManager.startWave(def, waveNum, this.totalWaves);
    }

    this.state = WAVE_STATE.SPAWNING;

    if (this.onWaveStart) this.onWaveStart(waveNum, def);
  }

  _finishWave() {
    this._waveJustCompleted = true;
    if (this.onWaveComplete) this.onWaveComplete(this.waveNumber);

    if (this.waveNumber >= this.totalWaves) {
      this.state = WAVE_STATE.VICTORY;
      this._allWavesJustCompleted = true;
      if (this.onAllWavesComplete) this.onAllWavesComplete();
    } else {
      this.state = WAVE_STATE.INTERMISSION;

      // Длительность паузы: приоритет — поле pauseAfter у текущей волны,
      // иначе глобальный CONFIG.waveIntermission.
      const currentDef = this.definitions[this.waveNumber - 1];
      this.stateTimer = currentDef?.pauseAfter ?? CONFIG.waveIntermission;

      const nextWave = this.waveNumber + 1;
      if (this.onIntermissionStart) this.onIntermissionStart(nextWave);
    }
  }

  _countAlive(enemies) {
    let n = 0;
    for (const e of enemies) if (!e.isDead) n++;
    return n;
  }

  /** Прокси к отрисовке точек спавна (совместимость со старым API). */
  render(ctx) {
    if (this.spawnManager) this.spawnManager.render(ctx);
  }
}