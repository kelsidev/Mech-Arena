import { Bullet } from './bullet.js';

export class Weapon {
  constructor(config) {
    this.name = config.name;
    this.fireRate = config.fireRate;
    this.damage = config.damage;
    this.bulletSpeed = config.bulletSpeed;
    this.spread = config.spread || 0;
    this.pellets = config.pellets || 1;
    this.bulletLife = config.bulletLife || 1.0;
    this.bulletSize = config.bulletSize || 3;
    this.color = config.color || '#ffdd55';
    this.muzzleOffset = config.muzzleOffset || 8;

    this.magazineSize = config.magazineSize || 30;
    this.reloadTime = config.reloadTime || 1.5;
    this.ammo = this.magazineSize;
    this.reloading = false;
    this.reloadTimer = 0;

    this.pierce = !!config.pierce;
    this.pierceCount = config.pierceCount || 0;

    this.cooldown = 0;
  }

  update(dt) {
    if (this.cooldown > 0) this.cooldown = Math.max(0, this.cooldown - dt);

    if (this.reloading) {
      this.reloadTimer -= dt;
      if (this.reloadTimer <= 0) {
        this.reloadTimer = 0;
        this.reloading = false;
        this.ammo = this.magazineSize;
      }
    }
  }

  canFire() {
    return this.cooldown <= 0 && !this.reloading && this.ammo > 0;
  }

  getReloadProgress() {
    if (!this.reloading) return 0;
    return 1 - this.reloadTimer / this.reloadTime;
  }

  startReload() {
    if (this.reloading) return false;
    if (this.ammo >= this.magazineSize) return false;
    this.reloading = true;
    this.reloadTimer = this.reloadTime;
    return true;
  }

  reset() {
    this.cooldown = 0;
    this.reloading = false;
    this.reloadTimer = 0;
    this.ammo = this.magazineSize;
  }

  fire(x, y, angle, owner, bullets) {
    if (!this.canFire()) return false;

    this.cooldown = 1 / this.fireRate;
    this.ammo--;

    const mx = x + Math.cos(angle) * this.muzzleOffset;
    const my = y + Math.sin(angle) * this.muzzleOffset;

    for (let i = 0; i < this.pellets; i++) {
      const a = angle + (Math.random() - 0.5) * this.spread;
      bullets.push(new Bullet(
        mx, my,
        Math.cos(a) * this.bulletSpeed,
        Math.sin(a) * this.bulletSpeed,
        this.damage,
        owner,
        this.bulletLife,
        this.bulletSize,
        this.color,
        { pierce: this.pierce, pierceCount: this.pierceCount }
      ));
    }

    if (this.ammo <= 0) {
      this.startReload();
    }

    return true;
  }
}