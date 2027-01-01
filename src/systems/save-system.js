// Хранилище постоянного прогресса игрока (localStorage).
// Постоянные данные (металлолом, разблокированные предметы и оружие) отделены от
// временного состояния забега и переживают перезапуск игры.
// При недоступном или повреждённом хранилище используется безопасное значение по умолчанию.

import { ITEMS, DEFAULT_UNLOCKED_ITEMS } from '../config/items.js';
import { HULLS, DEFAULT_HULL_ID } from '../config/hulls.js';
import { WEAPONS, DEFAULT_UNLOCKED_WEAPONS } from '../config/weapons.js';

const STORAGE_KEY = 'scrapArena.save.v1';

function normalizeScrap(value) {
  const scrap = Number(value);
  return Number.isFinite(scrap) && scrap > 0 ? Math.floor(scrap) : 0;
}

function normalizeUnlocked(value) {
  const unlocked = new Set(DEFAULT_UNLOCKED_ITEMS);
  if (Array.isArray(value)) {
    for (const id of value) {
      if (typeof id === 'string' && ITEMS[id]) unlocked.add(id);
    }
  }
  return [...unlocked];
}

function normalizeHull(value) {
  return typeof value === 'string' && HULLS[value] ? value : DEFAULT_HULL_ID;
}

function normalizeUnlockedWeapons(value) {
  const unlocked = new Set(DEFAULT_UNLOCKED_WEAPONS);
  if (Array.isArray(value)) {
    for (const id of value) {
      if (typeof id === 'string' && WEAPONS[id]) unlocked.add(id);
    }
  }
  return [...unlocked];
}

export class SaveSystem {
  constructor(storage) {
    this.storage = storage ?? this._resolveStorage();
  }

  _resolveStorage() {
    try {
      return globalThis.localStorage ?? null;
    } catch (_) {
      return null;
    }
  }

  load() {
    const fallback = {
      totalScrap: 0,
      unlockedItems: normalizeUnlocked(null),
      unlockedWeapons: normalizeUnlockedWeapons(null),
      selectedHull: DEFAULT_HULL_ID,
    };
    if (!this.storage) return fallback;

    try {
      const raw = this.storage.getItem(STORAGE_KEY);
      if (!raw) return fallback;

      const parsed = JSON.parse(raw);

      return {
        totalScrap: normalizeScrap(parsed?.totalScrap),
        unlockedItems: normalizeUnlocked(parsed?.unlockedItems),
        unlockedWeapons: normalizeUnlockedWeapons(parsed?.unlockedWeapons),
        selectedHull: normalizeHull(parsed?.selectedHull),
      };
    } catch (_) {
      return fallback;
    }
  }

  save(progress = {}) {
    if (!this.storage) return false;

    try {
      const current = this.load();
      const data = {
        totalScrap: progress.totalScrap !== undefined
          ? normalizeScrap(progress.totalScrap)
          : current.totalScrap,
        unlockedItems: progress.unlockedItems !== undefined
          ? normalizeUnlocked(progress.unlockedItems)
          : current.unlockedItems,
        unlockedWeapons: progress.unlockedWeapons !== undefined
          ? normalizeUnlockedWeapons(progress.unlockedWeapons)
          : current.unlockedWeapons,
        selectedHull: progress.selectedHull !== undefined
          ? normalizeHull(progress.selectedHull)
          : current.selectedHull,
      };
      this.storage.setItem(STORAGE_KEY, JSON.stringify(data));
      return true;
    } catch (_) {
      return false;
    }
  }

  clear() {
    if (!this.storage) return;
    try {
      this.storage.removeItem(STORAGE_KEY);
    } catch (_) {}
  }
}
