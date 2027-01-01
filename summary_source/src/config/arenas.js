// Реестр арен Mega Arena.
// Новые арены добавляются сюда и в ARENA_ORDER; общие системы (рендер,
// спавн, сохранение, выбор в гараже) читают данные из этого файла.
//
// Поля арены:
//   id, name, desc        — идентификатор и подписи для интерфейса;
//   spawnPoints           — точки появления противников (мировые px);
//   hazards               — периодические опасности окружения (может быть пусто);
//   theme                 — палитра и паттерн отрисовки пола/стен.
//
// Hazard (опасность окружения):
//   x, y, radius          — центр и радиус поражения (px);
//   interval              — полный цикл, сек;
//   warning               — длительность телеграфа перед выбросом, сек;
//   active                — длительность активного выброса, сек;
//   damage                — урон игроку и врагам в радиусе при выбросе;
//   phase                 — сдвиг цикла, сек (чтобы опасности не срабатывали синхронно).

import { SPAWN_POINTS } from './spawn-points.js';

export const DEFAULT_ARENA_ID = 'scrapyard';

export const ARENAS = {
  scrapyard: {
    id: 'scrapyard',
    name: 'СВАЛКА',
    desc: 'Стартовая арена: металлолом и промышленные декорации.',
    spawnPoints: SPAWN_POINTS,
    hazards: [],
    theme: {
      pattern: 'scrapyard',
      accent: '#b8862d',
      wallLight: '#3d424d',
      wallDark: '#343944',
      floorLight: '#242933',
      floorDark: '#20242d',
      detail: '#1a1e26',
      innerShadow: 'rgba(0, 0, 0, 0.4)',
      border: '#5a5f6a',
    },
  },

  factory: {
    id: 'factory',
    name: 'ЗАВОД',
    desc: 'Заводской цех: периодические выбросы горячего пара на полу.',
    spawnPoints: [
      { x:  40, y:  40 }, // верх-лево
      { x: 320, y:  40 }, // верх-центр
      { x: 600, y:  40 }, // верх-право
      { x:  40, y: 192 }, // лево-центр
      { x: 600, y: 192 }, // право-центр
      { x:  40, y: 344 }, // низ-лево
      { x: 320, y: 344 }, // низ-центр
      { x: 600, y: 344 }, // низ-право
    ],
    hazards: [
      { x: 150, y: 110, radius: 26, interval: 5.2, warning: 0.9, active: 0.55, damage: 14, phase: 0.0 },
      { x: 490, y: 110, radius: 26, interval: 5.2, warning: 0.9, active: 0.55, damage: 14, phase: 1.3 },
      { x: 150, y: 274, radius: 26, interval: 5.2, warning: 0.9, active: 0.55, damage: 14, phase: 2.6 },
      { x: 490, y: 274, radius: 26, interval: 5.2, warning: 0.9, active: 0.55, damage: 14, phase: 3.9 },
    ],
    theme: {
      pattern: 'factory',
      accent: '#4f9a86',
      wallLight: '#3c4a44',
      wallDark: '#33403b',
      floorLight: '#26322f',
      floorDark: '#222c2a',
      detail: '#18201f',
      panelLine: '#1a2221',
      innerShadow: 'rgba(0, 0, 0, 0.45)',
      wallStripeA: '#7a6430',
      wallStripeB: '#1a1d1b',
      grate: '#121817',
      gratePlate: '#2b3835',
      grateBar: '#101615',
      grateRim: '#3f514c',
      ventAccent: '#c9862f',
      border: '#6a786f',
    },
  },
};

export const ARENA_ORDER = ['scrapyard', 'factory'];

export function getArenaDefinition(id) {
  return ARENAS[id] ?? ARENAS[DEFAULT_ARENA_ID];
}
