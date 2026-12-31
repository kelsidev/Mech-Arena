// Система слотов оборудования.
// Слоты определяют, какие предметы активны: экипированные предметы дают
// свои модификаторы в полном объёме (с учётом стаков из ItemSystem).
// Предметы в инвентаре (не экипированные) не влияют на статы.

import { ITEMS } from '../config/items.js';

export const SLOT_DEFINITIONS = [
  { key: 'weapon_a', type: 'weaponMod', label: 'ОР.1'  },
  { key: 'weapon_b', type: 'weaponMod', label: 'ОР.2'  },
  { key: 'body_a',   type: 'playerMod', label: 'КОР.1' },
  { key: 'body_b',   type: 'playerMod', label: 'КОР.2' },
  { key: 'module_a', type: 'module',    label: 'МОД.1' },
  { key: 'module_b', type: 'module',    label: 'МОД.2' },
];

export class EquipmentSystem {
  constructor() {
    // slotKey -> itemId | null
    this.slots = new Map();
    for (const s of SLOT_DEFINITIONS) this.slots.set(s.key, null);
  }

  getSlotDefinitions() {
    return SLOT_DEFINITIONS;
  }

  /** itemId | null для данного слота. */
  getSlotItem(slotKey) {
    return this.slots.get(slotKey) ?? null;
  }

  /** Ключ слота, в котором экипирован itemId (или null). */
  findSlotWithItem(itemId) {
    for (const [key, val] of this.slots) {
      if (val === itemId) return key;
    }
    return null;
  }

  /** Первый свободный слот указанного типа (или null). */
  findFreeSlot(itemType) {
    for (const s of SLOT_DEFINITIONS) {
      if (s.type === itemType && this.slots.get(s.key) === null) {
        return s.key;
      }
    }
    return null;
  }

  /**
   * Экипировать itemId в slotKey.
   * Если itemId уже экипирован в другом слоте — выполняется перенос
   * (свап: старый слот получает предыдущее содержимое целевого слота).
   * @returns {{ok:boolean, previousItem?:string|null, reason?:string, noOp?:boolean}}
   */
  equip(itemId, slotKey) {
    const def = ITEMS[itemId];
    if (!def) return { ok: false, reason: 'unknown_item' };

    const slotDef = SLOT_DEFINITIONS.find(s => s.key === slotKey);
    if (!slotDef) return { ok: false, reason: 'unknown_slot' };
    if (slotDef.type !== def.type) return { ok: false, reason: 'type_mismatch' };

    const existingSlot = this.findSlotWithItem(itemId);
    if (existingSlot === slotKey) return { ok: true, noOp: true };

    const prevItem = this.slots.get(slotKey);

    if (existingSlot) {
      // Перенос: старый слот получает prevItem (возможно null).
      this.slots.set(existingSlot, prevItem);
    }
    this.slots.set(slotKey, itemId);

    return { ok: true, previousItem: prevItem };
  }

  /** Снять предмет из слота. @returns {{ok:boolean, previousItem?:string}} */
  unequip(slotKey) {
    if (!this.slots.has(slotKey)) return { ok: false };
    const prev = this.slots.get(slotKey);
    if (prev === null) return { ok: false };
    this.slots.set(slotKey, null);
    return { ok: true, previousItem: prev };
  }

  /**
   * Автоэкипировка: если предмет ещё не экипирован и есть свободный слот
   * подходящего типа — помещаем туда. Если уже экипирован — no-op
   * (стаки применяются автоматически, т.к. предмет остаётся в слоте).
   */
  autoEquip(itemId) {
    if (!itemId) return false;
    const def = ITEMS[itemId];
    if (!def) return false;
    if (this.findSlotWithItem(itemId)) return false;
    const free = this.findFreeSlot(def.type);
    if (!free) return false;
    return this.equip(itemId, free).ok;
  }

  /** Список экипированных itemId (без пустых слотов). */
  getEquippedItemIds() {
    const ids = [];
    for (const [, val] of this.slots) {
      if (val) ids.push(val);
    }
    return ids;
  }

  reset() {
    for (const key of this.slots.keys()) this.slots.set(key, null);
  }
}