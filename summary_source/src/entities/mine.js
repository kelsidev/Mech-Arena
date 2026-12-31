// Мина — размещаемый на земле объект-ловушка.
// Жизненный цикл:
//   1. Установлена игроком → armTimer (задержка взвода).
//   2. После взвода — проверяет ближайших врагов в triggerRadius.
//   3. При срабатывании возвращает данные взрыва (позиция, радиус, урон).
//      Фактическое применение взрыва (урон, VFX, SFX) — в Game._applyExplosionAt.

export class Mine {
  constructor(x, y, config) {
    this.x = x;
    this.y = y;
    this.size = 6;

    this.triggerRadius = config.triggerRadius;
    this.explosionRadius = config.explosionRadius;
    this.damage = config.damage;

    this.armTimer = config.armDelay;
    this.armed = false;
    this.alive = true;

    this.blinkTimer = 0;
  }

  /**
   * Обновить мину.
   * @param {number} dt
   * @param {Enemy[]} enemies
   * @returns {{x:number,y:number,radius:number,damage:number}|null}
   *   Данные взрыва, если мина сработала; иначе null.
   */
  update(dt, enemies) {
    this.blinkTimer += dt;

    if (!this.armed) {
      this.armTimer -= dt;
      if (this.armTimer <= 0) {
        this.armTimer = 0;
        this.armed = true;
      }
      return null;
    }

    for (const e of enemies) {
      if (e.isDead) continue;
      const dist = Math.hypot(e.x - this.x, e.y - this.y);
      if (dist <= this.triggerRadius + e.size / 2) {
        this.alive = false;
        return {
          x: this.x,
          y: this.y,
          radius: this.explosionRadius,
          damage: this.damage,
        };
      }
    }

    return null;
  }

  render(ctx) {
    const x = Math.round(this.x);
    const y = Math.round(this.y);
    const half = this.size / 2;

    // Тень
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.fillRect(x - half + 1, y - half + 1, this.size, this.size);

    // Корпус
    ctx.fillStyle = '#2a2a2a';
    ctx.fillRect(x - half, y - half, this.size, this.size);
    ctx.fillStyle = '#3d3d3d';
    ctx.fillRect(x - half + 1, y - half + 1, this.size - 2, this.size - 2);

    // Индикатор: серый пока не взведена, мигающий красный после.
    let indicatorColor;
    if (!this.armed) {
      indicatorColor = '#666666';
    } else {
      const blinkOn = Math.floor(this.blinkTimer * 4) % 2 === 0;
      indicatorColor = blinkOn ? '#ff3333' : '#aa1111';
    }
    ctx.fillStyle = indicatorColor;
    ctx.fillRect(x - 1, y - 1, 2, 2);
  }
}