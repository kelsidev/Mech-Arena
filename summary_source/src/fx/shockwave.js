export class Shockwave {
  constructor(x, y, maxRadius, life, color) {
    this.x = x;
    this.y = y;
    this.maxRadius = maxRadius;
    this.life = life;
    this.maxLife = life;
    this.color = color;
  }

  update(dt) { this.life -= dt; }
  get alive() { return this.life > 0; }

  render(ctx) {
    const t = 1 - this.life / this.maxLife;
    const eased = 1 - Math.pow(1 - t, 3);
    const r = Math.max(1, this.maxRadius * eased);
    const alpha = (1 - t) * 0.7;

    ctx.globalAlpha = alpha;
    ctx.strokeStyle = this.color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(Math.round(this.x), Math.round(this.y), r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
}