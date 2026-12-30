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

  // Спавн противников
  spawnInterval: 2.0,               // сек между спавнами
  spawnMaxEnemies: 5,               // максимум одновременно активных
  spawnMinDistanceFromPlayer: 100,  // px — не спавнить ближе к игроку
  spawnMinDistanceBetween: 40,      // px — не спавнить поверх другого врага
  showSpawnPoints: true,           // отладка: рисовать точки появления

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