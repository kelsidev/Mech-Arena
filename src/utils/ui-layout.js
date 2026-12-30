// Геометрия HUD-элементов в base-единицах.
// Одна точка правды для рендера (HudRenderer) и hit-теста (Game._registerWeaponSlotButtons).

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