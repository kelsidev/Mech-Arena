import { Particle } from './particle.js';
import { Shockwave } from './shockwave.js';

export class EffectsManager {
  constructor() {
    this.particles = [];
    this.rings = [];

    this.shakeAmount = 0;
    this.shakeDuration = 0.001;
    this.shakeTime = 0;
  }

  /** Полная очистка всех эффектов (для рестарта уровня). */
  clear() {
    this.particles.length = 0;
    this.rings.length = 0;
    this.shakeAmount = 0;
    this.shakeDuration = 0.001;
    this.shakeTime = 0;
  }

  _addParticle(x, y, opts) {
    if (this.particles.length > 900) return;
    this.particles.push(new Particle(x, y, opts));
  }

  spawnMuzzle(x, y, angle) {
    for (let i = 0; i < 4; i++) {
      const a = angle + (Math.random() - 0.5) * 0.7;
      const speed = 90 + Math.random() * 130;
      this._addParticle(x, y, {
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed,
        life: 0.08 + Math.random() * 0.08,
        size: 2,
        color: i % 2 === 0 ? '#ffe080' : '#fff6d0',
        drag: 6,
        glow: true,
      });
    }
    for (let i = 0; i < 2; i++) {
      const a = angle + (Math.random() - 0.5) * 1.0;
      const speed = 25 + Math.random() * 30;
      this._addParticle(x, y, {
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed,
        life: 0.22 + Math.random() * 0.1,
        size: 3,
        color: '#555555',
        drag: 3,
      });
    }
  }

  spawnHitSpark(x, y, hitAngle) {
    const count = 6;
    for (let i = 0; i < count; i++) {
      const a = hitAngle + Math.PI + (Math.random() - 0.5) * 1.4;
      const speed = 100 + Math.random() * 150;
      this._addParticle(x, y, {
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed,
        life: 0.1 + Math.random() * 0.14,
        size: 2,
        color: i % 3 === 0 ? '#fff6d0' : i % 3 === 1 ? '#ffcc44' : '#ff8833',
        drag: 5,
        glow: true,
      });
    }
    this.rings.push(new Shockwave(x, y, 9, 0.12, '#ffdd88'));
    this._addParticle(x, y, {
      vx: 0, vy: 0,
      life: 0.08,
      size: 4,
      color: '#ffffff',
      shrink: true,
    });
  }

  /**
   * Ломаная электрическая дуга между двумя точками.
   * Рисуется как цепочка светящихся частиц с джиттером + редкие ветви.
   */
  spawnLightning(x1, y1, x2, y2, color = '#8ce8ff') {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const dist = Math.hypot(dx, dy);
    if (dist < 1) return;

    const steps = Math.max(4, Math.min(16, Math.floor(dist / 8)));
    const nx = -dy / dist;
    const ny = dx / dist;

    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const jitter = (i === 0 || i === steps) ? 0 : (Math.random() - 0.5) * 10;
      const px = x1 + dx * t + nx * jitter;
      const py = y1 + dy * t + ny * jitter;

      this._addParticle(px, py, {
        vx: 0, vy: 0,
        life: 0.10 + Math.random() * 0.08,
        size: 2,
        color,
        shrink: true,
        glow: true,
      });

      // Ветвящиеся разряды
      if (i > 0 && i < steps && Math.random() < 0.25) {
        const blen = 6 + Math.random() * 14;
        const bang = Math.random() * Math.PI * 2;
        this._addParticle(
          px + Math.cos(bang) * blen,
          py + Math.sin(bang) * blen,
          {
            vx: 0, vy: 0,
            life: 0.06 + Math.random() * 0.06,
            size: 1,
            color: '#ffffff',
            shrink: true,
            glow: true,
          }
        );
      }
    }

    // Яркие вспышки на концах
    this._addParticle(x1, y1, {
      vx: 0, vy: 0,
      life: 0.08,
      size: 5,
      color: '#ffffff',
      shrink: true,
      glow: true,
    });
    this._addParticle(x2, y2, {
      vx: 0, vy: 0,
      life: 0.12,
      size: 5,
      color: '#ffffff',
      shrink: true,
      glow: true,
    });
  }

  spawnExplosion(x, y, scale = 1) {
    const debrisCount = Math.round(12 * scale);
    for (let i = 0; i < debrisCount; i++) {
      const a = Math.random() * Math.PI * 2;
      const speed = 60 + Math.random() * 190 * scale;
      this._addParticle(x, y, {
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed,
        life: 0.4 + Math.random() * 0.55,
        size: 2 + Math.floor(Math.random() * 2),
        color: i % 2 === 0 ? '#3a1a1a' : '#5c3a3a',
        drag: 3,
        gravity: 220,
      });
    }

    const sparkCount = Math.round(18 * scale);
    for (let i = 0; i < sparkCount; i++) {
      const a = Math.random() * Math.PI * 2;
      const speed = 120 + Math.random() * 280 * scale;
      this._addParticle(x, y, {
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed,
        life: 0.25 + Math.random() * 0.32,
        size: 2,
        color: i % 3 === 0 ? '#fff6d0' : i % 3 === 1 ? '#ffcc44' : '#ff6622',
        drag: 4,
        gravity: 90,
        glow: true,
      });
    }

    const smokeCount = Math.round(6 * scale);
    for (let i = 0; i < smokeCount; i++) {
      const a = Math.random() * Math.PI * 2;
      const speed = 30 + Math.random() * 60;
      this._addParticle(x, y, {
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed,
        life: 0.6 + Math.random() * 0.6,
        size: 4 + Math.floor(Math.random() * 3),
        color: '#333333',
        drag: 2,
      });
    }

    this.rings.push(new Shockwave(x, y, 24 * scale, 0.35, '#ffdd88'));
    this.rings.push(new Shockwave(x, y, 16 * scale, 0.25, '#ffffff'));

    this.addShake(6 * scale, 0.35);
  }

  /** Выброс пара из заводской вентиляции. */
  spawnSteamVent(x, y, radius) {
    this.rings.push(new Shockwave(x, y, radius, 0.35, '#d8f0ea'));
    this.rings.push(new Shockwave(x, y, radius * 0.65, 0.25, '#ffffff'));

    const count = 18;
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const speed = 40 + Math.random() * 110;
      this._addParticle(x, y, {
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed,
        life: 0.28 + Math.random() * 0.34,
        size: 3 + Math.floor(Math.random() * 3),
        color: i % 3 === 0 ? '#ffffff' : i % 3 === 1 ? '#cfe8e2' : '#9fb5af',
        drag: 3.5,
      });
    }

    this.addShake(2.5, 0.18);
  }

  spawnSpawnFlash(x, y) {
    this.rings.push(new Shockwave(x, y, 10, 0.22, '#ff5050'));
    this.rings.push(new Shockwave(x, y, 6,  0.16, '#ffb0b0'));

    for (let i = 0; i < 8; i++) {
      const a = Math.random() * Math.PI * 2;
      const speed = 40 + Math.random() * 90;
      this._addParticle(x, y, {
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed,
        life: 0.18 + Math.random() * 0.16,
        size: 2,
        color: i % 2 === 0 ? '#ff5050' : '#ffb0b0',
        drag: 5,
        glow: true,
      });
    }
  }

  spawnPlayerHit(x, y, angle) {
    for (let i = 0; i < 8; i++) {
      const a = angle + (Math.random() - 0.5) * 2.2;
      const speed = 60 + Math.random() * 130;
      this._addParticle(x, y, {
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed,
        life: 0.15 + Math.random() * 0.16,
        size: 2,
        color: i % 2 === 0 ? '#ff4444' : '#ff8833',
        drag: 4,
        glow: true,
      });
    }
    this.rings.push(new Shockwave(x, y, 11, 0.15, '#ff4444'));
    this.addShake(3, 0.15);
  }

  spawnPlayerDeath(x, y) {
    this.spawnExplosion(x, y, 1.5);
    for (let i = 0; i < 20; i++) {
      const a = Math.random() * Math.PI * 2;
      const speed = 100 + Math.random() * 220;
      this._addParticle(x, y, {
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed,
        life: 0.4 + Math.random() * 0.5,
        size: 3,
        color: i % 2 === 0 ? '#ff2222' : '#aa0000',
        drag: 3,
        gravity: 110,
        glow: true,
      });
    }
    this.addShake(9, 0.55);
  }

  /** Электрический импульс Tesla Coil: кольцо + разлетающиеся искры. */
  spawnElectricPulse(x, y, radius) {
    this.rings.push(new Shockwave(x, y, radius, 0.28, '#8ce8ff'));
    this.rings.push(new Shockwave(x, y, radius * 0.6, 0.2, '#ffffff'));

    const count = 10;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + Math.random() * 0.3;
      const speed = radius * 0.8 + Math.random() * 40;
      this._addParticle(x, y, {
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed,
        life: 0.16 + Math.random() * 0.1,
        size: 2,
        color: i % 2 === 0 ? '#8ce8ff' : '#ffffff',
        drag: 4,
        glow: true,
      });
    }
  }

  /** Зелёная вспышка лечения (Leech Core — восстановление HP за убийство). */
  spawnHealPulse(x, y) {
    this.rings.push(new Shockwave(x, y, 18, 0.28, '#4ec36b'));

    const count = 6;
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const speed = 20 + Math.random() * 30;
      this._addParticle(x, y, {
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed - 25,
        life: 0.3 + Math.random() * 0.2,
        size: 2,
        color: i % 2 === 0 ? '#4ec36b' : '#9be8a8',
        drag: 3,
        glow: true,
      });
    }
  }

  addShake(amount, duration) {
    if (amount >= this.shakeAmount || this.shakeTime <= 0) {
      this.shakeAmount = amount;
      this.shakeDuration = duration;
      this.shakeTime = duration;
    }
  }

  update(dt) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.update(dt);
      if (!p.alive) this.particles.splice(i, 1);
    }
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.update(dt);
      if (!r.alive) this.rings.splice(i, 1);
    }
    if (this.shakeTime > 0) {
      this.shakeTime = Math.max(0, this.shakeTime - dt);
      if (this.shakeTime <= 0) this.shakeAmount = 0;
    }
  }

  getShakeOffset() {
    if (this.shakeTime <= 0) return { x: 0, y: 0 };
    const k = this.shakeTime / this.shakeDuration;
    const s = this.shakeAmount * k;
    return {
      x: (Math.random() - 0.5) * 2 * s,
      y: (Math.random() - 0.5) * 2 * s,
    };
  }

  render(ctx) {
    for (const r of this.rings) r.render(ctx);
    for (const p of this.particles) p.render(ctx);
  }
}