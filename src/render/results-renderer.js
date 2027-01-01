import { CONFIG } from '../config/config.js';
import { RESULTS_LAYOUT } from '../utils/ui-layout.js';
import { renderArena } from './arena-renderer.js';

/**
 * Отрисовка экрана результатов забега (победа или поражение):
 * итоговые показатели забега и кнопки возврата в гараж / нового забега.
 * Вся геометрия панели и кнопок берётся из RESULTS_LAYOUT (ui-layout.js),
 * чтобы рендер и hit-тест (Game) использовали одни и те же координаты.
 */
export class ResultsRenderer {
  constructor(game) {
    this.game = game;
  }

  render(ctx) {
    const result = this.game.runResult;
    if (!result) return;

    ctx.save();
    this._renderBackground(ctx, result);
    this._renderHeader(ctx, result);
    this._renderStats(ctx, result);
    this._renderButtons(ctx, result);
    ctx.restore();
  }

  _getAccent(result) {
    return result.outcome === 'victory' ? '#4ec36b' : '#d24a4a';
  }

  // === Фон ===

  _renderBackground(ctx, result) {
    const W = CONFIG.baseWidth;
    const H = CONFIG.baseHeight;

    const world = this.game.world;
    const camX = Math.floor((world.width - W) / 2);
    const camY = Math.floor((world.height - H) / 2);
    renderArena(ctx, camX, camY, W, H, this.game.currentArenaId);

    // Затемнение: сцена приглушена, чтобы итоги читались.
    const shade = ctx.createLinearGradient(0, 0, 0, H);
    shade.addColorStop(0, 'rgba(7, 10, 15, 0.93)');
    shade.addColorStop(0.5, 'rgba(9, 13, 20, 0.86)');
    shade.addColorStop(1, 'rgba(6, 8, 12, 0.96)');
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, W, H);

    // Цветное пятно света в тоне исхода забега.
    const glowRgb = result.outcome === 'victory' ? '78, 195, 107' : '210, 74, 74';
    const glow = ctx.createRadialGradient(W / 2, 62, 8, W / 2, 62, 210);
    glow.addColorStop(0, `rgba(${glowRgb}, 0.16)`);
    glow.addColorStop(0.55, `rgba(${glowRgb}, 0.04)`);
    glow.addColorStop(1, `rgba(${glowRgb}, 0)`);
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

  // === Заголовок ===

  _renderHeader(ctx, result) {
    const W = CONFIG.baseWidth;
    const cx = W / 2;
    const accent = this._getAccent(result);
    const victory = result.outcome === 'victory';

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // Надзаголовок.
    ctx.font = 'bold 7px monospace';
    const overline = 'РЕЗУЛЬТАТ ЗАБЕГА';
    const ow = ctx.measureText(overline).width;
    ctx.fillStyle = '#c99a45';
    ctx.fillText(overline, cx, 22);
    ctx.fillStyle = '#6b5428';
    ctx.fillRect(Math.round(cx - ow / 2 - 26), 22, 18, 1);
    ctx.fillRect(Math.round(cx + ow / 2 + 8), 22, 18, 1);

    // Заголовок: тень + цвет исхода.
    const title = victory ? 'ПОБЕДА' : 'ПОРАЖЕНИЕ';
    ctx.font = 'bold 28px monospace';
    ctx.fillStyle = '#06080c';
    ctx.fillText(title, cx + 2, 50);
    ctx.fillStyle = accent;
    ctx.fillText(title, cx, 48);

    // Разделитель с ромбом в цвете исхода.
    ctx.fillStyle = '#3c4452';
    ctx.fillRect(cx - 92, 67, 184, 1);
    ctx.fillStyle = accent;
    ctx.fillRect(cx - 2, 65, 4, 4);
    ctx.fillStyle = '#14171d';
    ctx.fillRect(cx - 1, 66, 2, 2);

    // Подзаголовок: корпус и итог забега.
    ctx.font = '8px monospace';
    ctx.fillStyle = '#cfd3dc';
    const subtitle = victory
      ? `КОРПУС ${result.hullName} · ВСЕ ВОЛНЫ ПРОЙДЕНЫ`
      : `КОРПУС ${result.hullName} · РОБОТ УНИЧТОЖЕН`;
    ctx.fillText(subtitle, cx, 79);
  }

  // === Статистика ===

  _renderStats(ctx, result) {
    const p = RESULTS_LAYOUT.statsPanel;
    const accent = this._getAccent(result);

    this._drawPanel(ctx, p, accent);

    const rows = [
      ['ДОСТИГНУТА ВОЛНА', `${result.waveReached} / ${result.totalWaves}`, '#fff6d0'],
      ['УНИЧТОЖЕНО ВРАГОВ', String(result.kills), '#fff6d0'],
      ['ВРЕМЯ ЗАБЕГА', this._formatTime(result.runTime), '#fff6d0'],
      ['МЕТАЛЛОЛОМ ЗА ЗАБЕГ', `+${result.scrapEarned}`, '#e8b44a'],
    ];

    const left = p.x + 16;
    const right = p.x + p.w - 16;
    let y = p.y + 17;

    for (const [label, value, color] of rows) {
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.font = '8px monospace';
      ctx.fillStyle = '#8a90a0';
      ctx.fillText(label, left, y);

      ctx.textAlign = 'right';
      ctx.font = 'bold 9px monospace';
      ctx.fillStyle = color;
      ctx.fillText(value, right, y);

      y += 16;
    }

    // Итоговый баланс металлолома отделён от награды за забег.
    const sepY = p.y + 76;
    ctx.fillStyle = '#2f3746';
    ctx.fillRect(left, sepY, p.w - 32, 1);

    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.font = '8px monospace';
    ctx.fillStyle = '#8a90a0';
    ctx.fillText('ВСЕГО МЕТАЛЛОЛОМА', left, p.y + 92);

    ctx.textAlign = 'right';
    ctx.font = 'bold 9px monospace';
    ctx.fillStyle = '#d7dde8';
    ctx.fillText(String(result.totalScrap), right, p.y + 92);

    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
  }

  _drawPanel(ctx, p, accent) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.50)';
    ctx.fillRect(p.x + 2, p.y + 2, p.w, p.h);

    ctx.fillStyle = '#11161f';
    ctx.fillRect(p.x, p.y, p.w, p.h);
    ctx.fillStyle = '#161c27';
    ctx.fillRect(p.x + 1, p.y + 1, p.w - 2, p.h - 2);

    ctx.strokeStyle = '#4d5565';
    ctx.lineWidth = 1;
    ctx.strokeRect(p.x + 0.5, p.y + 0.5, p.w - 1, p.h - 1);

    ctx.fillStyle = accent;
    ctx.fillRect(p.x, p.y, 8, 2);
    ctx.fillRect(p.x, p.y, 2, 8);
    ctx.fillRect(p.x + p.w - 8, p.y + p.h - 2, 8, 2);
    ctx.fillRect(p.x + p.w - 2, p.y + p.h - 8, 2, 8);
  }

  // === Кнопки ===

  _renderButtons(ctx, result) {
    const time = this.game.resultsTimer;

    this._drawPrimaryButton(ctx, RESULTS_LAYOUT.garageButton, 'В ГАРАЖ', true, time);
    this._drawSecondaryButton(ctx, RESULTS_LAYOUT.retryButton, 'НОВЫЙ ЗАБЕГ', false, time);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '6px monospace';
    ctx.fillStyle = '#7d8494';
    ctx.fillText('ENTER — в гараж · R — новый забег', CONFIG.baseWidth / 2, 258);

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

  _formatTime(seconds) {
    const total = Math.max(0, Math.floor(Number(seconds) || 0));
    const mins = Math.floor(total / 60);
    const secs = total % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
}
