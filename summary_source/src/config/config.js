export const CONFIG = {
  baseWidth: 480,
  baseHeight: 270,
  portraitRatio: 1.0,

  // Арена
  tileSize: 16,
  arenaCols: 40,
  arenaRows: 24,
  wallThickness: 16,

  // Игрок
  playerSize: 12,
  playerSpeed: 130,
  playerMaxHp: 100,

  // Противник
  enemySize: 12,
  enemySpeed: 60,
  enemyMaxHp: 30,

  // Спавн противников (общие ограничения по точкам)
  spawnMinDistanceFromPlayer: 100,  // px — не спавнить ближе к игроку
  spawnMinDistanceBetween: 40,      // px — не спавнить поверх другого врага
  spawnMaxEnemies: 20,              // абсолютный safety-cap (волны сами ограничивают)
  showSpawnPoints: true,            // отладка: рисовать точки появления

  // Волны (по ТЗ — 10 волн за забег)
  wavesTotal: 10,
  waveInitialDelay: 1.5,            // сек — пауза перед 1-й волной
  waveIntermission: 2.0,            // сек — пауза между волнами (окно под выбор улучшения)
  waveSpawnInterval: 0.7,           // сек — интервал между спавнами внутри волны
  waveEnemyCountBase: 3,            // врагов в 1-й волне
  waveEnemyCountGrowth: 1,          // +N врагов к каждой следующей волне
  waveHpGrowth: 0.25,               // +25% HP врага за каждую волну
  waveSpeedGrowth: 0.05,            // +5% скорости врага за каждую волну

  // Смерть
  respawnDelay: 1.5,

  // Джойстик
  joystickRadius: 44,
  joystickKnobRadius: 18,
  joystickDeadzone: 0.15,

  // Оружие
  weaponMuzzleOffset: 8,
};

// Смещения «пушки» для 8 направлений (используется в Player и Enemy)
export const CANNON_OFFSETS = [
  { x:  7, y:  0 },
  { x:  5, y:  5 },
  { x:  0, y:  7 },
  { x: -5, y:  5 },
  { x: -7, y:  0 },
  { x: -5, y: -5 },
  { x:  0, y: -7 },
  { x:  5, y: -5 },
];