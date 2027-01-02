import { CONFIG, ENEMY_TYPES } from '../config/config.js';
import { ITEMS, ITEM_RARITY } from '../config/items.js';
import {
  HUD_LAYOUT,
  getWeaponSlotRect,
  getChoiceRect,
  getEquipSlotRect,
  INVENTORY_GRID,
  getMineSlotRect,
} from '../utils/ui-layout.js';
import { WAVE_STATE } from '../game/wave-manager.js';

export class HudRenderer {
  constructor(game) {
    this.game = game;
  }

  render(ctx) {
    ctx.save();

    this._renderLowHpVignette(ctx);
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
    if (!this.game.pendingChoice && this.game.state === 'playing') {
      this.game.pause.renderPauseButton(ctx);
    }

    if (this.game.pendingChoice) {
      this._renderChoiceUI(ctx);
    } else {
      this._renderWaveBanner(ctx);
    }

    ctx.restore();
  }

  // === Верхняя строка: волна и босс ===

  _renderWaveInfo(ctx) {
    const wm = this.game.waveManager;
    if (!wm || wm.currentWave < 1) return;

    const def = wm.currentDefinition;
    const isBoss = !!def?.isBoss;
    const bossDef = isBoss ? ENEMY_TYPES[def.bossType] : null;

    const showEnemies =
      wm.state !== WAVE_STATE.INTERMISSION &&
      wm.state !== WAVE_STATE.VICTORY;
    const remaining = showEnemies ? wm.enemiesRemaining : 0;

    const color = isBoss
      ? (bossDef?.bossBarColor ?? '#d24a4a')
      : '#e8b44a';

    // Короткие сегменты не дают плашке наехать на панель статов справа.
    const segments = [
      { text: `ВОЛНА ${wm.currentWave}/${wm.totalWaves}`, color },
    ];
    if (isBoss) {
      segments.push({ text: 'БОСС', color });
    }
    if (showEnemies) {
      segments.push({
        text: `ВРАГОВ: ${remaining}`,
        color: remaining === 0 ? '#4ec36b' : '#cfd3dc',
      });
    }

    const sep = ' · ';
    const maxW = HUD_LAYOUT.statsPanel.x
      - (HUD_LAYOUT.status.x + HUD_LAYOUT.status.w) - 12;

    ctx.textBaseline = 'top';

    let fontPx = 8;
    let sepW = 0;
    let widths = [];
    let totalW = 0;
    for (;;) {
      ctx.font = `bold ${fontPx}px monospace`;
      sepW = ctx.measureText(sep).width;
      widths = segments.map(s => ctx.measureText(s.text).width);
      totalW = widths.reduce((a, b) => a + b, 0)
        + sepW * Math.max(0, segments.length - 1);
      if (totalW + 16 <= maxW || fontPx <= 6) break;
      fontPx -= 1;
    }

    const w = Math.min(Math.max(totalW + 16, 72), maxW);
    const h = HUD_LAYOUT.waveInfo.h;
    const x = CONFIG.baseWidth / 2 - w / 2;
    const y = HUD_LAYOUT.waveInfo.y;

    ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
    ctx.fillRect(x, y, w, h);

    ctx.strokeStyle = color;
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);

    const textStart = CONFIG.baseWidth / 2 - totalW / 2;
    const ty = y + 3;

    ctx.textAlign = 'left';
    let tx = textStart;
    for (let i = 0; i < segments.length; i++) {
      if (i > 0) {
        ctx.fillStyle = '#8a90a0';
        ctx.fillText(sep, tx, ty);
        tx += sepW;
      }
      ctx.fillStyle = segments[i].color;
      ctx.fillText(segments[i].text, tx, ty);
      tx += widths[i];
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
    const boss = g.enemies?.find(e => ENEMY_TYPES[e.type]?.isBoss && !e.isDead);
    if (!boss) return;

    const bossDef = ENEMY_TYPES[boss.type] ?? ENEMY_TYPES.boss;
    const bossName = bossDef.bossName ?? 'БОСС';
    const enraged = !!boss._bossEnraged;
    const ratio = boss.maxHp > 0
      ? Math.max(0, Math.min(1, boss.hp / boss.maxHp))
      : 0;
    const threshold = bossDef.enrageThreshold ?? 0.6;

    const barW = HUD_LAYOUT.bossBar.w;
    const barH = HUD_LAYOUT.bossBar.h;
    const x = Math.round(CONFIG.baseWidth / 2 - barW / 2);
    const y = HUD_LAYOUT.bossBar.y;

    // Фон + рамка (в ярости — оранжевая, в обычной фазе — цвет босса).
    const accent = enraged ? '#ff7a2b' : (bossDef.bossBarColor ?? '#d24a4a');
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
    ctx.fillText(enraged ? `${bossName} — ЯРОСТЬ` : bossName, x + 4, y + 3);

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
      // У обычных волн label = «Волна N» — не дублируем номер волны.
      const label = nextDef?.isBoss ? ` — ${nextDef.label}` : '';
      const nextBossDef = nextDef?.isBoss ? ENEMY_TYPES[nextDef.bossType] : null;
      title = 'ВОЛНА ЗАЧИЩЕНА';
      sub = `Волна ${next}/${wm.totalWaves}${label} через ${t.toFixed(1)}с`;
      color = nextDef?.isBoss
        ? (nextBossDef?.bossBarColor ?? '#d24a4a')
        : '#e8b44a';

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

  // === Статус игрока (слева сверху) ===

  /** Мягкая красная виньетка при низком HP — сигнал опасности. */
  _renderLowHpVignette(ctx) {
    const p = this.game.player;
    if (!p || p.isDead || p.maxHp <= 0) return;

    const ratio = p.hp / p.maxHp;
    const dangerStart = 0.35;
    if (ratio > dangerStart) return;

    const severity = Math.min(1, (dangerStart - ratio) / dangerStart);
    const pulse = 0.7 + 0.3 * Math.sin((this.game.runTime ?? 0) * 6);
    const alpha = (0.07 + severity * 0.17) * pulse;

    const W = CONFIG.baseWidth;
    const H = CONFIG.baseHeight;
    const grad = ctx.createRadialGradient(
      W / 2, H / 2, Math.min(W, H) * 0.34,
      W / 2, H / 2, Math.max(W, H) * 0.62
    );
    grad.addColorStop(0, 'rgba(190, 36, 36, 0)');
    grad.addColorStop(1, `rgba(190, 36, 36, ${alpha.toFixed(3)})`);

    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);
  }

  _renderHealthBar(ctx) {
    const g = this.game;
    const s = HUD_LAYOUT.status;
    const barX = s.x;
    const barY = s.y;
    const barW = s.w;
    const barH = s.hpH;

    const hp = Math.max(0, g.player.hp);
    const maxHp = g.player.maxHp;
    const ratio = maxHp > 0 ? Math.max(0, Math.min(1, hp / maxHp)) : 0;

    // Подложка + фон.
    ctx.fillStyle = 'rgba(0, 0, 0, 0.6)';
    ctx.fillRect(barX - 1, barY - 1, barW + 2, barH + 2);
    ctx.fillStyle = '#2a1414';
    ctx.fillRect(barX, barY, barW, barH);

    let fillColor;
    if (ratio > 0.6) {
      fillColor = '#4ec36b';
    } else if (ratio > 0.3) {
      fillColor = '#e8b44a';
    } else {
      const pulse = 0.7 + 0.3 * Math.sin((g.runTime ?? 0) * 8);
      fillColor = `rgba(210, 74, 74, ${pulse.toFixed(2)})`;
    }

    const fillW = Math.round(barW * ratio);
    ctx.fillStyle = fillColor;
    ctx.fillRect(barX, barY, fillW, barH);

    // Верхний блик для читаемости заполнения.
    if (fillW > 0) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
      ctx.fillRect(barX, barY, fillW, 2);
    }

    ctx.strokeStyle = '#0d0d12';
    ctx.lineWidth = 1;
    ctx.strokeRect(barX - 0.5, barY - 0.5, barW + 1, barH + 1);

    // Численное HP с тенью.
    const hpText = `HP ${Math.ceil(hp)}/${maxHp}`;
    ctx.font = 'bold 7px monospace';
    ctx.textBaseline = 'top';
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(0, 0, 0, 0.75)';
    ctx.fillText(hpText, barX + 5, barY + 3);
    ctx.fillStyle = '#fff6d0';
    ctx.fillText(hpText, barX + 4, barY + 2);

    // Щит: числом в правой части HP-бара и тонкой полосой под ним.
    if (g.player.shieldMax > 0) {
      const shield = Math.max(0, g.player.shield);
      const sr = Math.max(0, Math.min(1, shield / g.player.shieldMax));

      ctx.textAlign = 'right';
      ctx.fillStyle = 'rgba(0, 0, 0, 0.75)';
      ctx.fillText(`+${Math.ceil(shield)}`, barX + barW - 3, barY + 3);
      ctx.fillStyle = '#7ec0ff';
      ctx.fillText(`+${Math.ceil(shield)}`, barX + barW - 4, barY + 2);
      ctx.textAlign = 'left';

      const sy = s.shieldY;
      const sh = s.shieldH;
      ctx.fillStyle = 'rgba(10, 20, 32, 0.85)';
      ctx.fillRect(barX, sy, barW, sh);
      ctx.fillStyle = '#4a9de8';
      ctx.fillRect(barX, sy, Math.round(barW * sr), sh);
    }
  }

  _renderScrap(ctx) {
    const g = this.game;
    const s = HUD_LAYOUT.status;
    const scrap = Number.isFinite(g.scrap) ? g.scrap : 0;
    const text = `МЕТАЛЛОЛОМ: ${scrap}`;

    ctx.font = 'bold 8px monospace';
    ctx.textBaseline = 'top';
    ctx.textAlign = 'left';

    const tw = ctx.measureText(text).width;
    const x = s.x;
    const y = s.scrapY;
    const h = s.scrapH;
    const w = tw + 20;

    ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
    ctx.fillRect(x, y, w, h);

    ctx.strokeStyle = '#e8b44a';
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);

    // Пиктограмма металлолома.
    ctx.fillStyle = '#b8862d';
    ctx.fillRect(x + 4, y + 3, 6, 6);
    ctx.fillStyle = '#fff0b8';
    ctx.fillRect(x + 5, y + 4, 2, 2);

    ctx.fillStyle = '#e8b44a';
    ctx.fillText(text, x + 14, y + 3);
  }

  // === Оружие и снаряжение ===

  _renderWeaponBar(ctx) {
    const g = this.game;
    ctx.textBaseline = 'top';

    for (let i = 0; i < g.weaponOrder.length; i++) {
      const key = g.weaponOrder[i];
      const w = g.weapons[key];
      const unlocked = g.isWeaponUnlocked(key);
      const isActive = unlocked && key === g.currentWeaponKey;
      const r = getWeaponSlotRect(i, g.weaponOrder.length);
      const { x, y, w: slotW, h: slotH } = r;
      const compact = slotW < 56;

      ctx.fillStyle = !unlocked
        ? 'rgba(0, 0, 0, 0.45)'
        : isActive
          ? 'rgba(30, 25, 15, 0.9)'
          : 'rgba(0, 0, 0, 0.65)';
      ctx.fillRect(x, y, slotW, slotH);

      ctx.strokeStyle = !unlocked ? '#2a2f38' : isActive ? '#e8b44a' : '#3d4653';
      ctx.lineWidth = isActive ? 1.5 : 1;
      ctx.strokeRect(x - 0.5, y - 0.5, slotW + 1, slotH + 1);

      // Активная вкладка слева.
      if (isActive) {
        ctx.fillStyle = '#e8b44a';
        ctx.fillRect(x + 1, y + 2, 2, slotH - 4);
      }

      ctx.textAlign = 'left';
      ctx.font = `bold ${compact ? 7 : 8}px monospace`;
      ctx.fillStyle = !unlocked ? '#3d4350' : isActive ? '#e8b44a' : '#5a5f6a';
      ctx.fillText(`${i + 1}`, x + (compact ? 3 : 4), y + 2);

      ctx.font = `${compact ? 6 : 7}px monospace`;
      ctx.fillStyle = !unlocked ? '#4a5160' : isActive ? '#fff6d0' : '#8a90a0';
      const nameX = x + (compact ? 9 : 13);
      const nameMaxW = x + slotW - 3 - nameX;
      ctx.fillText(
        this._truncateText(ctx, w.name, nameMaxW),
        nameX,
        y + 3
      );

      ctx.textAlign = 'right';
      const statusY = y + slotH - 10;
      if (!unlocked) {
        ctx.font = 'bold 6px monospace';
        ctx.fillStyle = '#5a5f6a';
        ctx.fillText('ЗАКРЫТО', x + slotW - 3, statusY);
      } else if (w.reloading) {
        ctx.font = 'bold 6px monospace';
        ctx.fillStyle = '#e8b44a';
        ctx.fillText('ПЕРЕЗАР.', x + slotW - 3, statusY);

        const prog = w.getReloadProgress();
        ctx.fillStyle = '#3a1a1a';
        ctx.fillRect(x + 2, y + slotH - 4, slotW - 4, 2);
        ctx.fillStyle = '#e8b44a';
        ctx.fillRect(x + 2, y + slotH - 4, Math.round((slotW - 4) * prog), 2);
      } else {
        ctx.font = '6px monospace';
        const low = w.ammo <= w.magazineSize * 0.25;
        ctx.fillStyle = w.ammo === 0  ? '#d24a4a'
                      : low           ? '#e8b44a'
                      : (isActive     ? '#cfd3dc' : '#8a90a0');
        ctx.fillText(`${w.ammo}/${w.magazineSize}`, x + slotW - 3, statusY);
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
      ctx.fillStyle = itemDef ? 'rgba(20, 25, 35, 0.88)' : 'rgba(0, 0, 0, 0.5)';
      ctx.fillRect(x, y, w, h);

      // Рамка
      ctx.strokeStyle = rarity ? rarity.border : '#2a2f3a';
      ctx.lineWidth = 1;
      ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);

      // Метка типа слота
      ctx.font = '6px monospace';
      ctx.textAlign = 'left';
      ctx.fillStyle = '#6b7280';
      ctx.fillText(slotDef.label, x + 3, y + 1);

      if (itemDef) {
        // Цветная полоса редкости снизу
        ctx.fillStyle = rarity.color;
        ctx.fillRect(x + 1, y + h - 3, w - 2, 2);

        // Название предмета
        ctx.font = 'bold 7px monospace';
        ctx.fillStyle = '#fff6d0';
        ctx.fillText(
          this._truncateText(ctx, itemDef.name, w - 6),
          x + 3, y + 8
        );

        // Стаки
        const stacks = g.itemSystem.getStacks(itemId);
        if (stacks > 1) {
          ctx.font = 'bold 6px monospace';
          ctx.textAlign = 'right';
          ctx.fillStyle = '#e8b44a';
          ctx.fillText(`x${stacks}`, x + w - 3, y + 1);
          ctx.textAlign = 'left';
        }
      } else {
        ctx.font = '7px monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#3d4653';
        ctx.fillText('—', x + w / 2, y + 8);
        ctx.textAlign = 'left';
      }
    }

    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
  }

  _renderWeaponStats(ctx) {
    const g = this.game;
    const w = g.weapon;
    const panel = HUD_LAYOUT.statsPanel;

    const panelW  = panel.w;
    const panelX  = panel.x;
    const panelY  = panel.y;
    const rowH    = 9;
    const headerH = panel.headerH;

    const rows = [];
    rows.push(['УРОН',        String(w.damage)]);
    rows.push(['ТЕМП',        w.fireRate.toFixed(1) + '/с']);
    rows.push(['МАГАЗИН',     String(w.magazineSize)]);
    rows.push(['ПЕРЕЗАРЯДКА', w.reloadTime.toFixed(1) + 'с']);

    if (w.pellets > 1) rows.push(['ДРОБЬ', w.pellets + '×']);
    if (w.pierce) {
      const pierceLabel = w.pierceCount >= 999 ? '∞' : `${w.pierceCount + 1} цел.`;
      rows.push(['ПРОБИТИЕ', pierceLabel]);
    }
    if (w.explosive)   rows.push(['ВЗРЫВ', `${w.explosionRadius}px / ${w.explosionDamage}`]);
    if (w.chainChance > 0) {
      rows.push(['ЦЕПЬ', `${Math.round(w.chainChance * 100)}% / ${w.chainRadius}px`]);
    }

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

    ctx.font = 'bold 8px monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillStyle = w.color;
    ctx.fillText(
      this._truncateText(ctx, w.name.toUpperCase(), panelW - 16),
      panelX + 11, panelY + 3
    );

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
    if (!g.equipmentSystem) return;
    const equippedIds = g.equipmentSystem.getEquippedItemIds();
    const entries = g.itemSystem.getUnequippedEntries(equippedIds)
      .slice(0, INVENTORY_GRID.maxCells);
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

    const cellWInner = cellW - 2;
    const cellHInner = cellH - 2;

    let idx = 0;
    for (const [id, stacks] of entries) {
      const def = ITEMS[id];
      if (!def) { idx++; continue; }
      const rarity = ITEM_RARITY[def.rarity];
      const cx = x + innerPad + (idx % cols) * cellW;
      const cy = y + innerPad + Math.floor(idx / cols) * cellH;

      // Фон ячейки + цветная рамка редкости.
      ctx.fillStyle = 'rgba(14, 19, 27, 0.9)';
      ctx.fillRect(cx, cy, cellWInner, cellHInner);
      ctx.fillStyle = rarity.color;
      ctx.fillRect(cx, cy, 2, cellHInner);

      ctx.strokeStyle = rarity.border;
      ctx.lineWidth = 1;
      ctx.strokeRect(cx + 0.5, cy + 0.5, cellWInner - 1, cellHInner - 1);

      // Короткое название предмета.
      ctx.font = '5px monospace';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillStyle = '#dfe3ec';
      ctx.fillText(
        this._truncateText(ctx, def.name, cellWInner - 7),
        cx + 4, cy + 3
      );

      if (stacks > 1) {
        ctx.font = 'bold 6px monospace';
        ctx.fillStyle = '#e8b44a';
        ctx.textAlign = 'right';
        ctx.textBaseline = 'bottom';
        ctx.fillText(`x${stacks}`, cx + cellWInner - 2, cy + cellHInner - 2);
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
      }
      idx++;
    }
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
  }

  /**
   * Индикатор мин: иконки заряда + прогресс восстановления.
   * Расположен внизу по центру; по нажатию на панель (и по F) ставится мина.
   */
  _renderMines(ctx) {
    const g = this.game;
    const total = CONFIG.mineCount;
    const left = g.minesLeft;
    if (total <= 0) return;

    ctx.textBaseline = 'top';

    const first = getMineSlotRect(0);

    // Клавиша-метка «F» слева от иконок (на мобильном работает тап по панели).
    const keyW = 10;
    const keyH = 10;
    const keyX = first.x - keyW - 3;
    const keyY = first.y + 1;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
    ctx.fillRect(keyX, keyY, keyW, keyH);
    ctx.strokeStyle = '#5a5f6a';
    ctx.lineWidth = 1;
    ctx.strokeRect(keyX + 0.5, keyY + 0.5, keyW - 1, keyH - 1);
    ctx.font = 'bold 7px monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#cfd3dc';
    ctx.fillText('F', keyX + keyW / 2, keyY + 2);
    ctx.textAlign = 'left';

    for (let i = 0; i < total; i++) {
      const r = getMineSlotRect(i);
      const active = i < left;

      ctx.fillStyle = active ? 'rgba(30, 25, 15, 0.9)' : 'rgba(0, 0, 0, 0.5)';
      ctx.fillRect(r.x, r.y, r.w, r.h);

      ctx.strokeStyle = active ? '#e8b44a' : '#3d4653';
      ctx.lineWidth = 1;
      ctx.strokeRect(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1);

      if (active) {
        const cx = r.x + r.w / 2;
        const cy = r.y + r.h / 2;
        ctx.fillStyle = '#b83a3a';
        ctx.fillRect(Math.round(cx - 3), Math.round(cy - 3), 6, 6);
        ctx.fillStyle = '#ff4a4a';
        ctx.fillRect(Math.round(cx - 1), Math.round(cy - 1), 2, 2);
      }
    }

    // Прогресс восстановления следующей мины.
    if (left < total && g.mineRechargeTimer > 0) {
      const lastR = getMineSlotRect(total - 1);
      const barX = first.x;
      const barW = lastR.x + lastR.w - first.x;
      const barY = first.y + first.h + 2;
      const progress = Math.min(1, g.mineRechargeTimer / CONFIG.mineRechargeTime);

      ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
      ctx.fillRect(barX, barY, barW, 2);
      ctx.fillStyle = '#e8b44a';
      ctx.fillRect(barX, barY, Math.round(barW * progress), 2);
    }
  }

  // === Выбор улучшения ===

  _renderChoiceUI(ctx) {
    const choice = this.game.pendingChoice;
    if (!choice) return;

    ctx.fillStyle = 'rgba(0, 0, 0, 0.62)';
    ctx.fillRect(0, 0, CONFIG.baseWidth, CONFIG.baseHeight);

    const cx = CONFIG.baseWidth / 2;
    const pickedCount = choice.picked ? choice.picked.size : 0;
    const total = choice.picksTotal ?? 1;
    const firstRect = getChoiceRect(0, 1);

    ctx.font = 'bold 12px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#e8b44a';
    ctx.fillText(
      `ВЫБЕРИТЕ УЛУЧШЕНИЯ  (${pickedCount}/${total})`,
      cx,
      firstRect.y - 16
    );

    for (let i = 0; i < choice.items.length; i++) {
      const item = choice.items[i];
      const r = getChoiceRect(i, choice.items.length);
      this._renderChoiceCard(ctx, item, r, i);
    }

    ctx.font = '7px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#8a90a0';
    ctx.fillText(
      'Клик / 1–3 — выбрать · ENTER / SPACE — подтвердить',
      cx,
      firstRect.y + firstRect.h + 12
    );

    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
  }

  _renderChoiceCard(ctx, item, r, index) {
    const rarity = ITEM_RARITY[item.rarity];
    const { x, y, w, h } = r;
    const choice = this.game.pendingChoice;
    const isPicked = !!choice?.picked?.has(index);

    ctx.fillStyle = isPicked ? 'rgba(15, 20, 25, 0.55)' : 'rgba(15, 20, 25, 0.96)';
    ctx.fillRect(x, y, w, h);

    ctx.strokeStyle = isPicked ? '#4ec36b' : rarity.border;
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);

    ctx.fillStyle = isPicked ? '#3d4653' : rarity.color;
    ctx.fillRect(x + 2, y + 2, w - 4, 4);

    // Номер выбора + редкость.
    ctx.font = 'bold 9px monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillStyle = isPicked ? '#5a5f6a' : rarity.color;
    ctx.fillText(`[${index + 1}]`, x + 5, y + 9);

    ctx.font = 'bold 6px monospace';
    ctx.textAlign = 'right';
    ctx.fillStyle = isPicked ? '#3d4653' : rarity.color;
    ctx.fillText(rarity.label.toUpperCase(), x + w - 5, y + 11);
    ctx.textAlign = 'left';

    // Название: при нехватке места переходим на 7px.
    const stacks = this.game.itemSystem.getStacks(item.id);
    const stackW = stacks > 0 ? 16 : 0;
    const nameMaxW = w - 10 - stackW;
    let nameFont = 8;
    ctx.font = `bold ${nameFont}px monospace`;
    if (ctx.measureText(item.name).width > nameMaxW) nameFont = 7;
    ctx.font = `bold ${nameFont}px monospace`;
    ctx.fillStyle = isPicked ? '#8a90a0' : '#fff6d0';
    ctx.fillText(
      this._truncateText(ctx, item.name, nameMaxW),
      x + 5, y + 23
    );

    if (stacks > 0) {
      ctx.font = 'bold 7px monospace';
      ctx.textAlign = 'right';
      ctx.fillStyle = isPicked ? '#5a5f6a' : '#e8b44a';
      ctx.fillText(`x${stacks}`, x + w - 5, y + 24);
      ctx.textAlign = 'left';
    }

    ctx.font = '7px monospace';
    ctx.fillStyle = isPicked ? '#5a5f6a' : '#9aa1b2';
    this._wrapText(ctx, item.desc, x + 5, y + 38, w - 10, 9, 8);

    if (isPicked) {
      ctx.fillStyle = 'rgba(78, 195, 107, 0.16)';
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

  // === Вспомогательные методы ===

  _truncateText(ctx, text, maxWidth) {
    if (maxWidth <= 0) return '';
    if (ctx.measureText(text).width <= maxWidth) return text;

    const ellipsis = '…';
    let cut = text;
    while (cut.length > 1 && ctx.measureText(cut + ellipsis).width > maxWidth) {
      cut = cut.slice(0, -1);
    }
    return cut + ellipsis;
  }

  _wrapText(ctx, text, x, y, maxWidth, lineHeight, maxLines = Infinity) {
    const words = text.split(' ');
    const lines = [];
    let line = '';
    for (const word of words) {
      const test = line ? `${line} ${word}` : word;
      if (ctx.measureText(test).width > maxWidth && line) {
        lines.push(line);
        line = word;
      } else {
        line = test;
      }
    }
    if (line) lines.push(line);

    if (lines.length > maxLines) {
      const kept = lines.slice(0, maxLines);
      kept[maxLines - 1] = this._truncateText(
        ctx,
        `${kept[maxLines - 1]} …`,
        maxWidth
      );
      lines.length = 0;
      lines.push(...kept);
    }

    for (let i = 0; i < lines.length; i++) {
      ctx.fillText(lines[i], x, y + i * lineHeight);
    }
  }

  // === Джойстики ===

  _renderJoystick(ctx) {
    const g = this.game;
    if (g.pendingChoice || g.state === 'pause') return;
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
}
