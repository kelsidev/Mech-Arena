// Хранилище постоянного прогресса игрока (localStorage).
// Постоянные данные (металлолом, разблокированные предметы и оружие) отделены от
// временного состояния забега и переживают перезапуск игры.
// При недоступном или повреждённом хранилище используется безопасное значение по умолчанию.

import { ITEMS, DEFAULT_UNLOCKED_ITEMS } from '../config/items.js';
import { HULLS, DEFAULT_HULL_ID } from '../config/hulls.js';
import { WEAPONS, DEFAULT_UNLOCKED_WEAPONS } from '../config/weapons.js';
import { ARENAS, DEFAULT_ARENA_ID } from '../config/arenas.js';
import { CONFIG } from '../config/config.js';
import { SLOT_DEFINITIONS } from './equipment-system.js';

const STORAGE_KEY = 'scrapArena.save.v1';

function normalizeScrap(value) {
  const scrap = Number(value);
  return Number.isFinite(scrap) && scrap > 0 ? Math.floor(scrap) : 0;
}

function normalizeSoundVolume(value) {
  if (value === null || value === undefined) return CONFIG.soundVolume;
  const volume = Number(value);
  if (!Number.isFinite(volume)) return CONFIG.soundVolume;
  return Math.max(0, Math.min(1, volume));
}

function normalizeSoundMuted(value) {
  return typeof value === 'boolean' ? value : CONFIG.soundMuted;
}

function normalizeTutorialCompleted(value, fallback = false) {
  return typeof value === 'boolean' ? value : fallback;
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

function normalizeArena(value) {
  return typeof value === 'string' && ARENAS[value] ? value : DEFAULT_ARENA_ID;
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

function createEmptyLoadout() {
  const loadout = {};
  for (const slot of SLOT_DEFINITIONS) loadout[slot.key] = null;
  return loadout;
}

// Сохраняем только корректные и открытые предметы в подходящих слотах.
// Повреждённые, закрытые и дублирующиеся записи отбрасываются поштучно.
function normalizeGarageLoadout(value, unlockedItems) {
  const loadout = createEmptyLoadout();
  if (!value || typeof value !== 'object' || Array.isArray(value)) return loadout;

  const unlocked = new Set(unlockedItems);
  const usedItems = new Set();

  for (const slot of SLOT_DEFINITIONS) {
    const itemId = value[slot.key];
    if (typeof itemId !== 'string') continue;

    const def = ITEMS[itemId];
    if (!def || def.type !== slot.type) continue;
    if (!unlocked.has(itemId) || usedItems.has(itemId)) continue;

    loadout[slot.key] = itemId;
    usedItems.add(itemId);
  }

  return loadout;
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
      selectedArena: DEFAULT_ARENA_ID,
      garageLoadout: createEmptyLoadout(),
      soundVolume: CONFIG.soundVolume,
      soundMuted: CONFIG.soundMuted,
      tutorialCompleted: false,
    };
    if (!this.storage) return fallback;

    try {
      const raw = this.storage.getItem(STORAGE_KEY);
      if (!raw) return fallback;

      const parsed = JSON.parse(raw);
      const unlockedItems = normalizeUnlocked(parsed?.unlockedItems);

      return {
        totalScrap: normalizeScrap(parsed?.totalScrap),
        unlockedItems,
        unlockedWeapons: normalizeUnlockedWeapons(parsed?.unlockedWeapons),
        selectedHull: normalizeHull(parsed?.selectedHull),
        selectedArena: normalizeArena(parsed?.selectedArena),
        garageLoadout: normalizeGarageLoadout(parsed?.garageLoadout, unlockedItems),
        soundVolume: normalizeSoundVolume(parsed?.soundVolume),
        soundMuted: normalizeSoundMuted(parsed?.soundMuted),
        // Старые сохранения без поля обучения считаются уже знакомыми с игрой:
        // обучающий экран должен появляться только у новых игроков.
        tutorialCompleted: normalizeTutorialCompleted(parsed?.tutorialCompleted, true),
      };
    } catch (_) {
      return fallback;
    }
  }

  save(progress = {}) {
    if (!this.storage) return false;

    try {
      const current = this.load();
      const unlockedItems = progress.unlockedItems !== undefined
        ? normalizeUnlocked(progress.unlockedItems)
        : current.unlockedItems;
      const data = {
        totalScrap: progress.totalScrap !== undefined
          ? normalizeScrap(progress.totalScrap)
          : current.totalScrap,
        unlockedItems,
        unlockedWeapons: progress.unlockedWeapons !== undefined
          ? normalizeUnlockedWeapons(progress.unlockedWeapons)
          : current.unlockedWeapons,
        selectedHull: progress.selectedHull !== undefined
          ? normalizeHull(progress.selectedHull)
          : current.selectedHull,
        selectedArena: progress.selectedArena !== undefined
          ? normalizeArena(progress.selectedArena)
          : current.selectedArena,
        garageLoadout: normalizeGarageLoadout(
          progress.garageLoadout !== undefined
            ? progress.garageLoadout
            : current.garageLoadout,
          unlockedItems
        ),
        soundVolume: progress.soundVolume !== undefined
          ? normalizeSoundVolume(progress.soundVolume)
          : current.soundVolume,
        soundMuted: progress.soundMuted !== undefined
          ? normalizeSoundMuted(progress.soundMuted)
          : current.soundMuted,
        tutorialCompleted: progress.tutorialCompleted !== undefined
          ? normalizeTutorialCompleted(progress.tutorialCompleted)
          : current.tutorialCompleted,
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
