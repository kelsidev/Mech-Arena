import { CONFIG } from '../config/config.js';

export class Bullet {
  constructor(x, y, vx, vy, damage, owner, life, size, color, opts = {}) {
    this.x = x;
    this.y = y;
    this.vx = vx;
    this.vy = vy;
    this.damage = damage;
    this.owner = owner;
    this.life = life;
    this.size = size;
    this.color = color;
    this.alive = true;

    this.pierce = !!opts.pierce;
    this.pierceCount = opts.pierceCount || 0;
    this.hitTargets = new Set();

    // Взрывной снаряд (ракетница). Обработка взрыва — в Game._killBullet.
    this.explosive = !!opts.explosive;
    this.explosionRadius = opts.explosionRadius || 0;
    this.explosionDamage = opts.explosionDamage || 0;
  }

  update(dt, world) {
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.life -= dt;

    const wt = CONFIG.wallThickness;
    if (this.x < wt || this.x > world.width - wt ||
        this.y < wt || this.y > world.height - wt) {
      this.alive = false;
      return;
    }

    if (this.life <= 0) this.alive = false;
  }

  render(ctx) {
    const half = this.size / 2;
    const x = Math.round(this.x);
    const y = Math.round(this.y);

    if (this.pierce) {
      const len = Math.hypot(this.vx, this.vy);
      if (len > 0) {
        const dx = this.vx / len;
        const dy = this.vy / len;
        const steps = 7;
        for (let i = 1; i <= steps; i++) {
          const dist = i * 2.2;
          const tx = Math.round(this.x - dx * dist);
          const ty = Math.round(this.y - dy * dist);
          const alpha = 0.8 * (1 - i / (steps + 1));
          ctx.globalAlpha = alpha;
          ctx.fillStyle = this.color;
          ctx.fillRect(tx - 1, ty - 1, 2, 2);
        }
        ctx.globalAlpha = 1;
      }
    }

    ctx.fillStyle = this.color;
    ctx.fillRect(x - half, y - half, this.size, this.size);

    ctx.fillStyle = '#fff6d0';
    ctx.fillRect(x - 1, y - 1, 2, 2);
  }
}