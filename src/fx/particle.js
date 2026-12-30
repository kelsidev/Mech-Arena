export class Particle {
  constructor(x, y, opts) {
    this.x = x;
    this.y = y;
    this.vx = opts.vx || 0;
    this.vy = opts.vy || 0;
    this.life = opts.life || 0.4;
    this.maxLife = this.life;
    this.size = opts.size || 2;
    this.color = opts.color || '#ffffff';
    this.gravity = opts.gravity || 0;
    this.drag = opts.drag || 0;
    this.fade = opts.fade !== false;
    this.shrink = opts.shrink !== false;
    this.glow = !!opts.glow;
  }

  update(dt) {
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    if (this.gravity) this.vy += this.gravity * dt;
    if (this.drag > 0) {
      const f = Math.max(0, 1 - this.drag * dt);
      this.vx *= f;
      this.vy *= f;
    }
    this.life -= dt;
  }

  get alive() { return this.life > 0; }

  render(ctx) {
    const t = Math.max(0, this.life / this.maxLife);
    const alpha = this.fade ? t : 1;
    const s = this.shrink ? Math.max(1, Math.round(this.size * t)) : this.size;

    const rx = Math.round(this.x - s / 2);
    const ry = Math.round(this.y - s / 2);

    ctx.globalAlpha = alpha;
    ctx.fillStyle = this.color;
    ctx.fillRect(rx, ry, s, s);

    if (this.glow && s >= 2) {
      ctx.globalAlpha = alpha * 0.35;
      ctx.fillRect(rx - 1, ry - 1, s + 2, s + 2);
    }
    ctx.globalAlpha = 1;
  }
}