// Геометрия HUD-элементов в base-единицах.
// Одна точка правды для рендера (HudRenderer) и hit-теста (Game).

import { CONFIG } from '../config/config.js';

// Общая геометрия верхних HUD-панелей (base-единицы).
// Левая колонка — статус игрока и снаряжение, правая — статы оружия
// и инвентарь. Центр сверху оставлен под волну и босса.
export const HUD_LAYOUT = {
  status: {
    x: 6,
    y: 6,
    w: 120,
    hpH: 12,
    shieldY: 19,
    shieldH: 3,
    scrapY: 24,
    scrapH: 12,
  },
  waveInfo: { y: 6, h: 14 },
  bossBar: { y: 24, w: 184, h: 18 },
  statsPanel: { x: 338, y: 6, w: 136, headerH: 12 },
  // Кнопка паузы в правом нижнем углу (свободна от инвентаря и мин).
  pauseButton: { x: 448, y: 240, w: 26, h: 24 },
};

export const WEAPON_BAR = {
  slotW: 58,
  slotH: 22,
  gap: 2,
  startX: 6,
  startY: 42,
  // Панель статов оружия начинается на x = 338, оставляем зазор.
  maxRight: 330,
};

/**
 * Прямоугольник слота оружия. При большом числе стволов слоты
 * автоматически сжимаются, чтобы не заходить на панель статов.
 */
export function getWeaponSlotRect(index, count = 5) {
  const { slotW: maxSlotW, slotH, gap, startX, startY, maxRight } = WEAPON_BAR;
  const slots = Math.max(1, count);
  const availableW = maxRight - startX - (slots - 1) * gap;
  const slotW = Math.min(maxSlotW, Math.floor(availableW / slots));
  return {
    x: startX + index * (slotW + gap),
    y: startY,
    w: slotW,
    h: slotH,
  };
}

// Карточки выбора улучшения (между волнами).
export const CHOICE_BAR = {
  cardW: 104,
  cardH: 118,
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
  slotW: 58,
  slotH: 18,
  gap: 2,
  startX: 6,
  startY: 70,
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
// Ширина панели совпадает с панелью статов оружия (136 base-px).
export const INVENTORY_GRID = {
  cellW: 32,
  cellH: 22,
  cols: 4,
  padY: 108,
  padRight: 6,
  innerPad: 2,
  maxCells: 20,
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

// Индикатор мин (внизу по центру). Клик не требуется — только отображение.
// Иконки выравниваются по центру горизонтали; слева — метка клавиши "F".
export const MINE_PANEL = {
  iconSize: 12,
  gap: 3,
  y: CONFIG.baseHeight - 20,   // нижний край иконок — 262 (при baseHeight=270)
};

export function getMineSlotRect(index) {
  const total = CONFIG.mineCount;
  const { iconSize, gap, y } = MINE_PANEL;
  const totalW = total * iconSize + Math.max(0, total - 1) * gap;
  const startX = (CONFIG.baseWidth - totalW) / 2;
  return {
    x: startX + index * (iconSize + gap),
    y,
    w: iconSize,
    h: iconSize,
  };
}

/**
 * Увеличенная область нажатия для панели мин (включая метку клавиши
 * и полосу восстановления) — удобно ставить мину касанием на мобильном.
 */
export function getMineButtonRect() {
  const total = CONFIG.mineCount;
  const { iconSize, gap, y } = MINE_PANEL;
  const totalW = total * iconSize + Math.max(0, total - 1) * gap;
  const startX = (CONFIG.baseWidth - totalW) / 2;
  return {
    x: startX - 18,
    y: y - 6,
    w: totalW + 24,
    h: iconSize + 12,
  };
}

// Главное меню. Одна точка правды для рендера (MenuRenderer) и hit-теста (Game).
export const MENU_LAYOUT = {
  titleY: 52,
  playButton:     { x: 150, y: 106, w: 180, h: 36 },
  controlsButton: { x: 150, y: 150, w: 180, h: 32 },
  soundButton:    { x: 150, y: 188, w: 180, h: 32 },
  controlsPanel:  { x: 76,  y: 16,  w: 328, h: 236 },
  soundPanel:     { x: 76,  y: 16,  w: 328, h: 236 },
  backButton:     { x: 170, y: 204, w: 140, h: 32 },
  controlsTutorialButton: { x: 128, y: 204, w: 104, h: 32 },
  controlsBackButton:     { x: 248, y: 204, w: 104, h: 32 },
  volumeBar:      { x: 111, y: 94,  w: 258, h: 20, segments: 10, gap: 2 },
  volumeDownButton: { x: 138, y: 122, w: 94, h: 24 },
  volumeUpButton:   { x: 248, y: 122, w: 94, h: 24 },
  muteButton:       { x: 150, y: 152, w: 180, h: 30 },
};

export function getVolumeSegmentRect(index, count = MENU_LAYOUT.volumeBar.segments) {
  const { x, y, w, h, gap } = MENU_LAYOUT.volumeBar;
  const segments = Math.max(1, count);
  const segW = (w - (segments - 1) * gap) / segments;
  return {
    x: x + index * (segW + gap),
    y,
    w: segW,
    h,
  };
}

// Экран гаража. Одна точка правды для рендера (GarageRenderer) и hit-теста (Game).
export const GARAGE_LAYOUT = {
  previewPanel: { x: 8,   y: 30,  w: 150, h: 120 },
  statsPanel:   { x: 8,   y: 154, w: 150, h: 78 },
  slotsPanel:   { x: 164, y: 30,  w: 308, h: 56 },
  catalogPanel: { x: 164, y: 90,  w: 308, h: 102 },
  detailsPanel: { x: 164, y: 196, w: 308, h: 36 },
  startButton:  { x: 360, y: 236, w: 112, h: 26 },
  backButton:   { x: 268, y: 236, w: 86,  h: 26 },
  shopButton:   { x: 162, y: 236, w: 100, h: 26 },
  hullSelector: {
    startX: 14,
    startY: 136,
    buttonW: 44,
    buttonH: 11,
    gap: 2,
  },
  arenaSelector: {
    labelX: 190,
    startX: 228,
    y: 7,
    buttonW: 72,
    buttonH: 14,
    gap: 4,
  },
  slots: {
    startX: 172,
    startY: 46,
    slotW: 56,
    slotH: 32,
    gap: 3,
  },
  catalog: {
    startX: 169,
    startY: 104,
    cols: 7,
    cellW: 40,
    cellH: 26,
    gapX: 3,
    gapY: 3,
  },
};

export function getGarageSlotRect(index) {
  const { startX, startY, slotW, slotH, gap } = GARAGE_LAYOUT.slots;
  return {
    x: startX + index * (slotW + gap),
    y: startY,
    w: slotW,
    h: slotH,
  };
}

export function getGarageCatalogRect(index) {
  const { startX, startY, cols, cellW, cellH, gapX, gapY } = GARAGE_LAYOUT.catalog;
  const col = index % cols;
  const row = Math.floor(index / cols);
  return {
    x: startX + col * (cellW + gapX),
    y: startY + row * (cellH + gapY),
    w: cellW,
    h: cellH,
  };
}

export function getGarageHullRect(index) {
  const { startX, startY, buttonW, buttonH, gap } = GARAGE_LAYOUT.hullSelector;
  return {
    x: startX + index * (buttonW + gap),
    y: startY,
    w: buttonW,
    h: buttonH,
  };
}

export function getGarageArenaRect(index) {
  const { startX, y, buttonW, buttonH, gap } = GARAGE_LAYOUT.arenaSelector;
  return {
    x: startX + index * (buttonW + gap),
    y,
    w: buttonW,
    h: buttonH,
  };
}

// Экран магазина разблокировок. Одна точка правды для рендера (ShopRenderer)
// и hit-теста (Game).
export const SHOP_LAYOUT = {
  offersPanel:  { x: 12,  y: 30,  w: 456, h: 156 },
  detailsPanel: { x: 12,  y: 192, w: 334, h: 62  },
  buyButton:    { x: 354, y: 192, w: 114, h: 28  },
  backButton:   { x: 354, y: 226, w: 114, h: 28  },
  tabs: {
    startX: 18,
    y: 36,
    w: 96,
    h: 12,
    gap: 4,
  },
  offers: {
    startX: 18,
    startY: 52,
    cols: 7,
    cellW: 60,
    cellH: 39,
    gapX: 4,
    gapY: 3,
  },
};

export function getShopTabRect(index) {
  const { startX, y, w, h, gap } = SHOP_LAYOUT.tabs;
  return {
    x: startX + index * (w + gap),
    y,
    w,
    h,
  };
}

export function getShopOfferRect(index) {
  const { startX, startY, cols, cellW, cellH, gapX, gapY } = SHOP_LAYOUT.offers;
  const col = index % cols;
  const row = Math.floor(index / cols);
  return {
    x: startX + col * (cellW + gapX),
    y: startY + row * (cellH + gapY),
    w: cellW,
    h: cellH,
  };
}

// Экран результатов забега (победа/поражение). Одна точка правды для
// рендера (ResultsRenderer) и hit-теста (Game).
export const RESULTS_LAYOUT = {
  statsPanel:   { x: 100, y: 92,  w: 280, h: 112 },
  garageButton: { x: 112, y: 218, w: 122, h: 28  },
  retryButton:  { x: 246, y: 218, w: 122, h: 28  },
};

// Экран паузы. Одна точка правды для рендера (PauseRenderer) и hit-теста (Game).
export const PAUSE_LAYOUT = {
  panel:         { x: 132, y: 16,  w: 216, h: 240 },
  resumeButton:  { x: 156, y: 116, w: 168, h: 28  },
  soundButton:   { x: 156, y: 150, w: 168, h: 24  },
  restartButton: { x: 156, y: 178, w: 168, h: 24  },
  garageButton:  { x: 156, y: 206, w: 168, h: 24  },
};

// Обучающий экран первого запуска. Одна точка правды для рендера
// (TutorialRenderer) и hit-теста (Game).
export const TUTORIAL_LAYOUT = {
  panel:      { x: 36,  y: 12,  w: 408, h: 246 },
  skipButton: { x: 356, y: 20,  w: 74,  h: 18  },
  backButton: { x: 50,  y: 204, w: 92,  h: 28  },
  nextButton: { x: 338, y: 204, w: 92,  h: 28  },
};