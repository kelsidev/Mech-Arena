// Геометрия HUD-элементов в base-единицах.
// Одна точка правды для рендера (HudRenderer) и hit-теста (Game).

import { CONFIG } from '../config/config.js';

export const WEAPON_BAR = {
  slotW: 58,
  slotH: 22,
  gap: 2,
  startX: 6,
  startY: 56,
};

export function getWeaponSlotRect(index) {
  const { slotW, slotH, gap, startX, startY } = WEAPON_BAR;
  return {
    x: startX + index * (slotW + gap),
    y: startY,
    w: slotW,
    h: slotH,
  };
}

// Карточки выбора улучшения (между волнами).
export const CHOICE_BAR = {
  cardW: 88,
  cardH: 90,
  gap: 6,
};

export function getChoiceRect(index, count = 3) {
  const { cardW, cardH, gap } = CHOICE_BAR;
  const totalW = count * cardW + Math.max(0, count - 1) * gap;
  const startX = (CONFIG.baseWidth - totalW) / 2;
  const y = (CONFIG.baseHeight - cardH) / 2;
  return {
    x: startX + index * (cardW + gap),
    y,
    w: cardW,
    h: cardH,
  };
}

// Панель слотов оборудования (слева, под оружейной панелью).
// 2 колонки × 3 ряда, но слотов 5: последний ряд содержит только один слот.
// Слоты: основное оружие, доп. оружие, броня, двигатель, вспом. модуль.
export const EQUIPMENT_PANEL = {
  cols: 2,
  slotW: 46,
  slotH: 16,
  gap: 2,
  startX: 6,
  startY: 84,
};

export function getEquipSlotRect(index) {
  const { cols, slotW, slotH, gap, startX, startY } = EQUIPMENT_PANEL;
  const col = index % cols;
  const row = Math.floor(index / cols);
  return {
    x: startX + col * (slotW + gap),
    y: startY + row * (slotH + gap),
    w: slotW,
    h: slotH,
  };
}

// Сетка инвентаря (справа, под панелью статов оружия).
export const INVENTORY_GRID = {
  cellW: 22,
  cellH: 22,
  cols: 6,
  padY: 108,
  padRight: 6,
  innerPad: 2,
  maxCells: 18,
};

export function getInventoryCellRect(index) {
  const { cellW, cellH, cols, padY, padRight, innerPad } = INVENTORY_GRID;
  const panelW = cols * cellW + 4;
  const panelX = CONFIG.baseWidth - panelW - padRight;
  return {
    x: panelX + innerPad + (index % cols) * cellW,
    y: padY + innerPad + Math.floor(index / cols) * cellH,
    w: cellW - 2,
    h: cellH - 2,
  };
}