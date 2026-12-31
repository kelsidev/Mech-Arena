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