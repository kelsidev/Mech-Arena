// Предмет на арене: дроп с врага, подбирается игроком.

import { ITEMS, ITEM_RARITY } from '../config/items.js';

export class ItemPickup {
  constructor(x, y, itemId) {
    this.x = x;
    this.y = y;
    this.itemId = itemId;
    this.def = ITEMS[itemId];
    this.size = 10;
    this.age = 0;
    this.alive = true;
  }

  update(dt, player, magnetRadius, world) {
    this.age += dt;

    const dx = player.x - this.x;
    const dy = player.y - this.y;
    const dist = Math.hypot(dx, dy);

    // Магнит: притягивает предметы в радиусе
    const pullRadius = 20 + magnetRadius;
    if (magnetRadius > 0 && dist > 0.001 && dist < pullRadius) {
      const speed = 160;
      const nx = dx / dist;
      const ny = dy / dist;
      this.x += nx * speed * dt;
      this.y += ny * speed * dt;
    }

    // Границы арены
    const half = this.size / 2;
    const minX = 8 + half;
    const maxX = world.width - 8 - half;
    const minY = 8 + half;
    const maxY = world.height - 8 - half;
    this.x = Math.max(minX, Math.min(maxX, this.x));
    this.y = Math.max(minY, Math.min(maxY, this.y));
  }

  render(ctx) {
    if (!this.def) return;
    const rarity = ITEM_RARITY[this.def.rarity];
    const s = this.size;
    const half = s / 2;
    const pulse = 0.5 + 0.5 * Math.sin(this.age * 6);

    ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
    ctx.fillRect(Math.round(this.x) - half + 1, Math.round(this.y) - half + 1, s, s);

    ctx.fillStyle = rarity.border;
    ctx.fillRect(Math.round(this.x) - half, Math.round(this.y) - half, s, s);
    ctx.fillStyle = rarity.color;
    ctx.fillRect(Math.round(this.x) - half + 1, Math.round(this.y) - half + 1, s - 2, s - 2);

    ctx.fillStyle = `rgba(255, 255, 255, ${0.15 + 0.35 * pulse})`;
    ctx.fillRect(Math.round(this.x) - 1, Math.round(this.y) - 1, 2, 2);
  }
}