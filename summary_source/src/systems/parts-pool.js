// Пул доступных деталей — единая точка правды для выдачи наград.
// Определяет, какие детали могут быть предложены игроку:
//   - pickRandom(count) — выбор улучшений между волнами (без повторов)
//   - pickDrop()        — случайный дроп с врага
//
// Пул = все детали из ITEMS, у которых не достигнут maxStacks.
// Взвешивание по редкости: ITEM_RARITY[rarity].weight.
//
// Фильтрация по разблокировке выполняется через необязательный предикат
// isUnlocked(itemId), который передаёт Game (магазин). Без предиката
// доступны все детали.

import { ITEMS, ITEM_RARITY } from '../config/items.js';

export class PartsPool {
  /**
   * @param {ItemSystem} itemSystem — источник состояния (owned / stacks).
   * @param {(itemId:string)=>boolean|null} [isUnlocked] — фильтр разблокировок.
   */
  constructor(itemSystem, isUnlocked = null) {
    this.itemSystem = itemSystem;
    this.isUnlocked = typeof isUnlocked === 'function' ? isUnlocked : null;
  }

  /** Каталог всех деталей (для UI/гаража/магазина). */
  getAllParts() {
    return Object.values(ITEMS);
  }

  /** Детали, доступные к получению: разблокированы и не достигнут maxStacks. */
  getAvailableParts() {
    const parts = this.itemSystem.getAvailableItems();
    return this.isUnlocked ? parts.filter(def => this.isUnlocked(def.id)) : parts;
  }

  /** Доступные детали, отфильтрованные по предикату. */
  getAvailableWhere(predicate) {
    return this.getAvailableParts().filter(predicate);
  }

  /**
   * Взвешенный случайный выбор одной детали из пула.
   * @param {Array|null} pool — список деталей (по умолчанию — доступные).
   * @returns {object|null}
   */
  pickWeighted(pool = null) {
    const list = pool ?? this.getAvailableParts();
    if (list.length === 0) return null;

    let totalW = 0;
    for (const it of list) totalW += ITEM_RARITY[it.rarity].weight;

    let roll = Math.random() * totalW;
    for (const it of list) {
      roll -= ITEM_RARITY[it.rarity].weight;
      if (roll <= 0) return it;
    }
    return list[list.length - 1];
  }

  /**
   * Выбрать `count` случайных доступных деталей без повторов.
   * Используется для выбора улучшений между волнами.
   */
  pickRandom(count = 3) {
    const pool = this.getAvailableParts();
    if (pool.length === 0) return [];
    if (pool.length <= count) return [...pool];

    const picked = [];
    const remaining = [...pool];
    for (let i = 0; i < count && remaining.length > 0; i++) {
      const it = this.pickWeighted(remaining);
      picked.push(it);
      remaining.splice(remaining.indexOf(it), 1);
    }
    return picked;
  }

  /** Случайный дроп одной детали (для врагов). */
  pickDrop() {
    return this.pickWeighted();
  }
}