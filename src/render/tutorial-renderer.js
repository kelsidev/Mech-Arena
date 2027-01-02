import { CONFIG } from '../config/config.js';
import { TUTORIAL_LAYOUT } from '../utils/ui-layout.js';

/**
 * Отрисовка обучающего экрана первого запуска.
 * Экран показывается один раз (флаг tutorialCompleted в SaveSystem)
 * и доступен повторно из панели «Управление».
 * Геометрия кнопок берётся из TUTORIAL_LAYOUT (ui-layout.js), чтобы
 * рендер и hit-тест (Game) использовали одни и те же координаты.
 */
const PAGES = [
  {
    title: 'ДОБРО ПОЖАЛОВАТЬ НА АРЕНУ',
    render: (r, ctx) => r._renderGoals(ctx),
  },
  {
    title: 'УПРАВЛЕНИЕ РОБОТОМ',
    render: (r, ctx) => r._renderControls(ctx),
  },
  {
    title: 'СБОРКА И ПРОГРЕСС',
    render: (r, ctx) => r._renderProgress(ctx),
  },
];

export const TUTORIAL_PAGE_COUNT = PAGES.length;

export class TutorialRenderer {
  constructor(game) {
    this.game = game;
  }

  render(ctx) {
    ctx.save();

    ctx.fillStyle = 'rgba(4, 6, 10, 0.72)';
    ctx.fillRect(0, 0, CONFIG.baseWidth, CONFIG.baseHeight);

    this._renderPanel(ctx);

    const page = Math.max(0, Math.min(PAGES.length - 1, this.game.tutorialPage));
    this._renderHeader(ctx, page);
    PAGES[page].render(this, ctx);
    this._renderNavigation(ctx, page);

    ctx.restore();
  }

  // === Каркас панели ===

  _renderPanel(ctx) {
    const p = TUTORIAL_LAYOUT.panel;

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

  _renderHeader(ctx, page) {
    const p = TUTORIAL_LAYOUT.panel;
    const cx = CONFIG.baseWidth / 2;

    ctx.textBaseline = 'middle';

    ctx.textAlign = 'left';
    ctx.font = 'bold 7px monospace';
    ctx.fillStyle = '#c99a45';
    ctx.fillText(`ОБУЧЕНИЕ · ШАГ ${page + 1} ИЗ ${PAGES.length}`, p.x + 16, p.y + 15);

    ctx.textAlign = 'center';
    ctx.font = 'bold 16px monospace';
    ctx.fillStyle = '#06080c';
    ctx.fillText(PAGES[page].title, cx + 2, p.y + 42 + 2);
    ctx.fillStyle = '#e8b44a';
    ctx.fillText(PAGES[page].title, cx, p.y + 42);

    ctx.fillStyle = '#2f3746';
    ctx.fillRect(p.x + 16, p.y + 57, p.w - 32, 1);
  }

  // === Страница 1: цель и основной цикл ===

  _renderGoals(ctx) {
    const cards = [
      {
        title: '01 · ВОЛНЫ',
        text: 'Отбивай волны врагов и следи за здоровьем и щитом.',
      },
      {
        title: '02 · УЛУЧШЕНИЯ',
        text: 'Между волнами выбирай модуль. Он действует до конца забега.',
      },
      {
        title: '03 · БОСС',
        text: 'Победи финального босса. Металлолом останется навсегда.',
      },
    ];

    const cardW = 120;
    const gap = 12;
    const startX = 48;
    const y = 80;
    const h = 72;

    for (let i = 0; i < cards.length; i++) {
      this._drawCard(ctx, {
        x: startX + i * (cardW + gap),
        y,
        w: cardW,
        h,
      }, cards[i].title, cards[i].text);
    }

    const tips = [
      'Цель: пройти все волны, победить босса и вернуться в гараж.',
      'С врагов падают детали — подбирай их и собирай сильную сборку.',
    ];

    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.font = '7px monospace';
    ctx.fillStyle = '#cfd3dc';

    for (let i = 0; i < tips.length; i++) {
      const ty = 168 + i * 13;
      ctx.fillStyle = '#e8b44a';
      ctx.fillRect(50, ty - 2, 4, 4);
      ctx.fillStyle = '#cfd3dc';
      ctx.fillText(tips[i], 59, ty);
    }
  }

  // === Страница 2: управление ===

  _renderControls(ctx) {
    const weaponCount = this.game.weaponOrder.length;

    const left = {
      title: 'КЛАВИАТУРА И МЫШЬ',
      rows: [
        ['Движение', 'WASD / стрелки'],
        ['Прицел', 'мышь'],
        ['Огонь', 'ЛКМ / Space'],
        ['Перезарядка', 'R / E'],
        ['Оружие', `1–${weaponCount} / Q / Tab`],
        ['Мина', 'F'],
        ['Пауза', 'ESC'],
      ],
    };

    const right = {
      title: 'ТЕЛЕФОН',
      rows: [
        ['Движение', 'левый джойстик'],
        ['Прицел и огонь', 'правый джойстик'],
        ['Оружие', 'слоты в HUD'],
        ['Перезарядка', 'автоматически'],
        ['Мина', 'панель внизу'],
        ['Пауза', 'кнопка в HUD'],
      ],
    };

    this._drawControlsBox(ctx, { x: 48, y: 76, w: 184, h: 118 }, left);
    this._drawControlsBox(ctx, { x: 248, y: 76, w: 184, h: 118 }, right);
  }

  _drawControlsBox(ctx, r, { title, rows }) {
    ctx.fillStyle = '#0f141d';
    ctx.fillRect(r.x, r.y, r.w, r.h);
    ctx.strokeStyle = '#2f3746';
    ctx.lineWidth = 1;
    ctx.strokeRect(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1);
    ctx.fillStyle = '#e8b44a';
    ctx.fillRect(r.x, r.y, r.w, 2);

    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.font = 'bold 8px monospace';
    ctx.fillStyle = '#e8b44a';
    ctx.fillText(title, r.x + 10, r.y + 14);

    ctx.fillStyle = '#2f3746';
    ctx.fillRect(r.x + 10, r.y + 22, r.w - 20, 1);

    ctx.font = '7px monospace';
    let ry = r.y + 35;
    for (const [action, keys] of rows) {
      ctx.textAlign = 'left';
      ctx.fillStyle = '#8a90a0';
      ctx.fillText(action, r.x + 10, ry);

      ctx.textAlign = 'right';
      ctx.fillStyle = '#e6e9f0';
      ctx.fillText(keys, r.x + r.w - 10, ry);

      ry += 13;
    }
  }

  // === Страница 3: гараж, прогресс, советы ===

  _renderProgress(ctx) {
    const cards = [
      {
        title: 'ГАРАЖ',
        text: 'Перед забегом выбирай корпус, оружие и модули. Новое открывай в магазине.',
      },
      {
        title: 'МЕТАЛЛОЛОМ',
        text: 'Остаётся после забега. Трать его на разблокировки в магазине.',
      },
      {
        title: 'В ЗАБЕГЕ',
        text: 'С врагов падают детали. Между волнами выбирай улучшение.',
      },
      {
        title: 'СИНЕРГИИ',
        text: 'Модули усиливают друг друга — экспериментируй со сборкой.',
      },
    ];

    const cardW = 184;
    const cardH = 54;
    const colGap = 16;
    const rowGap = 6;
    const startX = 48;
    const startY = 76;

    for (let i = 0; i < cards.length; i++) {
      const col = i % 2;
      const row = Math.floor(i / 2);
      this._drawCard(ctx, {
        x: startX + col * (cardW + colGap),
        y: startY + row * (cardH + rowGap),
        w: cardW,
        h: cardH,
      }, cards[i].title, cards[i].text);
    }
  }

  // === Навигация ===

  _renderNavigation(ctx, page) {
    const l = TUTORIAL_LAYOUT;
    const g = this.game;
    const cx = CONFIG.baseWidth / 2;
    const lastPage = page === PAGES.length - 1;

    this._drawSmallButton(ctx, l.skipButton, 'ПРОПУСТИТЬ');

    const nextLabel = lastPage
      ? (g.tutorialReturn === 'controls' ? 'ГОТОВО' : 'В МЕНЮ')
      : 'ДАЛЕЕ';

    this._drawSecondaryButton(ctx, l.backButton, 'НАЗАД', page === 0);
    this._drawPrimaryButton(ctx, l.nextButton, nextLabel, g.tutorialTime);

    // Индикатор страниц.
    const dotSize = 5;
    const dotGap = 7;
    const totalW = PAGES.length * dotSize + (PAGES.length - 1) * dotGap;
    const startX = Math.round(cx - totalW / 2);
    const dotY = Math.round(l.nextButton.y + l.nextButton.h / 2 - dotSize / 2);

    for (let i = 0; i < PAGES.length; i++) {
      ctx.fillStyle = i === page ? '#e8b44a' : '#2f3746';
      ctx.fillRect(startX + i * (dotSize + dotGap), dotY, dotSize, dotSize);
    }

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '7px monospace';
    ctx.fillStyle = '#7d8494';
    ctx.fillText(
      '← → — листать · ENTER / SPACE — далее · ESC — пропустить',
      cx,
      l.panel.y + l.panel.h - 13
    );

    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
  }

  // === Общие элементы ===

  _drawCard(ctx, r, title, text) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.fillRect(r.x + 2, r.y + 2, r.w, r.h);

    ctx.fillStyle = '#0f141d';
    ctx.fillRect(r.x, r.y, r.w, r.h);

    ctx.strokeStyle = '#2f3746';
    ctx.lineWidth = 1;
    ctx.strokeRect(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1);

    ctx.fillStyle = '#e8b44a';
    ctx.fillRect(r.x, r.y, r.w, 2);

    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 8px monospace';
    ctx.fillStyle = '#e8b44a';
    ctx.fillText(title, r.x + 8, r.y + 14);

    ctx.font = '7px monospace';
    ctx.fillStyle = '#cfd3dc';
    const lines = this._wrapText(ctx, text, r.w - 16);
    for (let i = 0; i < lines.length; i++) {
      ctx.fillText(lines[i], r.x + 8, r.y + 30 + i * 10);
    }
  }

  _wrapText(ctx, text, maxWidth) {
    const words = text.split(' ');
    const lines = [];
    let line = '';

    for (const word of words) {
      const candidate = line ? `${line} ${word}` : word;
      if (line && ctx.measureText(candidate).width > maxWidth) {
        lines.push(line);
        line = word;
      } else {
        line = candidate;
      }
    }
    if (line) lines.push(line);
    return lines;
  }

  _drawSmallButton(ctx, r, label) {
    const { x, y, w, h } = r;

    ctx.fillStyle = '#151a23';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#232b39';
    ctx.fillRect(x, y, w, 1);

    ctx.strokeStyle = '#4d5565';
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 7px monospace';
    ctx.fillStyle = '#cfd3dc';
    ctx.fillText(label, x + w / 2, y + h / 2);
  }

  _drawPrimaryButton(ctx, r, label, time) {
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

    this._drawFocusCorners(ctx, r, 'rgba(255, 246, 208, ALPHA)', time);
  }

  _drawSecondaryButton(ctx, r, label, disabled) {
    const { x, y, w, h } = r;

    ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
    ctx.fillRect(x + 2, y + 2, w, h);

    ctx.fillStyle = disabled ? '#11151c' : '#151a23';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = disabled ? '#181d27' : '#232b39';
    ctx.fillRect(x, y, w, 1);

    ctx.strokeStyle = disabled ? '#2b323f' : '#4d5565';
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 9px monospace';
    ctx.fillStyle = disabled ? '#4d5565' : '#cfd3dc';
    ctx.fillText(label, x + w / 2, y + h / 2);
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
}
