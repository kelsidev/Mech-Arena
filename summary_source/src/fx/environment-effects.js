// Визуальные эффекты окружения (атмосфера арены).
// Не влияют на геймплей и читаемость боя: рисуются под игровыми объектами
// с низкой прозрачностью и только в пределах видимой области.
// Анимация детерминирована (позиции и фазы задаются хешем от индекса),
// время передаётся снаружи, поэтому пауза естественно останавливает эффекты.

import { CONFIG } from '../config/config.js';
import { DEFAULT_ARENA_ID, getArenaDefinition } from '../config/arenas.js';

const TAU = Math.PI * 2;

function hash(n) {
  const x = Math.sin(n * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

function wrap(value, span) {
  if (span <= 0) return 0;
  return ((value % span) + span) % span;
}

function isVisible(x, y, camX, camY, viewW, viewH, margin = 24) {
  return x >= camX - margin && x <= camX + viewW + margin &&
         y >= camY - margin && y <= camY + viewH + margin;
}

export function renderEnvironmentEffects(ctx, camX, camY, viewW, viewH, arenaId = DEFAULT_ARENA_ID, time = 0) {
  const arena = getArenaDefinition(arenaId);
  const pattern = arena.theme.pattern;

  ctx.save();
  if (pattern === 'factory') {
    renderFactoryAmbient(ctx, camX, camY, viewW, viewH, arena, time);
  } else if (pattern === 'underground') {
    renderUndergroundAmbient(ctx, camX, camY, viewW, viewH, arena, time);
  } else {
    renderScrapyardAmbient(ctx, camX, camY, viewW, viewH, arena, time);
  }
  ctx.restore();
}

// === Общие элементы ===

/** Медленно дрейфующие пылинки/пепел над полем боя. */
function drawDustMotes(ctx, camX, camY, viewW, viewH, time, opts) {
  const {
    count, seed, left, top, right, bottom, colors,
    speedX, speedY, maxAlpha = 0.28,
  } = opts;
  const width = right - left;
  const height = bottom - top;

  for (let i = 0; i < count; i++) {
    const r1 = hash(seed + i * 1.37);
    const r2 = hash(seed + i * 2.71 + 4.2);
    const r3 = hash(seed + i * 3.93 + 9.1);
    const r4 = hash(seed + i * 5.17 + 1.7);

    const speed = 0.6 + r3 * 0.8;
    const x = left + wrap(r1 * width + time * speedX * speed, width)
      + Math.sin(time * (0.5 + r2) + i * 1.9) * 3;
    const y = top + wrap(r2 * height + time * speedY * (r4 - 0.5), height)
      + Math.sin(time * (0.6 + r3 * 1.1) + i * 2.7) * 2.5;

    if (!isVisible(x, y, camX, camY, viewW, viewH)) continue;

    // Плавное появление/исчезновение у границ игрового поля.
    const edgeFade = Math.min(
      1,
      (x - left + 8) / 14,
      (right - x + 8) / 14,
      (y - top + 8) / 14,
      (bottom - y + 8) / 14
    );
    if (edgeFade <= 0) continue;

    const twinkle = 0.6 + 0.4 * Math.sin(time * (1.3 + r4 * 2.1) + i * 3.3);
    const alpha = maxAlpha * edgeFade * (0.35 + 0.65 * twinkle);
    const size = r4 > 0.82 ? 2 : 1;

    ctx.globalAlpha = Math.max(0.03, alpha);
    ctx.fillStyle = colors[i % colors.length];
    ctx.fillRect(Math.round(x), Math.round(y), size, size);
  }
  ctx.globalAlpha = 1;
}

// === Свалка ===

function renderScrapyardAmbient(ctx, camX, camY, viewW, viewH, arena, time) {
  const ts = CONFIG.tileSize;
  const arenaW = CONFIG.arenaCols * ts;
  const arenaH = CONFIG.arenaRows * ts;

  // Пыль и пепел, медленно дрейфующие над свалкой.
  drawDustMotes(ctx, camX, camY, viewW, viewH, time, {
    count: 34,
    seed: 13.7,
    left: ts,
    top: ts,
    right: arenaW - ts,
    bottom: arenaH - ts,
    colors: ['#c9b489', '#a4916f', '#d6c7a1', '#7f7665'],
    speedX: 10,
    speedY: 8,
    maxAlpha: 0.30,
  });

  // Редкие порывы ветра с пыльными полосами.
  drawScrapyardWindStreaks(ctx, camX, camY, viewW, viewH, time);

  // Искры от обрывков проводки/сварки у стен.
  drawScrapyardSparks(ctx, camX, camY, viewW, viewH, time);
}

function drawScrapyardWindStreaks(ctx, camX, camY, viewW, viewH, time) {
  const ts = CONFIG.tileSize;
  const left = ts + 6;
  const right = CONFIG.arenaCols * ts - ts - 6;
  const top = ts + 8;
  const bottom = CONFIG.arenaRows * ts - ts - 8;
  const width = right - left;

  ctx.fillStyle = '#bfae88';
  for (let i = 0; i < 10; i++) {
    const period = 3.4 + hash(21 + i) * 3.2;
    const offset = hash(31 + i * 1.7) * period;
    const t = wrap(time + offset, period) / period;
    const fade = Math.sin(t * Math.PI);
    if (fade <= 0.05) continue;

    const x = left + wrap(hash(41 + i * 2.3) * width + t * 230, width);
    const y = top + hash(51 + i * 3.1) * (bottom - top) + Math.sin(time * 0.8 + i) * 2;
    if (!isVisible(x, y, camX, camY, viewW, viewH)) continue;

    const len = 8 + Math.floor(hash(61 + i * 1.9) * 14);
    const rx = Math.round(x);
    const ry = Math.round(y);
    ctx.globalAlpha = 0.16 * fade;
    ctx.fillRect(rx, ry, len, 1);
    ctx.globalAlpha = 0.10 * fade;
    ctx.fillRect(rx + 3, ry + 1, Math.max(3, len - 6), 1);
  }
  ctx.globalAlpha = 1;
}

function drawScrapyardSparks(ctx, camX, camY, viewW, viewH, time) {
  const ts = CONFIG.tileSize;
  const arenaW = CONFIG.arenaCols * ts;
  const arenaH = CONFIG.arenaRows * ts;
  const inset = 9;

  for (let i = 0; i < 5; i++) {
    const side = i % 4;
    const along = hash(101 + i * 3.3);
    let x;
    let y;
    if (side === 0) {
      x = ts + along * (arenaW - ts * 2);
      y = ts + inset;
    } else if (side === 1) {
      x = arenaW - ts - inset;
      y = ts + along * (arenaH - ts * 2);
    } else if (side === 2) {
      x = ts + along * (arenaW - ts * 2);
      y = arenaH - ts - inset;
    } else {
      x = ts + inset;
      y = ts + along * (arenaH - ts * 2);
    }

    if (!isVisible(x, y, camX, camY, viewW, viewH, 20)) continue;

    const period = 2.8 + hash(111 + i * 1.3) * 3.4;
    const offset = hash(121 + i * 2.1) * period;
    const t = wrap(time + offset, period);
    const burst = 0.38;
    if (t >= burst) continue;

    const k = t / burst;
    const flicker = 0.4 + 0.6 * Math.abs(Math.sin(time * 48 + i * 2.7));
    const alpha = (1 - k) * flicker;

    const rx = Math.round(x);
    const ry = Math.round(y);
    ctx.fillStyle = '#ff9a3c';
    ctx.globalAlpha = 0.18 * alpha;
    ctx.fillRect(rx - 5, ry - 5, 10, 10);
    ctx.globalAlpha = 0.12 * alpha;
    ctx.fillRect(rx - 8, ry - 8, 16, 16);

    ctx.fillStyle = '#ffe9a8';
    const tick = Math.floor(time * 30);
    for (let p = 0; p < 3; p++) {
      const dx = (hash(i * 31 + p * 7 + tick * 0.17) - 0.5) * 12;
      const dy = (hash(i * 47 + p * 11 + tick * 0.23) - 0.5) * 10;
      const s = p === 0 ? 2 : 1;
      ctx.globalAlpha = alpha * (0.65 + 0.35 * hash(tick + p));
      ctx.fillRect(Math.round(x + dx), Math.round(y + dy), s, s);
    }
  }
  ctx.globalAlpha = 1;
}

// === Завод ===

function renderFactoryAmbient(ctx, camX, camY, viewW, viewH, arena, time) {
  const theme = arena.theme;
  const ts = CONFIG.tileSize;
  const arenaW = CONFIG.arenaCols * ts;
  const arenaH = CONFIG.arenaRows * ts;

  // Пульсирующие сигнальные огни на стенах цеха.
  drawFactoryBeacons(ctx, camX, camY, viewW, viewH, arenaW, arenaH, theme, time);

  // Тёплые пылинки/испарения в воздухе.
  drawDustMotes(ctx, camX, camY, viewW, viewH, time, {
    count: 20,
    seed: 57.1,
    left: ts,
    top: ts,
    right: arenaW - ts,
    bottom: arenaH - ts,
    colors: ['#b9c7c2', '#8fa39d', '#c9b58c'],
    speedX: 7,
    speedY: 6,
    maxAlpha: 0.22,
  });

  // Клубы пара у стен и на полу (не путать с опасными выбросами из решёток).
  drawFactorySteam(ctx, camX, camY, viewW, viewH, arena, time);
}

function drawFactoryBeacons(ctx, camX, camY, viewW, viewH, arenaW, arenaH, theme, time) {
  let index = 0;

  const drawBeacon = (x, y) => {
    index++;
    if (!isVisible(x, y, camX, camY, viewW, viewH, 14)) return;

    const phase = hash(201 + index * 2.7) * TAU;
    const pulse = 0.5 + 0.5 * Math.sin(time * 2.4 + phase);
    const color = index % 3 === 0 ? theme.accent : theme.ventAccent;

    ctx.fillStyle = color;
    ctx.globalAlpha = 0.05 + 0.12 * pulse;
    ctx.beginPath();
    ctx.arc(x, y, 8 + 3 * pulse, 0, TAU);
    ctx.fill();

    ctx.globalAlpha = 0.25 + 0.6 * pulse;
    ctx.fillRect(Math.round(x) - 1, Math.round(y) - 1, 2, 2);
  };

  // Верхняя и нижняя стены.
  const countX = 6;
  const stepX = (arenaW - CONFIG.wallThickness * 2) / countX;
  for (let i = 0; i < countX; i++) {
    const x = CONFIG.wallThickness + (i + 0.5) * stepX;
    drawBeacon(x, CONFIG.wallThickness / 2);
    drawBeacon(x, arenaH - CONFIG.wallThickness / 2);
  }

  // Боковые стены.
  const countY = 3;
  const stepY = (arenaH - CONFIG.wallThickness * 2) / countY;
  for (let i = 0; i < countY; i++) {
    const y = CONFIG.wallThickness + (i + 0.5) * stepY;
    drawBeacon(CONFIG.wallThickness / 2, y);
    drawBeacon(arenaW - CONFIG.wallThickness / 2, y);
  }
  ctx.globalAlpha = 1;
}

function drawFactorySteam(ctx, camX, camY, viewW, viewH, arena, time) {
  const ts = CONFIG.tileSize;
  const arenaW = CONFIG.arenaCols * ts;
  const arenaH = CONFIG.arenaRows * ts;
  const hazards = arena.hazards ?? [];
  const emitters = [];

  // Часть источников — у стен.
  const sides = [
    { x0: ts, y0: ts + 40, dx: 1, dy: 0, len: arenaW - ts * 2 },
    { x0: arenaW - ts - 40, y0: ts, dx: 0, dy: 1, len: arenaH - ts * 2 },
    { x0: ts, y0: arenaH - ts - 40, dx: 1, dy: 0, len: arenaW - ts * 2 },
    { x0: ts + 40, y0: ts, dx: 0, dy: 1, len: arenaH - ts * 2 },
  ];
  for (let i = 0; i < 8; i++) {
    const s = sides[i % 4];
    const along = hash(301 + i * 2.9) * s.len;
    emitters.push({
      x: s.x0 + s.dx * along + s.dx * (hash(311 + i * 1.7) * 14),
      y: s.y0 + s.dy * along + s.dy * (hash(311 + i * 1.7) * 14),
    });
  }

  // Несколько источников на полу — вдали от опасных решёток и точки старта.
  for (let attempt = 0; attempt < 40 && emitters.length < 15; attempt++) {
    const x = ts + 50 + hash(341 + attempt * 2.13) * (arenaW - ts * 2 - 100);
    const y = ts + 45 + hash(351 + attempt * 3.71) * (arenaH - ts * 2 - 90);
    if (Math.hypot(x - arenaW / 2, y - arenaH / 2) < 48) continue;
    let nearHazard = false;
    for (const h of hazards) {
      if (Math.hypot(x - h.x, y - h.y) < h.radius + 44) {
        nearHazard = true;
        break;
      }
    }
    if (nearHazard) continue;
    emitters.push({ x, y });
  }

  for (let i = 0; i < emitters.length; i++) {
    const { x, y } = emitters[i];
    const period = 4.4 + hash(321 + i * 1.3) * 3.2;
    const offset = hash(331 + i * 2.7) * period;
    const t = wrap(time + offset, period);
    const duration = 2.4;
    if (t >= duration) continue;
    if (!isVisible(x, y - 24, camX, camY, viewW, viewH, 30)) continue;

    const k = t / duration;
    const envelope = Math.sin(k * Math.PI);
    for (let p = 0; p < 4; p++) {
      const pk = k - p * 0.14;
      if (pk <= 0) continue;

      const rise = pk * (16 + p * 2);
      const px = x + Math.sin(time * 0.9 + i * 1.7 + p * 1.3) * (1.5 + pk * 2.5);
      const py = y - rise;
      const size = 2 + Math.floor(pk * 5);
      const alpha = 0.17 * envelope * (0.55 + 0.45 * hash(i * 17 + p * 5));

      ctx.globalAlpha = alpha;
      ctx.fillStyle = p % 2 === 0 ? '#cfe8e2' : '#9fb5af';
      ctx.fillRect(Math.round(px - size / 2), Math.round(py - size / 2), size, size);
    }
  }
  ctx.globalAlpha = 1;
}

// === Подземелье ===

function renderUndergroundAmbient(ctx, camX, camY, viewW, viewH, arena, time) {
  const ts = CONFIG.tileSize;
  const arenaW = CONFIG.arenaCols * ts;
  const arenaH = CONFIG.arenaRows * ts;

  // Круги на воде в лужах (координаты совпадают с puddle-плитками в arena-renderer).
  drawUndergroundPuddleRipples(ctx, camX, camY, viewW, viewH, time);

  // Капли с верхней трубы и блики стекающей воды на боковых трубах.
  drawUndergroundPipeDrips(ctx, camX, camY, viewW, viewH, arenaW, arenaH, time);

  // Редкие пылинки/испарения подземелья.
  drawDustMotes(ctx, camX, camY, viewW, viewH, time, {
    count: 18,
    seed: 83.3,
    left: ts,
    top: ts,
    right: arenaW - ts,
    bottom: arenaH - ts,
    colors: ['#8a7f78', '#6e6a72', '#a08a78'],
    speedX: 5,
    speedY: 10,
    maxAlpha: 0.20,
  });
}

function drawUndergroundPuddleRipples(ctx, camX, camY, viewW, viewH, time) {
  const ts = CONFIG.tileSize;
  const cols = CONFIG.arenaCols;
  const rows = CONFIG.arenaRows;

  ctx.strokeStyle = '#8aa0b4';
  ctx.lineWidth = 1;

  for (let row = 1; row < rows - 1; row++) {
    for (let col = 1; col < cols - 1; col++) {
      if ((col * 17 + row * 11) % 47 !== 0) continue;

      const x = col * ts + 9;
      const y = row * ts + 10;
      if (!isVisible(x, y, camX, camY, viewW, viewH, 12)) continue;

      const period = 2.8 + hash(col * 3.1 + row * 7.7) * 2.4;
      const offset = hash(col * 5.3 + row * 2.9) * period;
      const cycleT = wrap(time + offset, period);

      // Капля падает в лужу, затем по воде расходится круг.
      if (cycleT > period - 0.18) {
        const k = (cycleT - (period - 0.18)) / 0.18;
        ctx.fillStyle = '#a9c0d2';
        ctx.globalAlpha = 0.55;
        ctx.fillRect(Math.round(x), Math.round(y - 14 + k * k * 14), 1, 2);
        continue;
      }

      const t = cycleT / period;
      if (t > 0.55) continue;

      const k = t / 0.55;
      const rx = 1 + k * 4;
      const alpha = Math.sin(k * Math.PI) * 0.32;

      ctx.globalAlpha = alpha;
      ctx.beginPath();
      ctx.ellipse(x, y, rx, rx * 0.55, 0, 0, TAU);
      ctx.stroke();

      if (k > 0.3) {
        ctx.globalAlpha = alpha * 0.6;
        ctx.beginPath();
        ctx.ellipse(x, y, rx * 0.55, rx * 0.3, 0, 0, TAU);
        ctx.stroke();
      }
    }
  }
  ctx.globalAlpha = 1;
}

function drawUndergroundPipeDrips(ctx, camX, camY, viewW, viewH, arenaW, arenaH, time) {
  const ts = CONFIG.tileSize;
  const pipeY = 9;
  const landingY = ts + 8;
  const fallTime = 0.2;
  const splashTime = 0.35;

  for (let i = 0; i < 6; i++) {
    const x = ts + 30 + i * 96 + hash(401 + i * 2.3) * 30;
    if (x > arenaW - ts - 8) continue;

    const period = 1.9 + hash(411 + i * 1.9) * 1.7;
    const offset = hash(421 + i * 3.1) * period;
    const t = wrap(time + offset, period);

    if (t < fallTime) {
      if (!isVisible(x, pipeY, camX, camY, viewW, viewH, 12)) continue;
      const k = t / fallTime;
      const y = pipeY + k * k * (landingY - pipeY);
      ctx.fillStyle = '#a9c0d2';
      ctx.globalAlpha = 0.55;
      ctx.fillRect(Math.round(x), Math.round(y), 1, 2);
    } else if (t < fallTime + splashTime) {
      if (!isVisible(x, landingY, camX, camY, viewW, viewH, 12)) continue;
      const k = (t - fallTime) / splashTime;
      const radius = 1 + k * 4;
      ctx.globalAlpha = (1 - k) * 0.38;
      ctx.strokeStyle = '#8aa0b4';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(x, landingY, radius, radius * 0.5, 0, 0, TAU);
      ctx.stroke();
    }
  }

  // Блики стекающей воды на вертикальных трубах у боковых стен.
  const pipeLen = arenaH - ts * 2;
  for (let side = 0; side < 2; side++) {
    const px = side === 0 ? 6 : arenaW - ts + 9;
    for (let j = 0; j < 3; j++) {
      const speed = 14 + hash(501 + side * 7 + j * 1.7) * 10;
      const offset = hash(511 + side * 5 + j * 2.3) * pipeLen;
      const y = ts + wrap(offset + time * speed, pipeLen);
      if (!isVisible(px, y, camX, camY, viewW, viewH, 12)) continue;

      const phase = hash(521 + side * 3 + j * 1.1) * TAU;
      const glint = 0.35 + 0.35 * Math.sin(time * 2.2 + phase);
      ctx.globalAlpha = Math.max(0.08, glint);
      ctx.fillStyle = '#9fb2c4';
      ctx.fillRect(px, Math.round(y), 1, 3);
    }
  }
  ctx.globalAlpha = 1;
}
