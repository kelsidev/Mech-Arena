// Определения волн для Mech Arena.
//
// Волны генерируются из WAVE_SCALING по формуле от номера волны.
// Длина WAVE_DEFINITIONS = WAVE_SCALING.totalWaves (используется WaveManager
// как totalWaves).
//
// Поля определения волны:
//   enemies               — общее количество врагов в волне
//   scoutCount            — сколько из них — разведчики (scout)
//   rangedCount           — сколько из них — дальнобойные (ranged)
//   sniperCount           — сколько из них — снайперы (sniper)
//   chargerCount          — сколько из них — штурмовики-тараны (charger)
//   bomberCount           — сколько из них — подрывники (bomber)
//   heavyCount            — сколько из них — тяжёлые (heavy)
//   bossCount             — сколько из них — боссы; босс добавляется
//                           сверх обычного состава, поэтому enemies уже
//                           включает bossCount
//   bossType              — ключ типа босса из ENEMY_TYPES для этой волны
//                           (например, 'boss' или 'bossArtillery')
//   (остальные — chaser)
//   hpMult                — множитель HP (от CONFIG.enemyMaxHp)
//   speedMult             — множитель скорости (от CONFIG.enemySpeed)
//   spawnIntervalMult     — множитель интервала спавна (от CONFIG.waveSpawnInterval);
//                           меньше 1 = враги появляются чаще
//   contactDamage         — контактный урон врага игроку
//   attackCooldownDuration— пауза между контактными атаками, сек
//   isBoss                — флаг боссовой волны
//   label                 — метка для HUD/логов
//   pauseAfter            — (опционально) пауза после волны, сек

export const WAVE_SCALING = {
  // Число волн за забег. Для бесконечного режима нужно будет поддержать
  // это в WaveManager (сейчас он берёт totalWaves из длины массива).
  totalWaves: 10,

  enemies: { base: 3, growth: 1, cap: 24 },            // +1 враг за волну
  hp:      { base: 1.0, growth: 0.22, cap: 8.0 },       // +22% базового HP за волну
  speed:   { base: 1.0, growth: 0.05, cap: 1.9 },       // +5% скорости за волну
  spawnIntervalMult: { base: 1.0, growth: -0.05, min: 0.4 }, // спавн плотнее
  contactDamage: { base: 10, growth: 1.5, cap: 40 },    // +1.5 урона за волну
  attackCooldown: { base: 0.5, growth: -0.015, min: 0.2 }, // атакует чаще

  // Доля разведчиков (scout) среди врагов волны.
  // base=0 → на 1-й волне только chaser'ы (обучение базе).
  // growth=0.05 за волну, cap=0.31 — с учётом возросшего числа типов
  // разведчики занимают до трети состава.
  scout: { base: 0, growth: 0.05, cap: 0.31 },

  // Доля дальнобойных (ranged). Появляются позже scout (base=0, growth=0.035):
  // примерно с 4-й волны. Cap=0.26 — не более четверти состава.
  ranged: { base: 0, growth: 0.035, cap: 0.26 },

  // Доля снайперов (sniper). Появляются после ranged (base=0, growth=0.015):
  // с 6-й волны (8 врагов × 0.075 = 0.6 → 1). Cap=0.10 — обычно один
  // снайпер за волну. Резервируются до charger/bomber/heavy, чтобы не
  // вытесняться из поздних волн.
  sniper: { base: 0, growth: 0.015, cap: 0.10 },

  // Доля штурмовиков-таранов (charger). Появляются с 5-й волны
  // (base=0, growth=0.025: 7 врагов × 0.10 = 0.7 → 1). Cap=0.12 —
  // один рывок за волну, чтобы не перегружать арену телеграфами.
  charger: { base: 0, growth: 0.025, cap: 0.12 },

  // Доля подрывников (bomber). Появляются с 5-й волны (base=0, growth=0.02):
  // 7 врагов × 0.08 = 0.56 → 1. Cap=0.10 — обычно один подрывник за волну.
  // Квота резервируется до heavy: иначе heavy вытесняет подрывников из
  // поздних волн, где остальные типы уже не оставляют свободных слотов.
  bomber: { base: 0, growth: 0.02, cap: 0.10 },

  // Доля тяжёлых (heavy). Появляются с 5-й волны (base=0, growth=0.025).
  // Cap=0.12 — обычно один тяжёлый за волну, заметная угроза, но не толпа.
  heavy: { base: 0, growth: 0.025, cap: 0.12 },

  boss: {
    every: 5,          // каждая N-я волна — босс (0 = отключить)
    // Типы боссов по порядку появления: 5-я волна — «Бастион» (boss),
    // 10-я — финальный «Гроза» (bossArtillery). Если боссовых волн больше,
    // чем типов, используется последний тип из списка.
    types: ['boss', 'bossArtillery'],
    hpMult: 1.4,       // доп. множитель HP для босса
    speedMult: 1.1,    // доп. множитель скорости для босса
    pauseAfter: 4.0,   // пауза после боссовой волны, сек
  },
};

/**
 * Сгенерировать определение волны по её номеру (1-based).
 * @param {number} waveNum
 * @returns {object}
 */
export function getWaveDefinition(waveNum) {
  const n = Math.max(1, waveNum | 0);
  const t = n - 1; // «ступеней роста» от первой волны
  const s = WAVE_SCALING;

  const enemies = Math.min(s.enemies.cap, Math.round(s.enemies.base + s.enemies.growth * t));
  const hpMult  = Math.min(s.hp.cap, +(s.hp.base + s.hp.growth * t).toFixed(3));
  const speedMult = Math.min(s.speed.cap, +(s.speed.base + s.speed.growth * t).toFixed(3));
  const spawnIntervalMult = Math.max(s.spawnIntervalMult.min,
    +(s.spawnIntervalMult.base + s.spawnIntervalMult.growth * t).toFixed(3));
  const contactDamage = Math.min(s.contactDamage.cap,
    Math.round(s.contactDamage.base + s.contactDamage.growth * t));
  const attackCooldownDuration = Math.max(s.attackCooldown.min,
    +(s.attackCooldown.base + s.attackCooldown.growth * t).toFixed(3));

  // Доля разведчиков → абсолютное количество (не больше общего числа врагов).
  const scoutRatio = Math.min(s.scout.cap, +(s.scout.base + s.scout.growth * t).toFixed(3));
  const scoutCount = Math.min(enemies, Math.round(enemies * scoutRatio));

  // Доля ranged → абсолютное количество, но не больше оставшихся слотов
  // после scout (scoutCount + rangedCount <= enemies).
  const rangedRatio = Math.min(s.ranged.cap, +(s.ranged.base + s.ranged.growth * t).toFixed(3));
  const rangedCount = Math.min(enemies - scoutCount, Math.round(enemies * rangedRatio));

  // Доля снайперов → абсолютное количество, но не больше оставшихся слотов
  // после scout и ranged.
  const sniperRatio = Math.min(s.sniper.cap, +(s.sniper.base + s.sniper.growth * t).toFixed(3));
  const sniperCount = Math.min(
    enemies - scoutCount - rangedCount,
    Math.round(enemies * sniperRatio)
  );

  // Доля charger → абсолютное количество, но не больше оставшихся слотов
  // после scout, ranged и sniper.
  const chargerRatio = Math.min(s.charger.cap, +(s.charger.base + s.charger.growth * t).toFixed(3));
  const chargerCount = Math.min(
    enemies - scoutCount - rangedCount - sniperCount,
    Math.round(enemies * chargerRatio)
  );

  // Доля bomber → абсолютное количество, но не больше оставшихся слотов
  // после scout, ranged, sniper и charger.
  // Резервируется до heavy, чтобы подрывники не вытеснялись из поздних волн.
  const bomberRatio = Math.min(s.bomber.cap, +(s.bomber.base + s.bomber.growth * t).toFixed(3));
  const bomberCount = Math.min(
    enemies - scoutCount - rangedCount - sniperCount - chargerCount,
    Math.round(enemies * bomberRatio)
  );

  // Доля heavy → абсолютное количество, но не больше оставшихся слотов
  // после scout, ranged, sniper, charger и bomber.
  const heavyRatio = Math.min(s.heavy.cap, +(s.heavy.base + s.heavy.growth * t).toFixed(3));
  const heavyCount = Math.min(
    enemies - scoutCount - rangedCount - sniperCount - chargerCount - bomberCount,
    Math.round(enemies * heavyRatio)
  );

  const isBoss = s.boss.every > 0 && n % s.boss.every === 0;
  const bossCount = isBoss ? 1 : 0;

  // Тип босса чередуется по номеру боссовой волны. Для волн сверх списка
  // используется последний (самый сложный) тип.
  let bossType = null;
  if (isBoss) {
    const bossTypes = s.boss.types?.length ? s.boss.types : ['boss'];
    const bossIndex = Math.floor(n / s.boss.every) - 1;
    bossType = bossTypes[Math.min(Math.max(0, bossIndex), bossTypes.length - 1)];
  }

  const def = {
    // Босс добавляется сверх обычного состава волны (квоты считались
    // по enemies без босса), поэтому итоговое enemies включает bossCount.
    enemies: enemies + bossCount,
    scoutCount,
    rangedCount,
    sniperCount,
    chargerCount,
    bomberCount,
    heavyCount,
    bossCount,
    bossType,
    hpMult: isBoss ? +(hpMult * s.boss.hpMult).toFixed(3) : hpMult,
    speedMult: isBoss ? +(speedMult * s.boss.speedMult).toFixed(3) : speedMult,
    spawnIntervalMult,
    contactDamage,
    attackCooldownDuration,
    isBoss,
    label: isBoss ? (n === s.totalWaves ? 'ФИНАЛЬНЫЙ БОСС' : 'БОСС') : `Волна ${n}`,
  };
  if (isBoss) def.pauseAfter = s.boss.pauseAfter;
  return def;
}

// Готовый массив волн для WaveManager (длина = totalWaves).
export const WAVE_DEFINITIONS = Array.from(
  { length: WAVE_SCALING.totalWaves },
  (_, i) => getWaveDefinition(i + 1)
);