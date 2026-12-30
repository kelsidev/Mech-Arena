import { CONFIG } from '../config/config.js';

export function renderArena(ctx, camX, camY, viewW, viewH) {
  const ts = CONFIG.tileSize;
  const cols = CONFIG.arenaCols;
  const rows = CONFIG.arenaRows;

  const startCol = Math.max(0, Math.floor(camX / ts));
  const endCol   = Math.min(cols, Math.ceil((camX + viewW) / ts));
  const startRow = Math.max(0, Math.floor(camY / ts));
  const endRow   = Math.min(rows, Math.ceil((camY + viewH) / ts));

  for (let row = startRow; row < endRow; row++) {
    for (let col = startCol; col < endCol; col++) {
      const isWall = row === 0 || row === rows - 1 || col === 0 || col === cols - 1;
      const even = ((row + col) & 1) === 0;

      let color;
      if (isWall) {
        color = even ? '#3d424d' : '#343944';
      } else {
        color = even ? '#242933' : '#20242d';
      }
      ctx.fillStyle = color;
      ctx.fillRect(col * ts, row * ts, ts, ts);

      if (!isWall && ((col * 7 + row * 11) % 13 === 0)) {
        ctx.fillStyle = '#1a1e26';
        ctx.fillRect(col * ts + ts / 2 - 1, row * ts + ts / 2 - 1, 2, 2);
      }
    }
  }

  ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
  ctx.fillRect(ts, ts, 2, (rows - 2) * ts);
  ctx.fillRect(ts, ts, (cols - 2) * ts, 2);

  ctx.strokeStyle = '#5a5f6a';
  ctx.lineWidth = 1;
  ctx.strokeRect(0.5, 0.5, cols * ts - 1, rows * ts - 1);
}