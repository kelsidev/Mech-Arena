import { CONFIG } from '../config/config.js';
import { MENU_LAYOUT, getVolumeSegmentRect } from '../utils/ui-layout.js';
import { renderArena } from './arena-renderer.js';

/**
 * Отрисовка главного меню и панели «Управление».
 * Вся геометрия кнопок берётся из MENU_LAYOUT (ui-layout.js), чтобы
 * рендер и hit-тест (Game) использовали одни и те же координаты.
 */
export class MenuRenderer {
  constructor(game) {
    this.game = game;
  }

  render(ctx) {
    ctx.save();
    this._renderBackground(ctx);

    if (this.game.menuPanel === 'controls') {
      this._renderControls(ctx);
    } else if (this.game.menuPanel === 'sound') {
      renderSoundSettingsPanel(ctx, this.game);
    } else {
      this._renderMain(ctx);
    }

    ctx.restore();
  }

  // === Фон ===

  _renderBackground(ctx) {
    const W = CONFIG.baseWidth;
    const H = CONFIG.baseHeight;

    // Арена как фон: центрируем камеру по миру.
    const world = this.game.world;
    const camX = Math.floor((world.width - W) / 2);
    const camY = Math.floor((world.height - H) / 2);
    renderArena(ctx, camX, camY, W, H, this.game.currentArenaId);

    // Затемнение сцены, чтобы передний план читался.
    const shade = ctx.createLinearGradient(0, 0, 0, H);
    shade.addColorStop(0, 'rgba(8, 10, 15, 0.84)');
    shade.addColorStop(0.42, 'rgba(10, 13, 19, 0.56)');
    shade.addColorStop(1, 'rgba(7, 9, 13, 0.90)');
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, W, H);

    // Тёплое пятно света в центре.
    const glow = ctx.createRadialGradient(W / 2, 86, 8, W / 2, 86, 195);
    glow.addColorStop(0, 'rgba(232, 180, 74, 0.14)');
    glow.addColorStop(0.55, 'rgba(232, 180, 74, 0.04)');
    glow.addColorStop(1, 'rgba(232, 180, 74, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);

    // Боковая виньетка.
    const vignette = ctx.createLinearGradient(0, 0, W, 0);
    vignette.addColorStop(0, 'rgba(0, 0, 0, 0.48)');
    vignette.addColorStop(0.24, 'rgba(0, 0, 0, 0)');
    vignette.addColorStop(0.76, 'rgba(0, 0, 0, 0)');
    vignette.addColorStop(1, 'rgba(0, 0, 0, 0.48)');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, W, H);

    this._drawEmbers(ctx);
    this._drawMechs(ctx);
    this._drawHazardBand(ctx, 0);
    this._drawHazardBand(ctx, H - 6);
  }

  _drawHazardBand(ctx, y) {
    const W = CONFIG.baseWidth;
    const H = 6;

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, y, W, H);
    ctx.clip();

    ctx.fillStyle = '#14171d';
    ctx.fillRect(0, y, W, H);

    ctx.fillStyle = '#4a3b22';
    for (let x = -H; x < W + H; x += 16) {
      ctx.beginPath();
      ctx.moveTo(x, y + H);
      ctx.lineTo(x + H, y);
      ctx.lineTo(x + H + 5, y);
      ctx.lineTo(x + 5, y + H);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
    ctx.fillRect(0, y === 0 ? H : y - 1, W, 1);
  }

  /** Медленно поднимающиеся искры по бокам — оживляют фон. */
  _drawEmbers(ctx) {
    const t = this.game.menuTime;
    for (let i = 0; i < 16; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const x = 240 + side * (118 + ((i * 37) % 58));
      const speed = 8 + (i % 5) * 3;
      const phase = (t * speed + i * 43) % 190;
      const y = 224 - phase;
      const fade = 1 - phase / 190;

      ctx.fillStyle = `rgba(232, 180, 74, ${(0.08 + 0.22 * fade).toFixed(3)})`;
      const size = i % 4 === 0 ? 2 : 1;
      ctx.fillRect(Math.round(x), Math.round(y), size, size);
    }
  }

  _drawMechs(ctx) {
    const t = this.game.menuTime;
    const bob = Math.round(Math.sin(t * 2.4));
    const leftX = 88;
    const rightX = 392;
    const centerY = 160;

    this._drawPedestal(ctx, leftX, 190);
    this._drawPedestal(ctx, rightX, 190);
    this._drawPlayerMech(ctx, leftX, centerY + bob);
    this._drawEnemyMech(ctx, rightX, centerY - bob, t);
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

    // Угловые маркеры.
    ctx.fillStyle = '#b8862d';
    ctx.fillRect(cx - 40, topY, 5, 2);
    ctx.fillRect(cx + 35, topY, 5, 2);
  }

  _drawPlayerMech(ctx, cx, cy) {
    const p = this.game.player;

    const glow = ctx.createRadialGradient(cx, cy, 6, cx, cy, 58);
    glow.addColorStop(0, 'rgba(232, 180, 74, 0.18)');
    glow.addColorStop(1, 'rgba(232, 180, 74, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(cx - 58, cy - 58, 116, 116);

    ctx.save();
    ctx.globalAlpha = 0.9;
    ctx.translate(cx, cy);
    ctx.scale(4, 4);
    ctx.translate(-Math.round(p.x), -Math.round(p.y));
    p.render(ctx);
    ctx.restore();
  }

  /** Силуэт врага в палитре chaser, развёрнутый к центру экрана. */
  _drawEnemyMech(ctx, cx, cy, time) {
    const glow = ctx.createRadialGradient(cx, cy, 6, cx, cy, 58);
    glow.addColorStop(0, 'rgba(210, 74, 74, 0.20)');
    glow.addColorStop(1, 'rgba(210, 74, 74, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(cx - 58, cy - 58, 116, 116);

    ctx.save();
    ctx.globalAlpha = 0.9;

    const s = 4;
    const half = 6 * s;

    // Тень.
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.fillRect(cx - half + 2 * s, cy - half + 2 * s, 12 * s, 12 * s);

    // Корпус.
    ctx.fillStyle = '#4a2d2d';
    ctx.fillRect(cx - half, cy - half, 12 * s, 12 * s);
    ctx.fillStyle = '#5c3a3a';
    ctx.fillRect(cx - half + s, cy - half + s, 10 * s, 10 * s);

    // Стёсанные бронеплиты — отличают врага от корпуса игрока.
    ctx.fillStyle = '#3a2222';
    ctx.fillRect(cx + 2 * s, cy - 4 * s, s, s);
    ctx.fillRect(cx + 4 * s, cy + 2 * s, 2 * s, s);
    ctx.fillRect(cx - s, cy + 4 * s, s, s);

    // Орудие направлено влево (к центру экрана).
    ctx.fillStyle = '#8c2d2d';
    ctx.fillRect(cx - 9 * s, cy - 2 * s, 4 * s, 4 * s);

    const eyeOn = Math.floor(time * 2) % 2 === 0;
    ctx.fillStyle = eyeOn ? '#ffb0b0' : '#d88a8a';
    ctx.fillRect(cx - 8 * s, cy - s, 2 * s, 2 * s);

    ctx.restore();
  }

  // === Главный экран ===

  _renderMain(ctx) {
    const W = CONFIG.baseWidth;
    const cx = W / 2;
    const g = this.game;

    // Надзаголовок.
    ctx.font = 'bold 7px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const overline = 'ПОДПОЛЬНЫЕ БОИ РОБОТОВ';
    const ow = ctx.measureText(overline).width;
    ctx.fillStyle = '#c99a45';
    ctx.fillText(overline, cx, 20);
    ctx.fillStyle = '#6b5428';
    ctx.fillRect(Math.round(cx - ow / 2 - 26), 20, 18, 1);
    ctx.fillRect(Math.round(cx + ow / 2 + 8), 20, 18, 1);

    // Заголовок: тень + два цветовых акцента.
    ctx.font = 'bold 40px monospace';
    const word1 = 'SCRAP';
    const word2 = 'ARENA';
    const space = ' ';
    const w1 = ctx.measureText(word1).width;
    const wSpace = ctx.measureText(space).width;
    const w2 = ctx.measureText(word2).width;
    const startX = Math.round(cx - (w1 + wSpace + w2) / 2);
    const titleY = MENU_LAYOUT.titleY;

    ctx.textAlign = 'left';
    ctx.fillStyle = '#06080c';
    ctx.fillText(word1, startX + 3, titleY + 3);
    ctx.fillText(word2, startX + w1 + wSpace + 3, titleY + 3);

    ctx.fillStyle = '#d7dde8';
    ctx.fillText(word1, startX, titleY);
    ctx.fillStyle = '#e8b44a';
    ctx.fillText(word2, startX + w1 + wSpace, titleY);

    // Разделитель.
    ctx.fillStyle = '#3c4452';
    ctx.fillRect(cx - 92, 78, 184, 1);
    ctx.fillStyle = '#e8b44a';
    ctx.fillRect(cx - 2, 76, 4, 4);
    ctx.fillStyle = '#14171d';
    ctx.fillRect(cx - 1, 77, 2, 2);

    // Слоган.
    ctx.textAlign = 'center';
    ctx.font = '8px monospace';
    ctx.fillStyle = '#cfd3dc';
    ctx.fillText('СОБЕРИ РОБОТА. ВЫЖИВИ НА АРЕНЕ.', cx, 90);

    // Кнопки.
    this._drawPrimaryButton(
      ctx, MENU_LAYOUT.playButton, 'ИГРАТЬ',
      g.menuFocus === 0, g.menuTime
    );
    this._drawSecondaryButton(
      ctx, MENU_LAYOUT.controlsButton, 'УПРАВЛЕНИЕ',
      g.menuFocus === 1, g.menuTime
    );
    this._drawSecondaryButton(
      ctx, MENU_LAYOUT.soundButton, 'ЗВУК',
      g.menuFocus === 2, g.menuTime
    );

    // Подсказка внизу.
    ctx.font = '7px monospace';
    ctx.fillStyle = '#7d8494';
    ctx.fillText('ENTER / SPACE — выбрать · ↑ ↓ — навигация', cx, 249);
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

    // Левый верх.
    ctx.fillRect(x, y, len, th);
    ctx.fillRect(x, y, th, len);
    // Правый верх.
    ctx.fillRect(x + w - len, y, len, th);
    ctx.fillRect(x + w - th, y, th, len);
    // Левый низ.
    ctx.fillRect(x, y + h - th, len, th);
    ctx.fillRect(x, y + h - len, th, len);
    // Правый низ.
    ctx.fillRect(x + w - len, y + h - th, len, th);
    ctx.fillRect(x + w - th, y + h - len, th, len);
  }

  _drawPrimaryButton(ctx, r, label, focused, time) {
    const { x, y, w, h } = r;

    // Тень.
    ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
    ctx.fillRect(x + 2, y + 2, w, h);

    // Основа с фаской.
    ctx.fillStyle = '#e8b44a';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#f6d27a';
    ctx.fillRect(x, y, w, 2);
    ctx.fillRect(x, y, 2, h);
    ctx.fillStyle = '#a5782d';
    ctx.fillRect(x, y + h - 2, w, 2);
    ctx.fillRect(x + w - 2, y, 2, h);

    // Тёмный контур.
    ctx.strokeStyle = '#2a1c0c';
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);

    // Текст.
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

    // Тень.
    ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
    ctx.fillRect(x + 2, y + 2, w, h);

    // Основа.
    ctx.fillStyle = focused ? '#1d2432' : '#151a23';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = focused ? '#2f3a4d' : '#232b39';
    ctx.fillRect(x, y, w, 1);

    // Рамка.
    ctx.strokeStyle = focused ? '#e8b44a' : '#4d5565';
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);

    // Текст.
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 9px monospace';
    ctx.fillStyle = focused ? '#fff6d0' : '#cfd3dc';
    ctx.fillText(label, x + w / 2, y + h / 2);

    if (focused) {
      this._drawFocusCorners(ctx, r, 'rgba(232, 180, 74, ALPHA)', time);
    }
  }

  // === Панель «Управление» ===

  _renderControls(ctx) {
    const W = CONFIG.baseWidth;
    const H = CONFIG.baseHeight;
    const cx = W / 2;
    const p = MENU_LAYOUT.controlsPanel;

    ctx.fillStyle = 'rgba(4, 6, 10, 0.80)';
    ctx.fillRect(0, 0, W, H);

    // Панель с тенью.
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

    // Заголовок.
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 14px monospace';
    ctx.fillStyle = '#e8b44a';
    ctx.fillText('УПРАВЛЕНИЕ', cx, p.y + 20);

    ctx.fillStyle = '#2f3746';
    ctx.fillRect(p.x + 16, p.y + 33, p.w - 32, 1);

    // Строки «действие — клавиши».
    const rows = [
      ['Движение',       'WASD / стрелки / левый джойстик'],
      ['Прицел',         'мышь / правый джойстик'],
      ['Огонь',          'ЛКМ / Space / правый джойстик'],
      ['Смена оружия',   `1–${this.game.weaponOrder.length} / Q / Tab`],
      ['Перезарядка',    'R / E'],
      ['Мина',           'F'],
      ['Пауза',          'ESC / кнопка в HUD'],
    ];

    ctx.font = '8px monospace';
    let ry = p.y + 47;
    for (const [action, keys] of rows) {
      ctx.textAlign = 'left';
      ctx.fillStyle = '#8a90a0';
      ctx.fillText(action, p.x + 16, ry);

      ctx.textAlign = 'right';
      ctx.fillStyle = '#e6e9f0';
      ctx.fillText(keys, p.x + p.w - 16, ry);

      ry += 15;
    }

    // Подсказка для мобильных устройств.
    ctx.textAlign = 'center';
    ctx.font = '7px monospace';
    ctx.fillStyle = '#8a90a0';
    ctx.fillText('На телефоне: левый джойстик — движение,', cx, p.y + 150);
    ctx.fillText('правый — прицел и огонь.', cx, p.y + 161);

    // Кнопки возврата: в обучении слева отдельная кнопка, справа — «Назад».
    this._drawSecondaryButton(
      ctx, MENU_LAYOUT.controlsTutorialButton, 'ОБУЧЕНИЕ',
      false, this.game.menuTime
    );
    this._drawSecondaryButton(
      ctx, MENU_LAYOUT.controlsBackButton, 'НАЗАД',
      true, this.game.menuTime
    );

    ctx.font = '7px monospace';
    ctx.fillStyle = '#7d8494';
    ctx.fillText('ESC / ENTER — назад', cx, 244);
  }
}

/**
 * Общая панель настроек звука. Используется и в главном меню,
 * и в экране паузы — рисует затемнение и панель поверх текущей сцены.
 */
export function renderSoundSettingsPanel(ctx, game) {
  const W = CONFIG.baseWidth;
  const H = CONFIG.baseHeight;
  const cx = W / 2;
  const p = MENU_LAYOUT.soundPanel;
  const sound = game.sound;

  ctx.save();

  ctx.fillStyle = 'rgba(4, 6, 10, 0.80)';
  ctx.fillRect(0, 0, W, H);

  // Панель с тенью.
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

  // Заголовок.
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 14px monospace';
  ctx.fillStyle = '#e8b44a';
  ctx.fillText('НАСТРОЙКИ ЗВУКА', cx, p.y + 20);

  ctx.fillStyle = '#2f3746';
  ctx.fillRect(p.x + 16, p.y + 33, p.w - 32, 1);

  // Подпись громкости и текущее значение.
  const volumePercent = Math.round(sound.volume * 100);
  const muted = sound.muted;

  ctx.font = '8px monospace';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#8a90a0';
  ctx.fillText('ГРОМКОСТЬ', p.x + 32, p.y + 60);

  ctx.textAlign = 'right';
  ctx.fillStyle = muted ? '#e06c6c' : '#e8b44a';
  ctx.fillText(
    muted ? `ВЫКЛ · ${volumePercent}%` : `${volumePercent}%`,
    p.x + p.w - 32,
    p.y + 60
  );

  // Сегментированная шкала громкости.
  const bar = MENU_LAYOUT.volumeBar;
  for (let i = 0; i < bar.segments; i++) {
    const r = getVolumeSegmentRect(i);

    ctx.fillStyle = '#0d1118';
    ctx.fillRect(r.x, r.y, r.w, r.h);

    ctx.strokeStyle = '#343d4d';
    ctx.lineWidth = 1;
    ctx.strokeRect(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1);

    if (!muted) {
      const segStart = i / bar.segments;
      const segEnd = (i + 1) / bar.segments;
      const fill = Math.max(0, Math.min(1, (sound.volume - segStart) / (segEnd - segStart)));
      if (fill > 0) {
        const innerW = Math.max(0, (r.w - 4) * fill);
        ctx.fillStyle = '#e8b44a';
        ctx.fillRect(r.x + 2, r.y + 2, innerW, r.h - 4);
        ctx.fillStyle = '#f6d27a';
        ctx.fillRect(r.x + 2, r.y + 2, innerW, 1);
      }
    }
  }

  _drawSoundPanelButton(ctx, MENU_LAYOUT.volumeDownButton, '-10%');
  _drawSoundPanelButton(ctx, MENU_LAYOUT.volumeUpButton, '+10%');
  _drawSoundPanelButton(
    ctx,
    MENU_LAYOUT.muteButton,
    muted ? 'ЗВУК: ВЫКЛЮЧЕН' : 'ЗВУК: ВКЛЮЧЁН',
    muted
  );
  _drawSoundPanelButton(ctx, MENU_LAYOUT.backButton, 'НАЗАД', false, true);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '7px monospace';
  ctx.fillStyle = '#7d8494';
  ctx.fillText('← → — громкость · M — звук вкл/выкл', cx, p.y + 180);

  ctx.restore();
}

function _drawSoundPanelButton(ctx, r, label, mutedState = false, highlighted = false) {
  const { x, y, w, h } = r;

  ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
  ctx.fillRect(x + 2, y + 2, w, h);

  ctx.fillStyle = highlighted ? '#1d2432' : '#151a23';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = highlighted ? '#2f3a4d' : '#232b39';
  ctx.fillRect(x, y, w, 1);

  ctx.strokeStyle = highlighted ? '#e8b44a' : (mutedState ? '#8a4a3a' : '#4d5565');
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 8px monospace';
  ctx.fillStyle = highlighted ? '#fff6d0' : (mutedState ? '#e08a6c' : '#cfd3dc');
  ctx.fillText(label, x + w / 2, y + h / 2);
}
