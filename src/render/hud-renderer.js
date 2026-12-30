import { CONFIG } from '../config/config.js';
import { getWeaponSlotRect } from '../utils/ui-layout.js';

export class HudRenderer {
  constructor(game) {
    this.game = game;
  }

  render(ctx) {
    this._renderHUD(ctx);
    this._renderHealthBar(ctx);
    this._renderWeaponBar(ctx);
    this._renderWeaponStats(ctx);
    this._renderJoystick(ctx);
    if (this.game.player.isDead) this._renderDeathOverlay(ctx);
  }

  _renderHUD(ctx) {
    const g = this.game;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
    ctx.fillRect(0, 0, 180, 36);

    ctx.fillStyle = '#cfd3dc';
    ctx.font = '8px monospace';
    ctx.textBaseline = 'top';

    ctx.fillText(`POS ${Math.round(g.player.x)},${Math.round(g.player.y)}`, 6, 6);
    ctx.fillText(`CAM ${Math.round(g.camera.x)},${Math.round(g.camera.y)}`, 6, 16);
    ctx.fillText(`1/2/3/4/Q — оружие  R — перезарядка`, 6, 26);
  }

  _renderHealthBar(ctx) {
    const g = this.game;
    const barX = 6;
    const barY = 42;
    const barW = 120;
    const barH = 10;

    const hp = g.player.hp;
    const maxHp = g.player.maxHp;
    const ratio = maxHp > 0 ? hp / maxHp : 0;

    ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
    ctx.fillRect(barX - 1, barY - 1, barW + 2, barH + 2);

    ctx.fillStyle = '#3a1a1a';
    ctx.fillRect(barX, barY, barW, barH);

    let fillColor;
    if (ratio > 0.6)      fillColor = '#4ec36b';
    else if (ratio > 0.3) fillColor = '#e8b44a';
    else                  fillColor = '#d24a4a';

    ctx.fillStyle = fillColor;
    ctx.fillRect(barX, barY, Math.round(barW * ratio), barH);

    ctx.strokeStyle = '#0d0d12';
    ctx.lineWidth = 1;
    ctx.strokeRect(barX - 0.5, barY - 0.5, barW + 1, barH + 1);

    ctx.fillStyle = '#fff6d0';
    ctx.font = '8px monospace';
    ctx.textBaseline = 'top';
    ctx.fillText(`${Math.max(0, Math.round(hp))}/${maxHp}`, barX + 2, barY + 1);
  }

  _renderWeaponBar(ctx) {
    const g = this.game;
    ctx.textBaseline = 'top';

    for (let i = 0; i < g.weaponOrder.length; i++) {
      const key = g.weaponOrder[i];
      const w = g.weapons[key];
      const isActive = key === g.currentWeaponKey;
      const r = getWeaponSlotRect(i);
      const { x, y, w: slotW, h: slotH } = r;

      ctx.fillStyle = isActive ? 'rgba(30, 25, 15, 0.85)' : 'rgba(0, 0, 0, 0.65)';
      ctx.fillRect(x, y, slotW, slotH);

      ctx.strokeStyle = isActive ? '#e8b44a' : '#3d4653';
      ctx.lineWidth = isActive ? 1.5 : 1;
      ctx.strokeRect(x - 0.5, y - 0.5, slotW + 1, slotH + 1);

      ctx.textAlign = 'left';
      ctx.font = 'bold 8px monospace';
      ctx.fillStyle = isActive ? '#e8b44a' : '#5a5f6a';
      ctx.fillText(`${i + 1}`, x + 3, y + 3);

      ctx.font = '7px monospace';
      ctx.fillStyle = isActive ? '#fff6d0' : '#8a90a0';
      ctx.fillText(w.name.slice(0, 10), x + 12, y + 3);

      ctx.textAlign = 'right';
      if (w.reloading) {
        ctx.fillStyle = '#e8b44a';
        ctx.fillText('RLD', x + slotW - 3, y + 13);

        const prog = w.getReloadProgress();
        ctx.fillStyle = '#3a1a1a';
        ctx.fillRect(x + 2, y + slotH - 5, slotW - 4, 3);
        ctx.fillStyle = '#e8b44a';
        ctx.fillRect(x + 2, y + slotH - 5, Math.round((slotW - 4) * prog), 3);
      } else {
        const low = w.ammo <= w.magazineSize * 0.25;
        ctx.fillStyle = w.ammo === 0  ? '#d24a4a'
                      : low           ? '#e8b44a'
                      : (isActive     ? '#cfd3dc' : '#8a90a0');
        ctx.fillText(`${w.ammo}/${w.magazineSize}`, x + slotW - 3, y + 13);
      }
      ctx.textAlign = 'left';
    }
  }

  _renderWeaponStats(ctx) {
    const g = this.game;
    const w = g.weapon;

    const panelW  = 140;
    const panelX  = CONFIG.baseWidth - panelW - 6;
    const panelY  = 6;
    const rowH    = 9;
    const headerH = 12;

    const rows = [];
    rows.push(['УРОН',        String(w.damage)]);
    rows.push(['ТЕМП',        w.fireRate.toFixed(1) + '/с']);
    rows.push(['МАГАЗИН',     String(w.magazineSize)]);
    rows.push(['ПЕРЕЗАРЯДКА', w.reloadTime.toFixed(1) + 'с']);

    if (w.pellets > 1) rows.push(['ДРОБЬ', w.pellets + '×']);
    if (w.pierce)      rows.push(['ПРОБИТИЕ', '∞']);

    if (w.spread > 0) {
      rows.push(['РАЗБРОС', Math.round(w.spread * 180 / Math.PI) + '°']);
    } else {
      rows.push(['РАЗБРОС', '—']);
    }

    const panelH = headerH + rows.length * rowH + 6;

    ctx.fillStyle = 'rgba(0, 0, 0, 0.6)';
    ctx.fillRect(panelX, panelY, panelW, panelH);

    ctx.strokeStyle = '#3d4653';
    ctx.lineWidth = 1;
    ctx.strokeRect(panelX + 0.5, panelY + 0.5, panelW - 1, panelH - 1);

    ctx.fillStyle = 'rgba(30, 25, 15, 0.85)';
    ctx.fillRect(panelX + 1, panelY + 1, panelW - 2, headerH - 1);

    ctx.fillStyle = w.color;
    ctx.fillRect(panelX + 5, panelY + 4, 3, 3);

    ctx.fillStyle = w.color;
    ctx.font = 'bold 8px monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(w.name.toUpperCase(), panelX + 11, panelY + 3);

    ctx.fillStyle = '#3d4653';
    ctx.fillRect(panelX + 1, panelY + headerH, panelW - 2, 1);

    ctx.font = '7px monospace';
    for (let i = 0; i < rows.length; i++) {
      const ry = panelY + headerH + 3 + i * rowH;
      ctx.textAlign = 'left';
      ctx.fillStyle = '#8a90a0';
      ctx.fillText(rows[i][0], panelX + 6, ry);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#fff6d0';
      ctx.fillText(rows[i][1], panelX + panelW - 6, ry);
    }
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
  }

  _renderJoystick(ctx) {
    const g = this.game;
    const moveJoy = g.input.getJoystick();
    if (moveJoy) this._drawJoystick(ctx, moveJoy, 'rgba(232, 180, 74, 0.6)', '#e8b44a');
    const aimJoy = g.input.getAimJoystick();
    if (aimJoy)  this._drawJoystick(ctx, aimJoy,  'rgba(74, 157, 232, 0.6)', '#4a9de8');
  }

  _drawJoystick(ctx, joy, fillColor, strokeColor) {
    ctx.beginPath();
    ctx.arc(joy.baseX, joy.baseY, CONFIG.joystickRadius, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(joy.knobX, joy.knobY, CONFIG.joystickKnobRadius, 0, Math.PI * 2);
    ctx.fillStyle = fillColor;
    ctx.fill();
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  _renderDeathOverlay(ctx) {
    const g = this.game;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
    ctx.fillRect(0, 0, CONFIG.baseWidth, CONFIG.baseHeight);

    ctx.fillStyle = '#d24a4a';
    ctx.font = 'bold 24px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('РОБОТ УНИЧТОЖЕН', CONFIG.baseWidth / 2, CONFIG.baseHeight / 2 - 10);

    const left = Math.max(0, CONFIG.respawnDelay - g.deathTimer);
    ctx.fillStyle = '#cfd3dc';
    ctx.font = '10px monospace';
    ctx.fillText(`Возврат через ${left.toFixed(1)}с…`, CONFIG.baseWidth / 2, CONFIG.baseHeight / 2 + 14);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
  }
}