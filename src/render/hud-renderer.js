import { CONFIG, ENEMY_TYPES } from '../config/config.js';
import { ITEMS, ITEM_RARITY } from '../config/items.js';
import {
  getWeaponSlotRect,
  getChoiceRect,
  getEquipSlotRect,
  getInventoryCellRect,
  getMineSlotRect,
  INVENTORY_GRID,
  MINE_PANEL,
} from '../utils/ui-layout.js';
import { WAVE_STATE } from '../game/wave-manager.js';

export class HudRenderer {
  constructor(game) {
    this.game = game;
  }

  render(ctx) {
    this._renderHUD(ctx);
    this._renderWaveInfo(ctx);
    this._renderBossBar(ctx);
    this._renderHealthBar(ctx);
    this._renderScrap(ctx);
    this._renderWeaponBar(ctx);
    this._renderEquipmentSlots(ctx);
    this._renderWeaponStats(ctx);
    this._renderInventory(ctx);
    this._renderMines(ctx);
    this._renderJoystick(ctx);
    if (this.game.waveManager?.isComplete) {
      this._renderVictoryOverlay(ctx);
    } else if (this.game.pendingChoice) {
      this._renderChoiceUI(ctx);
    } else {
      this._renderWaveBanner(ctx);
    }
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
    ctx.fillText(`1/2/3/4/5/Q — оружие  R — перезарядка  F — мина`, 6, 26);
  }

  _renderWaveInfo(ctx) {
    const wm = this.game.waveManager;
    if (!wm || wm.currentWave < 1) return;

    const def = wm.currentDefinition;
    const isBoss = !!def?.isBoss;

    const waveText = isBoss
      ? `ВОЛНА ${wm.currentWave}/${wm.totalWaves} — БОСС`
      : `ВОЛНА ${wm.currentWave}/${wm.totalWaves}`;

    const showEnemies =
      wm.state !== WAVE_STATE.INTERMISSION &&
      wm.state !== WAVE_STATE.VICTORY;

    const remaining = showEnemies ? wm.enemiesRemaining : 0;
    const enemyText = showEnemies ? `ВРАГОВ: ${remaining}` : '';
    const sep = ' · ';

    const color = isBoss ? '#d24a4a' : '#e8b44a';

    ctx.font = 'bold 8px monospace';
    ctx.textBaseline = 'top';

    const waveW  = ctx.measureText(waveText).width;
    const sepW   = showEnemies ? ctx.measureText(sep).width : 0;
    const enemyW = showEnemies ? ctx.measureText(enemyText).width : 0;
    const totalW = waveW + sepW + enemyW;

    const w = Math.max(totalW + 16, 72);
    const h = 14;
    const x = CONFIG.baseWidth / 2 - w / 2;
    const y = 6;

    ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
    ctx.fillRect(x, y, w, h);

    ctx.strokeStyle = color;
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);

    const textStart = CONFIG.baseWidth / 2 - totalW / 2;
    const ty = y + 3;

    ctx.textAlign = 'left';

    ctx.fillStyle = color;
    ctx.fillText(waveText, textStart, ty);

    if (showEnemies) {
      ctx.fillStyle = '#8a90a0';
      ctx.fillText(sep, textStart + waveW, ty);

      ctx.fillStyle = remaining === 0 ? '#4ec36b' : '#cfd3dc';
      ctx.fillText(enemyText, textStart + waveW + sepW, ty);
    }

    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
  }

  /**
   * Индикатор здоровья босса: широкая полоса вверху по центру под
   * заголовком волны. Показывает HP, фазу ярости и отметку порога смены фазы.
   */
  _renderBossBar(ctx) {
    const g = this.game;
    const boss = g.enemies?.find(e => e.type === 'boss' && !e.isDead);
    if (!boss) return;

    const bossDef = ENEMY_TYPES.boss;
    const enraged = !!boss._bossEnraged;
    const ratio = boss.maxHp > 0
      ? Math.max(0, Math.min(1, boss.hp / boss.maxHp))
      : 0;
    const threshold = bossDef.enrageThreshold ?? 0.6;

    const barW = 184;
    const barH = 18;
    const x = Math.round(CONFIG.baseWidth / 2 - barW / 2);
    const y = 24;

    // Фон + рамка (в ярости — оранжевая).
    const accent = enraged ? '#ff7a2b' : '#d24a4a';
    ctx.fillStyle = 'rgba(0, 0, 0, 0.65)';
    ctx.fillRect(x, y, barW, barH);

    ctx.strokeStyle = accent;
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, barW - 1, barH - 1);

    // Заголовок и численное HP.
    ctx.font = 'bold 7px monospace';
    ctx.textBaseline = 'top';
    ctx.textAlign = 'left';
    ctx.fillStyle = accent;
    ctx.fillText(enraged ? 'БОСС — ЯРОСТЬ' : 'БОСС', x + 4, y + 3);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#fff6d0';
    ctx.fillText(
      `${Math.max(0, Math.ceil(boss.hp))} / ${boss.maxHp}`,
      x + barW - 4, y + 3
    );

    // Полоса здоровья.
    const fillX = x + 4;
    const fillY = y + 12;
    const fillW = barW - 8;
    const fillH = 4;

    ctx.fillStyle = '#3a1414';
    ctx.fillRect(fillX, fillY, fillW, fillH);

    // В ярости полоса пульсирует, чтобы фаза читалась сразу.
    let fillColor = accent;
    if (enraged) {
      const pulse = 0.75 + 0.25 * Math.sin(boss._blinkPhase * 12);
      fillColor = `rgba(255, 122, 43, ${pulse.toFixed(2)})`;
    }
    ctx.fillStyle = fillColor;
    ctx.fillRect(fillX, fillY, Math.round(fillW * ratio), fillH);

    // Отметка порога смены фазы.
    const markX = Math.round(fillX + fillW * threshold);
    ctx.fillStyle = 'rgba(255, 240, 200, 0.75)';
    ctx.fillRect(markX, fillY, 1, fillH);

    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
  }

  _renderWaveBanner(ctx) {
    const wm = this.game.waveManager;
    if (!wm) return;

    const state = wm.state;
    let title = '';
    let sub = '';
    let color = '#e8b44a';
    let showProgress = false;
    let progress = 0;

    if (state === WAVE_STATE.INITIAL_DELAY) {
      const t = Math.max(0, wm.stateTimer);
      title = 'ПОДГОТОВКА';
      sub = `Первая волна через ${t.toFixed(1)}с`;
      color = '#4a9de8';
      showProgress = true;
      progress = CONFIG.waveInitialDelay > 0 ? 1 - t / CONFIG.waveInitialDelay : 1;
    } else if (state === WAVE_STATE.INTERMISSION) {
      const t = Math.max(0, wm.stateTimer);
      const next = wm.currentWave + 1;
      const nextDef = wm.definitions[next - 1];
      const label = nextDef?.label ? ` — ${nextDef.label}` : '';
      title = 'ВОЛНА ЗАЧИЩЕНА';
      sub = `Волна ${next}/${wm.totalWaves}${label} через ${t.toFixed(1)}с`;
      color = nextDef?.isBoss ? '#d24a4a' : '#e8b44a';

      const currentDef = wm.definitions[wm.currentWave - 1];
      const pauseTotal = currentDef?.pauseAfter ?? CONFIG.waveIntermission;
      showProgress = true;
      progress = pauseTotal > 0 ? 1 - t / pauseTotal : 1;
    } else {
      return;
    }

    const cx = CONFIG.baseWidth / 2;
    const cy = CONFIG.baseHeight / 2 - 40;
    const w = 260;
    const h = 56;

    ctx.fillStyle = 'rgba(0, 0, 0, 0.72)';
    ctx.fillRect(cx - w / 2, cy - h / 2, w, h);

    ctx.strokeStyle = color;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(cx - w / 2 + 0.5, cy - h / 2 + 0.5, w - 1, h - 1);

    ctx.font = 'bold 16px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = color;
    ctx.fillText(title, cx, cy - 10);

    ctx.font = '9px monospace';
    ctx.fillStyle = '#cfd3dc';
    ctx.fillText(sub, cx, cy + 10);

    if (showProgress) {
      const barW = w - 24;
      const barH = 3;
      const barX = cx - barW / 2;
      const barY = cy + h / 2 - 8;
      const r = Math.max(0, Math.min(1, progress));

      ctx.fillStyle = 'rgba(255, 255, 255, 0.15)';
      ctx.fillRect(barX, barY, barW, barH);
      ctx.fillStyle = color;
      ctx.fillRect(barX, barY, Math.round(barW * r), barH);
    }

    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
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

    if (g.player.shieldMax > 0) {
      const sr = g.player.shieldMax > 0 ? g.player.shield / g.player.shieldMax : 0;
      ctx.fillStyle = 'rgba(74, 157, 232, 0.25)';
      ctx.fillRect(barX, barY - 3, barW, 2);
      ctx.fillStyle = '#4a9de8';
      ctx.fillRect(barX, barY - 3, Math.round(barW * sr), 2);
    }

    ctx.fillStyle = '#fff6d0';
    ctx.font = '8px monospace';
    ctx.textBaseline = 'top';
    ctx.fillText(`${Math.max(0, Math.round(hp))}/${maxHp}`, barX + 2, barY + 1);
  }

  _renderScrap(ctx) {
    const g = this.game;
    const scrap = Number.isFinite(g.scrap) ? g.scrap : 0;
    const text = `МЕТАЛЛОЛОМ: ${scrap}`;

    ctx.font = 'bold 8px monospace';
    ctx.textBaseline = 'top';
    ctx.textAlign = 'left';

    const tw = ctx.measureText(text).width;
    const x = 6;
    const y = 58;
    const w = tw + 10;
    const h = 12;

    ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
    ctx.fillRect(x, y, w, h);

    ctx.strokeStyle = '#e8b44a';
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);

    ctx.fillStyle = '#e8b44a';
    ctx.fillText(text, x + 5, y + 3);
  }

  _renderWeaponBar(ctx) {
    const g = this.game;
    ctx.textBaseline = 'top';

    for (let i = 0; i < g.weaponOrder.length; i++) {
      const key = g.weaponOrder[i];
      const w = g.weapons[key];
      const unlocked = g.isWeaponUnlocked(key);
      const isActive = unlocked && key === g.currentWeaponKey;
      const r = getWeaponSlotRect(i);
      const { x, y, w: slotW, h: slotH } = r;

      ctx.fillStyle = !unlocked
        ? 'rgba(0, 0, 0, 0.45)'
        : isActive
          ? 'rgba(30, 25, 15, 0.85)'
          : 'rgba(0, 0, 0, 0.65)';
      ctx.fillRect(x, y, slotW, slotH);

      ctx.strokeStyle = !unlocked ? '#2a2f38' : isActive ? '#e8b44a' : '#3d4653';
      ctx.lineWidth = isActive ? 1.5 : 1;
      ctx.strokeRect(x - 0.5, y - 0.5, slotW + 1, slotH + 1);

      ctx.textAlign = 'left';
      ctx.font = 'bold 8px monospace';
      ctx.fillStyle = !unlocked ? '#3d4350' : isActive ? '#e8b44a' : '#5a5f6a';
      ctx.fillText(`${i + 1}`, x + 3, y + 3);

      ctx.font = '7px monospace';
      ctx.fillStyle = !unlocked ? '#4a5160' : isActive ? '#fff6d0' : '#8a90a0';
      ctx.fillText(w.name.slice(0, 10), x + 12, y + 3);

      ctx.textAlign = 'right';
      if (!unlocked) {
        ctx.font = 'bold 6px monospace';
        ctx.fillStyle = '#5a5f6a';
        ctx.fillText('ЗАКРЫТО', x + slotW - 3, y + 13);
      } else if (w.reloading) {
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

  /** Панель слотов оборудования. Клик по экипированному слоту — снять. */
  _renderEquipmentSlots(ctx) {
    const g = this.game;
    const eq = g.equipmentSystem;
    if (!eq) return;
    const defs = eq.getSlotDefinitions();

    ctx.textBaseline = 'top';

    for (let i = 0; i < defs.length; i++) {
      const slotDef = defs[i];
      const r = getEquipSlotRect(i);
      const { x, y, w, h } = r;
      const itemId = eq.getSlotItem(slotDef.key);
      const itemDef = itemId ? ITEMS[itemId] : null;
      const rarity = itemDef ? ITEM_RARITY[itemDef.rarity] : null;

      // Фон
      ctx.fillStyle = itemDef ? 'rgba(20, 25, 35, 0.85)' : 'rgba(0, 0, 0, 0.5)';
      ctx.fillRect(x, y, w, h);

      // Рамка
      ctx.strokeStyle = rarity ? rarity.border : '#2a2f3a';
      ctx.lineWidth = 1;
      ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);

      // Метка типа слота
      ctx.font = '5px monospace';
      ctx.textAlign = 'left';
      ctx.fillStyle = '#5a5f6a';
      ctx.fillText(slotDef.label, x + 2, y + 1);

      if (itemDef) {
        // Цветная полоса редкости снизу
        ctx.fillStyle = rarity.color;
        ctx.fillRect(x + 1, y + h - 3, w - 2, 2);

        // Название предмета
        ctx.font = 'bold 6px monospace';
        ctx.fillStyle = '#fff6d0';
        const maxChars = 11;
        const name = itemDef.name.length > maxChars
          ? itemDef.name.slice(0, maxChars)
          : itemDef.name;
        ctx.fillText(name, x + 2, y + 7);

        // Стаки
        const stacks = g.itemSystem.getStacks(itemId);
        if (stacks > 1) {
          ctx.font = 'bold 5px monospace';
          ctx.textAlign = 'right';
          ctx.fillStyle = '#e8b44a';
          ctx.fillText(`x${stacks}`, x + w - 2, y + 1);
          ctx.textAlign = 'left';
        }
      } else {
        ctx.font = '5px monospace';
        ctx.fillStyle = '#3d4653';
        ctx.fillText('—', x + 2, y + 7);
      }
    }

    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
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
    if (w.explosive)   rows.push(['ВЗРЫВ', `${w.explosionRadius}px / ${w.explosionDamage}`]);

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

  /**
   * Панель инвентаря: только НЕэкипированные предметы (экипированные
   * отображаются в панели слотов). Клик по предмету — экипировать.
   */
  _renderInventory(ctx) {
    const g = this.game;
    const equippedIds = g.equipmentSystem.getEquippedItemIds();
    const entries = g.itemSystem.getUnequippedEntries(equippedIds);
    if (entries.length === 0) return;

    const { cellW, cellH, cols, padY, padRight, innerPad } = INVENTORY_GRID;
    const panelW = cols * cellW + 4;
    const rows = Math.ceil(entries.length / cols);
    const panelH = rows * cellH + 4;
    const x = CONFIG.baseWidth - panelW - padRight;
    const y = padY;

    ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
    ctx.fillRect(x, y, panelW, panelH);
    ctx.strokeStyle = '#3d4653';
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, panelW - 1, panelH - 1);

    let idx = 0;
    for (const [id, stacks] of entries) {
      const def = ITEMS[id];
      if (!def) { idx++; continue; }
      const rarity = ITEM_RARITY[def.rarity];
      const cx = x + innerPad + (idx % cols) * cellW;
      const cy = y + innerPad + Math.floor(idx / cols) * cellH;

      ctx.fillStyle = rarity.border;
      ctx.fillRect(cx, cy, cellW - 2, cellH - 2);
      ctx.fillStyle = rarity.color;
      ctx.fillRect(cx + 2, cy + 2, cellW - 6, cellH - 6);

      if (stacks > 1) {
        ctx.font = 'bold 7px monospace';
        ctx.fillStyle = '#fff6d0';
        ctx.textAlign = 'right';
        ctx.textBaseline = 'bottom';
        ctx.fillText(`${stacks}`, cx + cellW - 4, cy + cellH - 3);
      }
      idx++;
    }
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
  }

  /**
   * Индикатор мин: иконки заряда + прогресс восстановления.
   * Расположен внизу по центру, не пересекается с джойстиками (они появляются
   * только при касании/клике и обычно не в этой точке).
   */
  _renderMines(ctx) {
    const g = this.game;
    const total = CONFIG.mineCount;
    const left = g.minesLeft;
    if (total <= 0) return;

    ctx.textBaseline = 'top';

    const first = getMineSlotRect(0);

    // Метка клавиши "F" слева от иконок.
    ctx.font = 'bold 7px monospace';
    ctx.textAlign = 'right';
    ctx.fillStyle = '#8a90a0';
    ctx.fillText('F', first.x - 3, first.y + 3);
    ctx.textAlign = 'left';

    for (let i = 0; i < total; i++) {
      const r = getMineSlotRect(i);
      const active = i < left;

      ctx.fillStyle = active ? 'rgba(30, 25, 15, 0.85)' : 'rgba(0, 0, 0, 0.5)';
      ctx.fillRect(r.x, r.y, r.w, r.h);

      ctx.strokeStyle = active ? '#e8b44a' : '#3d4653';
      ctx.lineWidth = 1;
      ctx.strokeRect(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1);

      if (active) {
        const cx = r.x + r.w / 2;
        const cy = r.y + r.h / 2;
        ctx.fillStyle = '#d24a4a';
        ctx.fillRect(Math.round(cx - 3), Math.round(cy - 3), 6, 6);
        ctx.fillStyle = '#ff3333';
        ctx.fillRect(Math.round(cx - 1), Math.round(cy - 1), 2, 2);
      }
    }

    // Прогресс восстановления следующей мины.
    if (left < total && g.mineRechargeTimer > 0) {
      const lastR = getMineSlotRect(total - 1);
      const barX = first.x;
      const barW = lastR.x + lastR.w - first.x;
      const barY = first.y + first.h + 1;
      const progress = Math.min(1, g.mineRechargeTimer / CONFIG.mineRechargeTime);

      ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
      ctx.fillRect(barX, barY, barW, 2);
      ctx.fillStyle = '#e8b44a';
      ctx.fillRect(barX, barY, Math.round(barW * progress), 2);
    }
  }

  _renderChoiceUI(ctx) {
    const choice = this.game.pendingChoice;
    if (!choice) return;

    ctx.fillStyle = 'rgba(0, 0, 0, 0.6)';
    ctx.fillRect(0, 0, CONFIG.baseWidth, CONFIG.baseHeight);

    const cx = CONFIG.baseWidth / 2;
    const pickedCount = choice.picked ? choice.picked.size : 0;
    const total = choice.picksTotal ?? 1;

    ctx.font = 'bold 12px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#e8b44a';
    ctx.fillText(`ВЫБЕРИТЕ УЛУЧШЕНИЯ  (${pickedCount}/${total})`, cx, 76);

    for (let i = 0; i < choice.items.length; i++) {
      const item = choice.items[i];
      const r = getChoiceRect(i, choice.items.length);
      this._renderChoiceCard(ctx, item, r, i);
    }

    ctx.font = '7px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#8a90a0';
    ctx.fillText('1 / 2 / 3 или клик — выбрать · ENTER / SPACE — подтвердить', cx, 200);

    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
  }

  _renderChoiceCard(ctx, item, r, index) {
    const rarity = ITEM_RARITY[item.rarity];
    const { x, y, w, h } = r;
    const choice = this.game.pendingChoice;
    const isPicked = !!choice?.picked?.has(index);

    ctx.fillStyle = isPicked ? 'rgba(15, 20, 25, 0.55)' : 'rgba(15, 20, 25, 0.95)';
    ctx.fillRect(x, y, w, h);

    ctx.strokeStyle = isPicked ? '#3d4653' : rarity.border;
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);

    ctx.fillStyle = isPicked ? '#3d4653' : rarity.color;
    ctx.fillRect(x + 2, y + 2, w - 4, 4);

    ctx.font = 'bold 9px monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillStyle = isPicked ? '#5a5f6a' : rarity.color;
    ctx.fillText(`[${index + 1}]`, x + 4, y + 8);

    ctx.font = 'bold 8px monospace';
    ctx.fillStyle = isPicked ? '#8a90a0' : '#fff6d0';
    ctx.fillText(item.name, x + 4, y + 22);

    const stacks = this.game.itemSystem.getStacks(item.id);
    if (stacks > 0) {
      ctx.font = '7px monospace';
      ctx.textAlign = 'right';
      ctx.fillStyle = isPicked ? '#5a5f6a' : '#e8b44a';
      ctx.fillText(`x${stacks}`, x + w - 4, y + 22);
      ctx.textAlign = 'left';
    }

    ctx.font = '7px monospace';
    ctx.fillStyle = isPicked ? '#5a5f6a' : '#8a90a0';
    this._wrapText(ctx, item.desc, x + 4, y + 34, w - 8, 8);

    if (isPicked) {
      ctx.fillStyle = 'rgba(78, 195, 107, 0.18)';
      ctx.fillRect(x + 1, y + 1, w - 2, h - 2);

      ctx.font = 'bold 10px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#4ec36b';
      ctx.fillText('✓ ВЫБРАНО', x + w / 2, y + h / 2);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
    }
  }

  _wrapText(ctx, text, x, y, maxWidth, lineHeight) {
    const words = text.split(' ');
    let line = '';
    let ly = y;
    for (const word of words) {
      const test = line ? `${line} ${word}` : word;
      if (ctx.measureText(test).width > maxWidth && line) {
        ctx.fillText(line, x, ly);
        line = word;
        ly += lineHeight;
      } else {
        line = test;
      }
    }
    if (line) ctx.fillText(line, x, ly);
  }

  _renderJoystick(ctx) {
    const g = this.game;
    if (g.waveManager?.isComplete) return;
    if (g.pendingChoice) return;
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

  _renderVictoryOverlay(ctx) {
    const g = this.game;
    const cx = CONFIG.baseWidth / 2;
    const cy = CONFIG.baseHeight / 2;

    ctx.fillStyle = 'rgba(0, 0, 0, 0.72)';
    ctx.fillRect(0, 0, CONFIG.baseWidth, CONFIG.baseHeight);

    const w = 280;
    const h = 150;
    const x = cx - w / 2;
    const y = cy - h / 2;

    ctx.fillStyle = 'rgba(15, 20, 15, 0.92)';
    ctx.fillRect(x, y, w, h);

    ctx.strokeStyle = '#4ec36b';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#4ec36b';
    ctx.font = 'bold 22px monospace';
    ctx.fillText('ПОБЕДА', cx, y + 28);

    ctx.fillStyle = '#cfd3dc';
    ctx.font = '9px monospace';
    ctx.fillText('Все волны пройдены!', cx, y + 48);

    const stats = [
      ['Время забега', `${g.runTime.toFixed(1)} с`],
      ['Уничтожено врагов', String(g.kills)],
      ['Металлолом', String(g.scrap)],
    ];
    ctx.font = '9px monospace';
    let sy = y + 70;
    for (const [label, value] of stats) {
      ctx.textAlign = 'left';
      ctx.fillStyle = '#8a90a0';
      ctx.fillText(label, x + 24, sy);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#fff6d0';
      ctx.fillText(value, x + w - 24, sy);
      sy += 14;
    }

    const btnW = 200;
    const btnH = 24;
    const btnX = cx - btnW / 2;
    const btnY = y + h - 40;
    const ready = g.victoryTimer >= CONFIG.victoryRestartDelay;

    ctx.fillStyle = ready ? 'rgba(78, 195, 107, 0.20)' : 'rgba(255, 255, 255, 0.06)';
    ctx.fillRect(btnX, btnY, btnW, btnH);

    ctx.strokeStyle = ready ? '#4ec36b' : '#3d4653';
    ctx.lineWidth = 1;
    ctx.strokeRect(btnX + 0.5, btnY + 0.5, btnW - 1, btnH - 1);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 9px monospace';
    ctx.fillStyle = ready ? '#4ec36b' : '#5a5f6a';
    ctx.fillText('НОВЫЙ ЗАБЕГ', cx, btnY + btnH / 2);

    ctx.font = '7px monospace';
    ctx.fillStyle = '#8a90a0';
    ctx.fillText('ENTER / SPACE / КЛИК', cx, btnY + btnH + 12);

    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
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