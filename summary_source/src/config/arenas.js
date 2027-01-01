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
      wallSeam: '#262b34',
      floorLight: '#242933',
      floorDark: '#20242d',
      detail: '#1a1e26',
      innerShadow: 'rgba(0, 0, 0, 0.4)',
      border: '#5a5f6a',
      scrapShadow: '#151920',
      scrapLight: '#48505e',
      scrapDark: '#2f3641',
      scrapRust: '#6b4a2a',
      oil: '#14171d',
      oilSheen: '#2b3340',
      tireMark: '#161a21',
      paint: '#7c6430',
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
      floorMark: '#31433d',
      border: '#6a786f',
    },
  },

  underground: {
    id: 'underground',
    name: 'ПОДЗЕМЕЛЬЕ',
    desc: 'Подпольная арена: тёмные туннели и прорывы горячего пара из решёток.',
    spawnPoints: [
      { x:  40, y:  40 }, // верх-лево
      { x: 180, y:  40 }, // верх-лево-центр
      { x: 320, y:  40 }, // верх-центр
      { x: 460, y:  40 }, // верх-право-центр
      { x: 600, y:  40 }, // верх-право
      { x:  40, y: 192 }, // лево-центр
      { x: 600, y: 192 }, // право-центр
      { x:  40, y: 344 }, // низ-лево
      { x: 180, y: 344 }, // низ-лево-центр
      { x: 320, y: 344 }, // низ-центр
      { x: 460, y: 344 }, // низ-право-центр
      { x: 600, y: 344 }, // низ-право
    ],
    hazards: [
      { x: 120, y:  96, radius: 28, interval: 4.8, warning: 0.9, active: 0.55, damage: 16, phase: 0.0 },
      { x: 320, y:  88, radius: 28, interval: 4.8, warning: 0.9, active: 0.55, damage: 16, phase: 1.0 },
      { x: 520, y:  96, radius: 28, interval: 4.8, warning: 0.9, active: 0.55, damage: 16, phase: 2.0 },
      { x: 200, y: 286, radius: 28, interval: 4.8, warning: 0.9, active: 0.55, damage: 16, phase: 3.0 },
      { x: 440, y: 286, radius: 28, interval: 4.8, warning: 0.9, active: 0.55, damage: 16, phase: 4.0 },
    ],
    theme: {
      pattern: 'underground',
      accent: '#b0603a',
      wallLight: '#3a3338',
      wallDark: '#302a2f',
      floorLight: '#27242a',
      floorDark: '#232026',
      detail: '#17151a',
      panelLine: '#1b181d',
      crack: '#19161b',
      crackLight: '#343038',
      pebble: '#332e36',
      innerShadow: 'rgba(0, 0, 0, 0.5)',
      pipeMain: '#4a3f3a',
      pipeHighlight: '#6b5c54',
      pipeShadow: '#241e1c',
      pipeBand: '#2e2725',
      grate: '#121014',
      gratePlate: '#2c2830',
      grateBar: '#0d0b0f',
      grateRim: '#463d47',
      ventAccent: '#c46a34',
      puddle: '#1b1d24',
      puddleLight: '#30343e',
      border: '#5d5460',
    },
  },
};

export const ARENA_ORDER = ['scrapyard', 'factory', 'underground'];

export function getArenaDefinition(id) {
  return ARENAS[id] ?? ARENAS[DEFAULT_ARENA_ID];
}
