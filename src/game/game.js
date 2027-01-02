import { CONFIG, ENEMY_TYPES } from '../config/config.js';
import { WEAPONS, WEAPON_UNLOCK_COSTS } from '../config/weapons.js';
import { ITEMS, SYNERGIES, UNLOCK_COSTS } from '../config/items.js';
import { HULLS, HULL_ORDER, DEFAULT_HULL_ID } from '../config/hulls.js';
import { ARENAS, ARENA_ORDER, DEFAULT_ARENA_ID, getArenaDefinition } from '../config/arenas.js';
import { clamp } from '../utils/math.js';
import {
  getWeaponSlotRect,
  getChoiceRect,
  getEquipSlotRect,
  getInventoryCellRect,
  getMineButtonRect,
  getGarageSlotRect,
  getGarageCatalogRect,
  getGarageHullRect,
  getGarageArenaRect,
  getShopOfferRect,
  getShopTabRect,
  getVolumeSegmentRect,
  INVENTORY_GRID,
  MENU_LAYOUT,
  GARAGE_LAYOUT,
  SHOP_LAYOUT,
  RESULTS_LAYOUT,
  PAUSE_LAYOUT,
  TUTORIAL_LAYOUT,
  HUD_LAYOUT,
} from '../utils/ui-layout.js';
import { Player } from '../entities/player.js';
import { Weapon } from '../entities/weapon.js';
import { ItemPickup } from '../entities/item-pickup.js';
import { Mine } from '../entities/mine.js';
import { EffectsManager } from '../fx/effects-manager.js';
import { renderEnvironmentEffects } from '../fx/environment-effects.js';
import { renderArena } from '../render/arena-renderer.js';
import { HudRenderer } from '../render/hud-renderer.js';
import { MenuRenderer } from '../render/menu-renderer.js';
import { GarageRenderer } from '../render/garage-renderer.js';
import { ShopRenderer } from '../render/shop-renderer.js';
import { ResultsRenderer } from '../render/results-renderer.js';
import { PauseRenderer } from '../render/pause-renderer.js';
import { TutorialRenderer, TUTORIAL_PAGE_COUNT } from '../render/tutorial-renderer.js';
import { SpawnManager } from './spawn-manager.js';
import { WaveManager } from './wave-manager.js';
import { ModifierSystem } from '../systems/modifier-system.js';
import { ItemSystem } from '../systems/item-system.js';
import { PartsPool } from '../systems/parts-pool.js';
import { EquipmentSystem, SLOT_DEFINITIONS } from '../systems/equipment-system.js';
import { SaveSystem } from '../systems/save-system.js?v=5';

const SHIELD_REGEN_INTERVAL = 8; // сек между восстановлениями щита
const MAX_EXPLOSION_CHAIN = 5;   // предохранитель от бесконечной цепной реакции
const CHAIN_TARGET_COOLDOWN = 0.2; // сек — один враг не получает молнию чаще
const CHAIN_DAMAGE_FALLOFF = 0.75; // множитель урона на каждом следующем прыжке
const CHAIN_RADIUS_FALLOFF = 0.85; // множитель радиуса на каждом следующем прыжке

export class Game {
  constructor(screen, input, sound) {
    this.screen = screen;
    this.input = input;
    this.sound = sound;

    this.world = {
      width:  CONFIG.arenaCols * CONFIG.tileSize,
      height: CONFIG.arenaRows * CONFIG.tileSize,
    };

    this.player = new Player(this.world.width / 2, this.world.height / 2);
    this.camera = { x: 0, y: 0 };

    // Оружие строится из реестра WEAPONS: порядок ключей задаёт слоты HUD.
    this.weapons = {};
    this.weaponOrder = Object.keys(WEAPONS);
    for (const key of this.weaponOrder) {
      this.weapons[key] = new Weapon(WEAPONS[key]);
    }
    this.currentWeaponKey = 'machineGun';

    this._registerWeaponSlotButtons();

    // Постоянный прогресс: загружается из localStorage один раз при старте.
    this.saveSystem = new SaveSystem();
    const progress = this.saveSystem.load();
    this.sound.applySettings({
      volume: progress.soundVolume,
      muted: progress.soundMuted,
    });

    // Награда за забег (металлолом), постоянный металлолом и разблокировки.
    this.scrap = 0;
    this.totalScrap = progress.totalScrap;
    this.unlockedItems = new Set(progress.unlockedItems);
    this.unlockedWeapons = new Set(progress.unlockedWeapons);
    this.selectedHullId = progress.selectedHull ?? DEFAULT_HULL_ID;
    this.selectedArenaId = ARENAS[progress.selectedArena]
      ? progress.selectedArena
      : DEFAULT_ARENA_ID;
    this.currentArenaId = this.selectedArenaId;

    // Система предметов, слотов и модификаторов
    this.itemSystem = new ItemSystem();
    this.partsPool = new PartsPool(this.itemSystem, (id) => this.isItemUnlocked(id));
    this.equipmentSystem = new EquipmentSystem();
    // Сборка из гаража: хранится между забегами и применяется в начале каждого.
    this.garageEquipment = new EquipmentSystem();
    this._restoreGarageLoadout(progress.garageLoadout);
    this.garageSelectedItem = null;
    this.garagePreview = null;
    this.modifierSystem = new ModifierSystem();
    this.itemPickups = [];
    this.pendingChoice = null;
    this._pendingExplosions = [];
    this._shieldRegenTimer = 0;
    this._pulseTimer = 0;
    this.playerStats = null;
    this.weaponStats = {};
    this._recomputeStats();
    this._registerChoiceButtons();
    this._registerEquipmentButtons();
    this._registerMineButton();
    this._registerPauseButtons();

    this.bullets = [];
    this.muzzleFlash = 0;

    this.enemies = [];

    // Мины (способность игрока)
    this.mines = [];
    this.minesLeft = CONFIG.mineCount;
    this.mineRechargeTimer = 0;

    // Низкоуровневый спавнер и высокоуровневый менеджер волн.
    this.spawnManager = new SpawnManager({
      points: getArenaDefinition(this.currentArenaId).spawnPoints,
    });
    this.arenaHazards = [];
    this.arenaTime = 0;
    this.waveManager = new WaveManager({
      spawnManager: this.spawnManager,
      onWaveStart:         (n, def) => this._onWaveStart(n, def),
      onWaveComplete:      (n)      => this._onWaveComplete(n),
      onAllWavesComplete:  ()       => this._onAllWavesComplete(),
      onIntermissionStart: (next)   => this._onIntermissionStart(next),
      onIntermissionEnd:   (next)   => this._onIntermissionEnd(next),
    });

    this.effects = new EffectsManager();
    this.hud = new HudRenderer(this);
    this.menu = new MenuRenderer(this);
    this.garage = new GarageRenderer(this);
    this.shop = new ShopRenderer(this);
    this.results = new ResultsRenderer(this);
    this.pause = new PauseRenderer(this);
    this.tutorial = new TutorialRenderer(this);

    // Результат завершённого забега (победа/поражение).
    this.runResult = null;
    this.resultsTimer = 0;
    this.runTime = 0;
    this.kills = 0;

    // Главное меню: забег не запускается, пока игрок не начнёт игру.
    // Новый игрок сначала видит обучающий экран; постоянный флаг хранится в сохранении.
    this.state = 'menu';
    this.menuPanel = 'main';
    this.pausePanel = 'main';
    this.menuFocus = 0;
    this.menuTime = 0;
    this._menuFocusBeforeControls = 0;
    this._menuFocusBeforeSound = 0;
    this.tutorialCompleted = progress.tutorialCompleted === true;
    this.tutorialPage = 0;
    this.tutorialTime = 0;
    this.tutorialReturn = 'menu';
    this.shopTab = 'weapons';
    this.shopSelectedItem = null;
    this._registerMenuButtons();
    this._registerSoundButtons();
    this._registerTutorialButtons();
    this._registerGarageButtons();
    this._registerShopButtons();
    this._registerResultsButtons();
    if (!this.tutorialCompleted) {
      this.state = 'tutorial';
      this.input.setActiveUIGroup('tutorial');
    } else {
      this.input.setActiveUIGroup('menu');
    }
    this.sound.setMusicMode('menu');

    this.lastTime = performance.now();
    this.raf = this.raf.bind(this);
    requestAnimationFrame(this.raf);
  }

  get weapon() {
    return this.weapons[this.currentWeaponKey];
  }

  // === Главное меню ===

  _registerMenuButtons() {
    const play = MENU_LAYOUT.playButton;
    this.input.addUIButton(play.x, play.y, play.w, play.h, () => {
      if (this.state !== 'menu' || this.menuPanel !== 'main') return;
      this._openGarage();
    }, 'menu');

    const controls = MENU_LAYOUT.controlsButton;
    this.input.addUIButton(controls.x, controls.y, controls.w, controls.h, () => {
      if (this.state !== 'menu' || this.menuPanel !== 'main') return;
      this._openMenuControls();
    }, 'menu');

    const sound = MENU_LAYOUT.soundButton;
    this.input.addUIButton(sound.x, sound.y, sound.w, sound.h, () => {
      if (this.state !== 'menu' || this.menuPanel !== 'main') return;
      this._openMenuSound();
    }, 'menu');

    const back = MENU_LAYOUT.controlsBackButton;
    this.input.addUIButton(back.x, back.y, back.w, back.h, () => {
      if (this.state !== 'menu' || this.menuPanel !== 'controls') return;
      this._closeMenuControls();
    }, 'menu-controls');

    const tutorial = MENU_LAYOUT.controlsTutorialButton;
    this.input.addUIButton(tutorial.x, tutorial.y, tutorial.w, tutorial.h, () => {
      if (this.state !== 'menu' || this.menuPanel !== 'controls') return;
      this._openTutorial('controls');
    }, 'menu-controls');
  }

  _openMenuControls() {
    this._menuFocusBeforeControls = this.menuFocus;
    this.menuPanel = 'controls';
    this.input.setActiveUIGroup('menu-controls');
    this.sound.playUIClick();
  }

  _closeMenuControls() {
    this.menuPanel = 'main';
    this.menuFocus = this._menuFocusBeforeControls ?? 0;
    this.input.setActiveUIGroup('menu');
    this.sound.playUIClick();
  }

  _openMenuSound() {
    if (this.state !== 'menu' || this.menuPanel !== 'main') return;
    this._menuFocusBeforeSound = this.menuFocus;
    this.menuPanel = 'sound';
    this.input.setActiveUIGroup('sound');
    this.sound.playUIClick();
  }

  _moveMenuFocus(delta) {
    const count = 3;
    this.menuFocus = (this.menuFocus + delta + count) % count;
    this.sound.playUIClick();
  }

  _activateMenuFocus() {
    if (this.menuFocus === 0) {
      this._openGarage();
      return;
    }
    if (this.menuFocus === 1) {
      this._openMenuControls();
      return;
    }
    this._openMenuSound();
  }

  // === Обучение ===

  _registerTutorialButtons() {
    const next = TUTORIAL_LAYOUT.nextButton;
    this.input.addUIButton(next.x, next.y, next.w, next.h, () => {
      this._tutorialNext();
    }, 'tutorial');

    const back = TUTORIAL_LAYOUT.backButton;
    this.input.addUIButton(back.x, back.y, back.w, back.h, () => {
      this._tutorialPrev();
    }, 'tutorial');

    const skip = TUTORIAL_LAYOUT.skipButton;
    this.input.addUIButton(skip.x, skip.y, skip.w, skip.h, () => {
      this._finishTutorial();
    }, 'tutorial');
  }

  /** Открыть обучение из меню (первый запуск или повторно из «Управления»). */
  _openTutorial(returnTo = 'menu') {
    if (this.state !== 'menu') return;
    this.tutorialReturn = returnTo;
    this.tutorialPage = 0;
    this.tutorialTime = 0;
    this.menuPanel = 'main';
    this.state = 'tutorial';
    this.input.setActiveUIGroup('tutorial');
    this.sound.playUIClick();
  }

  _tutorialNext() {
    if (this.state !== 'tutorial') return;
    if (this.tutorialPage < TUTORIAL_PAGE_COUNT - 1) {
      this.tutorialPage += 1;
      this.sound.playUIClick();
      return;
    }
    this._finishTutorial();
  }

  _tutorialPrev() {
    if (this.state !== 'tutorial' || this.tutorialPage <= 0) return;
    this.tutorialPage -= 1;
    this.sound.playUIClick();
  }

  /** Завершить обучение (в том числе досрочно) и запомнить это в сохранении. */
  _finishTutorial() {
    if (this.state !== 'tutorial') return;

    if (!this.tutorialCompleted) {
      this.tutorialCompleted = true;
      this._persistProgress();
    }

    const returnToControls = this.tutorialReturn === 'controls';
    this.tutorialReturn = 'menu';
    this.state = 'menu';
    this.menuPanel = returnToControls ? 'controls' : 'main';
    this.menuFocus = returnToControls ? 1 : 0;
    this.input.setActiveUIGroup(returnToControls ? 'menu-controls' : 'menu');
    this.sound.playUIClick();
  }

  _updateTutorial(dt) {
    this.menuTime += dt;
    this.tutorialTime += dt;
    this.player.updateAnimation(dt);

    if (
      this.input.wasPressed('ArrowRight') ||
      this.input.wasPressed('Enter') ||
      this.input.wasPressed('Space')
    ) {
      this._tutorialNext();
      return;
    }
    if (this.input.wasPressed('ArrowLeft')) {
      this._tutorialPrev();
      return;
    }
    if (this.input.wasPressed('Escape') || this.input.wasPressed('Backspace')) {
      this._finishTutorial();
    }
  }

  // === Настройки звука ===

  _registerSoundButtons() {
    const bar = MENU_LAYOUT.volumeBar;
    for (let i = 0; i < bar.segments; i++) {
      const r = getVolumeSegmentRect(i);
      this.input.addUIButton(r.x, r.y, r.w, r.h, () => {
        if (!this._isSoundPanelOpen()) return;
        this._setSoundVolume((i + 1) / bar.segments);
      }, 'sound');
    }

    const down = MENU_LAYOUT.volumeDownButton;
    this.input.addUIButton(down.x, down.y, down.w, down.h, () => {
      if (!this._isSoundPanelOpen()) return;
      this._adjustSoundVolume(-0.1);
    }, 'sound');

    const up = MENU_LAYOUT.volumeUpButton;
    this.input.addUIButton(up.x, up.y, up.w, up.h, () => {
      if (!this._isSoundPanelOpen()) return;
      this._adjustSoundVolume(0.1);
    }, 'sound');

    const mute = MENU_LAYOUT.muteButton;
    this.input.addUIButton(mute.x, mute.y, mute.w, mute.h, () => {
      if (!this._isSoundPanelOpen()) return;
      this._toggleSoundMute();
    }, 'sound');

    const back = MENU_LAYOUT.backButton;
    this.input.addUIButton(back.x, back.y, back.w, back.h, () => {
      if (!this._isSoundPanelOpen()) return;
      this._closeSoundSettings();
    }, 'sound');
  }

  _isSoundPanelOpen() {
    return (this.state === 'menu' && this.menuPanel === 'sound') ||
           (this.state === 'pause' && this.pausePanel === 'sound');
  }

  _openSoundFromPause() {
    if (this.state !== 'pause' || this.pausePanel !== 'main') return;
    this.pausePanel = 'sound';
    this.input.setActiveUIGroup('sound');
    this.sound.playUIClick();
  }

  _closeSoundSettings() {
    if (!this._isSoundPanelOpen()) return;

    if (this.state === 'menu') {
      this.menuPanel = 'main';
      this.menuFocus = this._menuFocusBeforeSound ?? 0;
      this.input.setActiveUIGroup('menu');
    } else {
      this.pausePanel = 'main';
      this.input.setActiveUIGroup('pause');
    }
    this.sound.playUIClick();
  }

  _setSoundVolume(value) {
    const volume = Math.max(0, Math.min(1, Math.round(value * 100) / 100));
    this.sound.setVolume(volume);
    this._persistProgress();
    this.sound.playUIClick();
  }

  _adjustSoundVolume(delta) {
    this._setSoundVolume(this.sound.volume + delta);
  }

  _toggleSoundMute() {
    const muted = !this.sound.muted;
    this.sound.setMuted(muted);
    this._persistProgress();
    if (!muted) this.sound.playUIClick();
  }

  _updateSoundPanelInput() {
    if (!this._isSoundPanelOpen()) return;

    if (
      this.input.wasPressed('Escape') ||
      this.input.wasPressed('Backspace') ||
      this.input.wasPressed('Enter') ||
      this.input.wasPressed('Space')
    ) {
      this._closeSoundSettings();
      return;
    }

    if (this.input.wasPressed('ArrowLeft') || this.input.wasPressed('KeyA')) {
      this._adjustSoundVolume(-0.1);
    }
    if (this.input.wasPressed('ArrowRight') || this.input.wasPressed('KeyD')) {
      this._adjustSoundVolume(0.1);
    }
    if (this.input.wasPressed('KeyM')) {
      this._toggleSoundMute();
    }
  }

  // === Гараж ===

  _openGarage() {
    if (this.state !== 'menu') return;
    this.state = 'garage';
    this.menuPanel = 'main';
    this.garageSelectedItem = null;
    this.input.setActiveUIGroup('garage');
    this._refreshGaragePreview();
    this.sound.playUIClick();
  }

  _closeGarage() {
    if (this.state !== 'garage') return;
    this.state = 'menu';
    this.menuPanel = 'main';
    this.menuFocus = 0;
    this.input.setActiveUIGroup('menu');
    this.sound.playUIClick();
  }

  // === Магазин разблокировок ===

  _openShop() {
    if (this.state !== 'garage') return;
    this.state = 'shop';
    this.shopTab = 'weapons';
    this.shopSelectedItem = this._pickDefaultShopSelection(this.shopTab);
    this.input.setActiveUIGroup('shop');
    this.sound.playUIClick();
  }

  _closeShop() {
    if (this.state !== 'shop') return;
    this.state = 'garage';
    this.input.setActiveUIGroup('garage');
    this.sound.playUIClick();
  }

  _registerShopButtons() {
    const maxOffers = Math.max(this.weaponOrder.length, Object.keys(ITEMS).length);
    for (let i = 0; i < maxOffers; i++) {
      const r = getShopOfferRect(i);
      this.input.addUIButton(r.x, r.y, r.w, r.h, () => {
        if (this.state !== 'shop') return;
        const offerId = this._getShopOfferIds()[i];
        if (!offerId) return;
        this.shopSelectedItem = offerId;
        this.sound.playUIClick();
      }, 'shop');
    }

    const shopTabs = ['weapons', 'items'];
    for (let i = 0; i < shopTabs.length; i++) {
      const tab = shopTabs[i];
      const r = getShopTabRect(i);
      this.input.addUIButton(r.x, r.y, r.w, r.h, () => {
        if (this.state !== 'shop' || this.shopTab === tab) return;
        this.shopTab = tab;
        this.shopSelectedItem = this._pickDefaultShopSelection(tab);
        this.sound.playUIClick();
      }, 'shop');
    }

    const buy = SHOP_LAYOUT.buyButton;
    this.input.addUIButton(buy.x, buy.y, buy.w, buy.h, () => {
      if (this.state !== 'shop') return;
      this._buySelectedUnlock();
    }, 'shop');

    const back = SHOP_LAYOUT.backButton;
    this.input.addUIButton(back.x, back.y, back.w, back.h, () => {
      if (this.state !== 'shop') return;
      this._closeShop();
    }, 'shop');
  }

  _getShopOfferIds(tab = this.shopTab) {
    return tab === 'weapons' ? this.weaponOrder : Object.keys(ITEMS);
  }

  _pickDefaultShopSelection(tab) {
    const ids = this._getShopOfferIds(tab);
    if (ids.length === 0) return null;
    return ids.find(id => !this._isShopOfferUnlocked(id)) ?? ids[0];
  }

  _isShopOfferUnlocked(offerId) {
    if (WEAPONS[offerId]) return this.isWeaponUnlocked(offerId);
    return this.isItemUnlocked(offerId);
  }

  _getShopOfferCost(offerId) {
    if (WEAPONS[offerId]) return WEAPON_UNLOCK_COSTS[offerId] ?? 0;
    return UNLOCK_COSTS[offerId] ?? 0;
  }

  /** Купить выбранную в магазине разблокировку за металлолом. */
  _buySelectedUnlock() {
    const offerId = this.shopSelectedItem;
    if (!offerId || this._isShopOfferUnlocked(offerId)) return false;

    const isWeapon = !!WEAPONS[offerId];
    if (!isWeapon && !ITEMS[offerId]) return false;

    const cost = this._getShopOfferCost(offerId);
    if (cost <= 0 || this.totalScrap < cost) return false;

    this.totalScrap -= cost;
    if (isWeapon) {
      this.unlockedWeapons.add(offerId);
    } else {
      this.unlockedItems.add(offerId);
    }
    this._persistProgress();
    this.sound.playUnlock();
    return true;
  }

  _updateShop(dt) {
    this.menuTime += dt;

    if (this.input.wasPressed('Escape') || this.input.wasPressed('Backspace')) {
      this._closeShop();
    }
  }

  // === Экран результатов забега ===

  _registerResultsButtons() {
    const garage = RESULTS_LAYOUT.garageButton;
    this.input.addUIButton(garage.x, garage.y, garage.w, garage.h, () => {
      if (this.state !== 'results' || this.resultsTimer < CONFIG.resultsInputDelay) return;
      this._returnToGarageFromResults();
    }, 'results');

    const retry = RESULTS_LAYOUT.retryButton;
    this.input.addUIButton(retry.x, retry.y, retry.w, retry.h, () => {
      if (this.state !== 'results' || this.resultsTimer < CONFIG.resultsInputDelay) return;
      this.startRun();
    }, 'results');
  }

  /**
   * Завершить забег и открыть экран результатов.
   * Снимок статистики делается один раз, чтобы цифры не менялись на экране.
   */
  _finishRun(outcome) {
    if (this.state !== 'playing') return;

    // Добираем врагов, убитых в этом же кадре (например, последним выстрелом),
    // чтобы их засчитали в статистику и постоянный металлолом.
    this._reapDeadEnemies();
    this.pendingChoice = null;
    this._persistProgress();

    const hull = HULLS[this.selectedHullId] ?? HULLS[DEFAULT_HULL_ID];
    const totalWaves = this.waveManager.totalWaves;
    this.runResult = {
      outcome,
      waveReached: Math.min(this.waveManager.currentWave, totalWaves),
      totalWaves,
      kills: this.kills,
      scrapEarned: this.scrap,
      totalScrap: this.totalScrap,
      runTime: this.runTime,
      hullName: hull.name,
    };
    this.resultsTimer = 0;
    this.state = 'results';
    this.input.setActiveUIGroup('results');
    this.sound.setMusicMode('off');
  }

  _updateResults(dt) {
    this.resultsTimer += dt;
    if (this.resultsTimer < CONFIG.resultsInputDelay) return;

    if (
      this.input.wasPressed('Enter') ||
      this.input.wasPressed('Escape') ||
      this.input.wasPressed('Backspace')
    ) {
      this._returnToGarageFromResults();
      return;
    }

    if (this.input.wasPressed('KeyR') || this.input.wasPressed('KeyP')) {
      this.startRun();
    }
  }

  _returnToGarageFromResults() {
    if (this.state !== 'results') return;
    this.runResult = null;
    this.resultsTimer = 0;
    this.state = 'garage';
    this.menuPanel = 'main';
    this.garageSelectedItem = null;
    this.input.setActiveUIGroup('garage');
    this._refreshGaragePreview();
    this.sound.playUIClick();
    this.sound.setMusicMode('menu');
  }

  _registerGarageButtons() {
    const start = GARAGE_LAYOUT.startButton;
    this.input.addUIButton(start.x, start.y, start.w, start.h, () => {
      if (this.state !== 'garage') return;
      this.startRun();
    }, 'garage');

    const back = GARAGE_LAYOUT.backButton;
    this.input.addUIButton(back.x, back.y, back.w, back.h, () => {
      if (this.state !== 'garage') return;
      this._closeGarage();
    }, 'garage');

    const shop = GARAGE_LAYOUT.shopButton;
    this.input.addUIButton(shop.x, shop.y, shop.w, shop.h, () => {
      if (this.state !== 'garage') return;
      this._openShop();
    }, 'garage');

    const slotDefs = this.garageEquipment.getSlotDefinitions();
    for (let i = 0; i < slotDefs.length; i++) {
      const slotDef = slotDefs[i];
      const r = getGarageSlotRect(i);
      this.input.addUIButton(r.x, r.y, r.w, r.h, () => {
        if (this.state !== 'garage') return;
        this._onGarageSlotClick(slotDef.key);
      }, 'garage');
    }

    const itemIds = Object.keys(ITEMS);
    for (let i = 0; i < itemIds.length; i++) {
      const itemId = itemIds[i];
      const r = getGarageCatalogRect(i);
      this.input.addUIButton(r.x, r.y, r.w, r.h, () => {
        if (this.state !== 'garage') return;
        this._onGarageCatalogClick(itemId);
      }, 'garage');
    }

    for (let i = 0; i < HULL_ORDER.length; i++) {
      const hullId = HULL_ORDER[i];
      const r = getGarageHullRect(i);
      this.input.addUIButton(r.x, r.y, r.w, r.h, () => {
        if (this.state !== 'garage') return;
        this._onGarageHullClick(hullId);
      }, 'garage');
    }

    for (let i = 0; i < ARENA_ORDER.length; i++) {
      const arenaId = ARENA_ORDER[i];
      const r = getGarageArenaRect(i);
      this.input.addUIButton(r.x, r.y, r.w, r.h, () => {
        if (this.state !== 'garage') return;
        this._onGarageArenaClick(arenaId);
      }, 'garage');
    }
  }

  _onGarageHullClick(hullId) {
    if (!HULLS[hullId] || this.selectedHullId === hullId) return;
    this.selectedHullId = hullId;
    this.garageSelectedItem = null;
    this._persistProgress();
    this._refreshGaragePreview();
    this.sound.playUIClick();
  }

  _onGarageArenaClick(arenaId) {
    if (!ARENAS[arenaId] || this.selectedArenaId === arenaId) return;
    this.selectedArenaId = arenaId;
    this.currentArenaId = arenaId;
    this._persistProgress();
    this.sound.playUIClick();
  }

  _onGarageSlotClick(slotKey) {
    const res = this.garageEquipment.unequip(slotKey);
    if (!res.ok) return;
    this.garageSelectedItem = res.previousItem ?? null;
    this._persistProgress();
    this._refreshGaragePreview();
    this.sound.playUIClick();
  }

  _onGarageCatalogClick(itemId) {
    const def = ITEMS[itemId];
    if (!def) return;

    // Закрытый предмет нельзя экипировать: показываем его описание
    // с ценой, а разблокировка выполняется в магазине.
    if (!this.isItemUnlocked(itemId)) {
      this.garageSelectedItem = itemId;
      this.sound.playUIClick();
      return;
    }

    const equippedSlot = this.garageEquipment.findSlotWithItem(itemId);
    if (equippedSlot) {
      this.garageEquipment.unequip(equippedSlot);
      this.garageSelectedItem = itemId;
      this._persistProgress();
      this._refreshGaragePreview();
      this.sound.playUIClick();
      return;
    }

    const slotsOfType = SLOT_DEFINITIONS.filter(s => s.type === def.type);
    if (slotsOfType.length === 0) return;

    // Приоритет — свободный слот типа; иначе замена в первом слоте типа.
    let targetKey = null;
    for (const s of slotsOfType) {
      if (this.garageEquipment.getSlotItem(s.key) === null) {
        targetKey = s.key;
        break;
      }
    }
    if (!targetKey) targetKey = slotsOfType[0].key;

    const res = this.garageEquipment.equip(itemId, targetKey);
    if (!res.ok) return;
    this.garageSelectedItem = itemId;
    this._persistProgress();
    this._refreshGaragePreview();
    this.sound.playUIClick();
  }

  /** Пересчитать превью гаража и применить его к player для отрисовки. */
  _refreshGaragePreview() {
    const preview = this._getGaragePreviewStats();
    this.garagePreview = preview;
    this.player.applyStats(preview.player);
    this.player.hitFlash = 0;
    this.player.hp = this.player.maxHp;
    this.player.shield = this.player.shieldMax;
    this.player.angle = 0;
    this.player.facing8 = 0;
    this.player.resetAnimation();
  }

  _updateGarage(dt) {
    this.menuTime += dt;
    this.player.updateAnimation(dt);
    this.player.droneAngle += dt * CONFIG.repairDroneOrbitSpeed;
    if (this.player.droneAngle > Math.PI * 2) {
      this.player.droneAngle -= Math.PI * 2;
    }

    if (this.input.wasPressed('KeyM')) {
      this._openShop();
      return;
    }

    if (this.input.wasPressed('Escape') || this.input.wasPressed('Backspace')) {
      this._closeGarage();
      return;
    }

    if (this.input.wasPressed('Enter') || this.input.wasPressed('Space')) {
      this.startRun();
    }
  }

  /** Начать забег из гаража. */
  startRun() {
    if (this.state === 'playing') return;

    this.sound.playUIClick();
    this.state = 'playing';
    this.menuPanel = 'main';
    this.menuFocus = 0;
    this.input.setActiveUIGroup('game');
    this.sound.setMusicMode('battle');
    this.restartRun();
  }

  _updateMenu(dt) {
    this.menuTime += dt;
    this.player.updateAnimation(dt);

    if (this.menuPanel === 'controls') {
      if (
        this.input.wasPressed('Escape') ||
        this.input.wasPressed('Enter') ||
        this.input.wasPressed('Space') ||
        this.input.wasPressed('Backspace')
      ) {
        this._closeMenuControls();
      }
      return;
    }

    if (this.menuPanel === 'sound') {
      this._updateSoundPanelInput();
      return;
    }

    if (this.input.wasPressed('ArrowUp') || this.input.wasPressed('KeyW')) {
      this._moveMenuFocus(-1);
    }
    if (this.input.wasPressed('ArrowDown') || this.input.wasPressed('KeyS')) {
      this._moveMenuFocus(1);
    }

    if (this.input.wasPressed('Enter') || this.input.wasPressed('Space')) {
      this._activateMenuFocus();
    }
  }

  // === Постоянный прогресс и разблокировки ===

  isItemUnlocked(itemId) {
    return this.unlockedItems.has(itemId);
  }

  isWeaponUnlocked(weaponKey) {
    return this.unlockedWeapons.has(weaponKey);
  }

  _getGarageLoadoutSnapshot() {
    const loadout = {};
    for (const slot of SLOT_DEFINITIONS) {
      loadout[slot.key] = this.garageEquipment.getSlotItem(slot.key);
    }
    return loadout;
  }

  _restoreGarageLoadout(loadout) {
    if (!loadout || typeof loadout !== 'object') return;

    for (const slot of SLOT_DEFINITIONS) {
      const itemId = loadout[slot.key];
      if (typeof itemId !== 'string') continue;

      const def = ITEMS[itemId];
      if (!def || def.type !== slot.type) continue;
      if (!this.isItemUnlocked(itemId)) continue;
      if (this.garageEquipment.findSlotWithItem(itemId)) continue;

      this.garageEquipment.equip(itemId, slot.key);
    }
  }

  _persistProgress() {
    this.saveSystem.save({
      totalScrap: this.totalScrap,
      unlockedItems: [...this.unlockedItems],
      unlockedWeapons: [...this.unlockedWeapons],
      selectedHull: this.selectedHullId,
      selectedArena: this.selectedArenaId,
      garageLoadout: this._getGarageLoadoutSnapshot(),
      soundVolume: this.sound.volume,
      soundMuted: this.sound.muted,
      tutorialCompleted: this.tutorialCompleted,
    });
  }

  // === Статы и предметы ===

  /** Базовые характеристики игрока до модификаторов (от выбранного корпуса). */
  _getPlayerBaseStats() {
    const hull = HULLS[this.selectedHullId] ?? HULLS[DEFAULT_HULL_ID];
    return {
      hullId: hull.id,
      speed: hull.stats.speed,
      maxHp: hull.stats.maxHp,
      armor: hull.stats.armor ?? 0,
      healPerSecond: 0,
      shieldMax: 0,
      magnetRadius: 0,
      chainChance: 0,
      chainDamage: 0,
      chainRadius: 0,
      chainJumps: 0,
      explosiveDamage: 0,
      explosiveRadius: 0,
      healOnKill: 0,
      pulseDamage: 0,
      pulseRadius: 0,
      pulseRate: 0,
      droneCount: 0,
    };
  }

  /** Базовые характеристики ствола до модификаторов. */
  _getWeaponBaseStats(key) {
    const def = WEAPONS[key];
    return {
      name:            def.name,
      fireRate:        def.fireRate,
      damage:          def.damage,
      bulletSpeed:     def.bulletSpeed,
      spread:          def.spread ?? 0,
      pellets:         def.pellets ?? 1,
      bulletLife:      def.bulletLife ?? 1.0,
      bulletSize:      def.bulletSize ?? 3,
      color:           def.color ?? '#ffdd55',
      muzzleOffset:    def.muzzleOffset ?? CONFIG.weaponMuzzleOffset,
      magazineSize:    def.magazineSize ?? 30,
      reloadTime:      def.reloadTime ?? 1.5,
      pierce:          !!def.pierce,
      pierceCount:     def.pierceCount ?? 0,
      explosive:       !!def.explosive,
      explosionRadius: def.explosionRadius ?? 0,
      explosionDamage: def.explosionDamage ?? 0,
      chainChance:     def.chainChance ?? 0,
      chainDamage:     def.chainDamage ?? 0,
      chainRadius:     def.chainRadius ?? 0,
      chainJumps:      def.chainJumps ?? 0,
    };
  }

  /**
   * Пересчитать итоговые статы из базы + модификаторов ЭКИПИРОВАННЫХ предметов.
   * Модификаторы с weaponKey фильтруются: применяются только к своему стволу.
   * Синергии оборудования добавляются в playerMods и масштабируются стаками.
   */
  _recomputeStats() {
    const equippedIds = this.equipmentSystem.getEquippedItemIds();
    const synergyMods = this._getSynergyModifiers(equippedIds);

    // --- Игрок ---
    const playerMods = [
      ...this.itemSystem.getModifiers(null, equippedIds),
      ...synergyMods.filter(m => m.target.startsWith('player.')),
    ];
    this.playerStats = this.modifierSystem.resolve(
      { player: this._getPlayerBaseStats() }, playerMods
    ).player;
    this.player.applyStats(this.playerStats);

    // --- Оружие (общие моды + моды для конкретного ствола) ---
    this.weaponStats = {};
    for (const key of this.weaponOrder) {
      const mods = [
        ...this.itemSystem.getModifiers(key, equippedIds),
        ...synergyMods.filter(m =>
          m.target.startsWith('weapon.') && (!m.weaponKey || m.weaponKey === key)
        ),
      ];
      const resolved = this.modifierSystem.resolve(
        { weapon: this._getWeaponBaseStats(key) }, mods
      ).weapon;
      this.weaponStats[key] = resolved;
      this.weapons[key].applyStats(resolved);
    }
  }

  /** Модификаторы предметов сборки гаража (по 1 стаку на предмет). */
  _getGarageModifiers(weaponKey, equippedIds) {
    const mods = [];
    for (const id of equippedIds) {
      const def = ITEMS[id];
      if (!def?.modifiers) continue;
      for (const m of def.modifiers) {
        if (m.weaponKey && m.weaponKey !== weaponKey) continue;
        mods.push({ ...m });
      }
    }
    return mods;
  }

  /** Предпросмотр статов для сборки гаража (без изменения забега). */
  _getGaragePreviewStats() {
    const equippedIds = this.garageEquipment.getEquippedItemIds();
    const oneStack = () => 1;
    const synergyMods = this._getSynergyModifiers(equippedIds, oneStack);

    const playerMods = [
      ...this._getGarageModifiers(null, equippedIds),
      ...synergyMods.filter(m => m.target.startsWith('player.')),
    ];
    const player = this.modifierSystem.resolve(
      { player: this._getPlayerBaseStats() }, playerMods
    ).player;

    const weaponStats = {};
    for (const key of this.weaponOrder) {
      const mods = [
        ...this._getGarageModifiers(key, equippedIds),
        ...synergyMods.filter(m =>
          m.target.startsWith('weapon.') && (!m.weaponKey || m.weaponKey === key)
        ),
      ];
      weaponStats[key] = this.modifierSystem.resolve(
        { weapon: this._getWeaponBaseStats(key) },
        mods
      ).weapon;
    }

    return { player, weaponStats };
  }

  /** Перенести сборку гаража в текущий забег (стартовое снаряжение). */
  _applyGarageLoadoutToRun() {
    for (const slotDef of SLOT_DEFINITIONS) {
      const itemId = this.garageEquipment.getSlotItem(slotDef.key);
      if (!itemId || !ITEMS[itemId] || !this.isItemUnlocked(itemId)) continue;
      this.itemSystem.addItem(itemId);
      this.equipmentSystem.equip(itemId, slotDef.key);
    }
  }

  /**
   * Собрать модификаторы активных синергий.
   * Синергия активна, только если все requires-предметы экипированы
   * и имеют достаточное количество стаков.
   * @param {string[]} equippedIds
   * @param {(itemId:string)=>number} [getStacks] — источник стаков
   *   (по умолчанию — ItemSystem текущего забега).
   */
  _getSynergyModifiers(equippedIds, getStacks = (id) => this.itemSystem.getStacks(id)) {
    const equipped = new Set(equippedIds);
    const mods = [];

    for (const syn of Object.values(SYNERGIES)) {
      let active = true;

      for (const [itemId, minStacks] of Object.entries(syn.requires)) {
        if (!equipped.has(itemId)) {
          active = false;
          break;
        }
        if (getStacks(itemId) < minStacks) {
          active = false;
          break;
        }
      }

      if (!active) continue;

      const stacks = syn.scalingItem
        ? getStacks(syn.scalingItem)
        : 1;
      if (stacks <= 0) continue;

      for (const m of syn.modifiers) {
        mods.push({ ...m, value: this._scaleSynergyModifier(m, stacks) });
      }
    }

    return mods;
  }

  /**
   * Масштабирование модификатора синергии стаками.
   * add:  value * stacks
   * mult: 1 + (value - 1) * stacks
   */
  _scaleSynergyModifier(mod, stacks) {
    if (mod.op === 'add')  return mod.value * stacks;
    if (mod.op === 'mult') return 1 + (mod.value - 1) * stacks;
    return mod.value;
  }

  /**
   * Выдать предмет игроку: в инвентарь + автоэкипировка (если есть
   * свободный слот подходящего типа) + пересчёт статов.
   * @returns {boolean} true, если предмет был добавлен (не maxStacks).
   */
  _grantItem(itemId) {
    const added = this.itemSystem.addItem(itemId);
    if (!added) return false;
    this.equipmentSystem.autoEquip(itemId);
    this._recomputeStats();
    return true;
  }

  _registerChoiceButtons() {
    for (let i = 0; i < 3; i++) {
      const r = getChoiceRect(i, 3);
      this.input.addUIButton(r.x, r.y, r.w, r.h, () => {
        if (!this.pendingChoice) return;
        this._selectChoice(i);
      });
    }
  }

  /**
   * Регистрация кликов по слотам оборудования (статичные позиции)
   * и по ячейкам инвентаря (динамическое содержимое — обработчик
   * смотрит актуальный список неэкипированных предметов).
   */
  _registerEquipmentButtons() {
    const defs = this.equipmentSystem.getSlotDefinitions();
    for (let i = 0; i < defs.length; i++) {
      const slotDef = defs[i];
      const r = getEquipSlotRect(i);
      this.input.addUIButton(r.x, r.y, r.w, r.h, () => {
        this._onEquipSlotClick(slotDef.key);
      });
    }

    const maxCells = INVENTORY_GRID.maxCells;
    for (let i = 0; i < maxCells; i++) {
      const r = getInventoryCellRect(i);
      this.input.addUIButton(r.x, r.y, r.w, r.h, () => {
        this._onInventoryCellClick(i);
      });
    }
  }

  _onEquipSlotClick(slotKey) {
    const res = this.equipmentSystem.unequip(slotKey);
    if (res.ok) this._recomputeStats();
  }

  _onInventoryCellClick(index) {
    const equippedIds = this.equipmentSystem.getEquippedItemIds();
    const unequipped = this.itemSystem.getUnequippedEntries(equippedIds);
    const entry = unequipped[index];
    if (!entry) return;

    const [itemId] = entry;
    const def = ITEMS[itemId];
    if (!def) return;

    const slotsOfType = SLOT_DEFINITIONS.filter(s => s.type === def.type);
    if (slotsOfType.length === 0) return;

    // Приоритет — свободный слот типа; иначе свап с первым слотом типа.
    let targetKey = null;
    for (const s of slotsOfType) {
      if (this.equipmentSystem.getSlotItem(s.key) === null) {
        targetKey = s.key;
        break;
      }
    }
    if (!targetKey) targetKey = slotsOfType[0].key;

    const res = this.equipmentSystem.equip(itemId, targetKey);
    if (res.ok) this._recomputeStats();
  }

  /** Тап по панели мин внизу экрана — установить мину (дубль клавиши F). */
  _registerMineButton() {
    const r = getMineButtonRect();
    this.input.addUIButton(r.x, r.y, r.w, r.h, () => {
      if (this.state !== 'playing' || this.pendingChoice) return;
      if (this.player.isDead) return;
      this._placeMine();
    });
  }

  // === Пауза ===

  _registerPauseButtons() {
    const hud = HUD_LAYOUT.pauseButton;
    this.input.addUIButton(hud.x, hud.y, hud.w, hud.h, () => {
      this._pauseRun();
    }, 'game');

    const resume = PAUSE_LAYOUT.resumeButton;
    this.input.addUIButton(resume.x, resume.y, resume.w, resume.h, () => {
      if (this.state !== 'pause' || this.pausePanel !== 'main') return;
      this._resumeRun();
    }, 'pause');

    const sound = PAUSE_LAYOUT.soundButton;
    this.input.addUIButton(sound.x, sound.y, sound.w, sound.h, () => {
      if (this.state !== 'pause' || this.pausePanel !== 'main') return;
      this._openSoundFromPause();
    }, 'pause');

    const restart = PAUSE_LAYOUT.restartButton;
    this.input.addUIButton(restart.x, restart.y, restart.w, restart.h, () => {
      if (this.state !== 'pause' || this.pausePanel !== 'main') return;
      this._restartFromPause();
    }, 'pause');

    const garage = PAUSE_LAYOUT.garageButton;
    this.input.addUIButton(garage.x, garage.y, garage.w, garage.h, () => {
      if (this.state !== 'pause' || this.pausePanel !== 'main') return;
      this._returnToGarageFromPause();
    }, 'pause');
  }

  _pauseRun() {
    if (this.state !== 'playing' || this.pendingChoice) return;
    if (this.player.isDead || this.waveManager.isComplete) return;
    this.state = 'pause';
    this.pausePanel = 'main';
    this.input.setActiveUIGroup('pause');
    this.sound.playUIClick();
  }

  _resumeRun() {
    if (this.state !== 'pause') return;
    this.state = 'playing';
    this.pausePanel = 'main';
    this.input.setActiveUIGroup('game');
    this.sound.playUIClick();
  }

  _restartFromPause() {
    if (this.state !== 'pause') return;
    this.state = 'playing';
    this.pausePanel = 'main';
    this.input.setActiveUIGroup('game');
    this.sound.playUIClick();
    this.restartRun();
  }

  _returnToGarageFromPause() {
    if (this.state !== 'pause') return;
    this.pendingChoice = null;
    this.runResult = null;
    this.resultsTimer = 0;
    this.state = 'garage';
    this.menuPanel = 'main';
    this.pausePanel = 'main';
    this.garageSelectedItem = null;
    this.input.setActiveUIGroup('garage');
    this._refreshGaragePreview();
    this.sound.playUIClick();
    this.sound.setMusicMode('menu');
  }

  _updatePause() {
    if (this.pausePanel === 'sound') {
      this._updateSoundPanelInput();
      return;
    }

    if (
      this.input.wasPressed('Escape') ||
      this.input.wasPressed('Enter') ||
      this.input.wasPressed('Space')
    ) {
      this._resumeRun();
      return;
    }
    if (this.input.wasPressed('KeyR')) {
      this._restartFromPause();
    }
  }

  /**
   * Мультивыбор улучшений в паузе между волнами.
   * Каждый клик/клавиша 1/2/3 добавляет предмет (стаки растут),
   * пока не исчерпан лимит picksLeft.
   */
  _selectChoice(index) {
    const pc = this.pendingChoice;
    if (!pc) return;
    if (pc.picked?.has(index)) return;
    if (pc.picksLeft <= 0) return;

    const item = pc.items[index];
    if (!item) return;

    const added = this._grantItem(item.id);
    if (!added) return; // предмет уже достиг maxStacks (защита)

    pc.picked.add(index);
    pc.picksLeft -= 1;

    if (pc.picksLeft <= 0) {
      this._finishChoice();
    }
  }

  /** Досрочно закрыть выбор (по Enter/Space или когда picksLeft исчерпан). */
  _finishChoice() {
    if (!this.pendingChoice) return;
    this.pendingChoice = null;
    if (this.waveManager.isIntermission) {
      this.waveManager.endIntermission();
    }
  }

  /** Тик-эффекты модулей (Repair Bot, Shield Generator). */
  _updateItemEffects(dt) {
    if (this.player.isDead) return;

    if (this.player.healPerSecond > 0) {
      this.player.applyHeal(this.player.healPerSecond * dt);
    }

    const shieldMax = this.player.shieldMax;
    if (shieldMax > 0) {
      if (this.player.shield < shieldMax) {
        this._shieldRegenTimer += dt;
        if (this._shieldRegenTimer >= SHIELD_REGEN_INTERVAL) {
          this.player.shield = shieldMax;
          this._shieldRegenTimer = 0;
        }
      } else {
        this._shieldRegenTimer = 0;
      }
    }

    // Периодический электрический импульс (Tesla Coil).
    const pulseRate = this.player.pulseRate;
    if (pulseRate > 0 && this.player.pulseDamage > 0 && this.player.pulseRadius > 0) {
      this._pulseTimer += dt;
      const interval = 1 / pulseRate;
      if (this._pulseTimer >= interval) {
        this._pulseTimer = 0;
        this._fireElectricPulse();
      }
    } else {
      this._pulseTimer = 0;
    }
  }

  /** Электрический импульс Tesla Coil: урон врагам в радиусе вокруг игрока. */
  _fireElectricPulse() {
    const p = this.player;
    if (p.isDead) return;

    const radius = p.pulseRadius;
    const damage = p.pulseDamage;
    let hitAny = false;

    for (const e of this.enemies) {
      if (e.isDead) continue;
      const dist = Math.hypot(e.x - p.x, e.y - p.y);
      if (dist > radius + e.size / 2) continue;

      e.takeDamage(damage);
      hitAny = true;

      this.effects.spawnLightning(p.x, p.y, e.x, e.y);
      this.effects.spawnHitSpark(e.x, e.y, Math.atan2(e.y - p.y, e.x - p.x));

      if (e.isDead) {
        this.effects.spawnExplosion(e.x, e.y, ENEMY_TYPES[e.type]?.isBoss ? 2 : 1);
        this.sound.playExplosion();
      }
    }

    if (!hitAny) return;

    this.effects.spawnElectricPulse(p.x, p.y, radius);
    this.sound.playZap();
  }

  /** Обновление дропов: движение к игроку (магнит) и подбор. */
  _updateItems(dt) {
    const magnetRadius = this.player.magnetRadius;
    const pickupRadius = 18 + magnetRadius;

    for (let i = this.itemPickups.length - 1; i >= 0; i--) {
      const item = this.itemPickups[i];
      item.update(dt, this.player, magnetRadius, this.world);

      if (this.player.isDead) continue;

      const dist = Math.hypot(this.player.x - item.x, this.player.y - item.y);
      if (dist <= pickupRadius) {
        this._grantItem(item.itemId);
        this.effects.spawnHitSpark(item.x, item.y, 0);
        this.itemPickups.splice(i, 1);
      }
    }
  }

  /** Очередь взрывов от Explosive Core: цепная обработка с предохранителем. */
  _processExplosions() {
    if (this._pendingExplosions.length === 0) return;
    if (this.player.explosiveRadius <= 0) {
      this._pendingExplosions.length = 0;
      return;
    }

    let chain = 0;
    while (this._pendingExplosions.length > 0 && chain < MAX_EXPLOSION_CHAIN) {
      chain++;
      const batch = this._pendingExplosions;
      this._pendingExplosions = [];

      for (const exp of batch) {
        this.effects.spawnExplosion(exp.x, exp.y, 1);
        this.sound.playExplosion();

        for (const e of this.enemies) {
          if (e.isDead) continue;
          const dist = Math.hypot(e.x - exp.x, e.y - exp.y);
          if (dist <= exp.radius + e.size / 2) {
            e.takeDamage(exp.damage);
            this.effects.spawnHitSpark(e.x, e.y, Math.atan2(e.y - exp.y, e.x - exp.x));
          }
        }
      }

      for (let i = this.enemies.length - 1; i >= 0; i--) {
        const e = this.enemies[i];
        if (e.isDead) {
          this._awardEnemyKill(e);
          this.enemies.splice(i, 1);
        }
      }
    }

    this._pendingExplosions.length = 0;
  }

  /**
   * Цепная молния от source к ближайшему врагу в радиусе.
   * Поддерживает многоцелевые прыжки (jumps) с затуханием урона/радиуса.
   */
  _chainLightning(source, damage, radius, jumps = 0) {
    const now = this.runTime;

    let best = null;
    let bestDist = radius;
    for (const e of this.enemies) {
      if (e.isDead || e === source) continue;
      if (e._chainCooldownUntil > now) continue;
      const dist = Math.hypot(e.x - source.x, e.y - source.y);
      if (dist < bestDist) {
        bestDist = dist;
        best = e;
      }
    }
    if (!best) return;

    best._chainCooldownUntil = now + CHAIN_TARGET_COOLDOWN;
    best.takeDamage(damage);

    // Визуал + звук разряда
    this.effects.spawnLightning(source.x, source.y, best.x, best.y);
    this.effects.spawnHitSpark(best.x, best.y, Math.atan2(best.y - source.y, best.x - source.x));
    this.sound.playZap();

    if (best.isDead) {
      this.effects.spawnExplosion(best.x, best.y, ENEMY_TYPES[best.type]?.isBoss ? 2 : 1);
      this.sound.playExplosion();
    }

    // Многоцелевой прыжок: молния бьёт дальше с затуханием
    if (jumps > 0) {
      this._chainLightning(
        best,
        damage * CHAIN_DAMAGE_FALLOFF,
        radius * CHAIN_RADIUS_FALLOFF,
        jumps - 1
      );
    }
  }

  /** Бросок дропа предмета с врага. */
  _rollItemDrop(enemy) {
    const def = this.waveManager.currentDefinition;
    const chance = def?.isBoss ? 0.25 : 0.08;
    if (Math.random() > chance) return;

    const picked = this.partsPool.pickDrop();
    if (!picked) return;

    this.itemPickups.push(new ItemPickup(enemy.x, enemy.y, picked.id));
  }

  // === Взрывы снарядов ===

  /**
   * Применить взрыв в точке: урон всем врагам в радиусе + эффекты/звук.
   * Не использует очередь _pendingExplosions (она — для Explosive Core
   * с цепной обработкой). Взрыв ракеты/мины — прямой.
   */
  _applyExplosionAt(x, y, radius, damage) {
    if (radius <= 0 || damage <= 0) return;

    this.effects.spawnExplosion(x, y, 1);
    this.sound.playExplosion();

    for (const e of this.enemies) {
      if (e.isDead) continue;
      const dist = Math.hypot(e.x - x, e.y - y);
      if (dist <= radius + e.size / 2) {
        e.takeDamage(damage);
        this.effects.spawnHitSpark(e.x, e.y, Math.atan2(e.y - y, e.x - x));
      }
    }
  }

  /**
   * «Убить» пулю: убрать из массива и, если она взрывная — взорвать.
   * Единая точка выхода пули из игры (стена/истечение/попадание).
   */
  _killBullet(b, index) {
    if (b.owner === 'player' && b.explosive) {
      this._applyExplosionAt(b.x, b.y, b.explosionRadius, b.explosionDamage);
    }
    b.alive = false;
    this.bullets.splice(index, 1);
  }

  // === Мины ===

  /**
   * Поставить мину в текущей позиции игрока.
   * @returns {boolean} true, если мина установлена.
   */
  _placeMine() {
    if (this.player.isDead) return false;
    if (this.minesLeft <= 0) return false;

    this.minesLeft -= 1;

    this.mines.push(new Mine(this.player.x, this.player.y, {
      triggerRadius:   CONFIG.mineTriggerRadius,
      explosionRadius: CONFIG.mineExplosionRadius,
      damage:          CONFIG.mineDamage,
      armDelay:        CONFIG.mineArmDelay,
    }));

    return true;
  }

  /** Обновить мины: взвод, триггер, взрыв. */
  _updateMines(dt) {
    for (let i = this.mines.length - 1; i >= 0; i--) {
      const mine = this.mines[i];
      const explosion = mine.update(dt, this.enemies);

      if (explosion) {
        this._applyExplosionAt(
          explosion.x, explosion.y,
          explosion.radius, explosion.damage
        );
      }

      if (!mine.alive) {
        this.mines.splice(i, 1);
      }
    }
  }

  /** Восстановление заряда мин: одна мина за mineRechargeTime. */
  _updateMineRecharge(dt) {
    if (this.minesLeft >= CONFIG.mineCount) {
      this.mineRechargeTimer = 0;
      return;
    }
    this.mineRechargeTimer += dt;
    if (this.mineRechargeTimer >= CONFIG.mineRechargeTime) {
      this.mineRechargeTimer = 0;
      this.minesLeft = Math.min(CONFIG.mineCount, this.minesLeft + 1);
    }
  }

  // === Управление оружием ===

  _registerWeaponSlotButtons() {
    for (let i = 0; i < this.weaponOrder.length; i++) {
      const key = this.weaponOrder[i];
      const r = getWeaponSlotRect(i, this.weaponOrder.length);
      this.input.addUIButton(r.x, r.y, r.w, r.h, () => {
        this.switchWeapon(key);
      });
    }
  }

  switchWeapon(key) {
    if (!this.weapons[key]) return false;
    if (!this.isWeaponUnlocked(key)) return false;
    if (key === this.currentWeaponKey) return false;

    const prev = this.weapons[this.currentWeaponKey];
    if (prev.reloading) {
      prev.reloading = false;
      prev.reloadTimer = 0;
    }

    this.currentWeaponKey = key;
    this.muzzleFlash = 0;
    return true;
  }

  cycleWeapon() {
    const idx = this.weaponOrder.indexOf(this.currentWeaponKey);
    for (let step = 1; step <= this.weaponOrder.length; step++) {
      const next = this.weaponOrder[(idx + step) % this.weaponOrder.length];
      if (this.isWeaponUnlocked(next)) return this.switchWeapon(next);
    }
    return false;
  }

  raf(now) {
    const dt = Math.min((now - this.lastTime) / 1000, 0.1);
    this.lastTime = now;
    this.update(dt);
    this.render();
    requestAnimationFrame(this.raf);
  }

  update(dt) {
    if (this.state === 'tutorial') {
      this._updateTutorial(dt);
      this.input.endFrame();
      return;
    }

    if (this.state === 'menu') {
      this._updateMenu(dt);
      this.input.endFrame();
      return;
    }

    if (this.state === 'garage') {
      this._updateGarage(dt);
      this.input.endFrame();
      return;
    }

    if (this.state === 'shop') {
      this._updateShop(dt);
      this.input.endFrame();
      return;
    }

    if (this.state === 'results') {
      this._updateResults(dt);
      this.input.endFrame();
      return;
    }

    if (this.state === 'pause') {
      this._updatePause();
      this.input.endFrame();
      return;
    }

    if (this.waveManager.isComplete) {
      this._finishRun('victory');
      this.input.endFrame();
      return;
    }

    if (this.pendingChoice) {
      if (this.input.wasPressed('Digit1')) this._selectChoice(0);
      if (this.input.wasPressed('Digit2')) this._selectChoice(1);
      if (this.input.wasPressed('Digit3')) this._selectChoice(2);
      if (this.input.wasPressed('Enter') || this.input.wasPressed('Space')) {
        this._finishChoice();
      }
      this.effects.update(dt);
      this.input.endFrame();
      return;
    }

    if (this.input.wasPressed('Escape')) {
      this._pauseRun();
      this.input.endFrame();
      return;
    }

    this.runTime += dt;

    const playerHpBefore = this.player.hp;
    const playerShieldBefore = this.player.shield;
    const wasPlayerDead = this.player.isDead;

    // [Stage 10] отладочные клавиши
    if (this.input.wasPressed('KeyH')) this.player.takeDamage(10);
    if (this.input.wasPressed('KeyJ')) this.player.heal(10);
    if (this.input.wasPressed('KeyK')) this.player.takeDamage(this.player.maxHp);
    if (this.input.wasPressed('KeyP')) this.restartRun();

    if (this.input.wasPressed('KeyR') || this.input.wasPressed('KeyE')) {
      if (!this.player.isDead) {
        this.weapon.startReload();
      }
    }

    const maxDigitKeys = Math.min(this.weaponOrder.length, 9);
    for (let i = 0; i < maxDigitKeys; i++) {
      if (this.input.wasPressed(`Digit${i + 1}`)) {
        this.switchWeapon(this.weaponOrder[i]);
      }
    }
    if (this.input.wasPressed('KeyQ') || this.input.wasPressed('Tab')) {
      this.cycleWeapon();
    }

    for (const w of Object.values(this.weapons)) {
      w.update(dt);
    }

    this.player.setAimAngle(this._computeAimAngle());
    this.player.update(dt, this.input, this.world);

    // Установка мины (клавиша F).
    if (this.input.wasPressed('KeyF')) {
      this._placeMine();
    }

    this._updateSpawning(dt);
    this._updateArenaHazards(dt);
    this._updateMines(dt);
    this._updateEnemies(dt);
    this._processExplosions();
    this._resolvePlayerEnemyOverlap();
    this._updateShooting();
    this._updateBullets(dt);
    this._updateItems(dt);
    this._updateItemEffects(dt);
    this._updateMineRecharge(dt);

    if (this.muzzleFlash > 0) {
      this.muzzleFlash = Math.max(0, this.muzzleFlash - dt);
    }

    const viewW = CONFIG.baseWidth;
    const viewH = CONFIG.baseHeight;
    this.camera.x = clamp(this.player.x - viewW / 2, 0, this.world.width  - viewW);
    this.camera.y = clamp(this.player.y - viewH / 2, 0, this.world.height - viewH);

    const isNowDead = this.player.isDead;
    if (!wasPlayerDead && isNowDead) {
      this.effects.spawnPlayerDeath(this.player.x, this.player.y);
      this.sound.playPlayerDeath();
    } else if (!isNowDead && (this.player.hp < playerHpBefore || this.player.shield < playerShieldBefore)) {
      this.effects.spawnPlayerHit(
        this.player.x, this.player.y,
        Math.random() * Math.PI * 2
      );
      this.sound.playPlayerHit();
    }

    this.effects.update(dt);
    this.input.endFrame();

    // Игрок погиб в этом кадре — показываем экран результатов.
    // Если все волны уже зачищены, победа приоритетнее одновременной гибели.
    if (this.player.isDead) {
      this._finishRun(this.waveManager.isComplete ? 'victory' : 'defeat');
    }
  }

  _updateSpawning(dt) {
    const spawned = this.waveManager.update(
      dt, this.world, this.player, this.enemies, this.effects
    );
    for (const e of spawned) this.enemies.push(e);
  }

  // --- Колбэки WaveManager ---

  _onWaveStart(waveNum, def) {
    const label = def?.label ? ` — ${def.label}` : '';
    console.log(`[Wave] Старт волны ${waveNum}/${this.waveManager.totalWaves}${label}`);
  }

  _onWaveComplete(waveNum) {
    console.log(`[Wave] Волна ${waveNum} зачищена.`);
  }

  _onAllWavesComplete() {
    console.log('[Wave] Все волны пройдены — победа!');
    this.sound.playVictory();
  }

  _onIntermissionStart(nextWaveNum) {
    const items = this.partsPool.pickRandom(3);
    if (items.length === 0) {
      console.log('[Items] Нет доступных предметов — пропускаем выбор.');
      return;
    }
    const picksTotal = Math.min(CONFIG.picksPerIntermission ?? 2, items.length);
    this.pendingChoice = {
      items,
      nextWaveNum,
      picksTotal,
      picksLeft: picksTotal,
      picked: new Set(),
    };
    console.log(
      `[Items] Выбор улучшений (${picksTotal} из ${items.length}) перед волной ${nextWaveNum}:`,
      items.map(i => i.name).join(', ')
    );
  }

  _onIntermissionEnd(nextWaveNum) {
    console.log(`[Wave] Пауза окончена, старт волны ${nextWaveNum}.`);
    this.pendingChoice = null;
  }

  // --- Внутреннее ---

  _computeAimAngle() {
    const aimJoy = this.input.getAimJoystick();
    if (aimJoy && aimJoy.magnitude > 0) {
      return Math.atan2(aimJoy.vectorY, aimJoy.vectorX);
    }

    if (this.input.hasMouseAim()) {
      const m = this.input.getMouseBasePos();
      const worldX = m.x + this.camera.x;
      const worldY = m.y + this.camera.y;
      const dx = worldX - this.player.x;
      const dy = worldY - this.player.y;
      if (dx * dx + dy * dy > 1) {
        return Math.atan2(dy, dx);
      }
    }

    return null;
  }

  _updateShooting() {
    if (this.player.isDead) return;

    const w = this.weapon;

    if (w.ammo <= 0 && !w.reloading) {
      w.startReload();
    }

    if (!this.input.isFiring()) return;

    const fired = w.fire(
      this.player.x, this.player.y, this.player.angle,
      'player', this.bullets
    );

    if (fired) {
      this.muzzleFlash = 0.07;
      this.player.triggerRecoil();

      const a = this.player.angle;
      const dist = w.muzzleOffset;
      const mx = this.player.x + Math.cos(a) * dist;
      const my = this.player.y + Math.sin(a) * dist;
      this.effects.spawnMuzzle(mx, my, a);

      this.sound.playShoot();
    }
  }

  _updateEnemies(dt) {
    for (const e of this.enemies) {
      // bullets передаётся для ranged-стрельбы (Enemy.update принимает
      // его как опциональный 5-й аргумент). sound передаётся для слэма
      // heavy и поджига/взрыва фитиля bomber (опциональный 6-й аргумент).
      // Если тип врага не использует эти аргументы — они игнорируются.
      e.update(dt, this.world, this.player, this.effects, this.bullets, this.sound);
    }

    for (let i = 0; i < this.enemies.length; i++) {
      const a = this.enemies[i];
      if (a.isDead) continue;

      for (let j = i + 1; j < this.enemies.length; j++) {
        const b = this.enemies[j];
        if (b.isDead) continue;

        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy);
        const minDist = (a.size + b.size) / 2;

        if (dist > 0.001 && dist < minDist) {
          const overlap = (minDist - dist) / 2;
          const nx = dx / dist;
          const ny = dy / dist;

          a.x -= nx * overlap;
          a.y -= ny * overlap;
          b.x += nx * overlap;
          b.y += ny * overlap;
        }
      }
    }

    for (const e of this.enemies) {
      e.clampToWorld(this.world);
    }

    this._reapDeadEnemies();
  }

  /** Начислить награды и убрать мёртвых врагов с арены. */
  _reapDeadEnemies() {
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (e.isDead) {
        this._awardEnemyKill(e);
        this.enemies.splice(i, 1);
      }
    }
  }

  _awardEnemyKill(enemy) {
    if (!enemy || enemy.rewardClaimed) return;
    enemy.rewardClaimed = true;

    // Подрывник, взорвавшийся сам, не считается убитым игроком:
    // без металлолома, дропа и срабатывания Explosive Core.
    if (enemy.selfDestructed) return;

    this.kills += 1;

    if (this.player.healOnKill > 0 && !this.player.isDead) {
      const hpBefore = this.player.hp;
      this.player.applyHeal(this.player.healOnKill);
      if (this.player.hp > hpBefore) {
        this.effects.spawnHealPulse(this.player.x, this.player.y);
      }
    }

    const amount = Math.max(0, enemy.reward ?? CONFIG.enemyReward);
    if (amount > 0) {
      this.scrap += amount;
      this._addPermanentScrap(amount);
    }

    this._rollItemDrop(enemy);

    if (this.player.explosiveRadius > 0 && this.player.explosiveDamage > 0) {
      this._pendingExplosions.push({
        x: enemy.x,
        y: enemy.y,
        radius: this.player.explosiveRadius,
        damage: this.player.explosiveDamage,
      });
    }
  }

  _addPermanentScrap(amount) {
    if (!(amount > 0)) return;
    this.totalScrap += amount;
    this._persistProgress();
  }

  _resolvePlayerEnemyOverlap() {
    if (this.player.isDead) return;

    for (const e of this.enemies) {
      if (e.isDead) continue;

      const dx = this.player.x - e.x;
      const dy = this.player.y - e.y;
      const dist = Math.hypot(dx, dy);
      const minDist = (e.size + this.player.size) / 2;

      if (dist > 0.001 && dist < minDist) {
        const overlap = minDist - dist;
        const nx = dx / dist;
        const ny = dy / dist;
        this.player.x += nx * overlap;
        this.player.y += ny * overlap;
      }
    }

    const half = this.player.size / 2;
    this.player.x = clamp(
      this.player.x,
      CONFIG.wallThickness + half,
      this.world.width - CONFIG.wallThickness - half
    );
    this.player.y = clamp(
      this.player.y,
      CONFIG.wallThickness + half,
      this.world.height - CONFIG.wallThickness - half
    );
  }

  _updateBullets(dt) {
    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const b = this.bullets[i];
      b.update(dt, this.world);
      if (!b.alive) {
        this._killBullet(b, i);
        continue;
      }

      if (b.owner === 'player') {
        let destroyed = false;
        for (const e of this.enemies) {
          if (e.isDead) continue;
          if (b.hitTargets.has(e)) continue;

          if (this._bulletHitsEnemy(b, e)) {
            e.takeDamage(b.damage);
            b.hitTargets.add(e);

            const hitAngle = Math.atan2(b.vy, b.vx);
            this.effects.spawnHitSpark(b.x, b.y, hitAngle);

            this.sound.playHit();

            // Цепная молния: player-level (Electric Core) + weapon-level
            // (Electric Module). Шансы складываются, урон суммируется,
            // радиус — максимум из двух, прыжки — сумма.
            const wStats = this.weaponStats[this.currentWeaponKey] || {};
            const chainChance = (this.player.chainChance || 0) + (wStats.chainChance || 0);
            if (chainChance > 0 && Math.random() < chainChance) {
              const chainDamage = (this.player.chainDamage || 0) + (wStats.chainDamage || 0);
              const chainRadius = Math.max(this.player.chainRadius || 0, wStats.chainRadius || 0);
              const chainJumps  = (this.player.chainJumps  || 0) + (wStats.chainJumps  || 0);
              this._chainLightning(e, chainDamage, chainRadius, chainJumps);
            }

            if (e.isDead) {
              this.effects.spawnExplosion(e.x, e.y, ENEMY_TYPES[e.type]?.isBoss ? 2 : 1);
              this.sound.playExplosion();
            }

            if (b.pierce && b.pierceCount > 0) {
              b.pierceCount--;
            } else {
              destroyed = true;
              break;
            }
          }
        }

        if (destroyed) {
          this._killBullet(b, i);
        }
      } else if (b.owner === 'enemy') {
        // Вражеский снаряд (ranged-противник). Урон игроку и удаление пули.
        // Визуальный/звуковой фидбек получения урона игроком выполняется
        // в основном update() по факту изменения hp/shield — единая точка
        // обратной связи, без дублирования эффектов.
        if (!this.player.isDead && this._bulletHitsPlayer(b)) {
          this.player.takeDamage(b.damage);
          this._killBullet(b, i);
        }
      }
    }
  }

  _bulletHitsEnemy(b, e) {
    const bHalf = b.size / 2;
    const eHalf = e.size / 2;
    return Math.abs(b.x - e.x) <= bHalf + eHalf &&
           Math.abs(b.y - e.y) <= bHalf + eHalf;
  }

  _bulletHitsPlayer(b) {
    const bHalf = b.size / 2;
    const pHalf = this.player.size / 2;
    return Math.abs(b.x - this.player.x) <= bHalf + pHalf &&
           Math.abs(b.y - this.player.y) <= bHalf + pHalf;
  }

  // === Арена и опасности окружения ===

  /** Подготовить выбранную арену к новому забегу. */
  _setupArenaRun() {
    const arena = getArenaDefinition(this.selectedArenaId);
    this.currentArenaId = arena.id;
    this.spawnManager.setPoints(arena.spawnPoints);
    this.arenaTime = 0;
    this.arenaHazards = (arena.hazards ?? []).map((hazard) => ({
      ...hazard,
      state: 'idle',
      progress: 0,
      _erupted: false,
    }));
  }

  _updateArenaHazards(dt) {
    this.arenaTime += dt;
    if (this.arenaHazards.length === 0) return;

    for (const h of this.arenaHazards) {
      const cycle = (this.arenaTime + (h.phase ?? 0)) % h.interval;
      const warningStart = h.interval - h.warning - h.active;

      if (cycle < warningStart) {
        h.state = 'idle';
        h.progress = 0;
        h._erupted = false;
      } else if (cycle < warningStart + h.warning) {
        h.state = 'warning';
        h.progress = (cycle - warningStart) / h.warning;
        h._erupted = false;
      } else {
        h.state = 'active';
        h.progress = (cycle - warningStart - h.warning) / h.active;
        if (!h._erupted) {
          h._erupted = true;
          this._eruptHazard(h);
        }
      }
    }
  }

  _eruptHazard(h) {
    this.effects.spawnSteamVent(h.x, h.y, h.radius);
    this.sound.playSteam();

    if (!this.player.isDead) {
      const pd = Math.hypot(this.player.x - h.x, this.player.y - h.y);
      if (pd <= h.radius + this.player.size / 2) {
        this.player.takeDamage(h.damage);
      }
    }

    for (const e of this.enemies) {
      if (e.isDead) continue;
      const ed = Math.hypot(e.x - h.x, e.y - h.y);
      if (ed <= h.radius + e.size / 2) {
        e.takeDamage(h.damage);
        if (e.isDead) {
          this.effects.spawnExplosion(e.x, e.y, ENEMY_TYPES[e.type]?.isBoss ? 2 : 1);
        }
      }
    }
  }

  _renderArenaHazards(ctx) {
    for (const h of this.arenaHazards) {
      if (h.state === 'idle') continue;

      const x = Math.round(h.x);
      const y = Math.round(h.y);

      ctx.save();

      if (h.state === 'warning') {
        const pulse = 0.35 + 0.35 * h.progress + 0.08 * Math.sin(this.arenaTime * 22);
        ctx.globalAlpha = Math.min(0.75, pulse);
        ctx.fillStyle = '#e08a2e';
        ctx.beginPath();
        ctx.arc(x, y, h.radius, 0, Math.PI * 2);
        ctx.fill();

        ctx.globalAlpha = 0.55;
        ctx.strokeStyle = '#ffb347';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(x, y, h.radius, 0, Math.PI * 2);
        ctx.stroke();

        ctx.globalAlpha = 0.95;
        ctx.strokeStyle = '#ffd27a';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(x, y, Math.max(1, h.radius * h.progress), 0, Math.PI * 2);
        ctx.stroke();
      } else {
        const remaining = 1 - Math.min(1, h.progress);
        ctx.globalAlpha = 0.30 + 0.25 * remaining;
        ctx.fillStyle = '#e8f4f0';
        ctx.beginPath();
        ctx.arc(x, y, h.radius, 0, Math.PI * 2);
        ctx.fill();

        ctx.globalAlpha = 0.85 * remaining;
        ctx.strokeStyle = '#cfe8e2';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(x, y, h.radius, 0, Math.PI * 2);
        ctx.stroke();
      }

      ctx.restore();
    }
  }

  restartRun() {
    this.enemies.length = 0;
    this.bullets.length = 0;
    this.mines.length = 0;
    this.effects.clear();
    this.itemPickups.length = 0;

    this._setupArenaRun();

    this.minesLeft = CONFIG.mineCount;
    this.mineRechargeTimer = 0;

    this.itemSystem.reset();
    this.equipmentSystem.reset();
    this.pendingChoice = null;
    this._pendingExplosions = [];
    this._shieldRegenTimer = 0;
    this._pulseTimer = 0;
    this._applyGarageLoadoutToRun();
    this._recomputeStats();

    this.player.revive();
    if (this.player.shieldMax > 0) {
      this.player.shield = this.player.shieldMax;
    }
    this.player.x = this.world.width / 2;
    this.player.y = this.world.height / 2;
    this.player.angle = 0;
    this.player.facing8 = 0;
    this.player.aimAngle = null;

    this.muzzleFlash = 0;
    this.scrap = 0;
    this.runTime = 0;
    this.kills = 0;
    this.runResult = null;
    this.resultsTimer = 0;

    for (const w of Object.values(this.weapons)) {
      w.reset();
    }
    this.currentWeaponKey = this.isWeaponUnlocked('machineGun')
      ? 'machineGun'
      : (this.weaponOrder.find(key => this.isWeaponUnlocked(key)) ?? 'machineGun');

    this.waveManager.reset();
  }

  respawn() {
    this.restartRun();
  }

  render() {
    const ctx = this.screen.ctx;
    this.screen.applyTransform();

    if (this.state === 'tutorial') {
      this.menu.render(ctx);
      this.tutorial.render(ctx);
      return;
    }

    if (this.state === 'menu') {
      this.menu.render(ctx);
      return;
    }

    if (this.state === 'garage') {
      this.garage.render(ctx);
      return;
    }

    if (this.state === 'shop') {
      this.shop.render(ctx);
      return;
    }

    if (this.state === 'results') {
      this.results.render(ctx);
      return;
    }

    const viewW = CONFIG.baseWidth;
    const viewH = CONFIG.baseHeight;

    const shake = this.effects.getShakeOffset();
    const camX = Math.round(clamp(this.camera.x + shake.x, 0, this.world.width  - viewW));
    const camY = Math.round(clamp(this.camera.y + shake.y, 0, this.world.height - viewH));

    ctx.fillStyle = '#343944';
    ctx.fillRect(0, 0, viewW, viewH);

    ctx.save();
    ctx.translate(-camX, -camY);
    renderArena(ctx, camX, camY, viewW, viewH, this.currentArenaId);
    renderEnvironmentEffects(ctx, camX, camY, viewW, viewH, this.currentArenaId, this.arenaTime);
    this._renderArenaHazards(ctx);
    this.spawnManager.render(ctx);
    this.renderMines(ctx);
    this.renderEnemies(ctx);
    this.player.render(ctx);
    this.renderBullets(ctx);
    this.renderItemPickups(ctx);
    this.effects.render(ctx);
    this.renderMuzzleFlash(ctx);
    ctx.restore();

    this.hud.render(ctx);

    if (this.state === 'pause') {
      this.pause.render(ctx);
    }
  }

  renderMines(ctx) {
    for (const mine of this.mines) mine.render(ctx);
  }

  renderEnemies(ctx) {
    for (const e of this.enemies) e.render(ctx);
  }

  renderBullets(ctx) {
    for (const b of this.bullets) b.render(ctx);
  }

  renderItemPickups(ctx) {
    for (const item of this.itemPickups) item.render(ctx);
  }

  renderMuzzleFlash(ctx) {
    if (this.muzzleFlash <= 0) return;
    if (this.player.isDead) return;

    const angle = this.player.angle;
    const dist = this.weapon.muzzleOffset;
    const mx = this.player.x + Math.cos(angle) * dist;
    const my = this.player.y + Math.sin(angle) * dist;

    ctx.fillStyle = 'rgba(255, 221, 85, 0.55)';
    ctx.fillRect(mx - 4, my - 4, 8, 8);
    ctx.fillStyle = '#fff6d0';
    ctx.fillRect(mx - 2, my - 2, 4, 4);
  }
}