import { CONFIG } from '../config/config.js';
import { ITEMS, ITEM_RARITY, UNLOCK_COSTS } from '../config/items.js';
import { SHOP_LAYOUT, getShopOfferRect } from '../utils/ui-layout.js';
import { renderArena } from './arena-renderer.js';

const ITEM_TYPE_LABELS = {
  weaponMod: 'ОРУЖИЕ',
  armor:     'БРОНЯ',
  engine:    'ДВИГАТЕЛЬ',
  module:    'МОДУЛЬ',
};

/**
 * Отрисовка магазина разблокировок: витрина оборудования, описание
 * выбранного предмета, цена и кнопки покупки/возврата.
 * Вся геометрия берётся из SHOP_LAYOUT (ui-layout.js), чтобы
 * рендер и hit-тест (Game) использовали одни и те же координаты.
 */
export class ShopRenderer {
  constructor(game) {
    this.game = game;
  }

  render(ctx) {
    ctx.save();

    this._renderBackground(ctx);
    this._renderHeader(ctx);
    this._renderOffers(ctx);
    this._renderDetails(ctx);
    this._renderButtons(ctx);

    ctx.restore();
  }

  // === Фон ===

  _renderBackground(ctx) {
    const W = CONFIG.baseWidth;
    const H = CONFIG.baseHeight;

    const world = this.game.world;
    const camX = Math.floor((world.width - W) / 2);
    const camY = Math.floor((world.height - H) / 2);
    renderArena(ctx, camX, camY, W, H);

    // Затемнение: сцена приглушена, чтобы витрина читалась.
    const shade = ctx.createLinearGradient(0, 0, 0, H);
    shade.addColorStop(0, 'rgba(8, 11, 16, 0.94)');
    shade.addColorStop(0.5, 'rgba(10, 13, 20, 0.88)');
    shade.addColorStop(1, 'rgba(7, 9, 14, 0.96)');
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, W, H);

    // Тёплое пятно света над витриной.
    const glow = ctx.createRadialGradient(W / 2, 62, 10, W / 2, 62, 240);
    glow.addColorStop(0, 'rgba(232, 180, 74, 0.12)');
    glow.addColorStop(0.55, 'rgba(232, 180, 74, 0.04)');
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

    this._drawHazardBand(ctx, 0, 5);
    this._drawHazardBand(ctx, H - 5, 5);
  }

  _drawHazardBand(ctx, y, h) {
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
    ctx.fillText('МАГАЗИН', 20, 14);

    ctx.font = '7px monospace';
    ctx.fillStyle = '#8a90a0';
    ctx.fillText('РАЗБЛОКИРОВКА ОБОРУДОВАНИЯ', 98, 15);

    this._renderScrapBadge(ctx);
  }

  _renderScrapBadge(ctx) {
    const W = CONFIG.baseWidth;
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
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x + w / 2, y + h / 2 + 0.5);
    ctx.textAlign = 'left';
  }

  // === Витрина ===

  _renderOffers(ctx) {
    const g = this.game;
    const p = SHOP_LAYOUT.offersPanel;
    const ids = Object.keys(ITEMS);
    const unlockedCount = ids.reduce(
      (n, id) => n + (g.isItemUnlocked(id) ? 1 : 0), 0
    );

    this._drawPanel(ctx, p, true);

    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.font = 'bold 7px monospace';
    ctx.fillStyle = '#e8b44a';
    ctx.fillText('ВИТРИНА РАЗБЛОКИРОВОК', p.x + 8, p.y + 5);

    ctx.textAlign = 'right';
    ctx.font = '7px monospace';
    ctx.fillStyle = '#8a90a0';
    ctx.fillText(`ОТКРЫТО: ${unlockedCount}/${ids.length}`, p.x + p.w - 8, p.y + 5);
    ctx.textAlign = 'left';

    for (let i = 0; i < ids.length; i++) {
      const def = ITEMS[ids[i]];
      const r = getShopOfferRect(i);
      const unlocked = g.isItemUnlocked(def.id);
      const cost = UNLOCK_COSTS[def.id] ?? 0;
      this._renderOfferCell(ctx, def, r, {
        unlocked,
        selected: g.shopSelectedItem === def.id,
        affordable: unlocked || (cost > 0 && g.totalScrap >= cost),
      });
    }
  }

  _renderOfferCell(ctx, def, r, state) {
    const { unlocked, selected, affordable } = state;
    const rarity = ITEM_RARITY[def.rarity];
    const cost = UNLOCK_COSTS[def.id] ?? 0;
    const { x, y, w, h } = r;

    // Тень.
    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.fillRect(x + 1, y + 1, w, h);

    // Фон ячейки: открытые — холодные, закрытые — тёмные/тёплые.
    if (unlocked) {
      ctx.fillStyle = selected ? 'rgba(30, 42, 48, 0.98)' : 'rgba(17, 25, 31, 0.95)';
    } else {
      ctx.fillStyle = selected ? 'rgba(36, 31, 27, 0.98)' : 'rgba(13, 16, 23, 0.95)';
    }
    ctx.fillRect(x, y, w, h);

    // Верхняя полоса редкости.
    ctx.fillStyle = unlocked ? rarity.color : '#3f4654';
    ctx.fillRect(x + 1, y + 1, w - 2, 2);

    // Рамка.
    ctx.strokeStyle = selected
      ? '#fff6d0'
      : unlocked
        ? '#426b50'
        : affordable
          ? '#6e5a34'
          : '#343a46';
    ctx.lineWidth = selected ? 1.5 : 1;
    ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);

    // Название в две строки.
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.font = 'bold 6px monospace';
    ctx.fillStyle = selected ? '#fff6d0' : unlocked ? '#cfd3dc' : '#8e95a3';
    const lines = this._wrapLines(ctx, def.name, w - 8, 2);
    for (let i = 0; i < lines.length; i++) {
      ctx.fillText(lines[i], x + 4, y + 6 + i * 7);
    }

    if (unlocked) {
      ctx.font = 'bold 5px monospace';
      ctx.fillStyle = '#7fb98a';
      ctx.fillText('ОТКРЫТО', x + 4, y + 31);
    } else {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
      ctx.fillRect(x + 4, y + 28, w - 8, 1);

      const costText = String(cost);
      const color = affordable ? '#e8b44a' : '#b96258';
      ctx.font = 'bold 6px monospace';
      ctx.textAlign = 'right';
      ctx.fillStyle = color;
      ctx.fillText(costText, x + w - 4, y + 31);
      const tw = ctx.measureText(costText).width;
      this._drawLockIcon(ctx, x + w - 12 - tw, y + 31, color);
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
    const p = SHOP_LAYOUT.detailsPanel;
    const itemId = g.shopSelectedItem;
    const def = itemId ? ITEMS[itemId] : null;

    this._drawPanel(ctx, p, false);

    if (!def) {
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.font = 'bold 7px monospace';
      ctx.fillStyle = '#8a90a0';
      ctx.fillText('ВЫБЕРИТЕ ОБОРУДОВАНИЕ', p.x + 9, p.y + 8);

      ctx.font = '7px monospace';
      ctx.fillStyle = '#6d7484';
      ctx.fillText('Нажмите на карточку, чтобы увидеть описание и цену.', p.x + 9, p.y + 24);
      return;
    }

    const rarity = ITEM_RARITY[def.rarity];
    const unlocked = g.isItemUnlocked(def.id);
    const cost = UNLOCK_COSTS[def.id] ?? 0;

    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.font = 'bold 9px monospace';
    ctx.fillStyle = unlocked ? '#fff6d0' : '#cfd3dc';
    ctx.fillText(def.name, p.x + 9, p.y + 7);

    ctx.textAlign = 'right';
    ctx.font = 'bold 6px monospace';
    ctx.fillStyle = unlocked ? rarity.color : '#7f8798';
    ctx.fillText(
      `${rarity.label.toUpperCase()} · ${ITEM_TYPE_LABELS[def.type] ?? ''}`,
      p.x + p.w - 9, p.y + 9
    );

    ctx.textAlign = 'left';
    ctx.font = '6px monospace';
    ctx.fillStyle = unlocked ? '#b8c0d0' : '#858d9d';
    this._wrapLines(ctx, def.desc, p.w - 18, 2, (line, i) => {
      ctx.fillText(line, p.x + 9, p.y + 21 + i * 8);
    });

    ctx.font = 'bold 6px monospace';
    if (unlocked) {
      ctx.fillStyle = '#7fb98a';
      ctx.fillText('✓ ОТКРЫТО · ДОСТУПНО В ГАРАЖЕ И ЗАБЕГАХ', p.x + 9, p.y + 50);
    } else if (cost > 0 && g.totalScrap >= cost) {
      ctx.fillStyle = '#e8b44a';
      ctx.fillText(`ЦЕНА: ${cost} МЕТАЛЛОЛОМА`, p.x + 9, p.y + 50);
    } else {
      ctx.fillStyle = '#d06a5e';
      const missing = Math.max(0, cost - g.totalScrap);
      ctx.fillText(`НЕ ХВАТАЕТ ${missing} МЕТАЛЛОЛОМА · ЦЕНА ${cost}`, p.x + 9, p.y + 50);
    }
  }

  // === Кнопки ===

  _renderButtons(ctx) {
    const g = this.game;
    const itemId = g.shopSelectedItem;
    const def = itemId ? ITEMS[itemId] : null;

    let buyLabel = 'ВЫБЕРИТЕ';
    let buyState = 'disabled';

    if (def) {
      if (g.isItemUnlocked(def.id)) {
        buyLabel = 'ОТКРЫТО';
        buyState = 'done';
      } else {
        const cost = UNLOCK_COSTS[def.id] ?? 0;
        if (cost > 0 && g.totalScrap >= cost) {
          buyLabel = `КУПИТЬ · ${cost}`;
          buyState = 'enabled';
        } else {
          buyLabel = 'НЕ ХВАТАЕТ';
          buyState = 'disabled';
        }
      }
    }

    this._drawActionButton(
      ctx, SHOP_LAYOUT.buyButton, buyLabel, buyState, g.menuTime
    );
    this._drawActionButton(
      ctx, SHOP_LAYOUT.backButton, 'НАЗАД', 'secondary', g.menuTime
    );

    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.font = '6px monospace';
    ctx.fillStyle = '#7d8494';
    ctx.fillText('КЛИК — ВЫБРАТЬ · ESC — НАЗАД', 12, 260);
  }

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

  _drawActionButton(ctx, r, label, state, time) {
    const { x, y, w, h } = r;
    const primary = state === 'enabled';
    const done = state === 'done';
    const secondary = state === 'secondary';

    // Тень.
    ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
    ctx.fillRect(x + 2, y + 2, w, h);

    if (primary) {
      ctx.fillStyle = '#e8b44a';
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = '#f6d27a';
      ctx.fillRect(x, y, w, 2);
      ctx.fillRect(x, y, 2, h);
      ctx.fillStyle = '#a5782d';
      ctx.fillRect(x, y + h - 2, w, 2);
      ctx.fillRect(x + w - 2, y, 2, h);

      ctx.strokeStyle = '#2a1c0c';
    } else {
      ctx.fillStyle = done ? '#16271d' : '#151a23';
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = done ? '#23402e' : secondary ? '#232b39' : '#1c222d';
      ctx.fillRect(x, y, w, 1);

      ctx.strokeStyle = done ? '#5a9e68' : secondary ? '#4d5565' : '#333b48';
    }

    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `bold ${primary ? 10 : 9}px monospace`;
    ctx.fillStyle = primary
      ? '#171a20'
      : done
        ? '#b9e3c0'
        : secondary
          ? '#cfd3dc'
          : '#697182';
    ctx.fillText(label, x + w / 2, y + h / 2);

    if (primary) {
      this._drawFocusCorners(ctx, r, 'rgba(255, 246, 208, ALPHA)', time);
    }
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

  // === Вспомогательное ===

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
