// Геометрия HUD-элементов в base-единицах.
// Одна точка правды для рендера (HudRenderer) и hit-теста (Game._registerWeaponSlotButtons).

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