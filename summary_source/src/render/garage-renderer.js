import { CONFIG } from '../config/config.js';
import { ITEMS, ITEM_RARITY, UNLOCK_COSTS } from '../config/items.js';
import { HULLS, HULL_ORDER, DEFAULT_HULL_ID } from '../config/hulls.js';
import { ARENAS, ARENA_ORDER } from '../config/arenas.js';
import { SLOT_DEFINITIONS } from '../systems/equipment-system.js';
import {
  GARAGE_LAYOUT,
  getGarageSlotRect,
  getGarageCatalogRect,
  getGarageHullRect,
  getGarageArenaRect,
} from '../utils/ui-layout.js';
import { renderArena } from './arena-renderer.js';

const ITEM_TYPE_LABELS = {
  weaponMod: 'ОРУЖ',
  armor:     'БРОН',
  engine:    'ДВИГ',
  module:    'МОД',
};

/**
 * Отрисовка экрана гаража: превью робота, характеристики сборки,
 * слоты снаряжения, каталог оборудования и кнопки навигации.
 * Вся геометрия берётся из GARAGE_LAYOUT (ui-layout.js), чтобы
 * рендер и hit-тест (Game) использовали одни и те же координаты.
 */
export class GarageRenderer {
  constructor(game) {
    this.game = game;
  }

  render(ctx) {
    ctx.save();

    this._renderBackground(ctx);
    this._renderHeader(ctx);
    this._renderArenaSelector(ctx);
    this._renderPreview(ctx);
    this._renderHullSelector(ctx);
    this._renderStats(ctx);
    this._renderSlots(ctx);
    this._renderCatalog(ctx);
    this._renderDetails(ctx);
    this._renderFooter(ctx);

    ctx.restore();
  }

  // === Фон ===

  _renderBackground(ctx) {
    const W = CONFIG.baseWidth;
    const H = CONFIG.baseHeight;

    const world = this.game.world;
    const camX = Math.floor((world.width - W) / 2);
    const camY = Math.floor((world.height - H) / 2);
    renderArena(ctx, camX, camY, W, H, this.game.currentArenaId);

    // Затемнение: гараж темнее и холоднее, чем главное меню.
    const shade = ctx.createLinearGradient(0, 0, 0, H);
    shade.addColorStop(0, 'rgba(7, 10, 15, 0.92)');
    shade.addColorStop(0.5, 'rgba(9, 13, 20, 0.80)');
    shade.addColorStop(1, 'rgba(6, 8, 12, 0.95)');
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, W, H);

    // Тёплое пятно света над стойкой с роботом.
    const px = GARAGE_LAYOUT.previewPanel.x + GARAGE_LAYOUT.previewPanel.w / 2;
    const py = GARAGE_LAYOUT.previewPanel.y + 62;
    const glow = ctx.createRadialGradient(px, py, 6, px, py, 105);
    glow.addColorStop(0, 'rgba(232, 180, 74, 0.18)');
    glow.addColorStop(0.55, 'rgba(232, 180, 74, 0.05)');
    glow.addColorStop(1, 'rgba(232, 180, 74, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);

    // Боковая виньетка.
    const vignette = ctx.createLinearGradient(0, 0, W, 0);
    vignette.addColorStop(0, 'rgba(0, 0, 0, 0.50)');
    vignette.addColorStop(0.22, 'rgba(0, 0, 0, 0)');
    vignette.addColorStop(0.78, 'rgba(0, 0, 0, 0)');
    vignette.addColorStop(1, 'rgba(0, 0, 0, 0.50)');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, W, H);

    this._drawHazardBand(ctx, 0);
    this._drawHazardBand(ctx, H - 5, 5);
  }

  _drawHazardBand(ctx, y, h = 6) {
    const W = CONFIG.baseWidth;

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, y, W, h);
    ctx.clip();

    ctx.fillStyle = '#14171d';
    ctx.fillRect(0, y, W, h);

    ctx.fillStyle = '#4a3b22';
    for (let x = -h; x < W + h; x += 16) {
      ctx.beginPath();
      ctx.moveTo(x, y + h);
      ctx.lineTo(x + h, y);
      ctx.lineTo(x + h + 5, y);
      ctx.lineTo(x + 5, y + h);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
    ctx.fillRect(0, y === 0 ? h : y - 1, W, 1);
  }

  // === Шапка ===

  _renderHeader(ctx) {
    const W = CONFIG.baseWidth;

    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';

    ctx.fillStyle = '#e8b44a';
    ctx.fillRect(12, 8, 3, 12);

    ctx.font = 'bold 16px monospace';
    ctx.fillStyle = '#d7dde8';
    ctx.fillText('ГАРАЖ', 20, 14);

    ctx.font = '7px monospace';
    ctx.fillStyle = '#8a90a0';
    ctx.fillText('ПОДГОТОВКА К ЗАБЕГУ', 84, 15);

    // Металлолом (постоянная валюта).
    const scrap = Number.isFinite(this.game.totalScrap) ? this.game.totalScrap : 0;
    const text = `МЕТАЛЛОЛОМ: ${scrap}`;
    ctx.font = 'bold 8px monospace';
    const tw = ctx.measureText(text).width;
    const w = tw + 16;
    const h = 16;
    const x = W - 8 - w;
    const y = 6;

    ctx.fillStyle = 'rgba(0, 0, 0, 0.60)';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = '#e8b44a';
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);

    ctx.fillStyle = '#e8b44a';
    ctx.textAlign = 'center';
    ctx.fillText(text, x + w / 2, y + h / 2 + 0.5);
    ctx.textAlign = 'left';
  }

  // === Панели ===

  _drawPanel(ctx, p, accent = true) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.50)';
    ctx.fillRect(p.x + 2, p.y + 2, p.w, p.h);

    ctx.fillStyle = '#11161f';
    ctx.fillRect(p.x, p.y, p.w, p.h);
    ctx.fillStyle = '#161c27';
    ctx.fillRect(p.x + 1, p.y + 1, p.w - 2, p.h - 2);

    ctx.strokeStyle = '#4d5565';
    ctx.lineWidth = 1;
    ctx.strokeRect(p.x + 0.5, p.y + 0.5, p.w - 1, p.h - 1);

    if (accent) {
      ctx.fillStyle = '#e8b44a';
      ctx.fillRect(p.x, p.y, 8, 2);
      ctx.fillRect(p.x, p.y, 2, 8);
      ctx.fillRect(p.x + p.w - 8, p.y + p.h - 2, 8, 2);
      ctx.fillRect(p.x + p.w - 2, p.y + p.h - 8, 2, 8);
    }
  }

  // === Выбор арены ===

  _renderArenaSelector(ctx) {
    const g = this.game;
    const { labelX, y, buttonH } = GARAGE_LAYOUT.arenaSelector;

    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 6px monospace';
    ctx.fillStyle = '#8a90a0';
    ctx.fillText('АРЕНА', labelX, y + buttonH / 2 + 0.5);

    for (let i = 0; i < ARENA_ORDER.length; i++) {
      const arena = ARENAS[ARENA_ORDER[i]];
      if (!arena) continue;

      const r = getGarageArenaRect(i);
      const { x, w, h } = r;
      const selected = g.selectedArenaId === arena.id;

      ctx.fillStyle = selected ? 'rgba(30, 38, 52, 0.96)' : 'rgba(8, 10, 15, 0.78)';
      ctx.fillRect(x, y, w, h);

      ctx.strokeStyle = selected ? '#e8b44a' : '#2a2f3a';
      ctx.lineWidth = selected ? 1.5 : 1;
      ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);

      this._renderArenaSwatch(ctx, arena, x + 3, y + 2, 12, h - 4);

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = selected ? 'bold 6px monospace' : '6px monospace';
      ctx.fillStyle = selected ? '#fff6d0' : '#8a90a0';
      ctx.fillText(arena.name, x + 18 + (w - 21) / 2, y + h / 2 + 0.5);
    }

    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
  }

  _renderArenaSwatch(ctx, arena, x, y, w, h) {
    const theme = arena.theme ?? {};
    const pattern = theme.pattern ?? 'scrapyard';

    ctx.fillStyle = theme.floorDark ?? '#20242d';
    ctx.fillRect(x, y, w, h);

    if (pattern === 'factory') {
      ctx.fillStyle = theme.floorLight ?? '#26322f';
      ctx.fillRect(x + 1, y + 1, 5, 4);
      ctx.fillStyle = theme.panelLine ?? '#1a2221';
      ctx.fillRect(x + 6, y, 1, h - 2);
      ctx.fillStyle = theme.wallStripeA ?? '#7a6430';
      ctx.fillRect(x, y + h - 2, 3, 2);
      ctx.fillStyle = theme.wallStripeB ?? '#1a1d1b';
      ctx.fillRect(x + 3, y + h - 2, 3, 2);
      ctx.fillRect(x + 9, y + h - 2, 3, 2);
    } else if (pattern === 'underground') {
      ctx.fillStyle = theme.detail ?? '#17151a';
      ctx.fillRect(x, y + 3, w, 1);
      ctx.fillRect(x + 4, y, 1, 3);
      ctx.fillRect(x + 8, y + 4, 1, h - 4);
      ctx.fillStyle = theme.pipeMain ?? '#4a3f3a';
      ctx.fillRect(x, y, w, 2);
      ctx.fillStyle = theme.pipeHighlight ?? '#6b5c54';
      ctx.fillRect(x, y, w, 1);
      ctx.fillStyle = theme.ventAccent ?? '#c46a34';
      ctx.fillRect(x + w - 3, y + 4, 2, 2);
    } else {
      ctx.fillStyle = theme.floorLight ?? '#242933';
      ctx.fillRect(x, y, 5, 4);
      ctx.fillRect(x + 5, y + 4, 4, 4);
      ctx.fillStyle = theme.scrapLight ?? '#48505e';
      ctx.fillRect(x + 7, y + 1, 3, 2);
      ctx.fillStyle = theme.scrapRust ?? '#6b4a2a';
      ctx.fillRect(x + 1, y + 5, 4, 3);
      ctx.fillStyle = theme.paint ?? '#7c6430';
      ctx.fillRect(x + 10, y + 6, 2, 2);
    }

    ctx.strokeStyle = theme.border ?? '#5a5f6a';
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  }

  // === Превью робота ===

  _renderPreview(ctx) {
    const g = this.game;
    const p = GARAGE_LAYOUT.previewPanel;
    const cx = Math.round(p.x + p.w / 2);
    const cy = p.y + 62;
    const t = g.menuTime;
    const bob = Math.sin(t * 1.8) > 0.5 ? 1 : 0;

    this._drawPanel(ctx, p);

    ctx.save();
    ctx.beginPath();
    ctx.rect(p.x + 1, p.y + 1, p.w - 2, p.h - 2);
    ctx.clip();

    // Сетка пола у стойки.
    ctx.strokeStyle = 'rgba(90, 105, 130, 0.10)';
    ctx.lineWidth = 1;
    for (let x = p.x + 10; x < p.x + p.w; x += 18) {
      ctx.beginPath();
      ctx.moveTo(x + 0.5, p.y + 92);
      ctx.lineTo(x + 0.5, p.y + p.h);
      ctx.stroke();
    }
    for (let y = p.y + 100; y < p.y + p.h; y += 10) {
      ctx.beginPath();
      ctx.moveTo(p.x, y + 0.5);
      ctx.lineTo(p.x + p.w, y + 0.5);
      ctx.stroke();
    }

    // Свечение под роботом.
    const glow = ctx.createRadialGradient(cx, cy, 4, cx, cy, 48);
    glow.addColorStop(0, 'rgba(232, 180, 74, 0.20)');
    glow.addColorStop(1, 'rgba(232, 180, 74, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(cx - 48, cy - 48, 96, 96);

    this._drawPedestal(ctx, cx, p.y + 92);

    // Робот в масштабе 3×; сохраняем пиксельную чёткость.
    const player = g.player;
    ctx.save();
    ctx.globalAlpha = 0.96;
    ctx.translate(cx, cy + bob);
    ctx.scale(3, 3);
    ctx.translate(-Math.round(player.x), -Math.round(player.y));
    player.render(ctx);
    ctx.restore();

    ctx.restore();

    // Подпись корпуса поверх превью.
    const hull = this._getSelectedHull();
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.font = '5px monospace';
    ctx.fillStyle = '#6d7484';
    ctx.fillText('КОРПУС', p.x + 7, p.y + 6);

    ctx.font = 'bold 8px monospace';
    ctx.fillStyle = '#fff6d0';
    ctx.fillText(hull.name, p.x + 7, p.y + 13);
  }

  _getSelectedHull() {
    return HULLS[this.game.selectedHullId] ?? HULLS[DEFAULT_HULL_ID];
  }

  /** Переключатель стартовых корпусов под превью робота. */
  _renderHullSelector(ctx) {
    const g = this.game;

    for (let i = 0; i < HULL_ORDER.length; i++) {
      const hull = HULLS[HULL_ORDER[i]];
      if (!hull) continue;

      const r = getGarageHullRect(i);
      const { x, y, w, h } = r;
      const selected = g.selectedHullId === hull.id;

      ctx.fillStyle = selected ? 'rgba(30, 38, 52, 0.96)' : 'rgba(8, 10, 15, 0.78)';
      ctx.fillRect(x, y, w, h);

      ctx.strokeStyle = selected ? hull.colors.accent : '#2a2f3a';
      ctx.lineWidth = selected ? 1.5 : 1;
      ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);

      ctx.font = selected ? 'bold 5px monospace' : '5px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = selected ? '#fff6d0' : '#8a90a0';
      ctx.fillText(hull.name, x + w / 2, y + h / 2 + 0.5);
    }

    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
  }

  _drawPedestal(ctx, cx, topY) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
    ctx.fillRect(cx - 42, topY + 7, 84, 3);

    ctx.fillStyle = '#2a303b';
    ctx.fillRect(cx - 40, topY, 80, 7);
    ctx.fillStyle = '#3d4653';
    ctx.fillRect(cx - 38, topY + 1, 76, 2);
    ctx.fillStyle = '#161a21';
    ctx.fillRect(cx - 30, topY + 4, 60, 1);

    ctx.fillStyle = '#b8862d';
    ctx.fillRect(cx - 40, topY, 5, 2);
    ctx.fillRect(cx + 35, topY, 5, 2);
  }

  // === Характеристики ===

  _renderStats(ctx) {
    const g = this.game;
    const p = GARAGE_LAYOUT.statsPanel;
    const preview = g.garagePreview ?? g._getGaragePreviewStats();
    const ps = preview.player;
    const w = preview.weaponStats.machineGun;

    this._drawPanel(ctx, p, false);

    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.font = 'bold 7px monospace';
    ctx.fillStyle = '#e8b44a';
    ctx.fillText('ХАРАКТЕРИСТИКИ', p.x + 7, p.y + 6);

    ctx.fillStyle = '#2f3746';
    ctx.fillRect(p.x + 6, p.y + 15, p.w - 12, 1);

    const armor = ps.armor ?? 0;
    const rows = [
      ['HP',          String(Math.round(ps.maxHp))],
      ['БРОНЯ',       armor > 0 ? `${Math.round(armor * 100)}%` : '—'],
      ['СКОРОСТЬ',    String(Math.round(ps.speed))],
      ['УРОН (MG)',   String(Math.round(w.damage))],
      ['ТЕМП (MG)',   `${w.fireRate.toFixed(1)}/с`],
      ['ЩИТ',         ps.shieldMax > 0 ? String(Math.round(ps.shieldMax)) : '—'],
      ['ПОДБОР',      String(Math.round(18 + (ps.magnetRadius || 0)))],
    ];

    ctx.font = '7px monospace';
    let ry = p.y + 18;
    for (const [label, value] of rows) {
      ctx.textAlign = 'left';
      ctx.fillStyle = '#8a90a0';
      ctx.fillText(label, p.x + 7, ry);

      ctx.textAlign = 'right';
      ctx.fillStyle = '#fff6d0';
      ctx.fillText(value, p.x + p.w - 7, ry);

      ry += 8;
    }
    ctx.textAlign = 'left';
  }

  // === Слоты снаряжения ===

  _renderSlots(ctx) {
    const g = this.game;
    const p = GARAGE_LAYOUT.slotsPanel;
    const eq = g.garageEquipment;
    const defs = SLOT_DEFINITIONS;

    this._drawPanel(ctx, p, false);

    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.font = 'bold 7px monospace';
    ctx.fillStyle = '#e8b44a';
    ctx.fillText('СНАРЯЖЕНИЕ', p.x + 8, p.y + 5);

    const equippedCount = defs.reduce(
      (n, def) => n + (eq.getSlotItem(def.key) ? 1 : 0), 0
    );
    ctx.textAlign = 'right';
    ctx.font = '7px monospace';
    ctx.fillStyle = '#8a90a0';
    ctx.fillText(`В СБОРКЕ: ${equippedCount}/${defs.length}`, p.x + p.w - 8, p.y + 5);
    ctx.textAlign = 'left';

    for (let i = 0; i < defs.length; i++) {
      const slotDef = defs[i];
      const r = getGarageSlotRect(i);
      const { x, y, w, h } = r;
      const itemId = eq.getSlotItem(slotDef.key);
      const itemDef = itemId ? ITEMS[itemId] : null;
      const rarity = itemDef ? ITEM_RARITY[itemDef.rarity] : null;
      const selected = !!itemDef && g.garageSelectedItem === itemId;

      ctx.fillStyle = itemDef ? 'rgba(20, 25, 35, 0.92)' : 'rgba(8, 10, 15, 0.72)';
      ctx.fillRect(x, y, w, h);

      ctx.strokeStyle = selected
        ? '#fff6d0'
        : itemDef
          ? rarity.border
          : '#2a2f3a';
      ctx.lineWidth = selected ? 1.5 : 1;
      ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);

      // Метка типа слота.
      ctx.font = '5px monospace';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillStyle = '#6d7484';
      ctx.fillText(slotDef.label, x + 3, y + 2);

      if (itemDef) {
        ctx.fillStyle = rarity.color;
        ctx.fillRect(x + 1, y + h - 3, w - 2, 2);

        ctx.font = 'bold 6px monospace';
        ctx.fillStyle = '#fff6d0';
        const lines = this._wrapLines(ctx, itemDef.name, w - 6, 2);
        for (let li = 0; li < lines.length; li++) {
          ctx.fillText(lines[li], x + 3, y + 9 + li * 7);
        }
      } else {
        ctx.font = '7px monospace';
        ctx.fillStyle = '#3d4653';
        ctx.textAlign = 'center';
        ctx.fillText('—', x + w / 2, y + 12);
        ctx.textAlign = 'left';
      }
    }
  }

  // === Каталог оборудования ===

  _renderCatalog(ctx) {
    const g = this.game;
    const p = GARAGE_LAYOUT.catalogPanel;
    const eq = g.garageEquipment;
    const ids = Object.keys(ITEMS);

    this._drawPanel(ctx, p, false);

    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.font = 'bold 7px monospace';
    ctx.fillStyle = '#e8b44a';
    ctx.fillText('ОБОРУДОВАНИЕ', p.x + 8, p.y + 5);

    ctx.textAlign = 'right';
    ctx.font = '6px monospace';
    ctx.fillStyle = '#8a90a0';
    ctx.fillText('КЛИК — ЭКИПИРОВАТЬ / СНЯТЬ', p.x + p.w - 8, p.y + 6);
    ctx.textAlign = 'left';

    for (let i = 0; i < ids.length; i++) {
      const itemDef = ITEMS[ids[i]];
      const r = getGarageCatalogRect(i);
      const equipped = !!eq.findSlotWithItem(itemDef.id);
      const selected = g.garageSelectedItem === itemDef.id;
      const unlocked = g.isItemUnlocked(itemDef.id);
      this._renderCatalogCell(ctx, itemDef, r, equipped, selected, unlocked);
    }
  }

  _renderCatalogCell(ctx, itemDef, r, equipped, selected, unlocked = true) {
    const rarity = ITEM_RARITY[itemDef.rarity];
    const cost = UNLOCK_COSTS[itemDef.id] ?? 0;
    const { x, y, w, h } = r;

    ctx.fillStyle = !unlocked
      ? 'rgba(8, 10, 15, 0.96)'
      : selected
        ? 'rgba(30, 38, 52, 0.96)'
        : 'rgba(12, 16, 24, 0.92)';
    ctx.fillRect(x, y, w, h);

    // Полоса редкости сверху.
    ctx.fillStyle = unlocked ? rarity.color : '#3f4654';
    ctx.fillRect(x + 1, y + 1, w - 2, 2);

    ctx.strokeStyle = equipped
      ? '#e8b44a'
      : selected
        ? '#cfd3dc'
        : unlocked
          ? rarity.border
          : '#2f3542';
    ctx.lineWidth = equipped || selected ? 1.5 : 1;
    ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);

    // Название в две строки.
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.font = '5px monospace';
    ctx.fillStyle = !unlocked
      ? '#6d7484'
      : selected || equipped
        ? '#fff6d0'
        : '#cfd3dc';
    const lines = this._wrapLines(ctx, itemDef.name, w - 5, 2);
    for (let i = 0; i < lines.length; i++) {
      ctx.fillText(lines[i], x + 3, y + 5 + i * 6);
    }

    if (unlocked) {
      // Тип предмета.
      ctx.font = '5px monospace';
      ctx.fillStyle = '#6d7484';
      ctx.fillText(ITEM_TYPE_LABELS[itemDef.type] ?? '', x + 3, y + 19);
    } else {
      // Замок и цена разблокировки.
      const affordable = this.game.totalScrap >= cost;
      const costText = String(cost);
      const color = affordable ? '#e8b44a' : '#b96258';

      ctx.font = 'bold 5px monospace';
      ctx.textAlign = 'right';
      ctx.fillStyle = color;
      ctx.fillText(costText, x + w - 3, y + 19);
      const tw = ctx.measureText(costText).width;
      this._drawLockIcon(ctx, x + w - 11 - tw, y + 18, color);
    }

    // Отметка экипированного предмета.
    if (equipped && unlocked) {
      ctx.fillStyle = '#e8b44a';
      ctx.fillRect(x + w - 8, y + 4, 6, 6);
      ctx.fillStyle = '#171a20';
      ctx.font = 'bold 5px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('✓', x + w - 5, y + 7.5);
    }

    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
  }

  _drawLockIcon(ctx, x, y, color) {
    ctx.fillStyle = color;
    // Дужка замка.
    ctx.fillRect(x + 1, y, 4, 1);
    ctx.fillRect(x, y + 1, 1, 3);
    ctx.fillRect(x + 5, y + 1, 1, 3);
    // Корпус.
    ctx.fillRect(x, y + 3, 6, 4);
    // Замочная скважина.
    ctx.fillStyle = '#11161f';
    ctx.fillRect(x + 2, y + 4, 2, 2);
  }

  // === Описание выбранного предмета ===

  _renderDetails(ctx) {
    const g = this.game;
    const p = GARAGE_LAYOUT.detailsPanel;
    const itemId = g.garageSelectedItem;
    const def = itemId ? ITEMS[itemId] : null;

    this._drawPanel(ctx, p, false);

    if (!def) {
      const hull = this._getSelectedHull();
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.font = 'bold 7px monospace';
      ctx.fillStyle = '#8a90a0';
      ctx.fillText(`КОРПУС · ${hull.name}`, p.x + 8, p.y + 5);

      ctx.font = '6px monospace';
      ctx.fillStyle = '#b8c0d0';
      this._wrapLines(ctx, hull.desc, p.w - 16, 2, (line, i) => {
        ctx.fillText(line, p.x + 8, p.y + 17 + i * 8);
      });
      return;
    }

    const rarity = ITEM_RARITY[def.rarity];
    const equipped = !!g.garageEquipment.findSlotWithItem(def.id);
    const unlocked = g.isItemUnlocked(def.id);
    const cost = UNLOCK_COSTS[def.id] ?? 0;

    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.font = 'bold 8px monospace';
    ctx.fillStyle = unlocked ? '#fff6d0' : '#9aa2b2';
    ctx.fillText(def.name, p.x + 8, p.y + 5);

    let statusText;
    let statusColor;
    if (!unlocked) {
      statusText = `ЗАБЛОКИРОВАНО · ${cost}`;
      statusColor = '#d99a5b';
    } else if (equipped) {
      statusText = '✓ ЭКИПИРОВАНО';
      statusColor = '#e8b44a';
    } else {
      statusText = rarity.label.toUpperCase();
      statusColor = rarity.color;
    }

    ctx.textAlign = 'right';
    ctx.font = 'bold 6px monospace';
    ctx.fillStyle = statusColor;
    ctx.fillText(statusText, p.x + p.w - 8, p.y + 7);

    ctx.textAlign = 'left';
    ctx.font = '6px monospace';
    ctx.fillStyle = unlocked ? '#b8c0d0' : '#7c8494';
    this._wrapLines(ctx, def.desc, p.w - 16, 2, (line, i) => {
      ctx.fillText(line, p.x + 8, p.y + 18 + i * 8);
    });
  }

  // === Нижняя панель ===

  _renderFooter(ctx) {
    const W = CONFIG.baseWidth;
    const g = this.game;

    this._drawPrimaryButton(
      ctx, GARAGE_LAYOUT.startButton, 'В БОЙ', true, g.menuTime
    );
    this._drawSecondaryButton(
      ctx, GARAGE_LAYOUT.shopButton, 'МАГАЗИН', false, g.menuTime
    );
    this._drawSecondaryButton(
      ctx, GARAGE_LAYOUT.backButton, 'НАЗАД', false, g.menuTime
    );

    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.font = '6px monospace';
    ctx.fillStyle = '#7d8494';
    ctx.fillText('ENTER — в бой', 12, 242);
    ctx.fillText('M — магазин · ESC — назад', 12, 253);

    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
  }

  _drawFocusCorners(ctx, r, color, time) {
    const t = 0.72 + 0.28 * Math.sin(time * 5);
    ctx.fillStyle = color.replace('ALPHA', t.toFixed(3));

    const x = r.x - 4;
    const y = r.y - 4;
    const w = r.w + 8;
    const h = r.h + 8;
    const len = 7;
    const th = 2;

    ctx.fillRect(x, y, len, th);
    ctx.fillRect(x, y, th, len);
    ctx.fillRect(x + w - len, y, len, th);
    ctx.fillRect(x + w - th, y, th, len);
    ctx.fillRect(x, y + h - th, len, th);
    ctx.fillRect(x, y + h - len, th, len);
    ctx.fillRect(x + w - len, y + h - th, len, th);
    ctx.fillRect(x + w - th, y + h - len, th, len);
  }

  _drawPrimaryButton(ctx, r, label, focused, time) {
    const { x, y, w, h } = r;

    ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
    ctx.fillRect(x + 2, y + 2, w, h);

    ctx.fillStyle = '#e8b44a';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#f6d27a';
    ctx.fillRect(x, y, w, 2);
    ctx.fillRect(x, y, 2, h);
    ctx.fillStyle = '#a5782d';
    ctx.fillRect(x, y + h - 2, w, 2);
    ctx.fillRect(x + w - 2, y, 2, h);

    ctx.strokeStyle = '#2a1c0c';
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 11px monospace';
    ctx.fillStyle = '#171a20';
    ctx.fillText(label, x + w / 2, y + h / 2);

    if (focused) {
      this._drawFocusCorners(ctx, r, 'rgba(255, 246, 208, ALPHA)', time);
    }
  }

  _drawSecondaryButton(ctx, r, label, focused, time) {
    const { x, y, w, h } = r;

    ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
    ctx.fillRect(x + 2, y + 2, w, h);

    ctx.fillStyle = focused ? '#1d2432' : '#151a23';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = focused ? '#2f3a4d' : '#232b39';
    ctx.fillRect(x, y, w, 1);

    ctx.strokeStyle = focused ? '#e8b44a' : '#4d5565';
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 9px monospace';
    ctx.fillStyle = focused ? '#fff6d0' : '#cfd3dc';
    ctx.fillText(label, x + w / 2, y + h / 2);

    if (focused) {
      this._drawFocusCorners(ctx, r, 'rgba(232, 180, 74, ALPHA)', time);
    }
  }

  // === Вспомогательное ===

  /**
   * Разбить текст на строки по ширине (без разрыва слов).
   * @returns {string[]} не более maxLines строк.
   */
  _wrapLines(ctx, text, maxWidth, maxLines = 2, onLine = null) {
    const words = String(text).split(' ');
    const lines = [];
    let line = '';

    for (const word of words) {
      const test = line ? `${line} ${word}` : word;
      if (ctx.measureText(test).width > maxWidth && line) {
        lines.push(line);
        line = word;
      } else {
        line = test;
      }
    }
    if (line) lines.push(line);

    if (lines.length > maxLines) {
      lines.length = maxLines;
    }

    for (let i = 0; i < lines.length; i++) {
      if (onLine) onLine(lines[i], i);
    }
    return lines;
  }
}
