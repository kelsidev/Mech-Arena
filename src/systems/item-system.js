// Инвентарь предметов и выдача случайных наград.

import { ITEMS, ITEM_RARITY } from '../config/items.js';

export class ItemSystem {
  constructor() {
    this.owned = new Map(); // id -> stacks
  }

  addItem(itemId) {
    const def = ITEMS[itemId];
    if (!def) return false;

    const current = this.owned.get(itemId) || 0;
    const max = def.maxStacks ?? 1;
    if (current >= max) return false;

    this.owned.set(itemId, current + 1);
    return true;
  }

  has(itemId)     { return this.owned.has(itemId); }
  getStacks(id)   { return this.owned.get(id) || 0; }

  /** Плоский список всех активных модификаторов (с учётом стаков). */
  getModifiers() {
    const mods = [];
    for (const [id, stacks] of this.owned) {
      const def = ITEMS[id];
      if (!def?.modifiers) continue;
      for (const m of def.modifiers) {
        mods.push({ ...m, value: this._scale(m, stacks) });
      }
    }
    return mods;
  }

  _scale(m, stacks) {
    if (m.op === 'add')  return m.value * stacks;
    if (m.op === 'mult') return Math.pow(m.value, stacks);
    return m.value;
  }

  /** Предметы, которые ещё можно получить. */
  getAvailableItems() {
    return Object.values(ITEMS).filter(def => {
      const cur = this.owned.get(def.id) || 0;
      return cur < (def.maxStacks ?? 1);
    });
  }

  reset() { this.owned.clear(); }
}

/**
 * Выбрать `count` случайных доступных предметов (без повторов),
 * с весом по редкости.
 */
export function pickRandomItems(itemSystem, count = 3) {
  const pool = itemSystem.getAvailableItems();
  if (pool.length === 0) return [];
  if (pool.length <= count) return [...pool];

  const picked = [];
  const remaining = [...pool];

  for (let i = 0; i < count && remaining.length > 0; i++) {
    let totalW = 0;
    for (const it of remaining) totalW += ITEM_RARITY[it.rarity].weight;

    let roll = Math.random() * totalW;
    let idx = remaining.length - 1;
    for (let j = 0; j < remaining.length; j++) {
      roll -= ITEM_RARITY[remaining[j].rarity].weight;
      if (roll <= 0) { idx = j; break; }
    }

    picked.push(remaining.splice(idx, 1)[0]);
  }

  return picked;
}