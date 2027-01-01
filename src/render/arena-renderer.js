import { CONFIG } from '../config/config.js';
import { DEFAULT_ARENA_ID, getArenaDefinition } from '../config/arenas.js';

export function renderArena(ctx, camX, camY, viewW, viewH, arenaId = DEFAULT_ARENA_ID) {
  const arena = getArenaDefinition(arenaId);
  const theme = arena.theme;

  if (theme.pattern === 'factory') {
    renderFactoryArena(ctx, camX, camY, viewW, viewH, arena);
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

      let color;
      if (isWall) {
        color = even ? theme.wallLight : theme.wallDark;
      } else {
        color = even ? theme.floorLight : theme.floorDark;
      }
      ctx.fillStyle = color;
      ctx.fillRect(col * ts, row * ts, ts, ts);

      if (!isWall && ((col * 7 + row * 11) % 13 === 0)) {
        ctx.fillStyle = theme.detail;
        ctx.fillRect(col * ts + ts / 2 - 1, row * ts + ts / 2 - 1, 2, 2);
      }
    }
  }

  ctx.fillStyle = theme.innerShadow;
  ctx.fillRect(ts, ts, 2, (rows - 2) * ts);
  ctx.fillRect(ts, ts, (cols - 2) * ts, 2);

  ctx.strokeStyle = theme.border;
  ctx.lineWidth = 1;
  ctx.strokeRect(0.5, 0.5, cols * ts - 1, rows * ts - 1);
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
