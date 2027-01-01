import { CONFIG } from '../config/config.js';
import { DEFAULT_ARENA_ID, getArenaDefinition } from '../config/arenas.js';

export function renderArena(ctx, camX, camY, viewW, viewH, arenaId = DEFAULT_ARENA_ID) {
  const arena = getArenaDefinition(arenaId);
  const theme = arena.theme;

  if (theme.pattern === 'factory') {
    renderFactoryArena(ctx, camX, camY, viewW, viewH, arena);
    return;
  }

  if (theme.pattern === 'underground') {
    renderUndergroundArena(ctx, camX, camY, viewW, viewH, arena);
    return;
  }

  renderScrapyardArena(ctx, camX, camY, viewW, viewH, arena);
}

function getVisibleTileBounds(camX, camY, viewW, viewH) {
  const ts = CONFIG.tileSize;
  const cols = CONFIG.arenaCols;
  const rows = CONFIG.arenaRows;

  return {
    ts,
    cols,
    rows,
    startCol: Math.max(0, Math.floor(camX / ts)),
    endCol:   Math.min(cols, Math.ceil((camX + viewW) / ts)),
    startRow: Math.max(0, Math.floor(camY / ts)),
    endRow:   Math.min(rows, Math.ceil((camY + viewH) / ts)),
  };
}

// === Свалка (стартовая арена) ===

function renderScrapyardArena(ctx, camX, camY, viewW, viewH, arena) {
  const theme = arena.theme;
  const { ts, cols, rows, startCol, endCol, startRow, endRow } =
    getVisibleTileBounds(camX, camY, viewW, viewH);

  for (let row = startRow; row < endRow; row++) {
    for (let col = startCol; col < endCol; col++) {
      const isWall = row === 0 || row === rows - 1 || col === 0 || col === cols - 1;
      const even = ((row + col) & 1) === 0;
      const x = col * ts;
      const y = row * ts;

      let color;
      if (isWall) {
        color = even ? theme.wallLight : theme.wallDark;
      } else {
        color = even ? theme.floorLight : theme.floorDark;
      }
      ctx.fillStyle = color;
      ctx.fillRect(x, y, ts, ts);

      if (isWall) {
        // Гофрированные металлические листы стен: вертикальные швы и заклёпки.
        if (col % 2 === 0) {
          ctx.fillStyle = theme.wallSeam;
          ctx.fillRect(x, y, 1, ts);
        }
        if ((col + row) % 3 === 0) {
          ctx.fillStyle = theme.detail;
          ctx.fillRect(x + 4, y + 5, 2, 2);
        }
        continue;
      }

      // Мелкий мусор и потёртости на полу.
      if ((col * 7 + row * 11) % 13 === 0) {
        ctx.fillStyle = theme.detail;
        ctx.fillRect(x + ts / 2 - 1, y + ts / 2 - 1, 2, 2);
      }

      // Ржавые заплаты из листового металла.
      if ((col * 13 + row * 17) % 127 === 0) {
        ctx.fillStyle = theme.scrapDark;
        ctx.fillRect(x + 2, y + 3, 11, 8);
        ctx.fillStyle = theme.scrapLight;
        ctx.fillRect(x + 3, y + 4, 9, 6);
        ctx.fillStyle = theme.scrapRust;
        ctx.fillRect(x + 4, y + 5, 3, 1);
        ctx.fillRect(x + 6, y + 8, 5, 1);
        ctx.fillStyle = theme.detail;
        ctx.fillRect(x + 4, y + 8, 1, 1);
        ctx.fillRect(x + 10, y + 5, 1, 1);
      }

      // Масляные пятна.
      if ((col * 17 + row * 7) % 113 === 0) {
        ctx.fillStyle = theme.oil;
        ctx.fillRect(x + 4, y + 6, 8, 5);
        ctx.fillRect(x + 6, y + 4, 5, 8);
        ctx.fillRect(x + 3, y + 7, 10, 2);
        ctx.fillStyle = theme.oilSheen;
        ctx.fillRect(x + 6, y + 5, 3, 1);
      }

      // Следы протекторов.
      if ((col * 5 + row * 19) % 173 === 0) {
        ctx.fillStyle = theme.tireMark;
        ctx.fillRect(x + 2, y + 10, 4, 2);
        ctx.fillRect(x + 5, y + 8, 4, 2);
        ctx.fillRect(x + 8, y + 6, 4, 2);
        ctx.fillRect(x + 3, y + 13, 4, 2);
        ctx.fillRect(x + 6, y + 11, 4, 2);
        ctx.fillRect(x + 9, y + 9, 4, 2);
      }
    }
  }

  drawScrapyardDecorations(ctx, ts, cols, rows, theme);

  ctx.fillStyle = theme.innerShadow;
  ctx.fillRect(ts, ts, 2, (rows - 2) * ts);
  ctx.fillRect(ts, ts, (cols - 2) * ts, 2);

  ctx.strokeStyle = theme.border;
  ctx.lineWidth = 1;
  ctx.strokeRect(0.5, 0.5, cols * ts - 1, rows * ts - 1);
}

function drawScrapyardDecorations(ctx, ts, cols, rows, theme) {
  const step = 5;
  const floorRight = (cols - 1) * ts;
  const floorBottom = (rows - 1) * ts;

  // Низкие кучки металлолома вдоль внутреннего края стен.
  for (let col = 2; col < cols - 2; col += step) {
    const h = (col * 37) % 7;
    if (h < 2) drawScrapyardScrapHeap(ctx, col * ts + 2, ts + 1, theme, h);
    if (h > 3) drawScrapyardScrapHeap(ctx, col * ts + 2, floorBottom - 10, theme, h - 4);
  }
  for (let row = 3; row < rows - 3; row += step) {
    const h = (row * 29) % 7;
    if (h < 2) drawScrapyardScrapHeap(ctx, ts + 1, row * ts + 2, theme, h);
    if (h > 3) drawScrapyardScrapHeap(ctx, floorRight - 17, row * ts + 2, theme, h - 4);
  }

  // Выцветшая разметка зоны боя по углам.
  const left = ts + 10;
  const top = ts + 10;
  const right = floorRight - 10;
  const bottom = floorBottom - 10;
  const len = 14;

  ctx.save();
  ctx.globalAlpha = 0.55;
  ctx.fillStyle = theme.paint;
  ctx.fillRect(left, top, len, 2);
  ctx.fillRect(left, top, 2, len);
  ctx.fillRect(right - len, top, len, 2);
  ctx.fillRect(right - 2, top, 2, len);
  ctx.fillRect(left, bottom - 2, len, 2);
  ctx.fillRect(left, bottom - len, 2, len);
  ctx.fillRect(right - len, bottom - 2, len, 2);
  ctx.fillRect(right - 2, bottom - len, 2, len);
  ctx.restore();
}

function drawScrapyardScrapHeap(ctx, x, y, theme, variant) {
  ctx.fillStyle = theme.scrapShadow;
  ctx.fillRect(x, y + 5, 16, 4);
  ctx.fillStyle = variant === 0 ? theme.scrapDark : theme.scrapRust;
  ctx.fillRect(x + 1, y + 3, 9, 4);
  ctx.fillRect(x + 6, y + 1, 7, 4);
  ctx.fillStyle = theme.scrapLight;
  ctx.fillRect(x + 2, y + 3, 5, 1);
  ctx.fillRect(x + 8, y + 1, 4, 1);
  ctx.fillRect(x + 12, y + 4, 3, 2);
  ctx.fillStyle = theme.scrapRust;
  ctx.fillRect(x + 4, y + 6, 3, 1);
  ctx.fillRect(x + 9, y + 5, 4, 1);
}

// === Завод (вторая арена) ===

function renderFactoryArena(ctx, camX, camY, viewW, viewH, arena) {
  const theme = arena.theme;
  const { ts, cols, rows, startCol, endCol, startRow, endRow } =
    getVisibleTileBounds(camX, camY, viewW, viewH);

  for (let row = startRow; row < endRow; row++) {
    for (let col = startCol; col < endCol; col++) {
      const isWall = row === 0 || row === rows - 1 || col === 0 || col === cols - 1;
      const even = ((row + col) & 1) === 0;
      const x = col * ts;
      const y = row * ts;

      let color;
      if (isWall) {
        color = even ? theme.wallLight : theme.wallDark;
      } else {
        color = even ? theme.floorLight : theme.floorDark;
      }
      ctx.fillStyle = color;
      ctx.fillRect(x, y, ts, ts);

      if (isWall) {
        // Заводские стены: редкие заклёпки и тёмные швы.
        if ((col + row) % 4 === 0) {
          ctx.fillStyle = theme.detail;
          ctx.fillRect(x + ts / 2 - 1, y + ts / 2 - 1, 2, 2);
        }
        continue;
      }

      // Пол разбит на металлические панели 4×4 тайла.
      if (col % 4 === 0) {
        ctx.fillStyle = theme.panelLine;
        ctx.fillRect(x, y, 1, ts);
      }
      if (row % 4 === 0) {
        ctx.fillStyle = theme.panelLine;
        ctx.fillRect(x, y, ts, 1);
      }

      // Болты на стыках панелей.
      if (col % 4 === 0 && row % 4 === 0) {
        ctx.fillStyle = theme.grateRim;
        ctx.fillRect(x + 2, y + 2, 2, 2);
      }

      // Редкие тёмные технические люки/решётки.
      if (!isWall && ((col * 5 + row * 3) % 29 === 0)) {
        ctx.fillStyle = theme.grate;
        ctx.fillRect(x + 3, y + 5, 10, 6);
        ctx.fillStyle = theme.grateBar;
        for (let bx = x + 4; bx < x + 12; bx += 3) {
          ctx.fillRect(bx, y + 6, 1, 4);
        }
      }
    }
  }

  // Разметка погрузочной зоны на полу цеха.
  drawFactoryFloorMarkings(ctx, ts, cols, rows, theme);

  // Предупреждающая разметка вдоль внутреннего края стен.
  drawFactoryHazardStrip(ctx, ts, cols, rows, theme);

  // Вентиляционные решётки на местах периодических выбросов пара.
  for (const hazard of arena.hazards ?? []) {
    drawFactoryVent(ctx, hazard, theme);
  }

  ctx.fillStyle = theme.innerShadow;
  ctx.fillRect(ts, ts + 2, 2, (rows - 2) * ts - 4);
  ctx.fillRect(ts + 2, ts, (cols - 2) * ts - 4, 2);
  ctx.fillRect(ts + 2, rows * ts - ts - 2, (cols - 2) * ts - 4, 2);
  ctx.fillRect(cols * ts - ts - 2, ts + 2, 2, (rows - 2) * ts - 4);

  ctx.strokeStyle = theme.border;
  ctx.lineWidth = 1;
  ctx.strokeRect(0.5, 0.5, cols * ts - 1, rows * ts - 1);
}

function drawFactoryFloorMarkings(ctx, ts, cols, rows, theme) {
  const left = ts * 3;
  const top = ts * 3;
  const right = (cols - 3) * ts;
  const bottom = (rows - 3) * ts;
  const dash = 10;
  const gap = 8;

  ctx.fillStyle = theme.floorMark;
  for (let x = left; x < right; x += dash + gap) {
    const w = Math.min(dash, right - x);
    ctx.fillRect(x, top, w, 2);
    ctx.fillRect(x, bottom - 2, w, 2);
  }
  for (let y = top; y < bottom; y += dash + gap) {
    const h = Math.min(dash, bottom - y);
    ctx.fillRect(left, y, 2, h);
    ctx.fillRect(right - 2, y, 2, h);
  }
}

function drawFactoryHazardStrip(ctx, ts, cols, rows, theme) {
  const step = 16;
  const strip = 2;

  // Верх / низ.
  for (let i = 0, x = ts; x < cols * ts - ts; x += step, i++) {
    ctx.fillStyle = i % 2 === 0 ? theme.wallStripeA : theme.wallStripeB;
    ctx.fillRect(x, ts, Math.min(step, cols * ts - ts - x), strip);
    ctx.fillStyle = (i + 1) % 2 === 0 ? theme.wallStripeA : theme.wallStripeB;
    ctx.fillRect(x, rows * ts - ts - strip, Math.min(step, cols * ts - ts - x), strip);
  }

  // Лево / право.
  for (let i = 0, y = ts + strip; y < rows * ts - ts - strip; y += step, i++) {
    ctx.fillStyle = i % 2 === 0 ? theme.wallStripeA : theme.wallStripeB;
    ctx.fillRect(ts, y, strip, Math.min(step, rows * ts - ts - strip - y));
    ctx.fillStyle = (i + 1) % 2 === 0 ? theme.wallStripeA : theme.wallStripeB;
    ctx.fillRect(cols * ts - ts - strip, y, strip, Math.min(step, rows * ts - ts - strip - y));
  }
}

function drawFactoryVent(ctx, hazard, theme) {
  const x = Math.round(hazard.x);
  const y = Math.round(hazard.y);
  const half = Math.max(10, Math.round(hazard.radius * 0.78));

  // Утопленная площадка.
  ctx.fillStyle = theme.grate;
  ctx.fillRect(x - half - 2, y - half - 2, (half + 2) * 2, (half + 2) * 2);
  ctx.fillStyle = theme.gratePlate;
  ctx.fillRect(x - half, y - half, half * 2, half * 2);
  ctx.fillStyle = theme.grateRim;
  ctx.fillRect(x - half, y - half, half * 2, 2);
  ctx.fillRect(x - half, y - half, 2, half * 2);

  // Горизонтальные ламели решётки.
  ctx.fillStyle = theme.grateBar;
  for (let by = y - half + 5; by < y + half - 2; by += 4) {
    ctx.fillRect(x - half + 4, by, half * 2 - 8, 2);
  }

  // Угловые маркеры опасности.
  ctx.fillStyle = theme.ventAccent;
  ctx.fillRect(x - half, y - half, 4, 2);
  ctx.fillRect(x - half, y - half, 2, 4);
  ctx.fillRect(x + half - 4, y - half, 4, 2);
  ctx.fillRect(x + half - 2, y - half, 2, 4);
  ctx.fillRect(x - half, y + half - 2, 4, 2);
  ctx.fillRect(x - half, y + half - 4, 2, 4);
  ctx.fillRect(x + half - 4, y + half - 2, 4, 2);
  ctx.fillRect(x + half - 2, y + half - 4, 2, 4);
}

// === Подземелье (третья арена) ===

function renderUndergroundArena(ctx, camX, camY, viewW, viewH, arena) {
  const theme = arena.theme;
  const { ts, cols, rows, startCol, endCol, startRow, endRow } =
    getVisibleTileBounds(camX, camY, viewW, viewH);

  for (let row = startRow; row < endRow; row++) {
    for (let col = startCol; col < endCol; col++) {
      const isWall = row === 0 || row === rows - 1 || col === 0 || col === cols - 1;
      const even = ((row + col) & 1) === 0;
      const x = col * ts;
      const y = row * ts;

      ctx.fillStyle = isWall
        ? (even ? theme.wallLight : theme.wallDark)
        : (even ? theme.floorLight : theme.floorDark);
      ctx.fillRect(x, y, ts, ts);

      if (isWall) {
        // Кирпичная кладка стен: горизонтальные швы и смещённые вертикальные стыки.
        const rowParity = (row + col) & 1;
        ctx.fillStyle = theme.detail;
        ctx.fillRect(x, y + (rowParity ? 7 : 11), ts, 1);
        ctx.fillRect(x + (rowParity ? 4 : 11), y, 1, ts);
        if ((col + row) % 5 === 0) {
          ctx.fillStyle = theme.crackLight;
          ctx.fillRect(x + 2, y + 2, 2, 1);
        }
        continue;
      }

      // Каменные плиты пола 6×6 тайлов.
      if ((col - 1) % 6 === 0) {
        ctx.fillStyle = theme.panelLine;
        ctx.fillRect(x, y, 1, ts);
      }
      if ((row - 1) % 6 === 0) {
        ctx.fillStyle = theme.panelLine;
        ctx.fillRect(x, y, ts, 1);
      }

      // Трещины на полу.
      if ((col * 7 + row * 13) % 11 === 0) {
        ctx.fillStyle = theme.crack;
        ctx.fillRect(x + 3, y + 4, 5, 1);
        ctx.fillRect(x + 7, y + 5, 1, 4);
        ctx.fillRect(x + 8, y + 8, 4, 1);
      } else if ((col * 3 + row * 5) % 17 === 0) {
        ctx.fillStyle = theme.crackLight;
        ctx.fillRect(x + 10, y + 3, 3, 1);
        ctx.fillRect(x + 12, y + 4, 1, 3);
      }

      // Лужи в низинах подземелья.
      if ((col * 17 + row * 11) % 47 === 0) {
        ctx.fillStyle = theme.puddle;
        ctx.fillRect(x + 4, y + 7, 9, 5);
        ctx.fillRect(x + 6, y + 5, 5, 9);
        ctx.fillStyle = theme.puddleLight;
        ctx.fillRect(x + 7, y + 6, 3, 1);
        ctx.fillRect(x + 5, y + 8, 2, 1);
      } else if ((col * 11 + row * 7) % 23 === 0) {
        // Мелкие камни и обломки.
        ctx.fillStyle = theme.pebble;
        ctx.fillRect(x + 5, y + 10, 2, 2);
        ctx.fillRect(x + 11, y + 6, 1, 1);
      }
    }
  }

  drawUndergroundPipes(ctx, ts, cols, rows, theme);

  // Решётки выбросов горячего пара.
  for (const hazard of arena.hazards ?? []) {
    drawUndergroundVent(ctx, hazard, theme);
  }

  ctx.fillStyle = theme.innerShadow;
  ctx.fillRect(ts, ts + 2, 2, (rows - 2) * ts - 4);
  ctx.fillRect(ts + 2, ts, (cols - 2) * ts - 4, 2);
  ctx.fillRect(ts + 2, rows * ts - ts - 2, (cols - 2) * ts - 4, 2);
  ctx.fillRect(cols * ts - ts - 2, ts + 2, 2, (rows - 2) * ts - 4);

  ctx.strokeStyle = theme.border;
  ctx.lineWidth = 1;
  ctx.strokeRect(0.5, 0.5, cols * ts - 1, rows * ts - 1);
}

function drawUndergroundPipes(ctx, ts, cols, rows, theme) {
  const arenaW = cols * ts;
  const arenaH = rows * ts;
  const pipeW = 4;

  // Горизонтальные трубы вдоль верхней и нижней стен.
  for (const y of [4, arenaH - ts + 7]) {
    ctx.fillStyle = theme.pipeShadow;
    ctx.fillRect(ts, y + pipeW, arenaW - ts * 2, 1);
    ctx.fillStyle = theme.pipeMain;
    ctx.fillRect(ts, y, arenaW - ts * 2, pipeW);
    ctx.fillStyle = theme.pipeHighlight;
    ctx.fillRect(ts, y, arenaW - ts * 2, 1);
    ctx.fillStyle = theme.pipeBand;
    for (let x = ts + 10; x < arenaW - ts - 4; x += 32) {
      ctx.fillRect(x, y - 1, 2, pipeW + 2);
    }
  }

  // Вертикальные трубы вдоль боковых стен.
  for (const x of [5, arenaW - ts + 8]) {
    ctx.fillStyle = theme.pipeShadow;
    ctx.fillRect(x + pipeW, ts, 1, arenaH - ts * 2);
    ctx.fillStyle = theme.pipeMain;
    ctx.fillRect(x, ts, pipeW, arenaH - ts * 2);
    ctx.fillStyle = theme.pipeHighlight;
    ctx.fillRect(x, ts, 1, arenaH - ts * 2);
    ctx.fillStyle = theme.pipeBand;
    for (let y = ts + 12; y < arenaH - ts - 4; y += 32) {
      ctx.fillRect(x - 1, y, pipeW + 2, 2);
    }
  }
}

function drawUndergroundVent(ctx, hazard, theme) {
  const x = Math.round(hazard.x);
  const y = Math.round(hazard.y);
  const half = Math.max(10, Math.round(hazard.radius * 0.78));

  // Утопленная каменная ниша.
  ctx.fillStyle = theme.crack;
  ctx.fillRect(x - half - 3, y - half - 3, (half + 3) * 2, (half + 3) * 2);
  ctx.fillStyle = theme.grate;
  ctx.fillRect(x - half - 1, y - half - 1, (half + 1) * 2, (half + 1) * 2);
  ctx.fillStyle = theme.gratePlate;
  ctx.fillRect(x - half, y - half, half * 2, half * 2);
  ctx.fillStyle = theme.grateRim;
  ctx.fillRect(x - half, y - half, half * 2, 2);
  ctx.fillRect(x - half, y - half, 2, half * 2);

  // Продольные прутья решётки.
  ctx.fillStyle = theme.grateBar;
  for (let bx = x - half + 5; bx < x + half - 3; bx += 4) {
    ctx.fillRect(bx, y - half + 4, 2, half * 2 - 8);
  }
  for (let by = y - half + 6; by < y + half - 3; by += 8) {
    ctx.fillRect(x - half + 3, by, half * 2 - 6, 1);
  }

  // Угловые метки опасности.
  ctx.fillStyle = theme.ventAccent;
  ctx.fillRect(x - half, y - half, 4, 2);
  ctx.fillRect(x - half, y - half, 2, 4);
  ctx.fillRect(x + half - 4, y - half, 4, 2);
  ctx.fillRect(x + half - 2, y - half, 2, 4);
  ctx.fillRect(x - half, y + half - 2, 4, 2);
  ctx.fillRect(x - half, y + half - 4, 2, 4);
  ctx.fillRect(x + half - 4, y + half - 2, 4, 2);
  ctx.fillRect(x + half - 2, y + half - 4, 2, 4);
}
