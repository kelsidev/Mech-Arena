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

  // Экран результатов забега
  resultsInputDelay: 0.5,           // сек — защита от случайного ввода сразу после финала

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

  // Звук (значения по умолчанию до загрузки сохранения)
  soundVolume: 0.7,                 // громкость 0..1
  soundMuted: false,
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
// Общие поля типа:
//   speedMult, hpMult, attackCooldownMult, contactDamageMult — множители.
//   sizeMult (опционально, по умолчанию 1.0) — множитель размера тела
//     (влияет на хитбокс, коллизии и отрисовку; size = round(enemySize * sizeMult)).
//   damageTakenMult (опционально, по умолчанию 1.0) — множитель входящего
//     урона (броня). Применяется в Enemy.takeDamage. Минимум 1 ед. урона
//     за попадание гарантируется, чтобы броня не делала врага неуязвимым.
//
// chaser — базовый преследователь (все множители 1.0, текущие цвета).
// scout  — быстрый разведчик: быстрее, хрупче, чаще бьёт, но слабее за удар.
//          Дополнительно в Enemy.update для scout включено «змейкое»
//          боковое колебание направления (см. weave).
// ranged — дальнобойный противник: держит дистанцию (preferredDistance),
//          отступает при сближении (retreatDistance), стрейфит в «коридоре»
//          между ними и периодически стреляет снарядами (Bullet с owner='enemy').
//          Контактный урон ослаблен (contactDamageMult 0.7), основной урон —
//          через снаряд (projectileDamageMult применяется к базовому
//          contactDamage волны, а не к уже уменьшенному контактному).
// heavy  — тяжёлый противник: медленный, прочный, давит на пространство.
//          Крупное тело (sizeMult 2.0), броня (damageTakenMult 0.6).
//          Основная атака — слэм (AoE): при сближении на slamRange
//          останавливается на slamWindup (телеграф — растущее кольцо),
//          затем наносит урон в радиусе slamRadius. Контактного урона нет.
// bomber — подрывник: быстрый и хрупкий, приближается к игроку, поджигает
//          фитиль на fuseRange и через fuseTime взрывается по площади
//          (blastRadius). Пока горит фитиль — стоит на месте (телеграф:
//          зона взрыва и мигающий корпус), так что игрок может выйти из
//          радиуса или убить подрывника до взрыва (тогда взрыва не будет).
//          После взрыва погибает сам и награды за убийство не даёт.
// charger — штурмовик-таран: сближается, затем на дистанции chargeRange
//          останавливается на chargeWindup (телеграф — пунктирная линия
//          рывка) и совершает прямой рывок со скоростью chargeSpeed на
//          chargeDuration. Наносит chargeDamageMult при попадании (один раз
//          за рывок); при ударе в стену оглушается на chargeStunTime
//          (окно для наказания). Контактного урона вне рывка нет.
// sniper — снайпер: держит большую дистанцию (preferredDistance),
//          отступает при сближении и после паузы останавливается на
//          прицеливание (aimTime, телеграф — линия прицеливания) и выпускает
//          один быстрый точный снаряд (projectileSpeed). Хрупкий и медленный;
//          уязвим при сближении и во время прицеливания.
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
  ranged: {
    speedMult: 0.85,
    hpMult: 0.8,
    attackCooldownMult: 1.0,
    contactDamageMult: 0.7,

    bodyColor: '#3d2d4a',
    bodyColorInner: '#4d3a5c',
    accentColor: '#8c2d8c',
    eyeColor: '#e0b0ff',

    // Ranged-специфичные параметры поведения (px, px/s, сек).
    preferredDistance: 110,     // держит такую дистанцию до игрока
    retreatDistance: 70,        // если игрок ближе — отступает
    minShootDistance: 40,       // не стреляет вплотную (игрок слишком близко)
    maxShootDistance: 220,      // не стреляет, если игрок слишком далеко

    projectileSpeed: 150,       // px/s
    projectileDamageMult: 1.0,  // × baseContactDamage (волновой contactDamage)
    projectileSize: 4,
    projectileLife: 2.5,
    projectileColor: '#c86bff',
  },
  heavy: {
    // Медленный, прочный, давит на пространство. Основная атака — слэм (AoE).
    speedMult: 0.55,
    hpMult: 2.8,
    attackCooldownMult: 2.0,
    contactDamageMult: 1.0,      // прямой контактный урон не используется
    sizeMult: 2.0,               // тело 24px (2× chaser) — заметный силуэт
    damageTakenMult: 0.6,        // броня: входящий урон × 0.6

    bodyColor: '#4a3d2d',
    bodyColorInner: '#5c4a3a',
    accentColor: '#8c6a2d',
    eyeColor: '#ffd480',

    // Слэм: срабатывает, когда игрок в slamRange и attackCooldown готов.
    // Heavy останавливается на slamWindup (телеграф — растущее кольцо),
    // затем наносит AoE-урон в радиусе slamRadius. Игрок может уйти из
    // зоны за время windup (скорость игрока 130 px/s × 0.5s = 65px >
    // slamRadius 56px — выйти можно даже с нулевой дистанции).
    slamRange: 48,               // px — дистанция до игрока для запуска слэма
    slamRadius: 56,              // px — радиус поражения слэма
    slamDamageMult: 1.3,         // × baseContactDamage (волновой contactDamage)
    slamWindup: 0.5,             // сек — телеграф перед уроном
  },
  bomber: {
    // Подрывник: быстро сближается, поджигает фитиль и взрывается по площади.
    // Хрупкий (hpMult 0.55): успевает взорваться, только если игрок его
    // вовремя не обезвредил или не вышел из зоны.
    speedMult: 1.35,             // быстрее chaser — навязывает дистанцию
    hpMult: 0.55,                // хрупкий: легко обезвредить до взрыва
    attackCooldownMult: 1.0,     // не используется: подрывник гибнет при взрыве
    contactDamageMult: 1.0,      // прямой контактный урон не используется
    sizeMult: 1.2,               // тело 14px — чуть крупнее базового, заметный силуэт
    damageTakenMult: 1.0,

    bodyColor: '#33302e',
    bodyColorInner: '#46403c',
    accentColor: '#e0661a',
    eyeColor: '#ffe066',

    // Поджиг фитиля: срабатывает, когда игрок ближе fuseRange.
    // Подрывник останавливается на fuseTime (телеграф — кольцо blastRadius
    // и мигающий корпус), затем взрывается. Скорость игрока 130 px/s ×
    // 0.9s = 117px > blastRadius 52px — из зоны можно выйти, даже начав
    // в центре. Убитый во время горения фитиля подрывник не взрывается.
    fuseRange: 36,               // px — дистанция до игрока для поджига
    fuseTime: 0.9,               // сек — горение фитиля (телеграф)
    blastRadius: 52,             // px — радиус взрыва
    blastDamageMult: 1.6,        // × baseContactDamage (волновой contactDamage)
  },
  charger: {
    // Штурмовик-таран: рывок по прямой с телеграфом и оглушением у стены.
    speedMult: 1.05,
    hpMult: 1.15,
    attackCooldownMult: 3.0,     // пауза между рывками
    contactDamageMult: 0.6,      // прямой контактный урон не используется
    sizeMult: 1.5,               // тело 18px — плотнее базового, заметный силуэт
    damageTakenMult: 1.0,

    bodyColor: '#26344d',
    bodyColorInner: '#334764',
    accentColor: '#3f8cff',
    eyeColor: '#b8dcff',

    // Рывок: срабатывает, когда игрок в chargeRange и кулдаун готов.
    // На chargeWindup штурмовик стоит и целится (пунктирная линия),
    // затем летит chargeDuration со скоростью chargeSpeed (за это время
    // проходит ~99px). Игрок (130 px/s) успевает отойти в сторону.
    // Удар в стену оглушает на chargeStunTime — окно для урона.
    chargeRange: 120,            // px — дистанция запуска рывка
    chargeWindup: 0.6,           // сек — телеграф перед рывком
    chargeSpeed: 330,            // px/s — скорость рывка
    chargeDuration: 0.3,         // сек — длительность рывка
    chargeHitRadius: 4,          // px — дополнительный радиус попадания
    chargeDamageMult: 1.3,       // × baseContactDamage (волновой contactDamage)
    chargeStunTime: 0.8,         // сек — оглушение после удара в стену
  },
  sniper: {
    // Снайпер: дальний точный выстрел с телеграфом-линией прицеливания.
    // Хрупкий и медленный; при сближении отступает, но не может убежать
    // от игрока — его нужно вовремя заметить и добить.
    speedMult: 0.75,
    hpMult: 0.7,
    attackCooldownMult: 4.0,     // долгая пауза между выстрелами
    contactDamageMult: 0.6,      // слабая контактная атака вплотную
    sizeMult: 1.0,               // тело 12px, отличается длинным стволом
    damageTakenMult: 1.0,

    bodyColor: '#263b28',
    bodyColorInner: '#33513a',
    accentColor: '#6fd13a',
    eyeColor: '#dcff8a',

    preferredDistance: 160,      // px — держит такую дистанцию до игрока
    retreatDistance: 110,        // px — если игрок ближе — отступает
    minShootDistance: 70,        // px — не стреляет вплотную
    maxShootDistance: 260,       // px — не стреляет, если игрок слишком далеко

    aimTime: 0.85,               // сек — телеграф прицеливания (стоит на месте)
    projectileSpeed: 340,        // px/s — быстрый снаряд
    projectileDamageMult: 1.5,   // × baseContactDamage (волновой contactDamage)
    projectileSize: 3,
    projectileLife: 1.0,         // сек — дистанция полёта ~340px
    projectileColor: '#b4ff5a',
  },
  boss: {
    // Босс «Бастион» (5-я волна): крупный противник с двумя атаками и сменой фазы.
    // Фаза 1 (HP > enrageThreshold): сближается; на средней дистанции
    // останавливается и после короткого телеграфа (volleyWindup) делает
    // веерный залп снарядов; вблизи запускает слэм по площади (как heavy,
    // но с большим радиусом и замахом).
    // Фаза 2 (HP <= enrageThreshold): ускоряется, быстрее перезаряжает
    // атаки и наносит больше урона; залп превращается в круговой обстрел
    // (enragedRingCount снарядов с вращением).
    isBoss: true,
    bossName: 'БАСТИОН',
    bossBarColor: '#d24a4a',
    speedMult: 0.5,
    hpMult: 8.0,
    attackCooldownMult: 3.5,
    contactDamageMult: 1.0,      // прямой контактный урон не используется
    sizeMult: 4.0,               // тело 48px — крупный силуэт
    damageTakenMult: 0.8,        // броня
    rewardMult: 15,              // металлолом за уничтожение

    bodyColor: '#2b2230',
    bodyColorInner: '#3c2f44',
    accentColor: '#d94f2b',
    eyeColor: '#ffdd66',
    enragedBodyColor: '#3d1f24',
    enragedBodyColorInner: '#5a2a2a',
    enragedAccentColor: '#ff7a2b',

    // Слэм (ближняя атака).
    slamRange: 64,               // px — дистанция запуска слэма
    slamRadius: 76,              // px — радиус поражения
    slamDamageMult: 1.5,         // × baseContactDamage
    slamWindup: 0.8,             // сек — телеграф (130 px/s × 0.8s = 104px > 76+6)
    slamEffectScale: 1.6,        // масштаб визуального взрыва

    // Залп (дальняя атака).
    volleyRange: 230,            // px — максимальная дистанция стрельбы
    volleyMinDistance: 64,       // px — вплотную босс предпочитает слэм
    volleyWindup: 0.45,          // сек — телеграф залпа
    volleyCount: 5,              // снарядов в веере фазы 1
    volleySpread: 0.65,          // рад — полный угол веера
    projectileSpeed: 135,        // px/s
    projectileDamageMult: 0.9,   // × baseContactDamage
    projectileSize: 5,
    projectileLife: 3.5,
    projectileColor: '#ff8a3d',

    // Фаза 2 (ярость).
    enrageThreshold: 0.6,        // доля HP, при которой включается фаза 2
    enrageSpeedMult: 1.35,
    enrageCooldownMult: 0.6,
    enrageDamageMult: 1.15,
    enrageProjectileSpeedMult: 1.15,
    enragedRingCount: 10,        // снарядов в круговом залпе фазы 2
    ringRotationSpeed: 0.8,      // рад/с — вращение рисунка кругового залпа
    enragePulseTime: 0.5,        // сек — визуальный импульс смены фазы
  },
  bossArtillery: {
    // Второй босс «Гроза» (финальная 10-я волна): осадный робот.
    // Фаза 1: держит среднюю дистанцию и накрывает игрока миномётным
    // залпом — несколько зон поражения с задержкой и телеграфом-кругами;
    // вплотную запускает слэм-импульс (как у «Бастиона», но крупнее).
    // Фаза 2 (HP <= enrageThreshold): ускоряется, чаще атакует, увеличивает
    // урон и число зон миномётного залпа, а задержка взрыва сокращается.
    isBoss: true,
    bossName: 'ГРОЗА',
    bossBarColor: '#3a9ec4',
    speedMult: 0.45,
    hpMult: 8.5,
    attackCooldownMult: 3.8,
    contactDamageMult: 1.0,      // прямой контактный урон не используется
    sizeMult: 3.5,               // тело 42px — крупный, но легче «Бастиона»
    damageTakenMult: 0.8,        // броня
    rewardMult: 25,              // металлолом за уничтожение

    bodyColor: '#1d2a38',
    bodyColorInner: '#293d50',
    accentColor: '#2f8fbf',
    eyeColor: '#a6f0ff',
    enragedBodyColor: '#2a223d',
    enragedBodyColorInner: '#40325c',
    enragedAccentColor: '#ffb84a',

    // Ближний слэм-импульс.
    slamRange: 70,               // px — дистанция запуска
    slamRadius: 82,              // px — радиус поражения
    slamDamageMult: 1.55,        // × baseContactDamage
    slamWindup: 0.85,            // сек — телеграф (130 × 0.85 = 110px > 82+6)
    slamEffectScale: 1.7,

    // Миномётный залп (дальняя атака).
    barrageRange: 320,           // px — максимальная дистанция запуска
    barrageWindup: 0.6,          // сек — телеграф залпа вокруг босса
    barrageCount: 3,             // зон поражения в фазе 1
    barrageSpread: 46,           // px — радиус разброса зон вокруг игрока
    strikeRadius: 34,            // px — радиус одной зоны поражения
    strikeDelay: 1.25,           // сек — задержка перед взрывом (130 × 1.25 > 34)
    strikeStagger: 0.12,         // сек — сдвиг взрывов внутри залпа
    strikeDamageMult: 1.25,      // × baseContactDamage
    strikeEffectScale: 1.15,     // масштаб визуального взрыва

    // Фаза 2 (ярость).
    enrageThreshold: 0.5,        // доля HP, при которой включается фаза 2
    enrageSpeedMult: 1.3,
    enrageCooldownMult: 0.65,
    enrageDamageMult: 1.2,
    enrageBarrageCount: 5,       // зон поражения в фазе 2
    enrageStrikeDelayMult: 0.8,  // множитель задержки взрыва в фазе 2
    enragePulseTime: 0.5,        // сек — визуальный импульс смены фазы
  },
};