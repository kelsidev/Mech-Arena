import { CONFIG, CANNON_OFFSETS } from '../config/config.js';
import { clamp, angle8 } from '../utils/math.js';

export class Player {
  constructor(x, y) {
    this.x = x;
    this.y = y;
    this.size = CONFIG.playerSize;
    this.speed = CONFIG.playerSpeed;

    this.maxHp = CONFIG.playerMaxHp;
    this.hp = this.maxHp;
    this.invulnerable = false;
    this.hitFlash = 0;

    this.angle = 0;
    this.facing8 = 0;
    this.aimAngle = null;
  }

  get isDead() {
    return this.hp <= 0;
  }

  setAimAngle(angle) {
    this.aimAngle = angle;
  }

  takeDamage(amount) {
    if (this.isDead) return false;
    if (this.invulnerable) return false;
    if (amount <= 0) return false;

    this.hp = clamp(this.hp - amount, 0, this.maxHp);
    this.hitFlash = 0.15;
    return true;
  }

  heal(amount) {
    if (this.isDead) return false;
    if (amount <= 0) return false;
    const before = this.hp;
    this.hp = clamp(this.hp + amount, 0, this.maxHp);
    return this.hp > before;
  }

  revive() {
    this.hp = this.maxHp;
    this.hitFlash = 0;
    this.invulnerable = false;
  }

  update(dt, input, world) {
    if (this.hitFlash > 0) {
      this.hitFlash = Math.max(0, this.hitFlash - dt);
    }

    if (this.isDead) return;

    const move = input.getMoveVector();

    if (move.magnitude > 0) {
      this.x += move.x * this.speed * move.magnitude * dt;
      this.y += move.y * this.speed * move.magnitude * dt;

      if (this.aimAngle === null) {
        this.angle = Math.atan2(move.y, move.x);
      }
    }

    if (this.aimAngle !== null) {
      this.angle = this.aimAngle;
    }

    this.facing8 = angle8(this.angle);

    const half = this.size / 2;
    const minX = CONFIG.wallThickness + half;
    const maxX = world.width  - CONFIG.wallThickness - half;
    const minY = CONFIG.wallThickness + half;
    const maxY = world.height - CONFIG.wallThickness - half;

    this.x = clamp(this.x, minX, maxX);
    this.y = clamp(this.y, minY, maxY);
  }

  render(ctx) {
    const x = Math.round(this.x);
    const y = Math.round(this.y);
    const half = this.size / 2;

    if (this.isDead) {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
      ctx.fillRect(x - half + 2, y - half + 2, this.size, this.size);
      ctx.fillStyle = '#2a2a2a';
      ctx.fillRect(x - half, y - half, this.size, this.size);
      ctx.fillStyle = '#3a1414';
      ctx.fillRect(x - half + 1, y - half + 1, this.size - 2, this.size - 2);
      return;
    }

    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.fillRect(x - half + 2, y - half + 2, this.size, this.size);

    const flashed = this.hitFlash > 0;

    ctx.fillStyle = flashed ? '#a83a3a' : '#2d3540';
    ctx.fillRect(x - half, y - half, this.size, this.size);

    ctx.fillStyle = flashed ? '#d24a4a' : '#3d4653';
    ctx.fillRect(x - half + 1, y - half + 1, this.size - 2, this.size - 2);

    const c = CANNON_OFFSETS[this.facing8];
    ctx.fillStyle = '#e8b44a';
    ctx.fillRect(x + c.x - 2, y + c.y - 2, 4, 4);

    ctx.fillStyle = '#fff6d0';
    ctx.fillRect(x + c.x - 1, y + c.y - 1, 2, 2);
  }
}