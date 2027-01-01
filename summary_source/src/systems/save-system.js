// Хранилище постоянного прогресса игрока (localStorage).
// Постоянные данные (металлолом, будущие разблокировки) отделены от
// временного состояния забега и переживают перезапуск игры.
// При недоступном или повреждённом хранилище используется безопасное значение по умолчанию.

const STORAGE_KEY = 'scrapArena.save.v1';

const DEFAULT_PROGRESS = {
  totalScrap: 0,
};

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
    if (!this.storage) return { ...DEFAULT_PROGRESS };

    try {
      const raw = this.storage.getItem(STORAGE_KEY);
      if (!raw) return { ...DEFAULT_PROGRESS };

      const parsed = JSON.parse(raw);
      const totalScrap = Number(parsed?.totalScrap);

      return {
        ...DEFAULT_PROGRESS,
        totalScrap: Number.isFinite(totalScrap) && totalScrap > 0
          ? Math.floor(totalScrap)
          : 0,
      };
    } catch (_) {
      return { ...DEFAULT_PROGRESS };
    }
  }

  save(progress) {
    if (!this.storage) return false;

    try {
      const data = {
        ...DEFAULT_PROGRESS,
        ...progress,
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
