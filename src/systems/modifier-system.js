// Разрешение модификаторов в итоговые статы.
// Одна точка правды для применения бонусов от предметов.
//
// Модификатор: { target: 'weapon.damage', op: 'mult', value: 1.25 }
// Порядок операций детерминированный:
//   add → mult → clamp → clampMin → set.

export class ModifierSystem {
  /**
   * @param {object} baseStats — { weapon: {...} } или { player: {...} }
   * @param {Array<{target:string, op:string, value:number}>} modifiers
   * @returns {object} новый объект статов (baseStats не мутируется)
   */
  resolve(baseStats, modifiers) {
    const result = this._deepClone(baseStats);
    const grouped = this._group(modifiers);

    for (const [target, mods] of Object.entries(grouped)) {
      const baseValue = this._getPath(result, target);
      if (baseValue === undefined) continue; // цель не относится к этому контексту

      const resolved = this._applyOps(baseValue, mods);
      this._setPath(result, target, resolved);
    }

    return result;
  }

  _applyOps(baseValue, mods) {
    let v = baseValue;

    for (const m of mods) if (m.op === 'add')      v += m.value;
    for (const m of mods) if (m.op === 'mult')     v *= m.value;
    for (const m of mods) if (m.op === 'clamp')    v = Math.min(v, m.value);
    for (const m of mods) if (m.op === 'clampMin') v = Math.max(v, m.value);
    for (const m of mods) if (m.op === 'set')      v = m.value;

    return v;
  }

  _group(mods) {
    const map = {};
    for (const m of mods) {
      if (!map[m.target]) map[m.target] = [];
      map[m.target].push(m);
    }
    return map;
  }

  _getPath(obj, path) {
    return path.split('.').reduce((o, k) => o?.[k], obj);
  }

  _setPath(obj, path, value) {
    const parts = path.split('.');
    let cur = obj;
    for (let i = 0; i < parts.length - 1; i++) cur = cur[parts[i]];
    cur[parts[parts.length - 1]] = value;
  }

  _deepClone(obj) {
    if (obj === null || typeof obj !== 'object') return obj;
    if (Array.isArray(obj)) return obj.map(x => this._deepClone(x));
    const out = {};
    for (const key in obj) {
      if (Object.prototype.hasOwnProperty.call(obj, key)) {
        out[key] = this._deepClone(obj[key]);
      }
    }
    return out;
  }
}