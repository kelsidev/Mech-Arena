import { CONFIG } from '../config/config.js';
import { SPAWN_POINTS } from '../config/spawn-points.js';
import { Enemy } from '../entities/enemy.js';

/**
 * SpawnManager — управляет появлением противников в точках арены.
 *
 * Ответственности:
 *   - накопление таймера и вызов спавна каждые CONFIG.spawnInterval секунд;
 *   - соблюдение лимита активных врагов (CONFIG.spawnMaxEnemies);
 *   - выбор безопасной точки (не рядом с игроком и не поверх других врагов);
 *   - опциональная отрисовка точек (CONFIG.showSpawnPoints).
 *
 * Не мутирует массив enemies — возвращает массив созданных Enemy,
 * чтобы вызывающая сторона (Game / будущий WaveManager) сама решала,
 * куда их положить.
 */
export class SpawnManager {
  constructor(points = SPAWN_POINTS) {
    this.points = points;
    this.timer = 0;
    this.enabled = true;
  }

  /** Сбросить таймер (например, после респавна игрока). */
  reset() {
    this.timer = 0;
  }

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
    if (player && player.isDead) return [];

    if (enemies.length >= CONFIG.spawnMaxEnemies) {
      // Держим таймер «наготове»: как только враг умрёт — сразу спавним.
      this.timer = CONFIG.spawnInterval;
      return [];
    }

    this.timer += dt;
    if (this.timer < CONFIG.spawnInterval) return [];

    const point = this._pickPoint(player, enemies, world);
    if (!point) return [];

    this.timer = 0;
    const enemy = new Enemy(point.x, point.y);

    // Хук для будущего эффекта появления; безопасно, если метода ещё нет.
    if (effects && typeof effects.spawnSpawnFlash === 'function') {
      effects.spawnSpawnFlash(point.x, point.y);
    }

    return [enemy];
  }

  _pickPoint(player, enemies, world) {
    const valid = [];

    for (const p of this.points) {
      // Защитная проверка: точка внутри арены (на случай правки CONFIG).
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

      // Не спавнить поверх другого врага.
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