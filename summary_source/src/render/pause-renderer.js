import { CONFIG } from '../config/config.js';
import { HUD_LAYOUT, PAUSE_LAYOUT } from '../utils/ui-layout.js';
import { renderSoundSettingsPanel } from './menu-renderer.js';

/**
 * Отрисовка экрана паузы и кнопки паузы в боевом HUD.
 * Вся геометрия берётся из HUD_LAYOUT / PAUSE_LAYOUT (ui-layout.js),
 * чтобы рендер и hit-тест (Game) использовали одни и те же координаты.
 */
export class PauseRenderer {
  constructor(game) {
    this.game = game;
  }

  render(ctx) {
    ctx.save();

    if (this.game.pausePanel === 'sound') {
      renderSoundSettingsPanel(ctx, this.game);
      ctx.restore();
      return;
    }

    // Затемнение поверх замороженной сцены боя и HUD.
    ctx.fillStyle = 'rgba(4, 6, 10, 0.78)';
    ctx.fillRect(0, 0, CONFIG.baseWidth, CONFIG.baseHeight);

    this._renderPanel(ctx);
    this._renderHeader(ctx);
    this._renderRunInfo(ctx);
    this._renderButtons(ctx);

    ctx.restore();
  }

  // === Кнопка паузы в HUD ===

  renderPauseButton(ctx) {
    const r = HUD_LAYOUT.pauseButton;
    const { x, y, w, h } = r;

    ctx.save();

    ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
    ctx.fillRect(x, y, w, h);

    ctx.strokeStyle = '#5a5f6a';
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);

    // Пиктограмма «пауза» — две вертикальные полосы.
    const barW = 4;
    const barH = 12;
    const gap = 4;
    const bx = Math.round(x + w / 2 - (barW * 2 + gap) / 2);
    const by = Math.round(y + (h - barH) / 2);
    ctx.fillStyle = '#e8e9f0';
    ctx.fillRect(bx, by, barW, barH);
    ctx.fillRect(bx + barW + gap, by, barW, barH);

    ctx.restore();
  }

  // === Экран паузы ===

  _renderPanel(ctx) {
    const p = PAUSE_LAYOUT.panel;

    ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
    ctx.fillRect(p.x + 3, p.y + 3, p.w, p.h);

    ctx.fillStyle = '#11161f';
    ctx.fillRect(p.x, p.y, p.w, p.h);
    ctx.fillStyle = '#181f2b';
    ctx.fillRect(p.x + 1, p.y + 1, p.w - 2, p.h - 2);

    ctx.strokeStyle = '#4d5565';
    ctx.lineWidth = 1;
    ctx.strokeRect(p.x + 0.5, p.y + 0.5, p.w - 1, p.h - 1);

    // Уголки-акценты.
    ctx.fillStyle = '#e8b44a';
    ctx.fillRect(p.x, p.y, 10, 2);
    ctx.fillRect(p.x, p.y, 2, 10);
    ctx.fillRect(p.x + p.w - 10, p.y, 10, 2);
    ctx.fillRect(p.x + p.w - 2, p.y, 2, 10);
    ctx.fillRect(p.x, p.y + p.h - 2, 10, 2);
    ctx.fillRect(p.x, p.y + p.h - 10, 2, 10);
    ctx.fillRect(p.x + p.w - 10, p.y + p.h - 2, 10, 2);
    ctx.fillRect(p.x + p.w - 2, p.y + p.h - 10, 2, 10);
  }

  _renderHeader(ctx) {
    const p = PAUSE_LAYOUT.panel;
    const cx = CONFIG.baseWidth / 2;

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    ctx.font = 'bold 7px monospace';
    ctx.fillStyle = '#c99a45';
    ctx.fillText('ЗАБЕГ ПРИОСТАНОВЛЕН', cx, p.y + 18);

    ctx.font = 'bold 26px monospace';
    ctx.fillStyle = '#06080c';
    ctx.fillText('ПАУЗА', cx + 2, p.y + 44);
    ctx.fillStyle = '#e8b44a';
    ctx.fillText('ПАУЗА', cx, p.y + 42);

    ctx.fillStyle = '#2f3746';
    ctx.fillRect(p.x + 16, p.y + 62, p.w - 32, 1);
  }

  _renderRunInfo(ctx) {
    const p = PAUSE_LAYOUT.panel;
    const g = this.game;
    const cx = CONFIG.baseWidth / 2;

    const wave = g.waveManager.currentWave;
    const totalWaves = g.waveManager.totalWaves;

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '8px monospace';
    ctx.fillStyle = '#cfd3dc';
    ctx.fillText(
      `ВОЛНА ${wave}/${totalWaves}  ·  ВРЕМЯ: ${this._formatTime(g.runTime)}`,
      cx,
      p.y + 72
    );
    ctx.fillStyle = '#e8b44a';
    ctx.fillText(`МЕТАЛЛОЛОМ: ${g.scrap}`, cx, p.y + 86);
  }

  _renderButtons(ctx) {
    const r = PAUSE_LAYOUT;
    const cx = CONFIG.baseWidth / 2;

    this._drawPrimaryButton(ctx, r.resumeButton, 'ПРОДОЛЖИТЬ');
    this._drawSecondaryButton(ctx, r.soundButton, 'ЗВУК');
    this._drawSecondaryButton(ctx, r.restartButton, 'НАЧАТЬ ЗАНОВО');
    this._drawSecondaryButton(ctx, r.garageButton, 'В ГАРАЖ');

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '6px monospace';
    ctx.fillStyle = '#7d8494';
    ctx.fillText('ESC / ENTER — продолжить · R — заново', cx, r.panel.y + r.panel.h - 12);

    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
  }

  _drawPrimaryButton(ctx, r, label) {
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
    ctx.font = 'bold 10px monospace';
    ctx.fillStyle = '#171a20';
    ctx.fillText(label, x + w / 2, y + h / 2);
  }

  _drawSecondaryButton(ctx, r, label) {
    const { x, y, w, h } = r;

    ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
    ctx.fillRect(x + 2, y + 2, w, h);

    ctx.fillStyle = '#151a23';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#232b39';
    ctx.fillRect(x, y, w, 1);

    ctx.strokeStyle = '#4d5565';
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 8px monospace';
    ctx.fillStyle = '#cfd3dc';
    ctx.fillText(label, x + w / 2, y + h / 2);
  }

  _formatTime(seconds) {
    const total = Math.max(0, Math.floor(Number(seconds) || 0));
    const mins = Math.floor(total / 60);
    const secs = total % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
}
