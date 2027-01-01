// Каталог предметов и модификаторов для Mech Arena.
// Модификатор: { target, op, value, weaponKey? }. target — путь в статах
// (weapon.* или player.*). op: add | mult | clamp | clampMin | set.
// weaponKey (опционально): если задан — модификатор применяется только к
// указанному стволу (например, 'shotgun'). Без weaponKey — ко всем стволам.
// Стаки: add умножается на стаки, mult прибавляет (value - 1) за каждый стак.
//   Пример: mult 1.20 × 3 стака = 1 + 0.20*3 = 1.60 (+60%).
//
// Типы предметов (type) соответствуют слотам EquipmentSystem:
//   weaponMod — основное/дополнительное оружие
//   armor     — броня
//   engine    — двигатель
//   module    — вспомогательный модуль
//
// Постоянная прогрессия: предметы из UNLOCK_COSTS покупаются в магазине
// за металлолом; остальные доступны с начала игры (DEFAULT_UNLOCKED_ITEMS).

// Редкость определяет силу предмета и вероятность появления.
// weight — доля редкости при ролле награды (сначала роллится редкость,
// затем равновероятно предмет внутри неё). Порядок силы:
//   common — базовые бонусы без ограничений по сборке;
//   rare   — сильный эффект или специализированный компромисс;
//   epic   — эффект, меняющий механику боя (взрывы, цепные молнии и т.п.).
export const ITEM_RARITY = {
  common: { key: 'common', label: 'Обычный',   color: '#8a90a0', border: '#5a5f6a', weight: 60 },
  rare:   { key: 'rare',   label: 'Редкий',    color: '#4a9de8', border: '#2a6db0', weight: 30 },
  epic:   { key: 'epic',   label: 'Эпический', color: '#b45fe8', border: '#7a3aa0', weight: 10 },
};

export const ITEMS = {
  // === Оружие: скорострельность ===
  overcharger: {
    id: 'overcharger', name: 'Overcharger',
    desc: '+20% скорострельности. С Electric Core: +5% шанса и +2 урона цепной молнии за стак. С Tesla Coil: +0.05 частоты и +2 урона импульса за стак.',
    rarity: 'common', type: 'weaponMod', maxStacks: 3,
    modifiers: [{ target: 'weapon.fireRate', op: 'mult', value: 1.20 }],
  },
  // === Оружие: магазин ===
  extended_mag: {
    id: 'extended_mag', name: 'Extended Mag',
    desc: '+30% размера магазина. С Quick Reload: −10% времени перезарядки за стак.',
    rarity: 'common', type: 'weaponMod', maxStacks: 2,
    modifiers: [{ target: 'weapon.magazineSize', op: 'mult', value: 1.30 }],
  },
  // === Оружие: урон ===
  armor_piercing: {
    id: 'armor_piercing', name: 'Armor Piercing',
    desc: '+25% урона',
    rarity: 'rare', type: 'weaponMod', maxStacks: 2,
    modifiers: [{ target: 'weapon.damage', op: 'mult', value: 1.25 }],
  },
  hollow_point: {
    id: 'hollow_point', name: 'Hollow Point',
    desc: '+40% урона, −15% скорости снаряда. С Long Barrel: +8% урона за стак. С Explosive Core: +8 урона и +12 радиуса взрыва.',
    rarity: 'rare', type: 'weaponMod', maxStacks: 1,
    modifiers: [
      { target: 'weapon.damage', op: 'mult', value: 1.40 },
      { target: 'weapon.bulletSpeed', op: 'mult', value: 0.85 },
    ],
  },
  heavy_rounds: {
    id: 'heavy_rounds', name: 'Heavy Rounds',
    desc: '+20% урона, −10% скорострельности. С Explosive Core: +4 урона и +6 радиуса взрыва за стак.',
    rarity: 'common', type: 'weaponMod', maxStacks: 2,
    modifiers: [
      { target: 'weapon.damage', op: 'mult', value: 1.20 },
      { target: 'weapon.fireRate', op: 'mult', value: 0.90 },
    ],
  },
  // === Оружие: разброс / дробь (только дробовик) ===
  scatter_shot: {
    id: 'scatter_shot', name: 'Scatter Shot',
    desc: 'Дробовик: +2 дробины, +20% разброса. С Rapid Fire: +15% скорострельности.',
    rarity: 'rare', type: 'weaponMod', maxStacks: 1,
    modifiers: [
      { target: 'weapon.pellets', op: 'add', value: 2, weaponKey: 'shotgun' },
      { target: 'weapon.spread', op: 'mult', value: 1.20, weaponKey: 'shotgun' },
    ],
  },
  // === Оружие: перезарядка ===
  quick_reload: {
    id: 'quick_reload', name: 'Quick Reload',
    desc: '−25% времени перезарядки. С Extended Mag: −10% времени перезарядки за стак.',
    rarity: 'common', type: 'weaponMod', maxStacks: 2,
    modifiers: [{ target: 'weapon.reloadTime', op: 'mult', value: 0.75 }],
  },
  // === Оружие: скорость снаряда ===
  long_barrel: {
    id: 'long_barrel', name: 'Long Barrel',
    desc: '+30% скорости снаряда. С Hollow Point: +8% урона за стак.',
    rarity: 'common', type: 'weaponMod', maxStacks: 2,
    modifiers: [{ target: 'weapon.bulletSpeed', op: 'mult', value: 1.30 }],
  },
  // === Оружие: темп / урон ===
  // Базовый размен урона на скорострельность — по силе на уровне common
  // (Overcharger даёт +20% скорострельности без штрафа и стакается).
  rapid_fire: {
    id: 'rapid_fire', name: 'Rapid Fire',
    desc: '+25% скорострельности, −10% урона. С Scatter Shot: дробовик +15% скорострельности.',
    rarity: 'common', type: 'weaponMod', maxStacks: 1,
    modifiers: [
      { target: 'weapon.fireRate', op: 'mult', value: 1.25 },
      { target: 'weapon.damage', op: 'mult', value: 0.90 },
    ],
  },
  // === Оружие: электрический модуль ===
  // Отличие от Electric Core: работает как weaponMod (слот оружия),
  // даёт цепную молнию от выстрелов и — главное — многоцелевые прыжки.
  electric_module: {
    id: 'electric_module', name: 'Electric Module',
    desc: 'Цепная молния от выстрелов: +10% шанс, +5 урона, +40 радиус, +1 прыжок. С Tesla Coil: импульс +4 урона и +10 радиуса, молния +1 прыжок за стак.',
    rarity: 'rare', type: 'weaponMod', maxStacks: 2,
    modifiers: [
      { target: 'weapon.chainChance', op: 'add', value: 0.10 },
      { target: 'weapon.chainDamage', op: 'add', value: 5 },
      { target: 'weapon.chainRadius', op: 'add', value: 40 },
      { target: 'weapon.chainJumps',  op: 'add', value: 1 },
    ],
  },

  // === Двигатель: скорость ===
  turbo_engine: {
    id: 'turbo_engine', name: 'Turbo Engine',
    desc: '+20% скорости передвижения. С Magnet: +30 к радиусу подбора за стак.',
    rarity: 'common', type: 'engine', maxStacks: 3,
    modifiers: [{ target: 'player.speed', op: 'mult', value: 1.20 }],
  },

  // === Броня: HP ===
  reinforced_plating: {
    id: 'reinforced_plating', name: 'Reinforced Plating',
    desc: '+30 к максимальному HP. С Leech Core: +2 HP за убийство за стак. С Repair Bot: +1 HP/с за стак.',
    rarity: 'common', type: 'armor', maxStacks: 3,
    modifiers: [{ target: 'player.maxHp', op: 'add', value: 30 }],
  },
  light_frame: {
    id: 'light_frame', name: 'Light Frame',
    desc: '+15% скорости, −10% максимального HP. С Leech Core: +3% скорости за стак.',
    rarity: 'rare', type: 'armor', maxStacks: 1,
    modifiers: [
      { target: 'player.speed', op: 'mult', value: 1.15 },
      { target: 'player.maxHp', op: 'mult', value: 0.90 },
    ],
  },
  bulwark: {
    id: 'bulwark', name: 'Bulwark',
    desc: '+60 к максимальному HP, −10% скорости. С Shield Generator: +8 щита и +15 HP за стак.',
    rarity: 'rare', type: 'armor', maxStacks: 1,
    modifiers: [
      { target: 'player.maxHp', op: 'add', value: 60 },
      { target: 'player.speed', op: 'mult', value: 0.90 },
    ],
  },

  // === Вспомогательные модули (производные статы) ===
  repair_bot: {
    id: 'repair_bot', name: 'Repair Bot',
    desc: 'Восстанавливает 2 HP/с. С Reinforced Plating: +1 HP/с за стак.',
    rarity: 'rare', type: 'module', maxStacks: 2,
    modifiers: [
      { target: 'player.healPerSecond', op: 'add', value: 2 },
      { target: 'player.droneCount',   op: 'add', value: 1 },
    ],
  },
  shield_generator: {
    id: 'shield_generator', name: 'Shield Generator',
    desc: '+20 щита, восстановление каждые 8 с. С Bulwark: +8 щита и +15 HP за стак.',
    rarity: 'rare', type: 'module', maxStacks: 2,
    modifiers: [{ target: 'player.shieldMax', op: 'add', value: 20 }],
  },
  magnet: {
    id: 'magnet', name: 'Magnet',
    desc: '+60 к радиусу подбора предметов. С Turbo Engine: +30 к радиусу подбора за стак.',
    rarity: 'common', type: 'module', maxStacks: 2,
    modifiers: [{ target: 'player.magnetRadius', op: 'add', value: 60 }],
  },
  explosive_core: {
    id: 'explosive_core', name: 'Explosive Core',
    desc: 'Взрывы врагов при смерти: 15 урона, радиус 40. С Heavy Rounds: +4 урона, +6 радиуса за стак. С Hollow Point: +8 урона, +12 радиуса.',
    rarity: 'epic', type: 'module', maxStacks: 1,
    modifiers: [
      { target: 'player.explosiveDamage', op: 'add', value: 15 },
      { target: 'player.explosiveRadius', op: 'add', value: 40 },
    ],
  },
  electric_core: {
    id: 'electric_core', name: 'Electric Core',
    desc: '15% шанс цепной молнии: 8 урона, радиус 60. С Overcharger: +5% шанса и +2 урона за стак Overcharger.',
    rarity: 'epic', type: 'module', maxStacks: 1,
    modifiers: [
      { target: 'player.chainChance', op: 'add', value: 0.15 },
      { target: 'player.chainDamage', op: 'add', value: 8 },
      { target: 'player.chainRadius', op: 'add', value: 60 },
    ],
  },
  leech_core: {
    id: 'leech_core', name: 'Leech Core',
    desc: 'Восстанавливает 4 HP за убийство врага. С Reinforced Plating: +2 HP за убийство за стак. С Light Frame: +3% скорости за стак.',
    rarity: 'rare', type: 'module', maxStacks: 2,
    modifiers: [{ target: 'player.healOnKill', op: 'add', value: 4 }],
  },
  tesla_coil: {
    id: 'tesla_coil', name: 'Tesla Coil',
    desc: 'Импульс раз в 2.5 с: 12 урона, радиус 90. Electric Module: +4 урона, +10 радиуса, +1 прыжок/стак. Overcharger: +0.05 частоты, +2 урона/стак.',
    rarity: 'epic', type: 'module', maxStacks: 1,
    modifiers: [
      { target: 'player.pulseDamage', op: 'add', value: 12 },
      { target: 'player.pulseRadius', op: 'add', value: 90 },
      { target: 'player.pulseRate',   op: 'add', value: 0.4 },
    ],
  },
};

// === Магазин разблокировок ===
// Стоимость разблокировки в металлоломе. Предметы, отсутствующие в списке,
// доступны с начала игры и отображаются в магазине как открытые.
export const UNLOCK_COSTS = {
  armor_piercing:    55,
  hollow_point:      60,
  scatter_shot:      50,
  electric_module:   75,
  light_frame:       50,
  bulwark:           55,
  repair_bot:        65,
  shield_generator:  65,
  leech_core:        70,
  explosive_core:   130,
  electric_core:    130,
  tesla_coil:       135,
};

// Стартовый набор: все предметы, для которых нет цены разблокировки.
export const DEFAULT_UNLOCKED_ITEMS = Object.freeze(
  Object.keys(ITEMS).filter(id => !(id in UNLOCK_COSTS))
);

// Синергии оборудования.
// Проверяются по экипированным предметам; scalingItem — предмет,
// стаки которого масштабируют add/mult-значения синергии.
export const SYNERGIES = {
  overcharged_arc: {
    id: 'overcharged_arc',
    name: 'Overcharged Arc',
    desc: 'Electric Core + Overcharger: каждый стак Overcharger даёт +5% шанса и +2 урона цепной молнии.',
    requires: {
      electric_core: 1,
      overcharger: 1,
    },
    scalingItem: 'overcharger',
    modifiers: [
      { target: 'player.chainChance', op: 'add', value: 0.05 },
      { target: 'player.chainDamage', op: 'add', value: 2 },
    ],
  },

  shaped_charges: {
    id: 'shaped_charges',
    name: 'Shaped Charges',
    desc: 'Explosive Core + Heavy Rounds: каждый стак Heavy Rounds даёт +4 урона и +6 радиуса взрыва.',
    requires: {
      explosive_core: 1,
      heavy_rounds: 1,
    },
    scalingItem: 'heavy_rounds',
    modifiers: [
      { target: 'player.explosiveDamage', op: 'add', value: 4 },
      { target: 'player.explosiveRadius', op: 'add', value: 6 },
    ],
  },

  arc_conduit: {
    id: 'arc_conduit',
    name: 'Arc Conduit',
    desc: 'Tesla Coil + Electric Module: за каждый стак Electric Module импульс Теслы получает +4 урона и +10 радиуса, а цепная молния — +1 прыжок.',
    requires: {
      tesla_coil: 1,
      electric_module: 1,
    },
    scalingItem: 'electric_module',
    modifiers: [
      { target: 'player.pulseDamage', op: 'add', value: 4 },
      { target: 'player.pulseRadius', op: 'add', value: 10 },
      { target: 'player.chainJumps',  op: 'add', value: 1 },
    ],
  },

  regenerative_hull: {
    id: 'regenerative_hull',
    name: 'Regenerative Hull',
    desc: 'Leech Core + Reinforced Plating: +2 HP за убийство за каждый стак Reinforced Plating.',
    requires: {
      leech_core: 1,
      reinforced_plating: 1,
    },
    scalingItem: 'reinforced_plating',
    modifiers: [
      { target: 'player.healOnKill', op: 'add', value: 2 },
    ],
  },

  aegis_protocol: {
    id: 'aegis_protocol',
    name: 'Aegis Protocol',
    desc: 'Shield Generator + Bulwark: каждый стак Shield Generator даёт +8 щита и +15 максимального HP.',
    requires: {
      shield_generator: 1,
      bulwark: 1,
    },
    scalingItem: 'shield_generator',
    modifiers: [
      { target: 'player.shieldMax', op: 'add', value: 8 },
      { target: 'player.maxHp', op: 'add', value: 15 },
    ],
  },

  field_repair: {
    id: 'field_repair',
    name: 'Field Repair',
    desc: 'Repair Bot + Reinforced Plating: каждый стак Reinforced Plating даёт +1 HP/с.',
    requires: {
      repair_bot: 1,
      reinforced_plating: 1,
    },
    scalingItem: 'reinforced_plating',
    modifiers: [
      { target: 'player.healPerSecond', op: 'add', value: 1 },
    ],
  },

  blood_rush: {
    id: 'blood_rush',
    name: 'Blood Rush',
    desc: 'Leech Core + Light Frame: каждый стак Leech Core даёт +3% скорости передвижения.',
    requires: {
      leech_core: 1,
      light_frame: 1,
    },
    scalingItem: 'leech_core',
    modifiers: [
      { target: 'player.speed', op: 'mult', value: 1.03 },
    ],
  },

  high_frequency_coil: {
    id: 'high_frequency_coil',
    name: 'High-Frequency Coil',
    desc: 'Tesla Coil + Overcharger: каждый стак Overcharger даёт +0.05 частоты и +2 урона импульса Теслы.',
    requires: {
      tesla_coil: 1,
      overcharger: 1,
    },
    scalingItem: 'overcharger',
    modifiers: [
      { target: 'player.pulseRate', op: 'add', value: 0.05 },
      { target: 'player.pulseDamage', op: 'add', value: 2 },
    ],
  },

  blast_rounds: {
    id: 'blast_rounds',
    name: 'Blast Rounds',
    desc: 'Explosive Core + Hollow Point: +8 урона и +12 радиуса взрыва при смерти врагов.',
    requires: {
      explosive_core: 1,
      hollow_point: 1,
    },
    scalingItem: 'hollow_point',
    modifiers: [
      { target: 'player.explosiveDamage', op: 'add', value: 8 },
      { target: 'player.explosiveRadius', op: 'add', value: 12 },
    ],
  },

  scavenger_drive: {
    id: 'scavenger_drive',
    name: 'Scavenger Drive',
    desc: 'Magnet + Turbo Engine: каждый стак Turbo Engine даёт +30 к радиусу подбора предметов.',
    requires: {
      magnet: 1,
      turbo_engine: 1,
    },
    scalingItem: 'turbo_engine',
    modifiers: [
      { target: 'player.magnetRadius', op: 'add', value: 30 },
    ],
  },

  belt_fed: {
    id: 'belt_fed',
    name: 'Belt Fed',
    desc: 'Extended Mag + Quick Reload: каждый стак Extended Mag даёт −10% времени перезарядки.',
    requires: {
      extended_mag: 1,
      quick_reload: 1,
    },
    scalingItem: 'extended_mag',
    modifiers: [
      { target: 'weapon.reloadTime', op: 'mult', value: 0.90 },
    ],
  },

  stabilized_rounds: {
    id: 'stabilized_rounds',
    name: 'Stabilized Rounds',
    desc: 'Long Barrel + Hollow Point: каждый стак Long Barrel даёт +8% урона.',
    requires: {
      long_barrel: 1,
      hollow_point: 1,
    },
    scalingItem: 'long_barrel',
    modifiers: [
      { target: 'weapon.damage', op: 'mult', value: 1.08 },
    ],
  },

  scatter_burst: {
    id: 'scatter_burst',
    name: 'Scatter Burst',
    desc: 'Scatter Shot + Rapid Fire: дробовик получает +15% скорострельности за стак Rapid Fire.',
    requires: {
      scatter_shot: 1,
      rapid_fire: 1,
    },
    scalingItem: 'rapid_fire',
    modifiers: [
      { target: 'weapon.fireRate', op: 'mult', value: 1.15, weaponKey: 'shotgun' },
    ],
  },
};