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
  enemyReward: 1,                   // металлолом за уничтожение врага

  // Спавн противников (общие ограничения по точкам)
  spawnMinDistanceFromPlayer: 100,  // px — не спавнить ближе к игроку
  spawnMinDistanceBetween: 40,      // px — не спавнить поверх другого врага
  spawnMaxEnemies: 20,              // абсолютный safety-cap (волны сами ограничивают)
  showSpawnPoints: true,            // отладка: рисовать точки появления

  // Волны — тайминги и интермиссия.
  // Состав волн (кол-во врагов, множители HP/скорости, босс) — в src/config/waves.js.
  // Число волн = WAVE_DEFINITIONS.length.
  waveInitialDelay: 1.5,            // сек — пауза перед 1-й волной
  waveIntermission: 2.0,            // сек — пауза между волнами (окно под выбор улучшения)
  waveSpawnInterval: 0.7,           // сек — интервал между спавнами внутри волны

  // Смерть
  respawnDelay: 1.5,

  // Финал забега
  victoryRestartDelay: 0.8,         // сек — задержка перед возможностью перезапуска после победы

  // Джойстик
  joystickRadius: 44,
  joystickKnobRadius: 18,
  joystickDeadzone: 0.15,

  // Оружие
  weaponMuzzleOffset: 8,

  // Мины (способность игрока, клавиша F)
  mineCount: 3,                     // максимум мин в запасе
  mineRechargeTime: 6.0,            // сек — восстановление одной мины
  mineArmDelay: 0.5,                // сек — задержка взвода после установки
  mineTriggerRadius: 40,            // px — радиус срабатывания
  mineExplosionRadius: 55,          // px — радиус взрыва
  mineDamage: 30,                   // урон взрыва

  // Repair Bot дрон (визуальный спутник вокруг игрока)
  repairDroneOrbitRadius: 18,       // px — радиус орбиты
  repairDroneOrbitSpeed: 1.5,       // рад/с — скорость вращения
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

// Типы врагов. Множители применяются в Enemy поверх волновых значений
// (maxHp/speed/contactDamage/attackCooldownDuration из SpawnManager).
// Цвета используются в Enemy.render для визуального различения на арене.
//
// chaser — базовый преследователь (все множители 1.0, текущие цвета).
// scout  — быстрый разведчик: быстрее, хрупче, чаще бьёт, но слабее за удар.
//          Дополнительно в Enemy.update для scout включено «змейкое»
//          боковое колебание направления (см. weave).
export const ENEMY_TYPES = {
  chaser: {
    speedMult: 1.0,
    hpMult: 1.0,
    attackCooldownMult: 1.0,
    contactDamageMult: 1.0,
    bodyColor: '#4a2d2d',
    bodyColorInner: '#5c3a3a',
    accentColor: '#8c2d2d',
    eyeColor: '#ffb0b0',
  },
  scout: {
    speedMult: 1.5,
    hpMult: 0.65,
    attackCooldownMult: 0.7,
    contactDamageMult: 0.85,
    bodyColor: '#2d4a4a',
    bodyColorInner: '#3a5c5c',
    accentColor: '#2d8c8c',
    eyeColor: '#b0ffff',
  },
};