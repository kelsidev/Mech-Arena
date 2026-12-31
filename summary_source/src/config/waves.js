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
//   bomberCount           — сколько из них — подрывники (bomber)
//   heavyCount            — сколько из них — тяжёлые (heavy)
//   bossCount             — сколько из них — боссы (boss); босс добавляется
//                           сверх обычного состава, поэтому enemies уже
//                           включает bossCount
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
  // growth=0.06 за волну, cap=0.5 — к 10-й волне до половины состава.
  scout: { base: 0, growth: 0.06, cap: 0.5 },

  // Доля дальнобойных (ranged). Появляются позже scout (base=0, growth=0.04):
  // примерно с 4-й волны при enemies=6. Cap=0.35 — не более трети состава.
  ranged: { base: 0, growth: 0.04, cap: 0.35 },

  // Доля подрывников (bomber). Появляются после ranged (base=0, growth=0.02):
  // с 5-й волны (7 врагов × 0.08 = 0.56 → 1). Cap=0.12 — обычно один
  // подрывник за волну. Квота резервируется до heavy: иначе heavy (cap 0.2)
  // вытесняет подрывников из волн 9–10, где scout + ranged уже не оставляют
  // свободных слотов.
  bomber: { base: 0, growth: 0.02, cap: 0.12 },

  // Доля тяжёлых (heavy). Появляются позже ranged (base=0, growth=0.03):
  // примерно с 4-й волны (при enemies=6: round(6*0.09)=1). Cap=0.2 —
  // не более пятой части состава. Heavy — «давление на пространство»,
  // поэтому их мало, но они заметны.
  heavy: { base: 0, growth: 0.03, cap: 0.2 },

  boss: {
    every: 5,          // каждая N-я волна — босс (0 = отключить)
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

  // Доля bomber → абсолютное количество, но не больше оставшихся слотов
  // после scout и ranged (scoutCount + rangedCount + bomberCount <= enemies).
  // Резервируется до heavy, чтобы подрывники не вытеснялись из поздних волн.
  const bomberRatio = Math.min(s.bomber.cap, +(s.bomber.base + s.bomber.growth * t).toFixed(3));
  const bomberCount = Math.min(
    enemies - scoutCount - rangedCount,
    Math.round(enemies * bomberRatio)
  );

  // Доля heavy → абсолютное количество, но не больше оставшихся слотов
  // после scout, ranged и bomber
  // (scoutCount + rangedCount + bomberCount + heavyCount <= enemies).
  const heavyRatio = Math.min(s.heavy.cap, +(s.heavy.base + s.heavy.growth * t).toFixed(3));
  const heavyCount = Math.min(
    enemies - scoutCount - rangedCount - bomberCount,
    Math.round(enemies * heavyRatio)
  );

  const isBoss = s.boss.every > 0 && n % s.boss.every === 0;
  const bossCount = isBoss ? 1 : 0;

  const def = {
    // Босс добавляется сверх обычного состава волны (квоты считались
    // по enemies без босса), поэтому итоговое enemies включает bossCount.
    enemies: enemies + bossCount,
    scoutCount,
    rangedCount,
    bomberCount,
    heavyCount,
    bossCount,
    hpMult: isBoss ? +(hpMult * s.boss.hpMult).toFixed(3) : hpMult,
    speedMult: isBoss ? +(speedMult * s.boss.speedMult).toFixed(3) : speedMult,
    spawnIntervalMult,
    contactDamage,
    attackCooldownDuration,
    isBoss,
    label: isBoss ? 'БОСС' : `Волна ${n}`,
  };
  if (isBoss) def.pauseAfter = s.boss.pauseAfter;
  return def;
}

// Готовый массив волн для WaveManager (длина = totalWaves).
export const WAVE_DEFINITIONS = Array.from(
  { length: WAVE_SCALING.totalWaves },
  (_, i) => getWaveDefinition(i + 1)
);