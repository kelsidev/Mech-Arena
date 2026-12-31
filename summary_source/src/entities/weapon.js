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

    // Взрывной снаряд
    this.explosive = !!config.explosive;
    this.explosionRadius = config.explosionRadius || 0;
    this.explosionDamage = config.explosionDamage || 0;

    // Электрический модуль (цепная молния от выстрелов)
    this.chainChance = config.chainChance || 0;
    this.chainDamage = config.chainDamage || 0;
    this.chainRadius = config.chainRadius || 0;
    this.chainJumps  = config.chainJumps  || 0;

    this.cooldown = 0;
  }

  /**
   * Применить итоговые статы (из ModifierSystem).
   * Сохраняет runtime-состояние: cooldown, ammo, reloading.
   * При изменении magazineSize — клампит боезапас.
   * При изменении reloadTime во время перезарядки — пересчитывает остаток
   * таймера пропорционально прогрессу.
   * Значения санитизируются (минимумы/целые) — защита от экстремальных билдов.
   */
  applyStats(stats) {
    const prevMagazine = this.magazineSize;
    const prevReloadTime = this.reloadTime;

    this.name         = stats.name ?? this.name;
    this.fireRate     = Math.max(0.1, stats.fireRate ?? this.fireRate);
    this.damage       = Math.max(0,   stats.damage ?? this.damage);
    this.bulletSpeed  = Math.max(10,  stats.bulletSpeed ?? this.bulletSpeed);
    this.spread       = Math.max(0,   stats.spread ?? this.spread);
    this.pellets      = Math.max(1,   Math.round(stats.pellets ?? this.pellets));
    this.bulletLife   = Math.max(0.05, stats.bulletLife ?? this.bulletLife);
    this.bulletSize   = Math.max(1,   stats.bulletSize ?? this.bulletSize);
    this.color        = stats.color ?? this.color;
    this.muzzleOffset = stats.muzzleOffset ?? this.muzzleOffset;
    this.magazineSize = Math.max(1,   Math.round(stats.magazineSize ?? this.magazineSize));
    this.reloadTime   = Math.max(0.1, stats.reloadTime ?? this.reloadTime);
    this.pierce       = !!stats.pierce;
    this.pierceCount  = stats.pierceCount ?? this.pierceCount;

    this.explosive       = !!stats.explosive;
    this.explosionRadius = Math.max(0, stats.explosionRadius ?? this.explosionRadius);
    this.explosionDamage = Math.max(0, stats.explosionDamage ?? this.explosionDamage);

    // Электрический модуль
    this.chainChance = Math.max(0, stats.chainChance ?? this.chainChance);
    this.chainDamage = Math.max(0, stats.chainDamage ?? this.chainDamage);
    this.chainRadius = Math.max(0, stats.chainRadius ?? this.chainRadius);
    this.chainJumps  = Math.max(0, Math.round(stats.chainJumps ?? this.chainJumps));

    if (this.magazineSize !== prevMagazine) {
      this.ammo = Math.min(this.ammo, this.magazineSize);
    }

    // Перезарядка уже идёт, а время перезарядки изменилось (например, подобрали
    // Quick Reload в паузе). Сохраняем прогресс в долях и пересчитываем остаток.
    if (this.reloading && prevReloadTime > 0 && this.reloadTime !== prevReloadTime) {
      const progress = Math.min(1, Math.max(0, 1 - this.reloadTimer / prevReloadTime));
      this.reloadTimer = this.reloadTime * (1 - progress);
    }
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
    if (!this.reloading || this.reloadTime <= 0) return 0;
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
        {
          pierce: this.pierce,
          pierceCount: this.pierceCount,
          explosive: this.explosive,
          explosionRadius: this.explosionRadius,
          explosionDamage: this.explosionDamage,
        }
      ));
    }

    if (this.ammo <= 0) {
      this.startReload();
    }

    return true;
  }
}