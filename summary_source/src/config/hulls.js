// Корпуса робота игрока.
// Три стартовых архетипа из project.txt:
//   scout    — высокая скорость и низкая прочность;
//   standard — сбалансированные характеристики (по умолчанию);
//   tank     — низкая скорость и высокая прочность + снижение входящего урона.
//
// stats — базовые характеристики игрока до модификаторов предметов
// (применяются в Game._getPlayerBaseStats через ModifierSystem).
// colors — палитра отрисовки корпуса в Player.render и гараже.

import { CONFIG } from './config.js';

export const HULLS = {
  scout: {
    id: 'scout',
    name: 'SCOUT',
    desc: 'Высокая скорость, низкая прочность: +30% скорости, −30% HP.',
    stats: {
      maxHp: 70,
      speed: 169,
      armor: 0,
    },
    colors: {
      body: '#35502f',
      inner: '#4a6b40',
      accent: '#a8e05a',
      eye: '#f0ffcc',
    },
  },
  standard: {
    id: 'standard',
    name: 'STANDARD',
    desc: 'Сбалансированный корпус: базовые скорость и прочность без штрафов.',
    stats: {
      maxHp: CONFIG.playerMaxHp,
      speed: CONFIG.playerSpeed,
      armor: 0,
    },
    colors: {
      body: '#2d3540',
      inner: '#3d4653',
      accent: '#e8b44a',
      eye: '#fff6d0',
    },
  },
  tank: {
    id: 'tank',
    name: 'TANK',
    desc: 'Низкая скорость, высокая прочность: +50% HP, −20% входящего урона, −30% скорости.',
    stats: {
      maxHp: 150,
      speed: 91,
      armor: 0.2,
    },
    colors: {
      body: '#3e4552',
      inner: '#525b6b',
      accent: '#ff9a3d',
      eye: '#ffe2b8',
    },
  },
};

export const HULL_ORDER = ['scout', 'standard', 'tank'];
export const DEFAULT_HULL_ID = 'standard';
