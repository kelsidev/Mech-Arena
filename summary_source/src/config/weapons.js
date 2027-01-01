import { CONFIG } from './config.js';

export const WEAPONS = {
  machineGun: {
    name: 'Machine Gun',
    desc: 'Надёжный пулемёт: ровный урон и большая дальность.',
    fireRate: 10,
    damage: 5,
    bulletSpeed: 420,
    spread: 0.06,
    pellets: 1,
    bulletLife: 1.0,
    bulletSize: 3,
    color: '#ffdd55',
    muzzleOffset: CONFIG.weaponMuzzleOffset,
    magazineSize: 30,
    reloadTime: 1.5,
  },
  // Тяжёлый пулемёт — высокий темп, большой барабан, долгая перезарядка
  heavyMG: {
    name: 'Пулемёт',
    desc: 'Тяжёлый пулемёт: высокий темп и барабан на 100 патронов.',
    fireRate: 15,
    damage: 5,
    bulletSpeed: 380,
    spread: 0.15,
    pellets: 1,
    bulletLife: 0.85,
    bulletSize: 3,
    color: '#ff9933',
    muzzleOffset: CONFIG.weaponMuzzleOffset,
    magazineSize: 100,
    reloadTime: 2.8,
  },
  // Дробовик — залп из 8 дробин, широкий конус, короткая дальность
  shotgun: {
    name: 'Дробовик',
    desc: 'Залп дроби в упор: 8 дробин, широкий конус, малая дальность.',
    fireRate: 1.6,
    damage: 5,
    bulletSpeed: 380,
    spread: 0.85,
    pellets: 8,
    bulletLife: 0.35,
    bulletSize: 3,
    color: '#ff5522',
    muzzleOffset: CONFIG.weaponMuzzleOffset,
    magazineSize: 5,
    reloadTime: 2.0,
  },
  // Лазер — пробивает противников насквозь, оставляет светящийся след
  laser: {
    name: 'Laser',
    desc: 'Лазер: пробивает противников насквозь.',
    fireRate: 6,
    damage: 14,
    bulletSpeed: 600,
    spread: 0.01,
    pellets: 1,
    bulletLife: 0.7,
    bulletSize: 3,
    color: '#00e5ff',
    muzzleOffset: CONFIG.weaponMuzzleOffset,
    magazineSize: 20,
    reloadTime: 2.0,
    pierce: true,
    pierceCount: 999,
  },
  // Ракетница — медленный снаряд, взрывается при попадании (прямой урон + AoE).
  rocketLauncher: {
    name: 'Rocket Launcher',
    desc: 'Ракетница: медленные снаряды с уроном по области.',
    fireRate: 1.5,
    damage: 25,               // прямой урон по цели попадания
    bulletSpeed: 260,
    spread: 0.04,
    pellets: 1,
    bulletLife: 1.2,
    bulletSize: 4,
    color: '#ff8844',
    muzzleOffset: CONFIG.weaponMuzzleOffset,
    magazineSize: 4,
    reloadTime: 2.5,
    explosive: true,
    explosionRadius: 48,      // px — радиус поражения
    explosionDamage: 35,      // урон всем в радиусе (включая цель попадания)
  },
  // Рельсотрон — редкий мощный выстрел, пробивает цепочку врагов насквозь.
  railgun: {
    name: 'Railgun',
    desc: 'Рельсотрон: мощный точный выстрел, пробивает до 3 целей.',
    fireRate: 0.9,
    damage: 75,
    bulletSpeed: 1100,
    spread: 0,
    pellets: 1,
    bulletLife: 0.8,
    bulletSize: 4,
    color: '#ff7be5',
    muzzleOffset: CONFIG.weaponMuzzleOffset,
    magazineSize: 3,
    reloadTime: 2.2,
    pierce: true,
    pierceCount: 2,
  },
  // Тесла — короткие разряды, каждый выстрел запускает цепную молнию.
  tesla: {
    name: 'Tesla',
    desc: 'Тесла: короткие разряды, цепная молния перескакивает по врагам.',
    fireRate: 5,
    damage: 6,
    bulletSpeed: 440,
    spread: 0.05,
    pellets: 1,
    bulletLife: 0.35,
    bulletSize: 3,
    color: '#b388ff',
    muzzleOffset: CONFIG.weaponMuzzleOffset,
    magazineSize: 24,
    reloadTime: 1.8,
    chainChance: 1,
    chainDamage: 7,
    chainRadius: 60,
    chainJumps: 2,
  },
};

// === Магазин разблокировок оружия ===
// Стоимость разблокировки в металлоломе. Оружие, отсутствующее в списке,
// доступно с начала игры (DEFAULT_UNLOCKED_WEAPONS).
export const WEAPON_UNLOCK_COSTS = {
  heavyMG:        45,
  shotgun:        55,
  laser:          70,
  rocketLauncher: 85,
  railgun:        100,
  tesla:          110,
};

// Стартовый набор оружия: всё, для чего нет цены разблокировки.
export const DEFAULT_UNLOCKED_WEAPONS = Object.freeze(
  Object.keys(WEAPONS).filter(id => !(id in WEAPON_UNLOCK_COSTS))
);