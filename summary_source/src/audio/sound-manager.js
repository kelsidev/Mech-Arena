import { CONFIG } from '../config/config.js';

const MUSIC_TICK_MS = 60;
const MUSIC_LOOKAHEAD = 0.25;

// Фоновая музыка синтезируется WebAudio по паттернам (как и SFX),
// чтобы не тащить внешние аудиофайлы. tempo задаётся в BPM,
// stepsPerBeat — сколько шагов планировщика в одной доле.
const MUSIC_MODES = {
  menu: {
    bpm: 74,
    stepsPerBeat: 2, // восьмые
    loopSteps: 32,   // 4 такта по 8 шагов
    gain: 0.62,
  },
  battle: {
    bpm: 132,
    stepsPerBeat: 4, // шестнадцатые
    loopSteps: 64,   // 4 такта по 16 шагов
    gain: 0.55,
  },
};

// Меню: спокойная минорная прогрессия Am – F – C – G.
const MENU_CHORDS = [
  { bass: 45, pad: [57, 60, 64] }, // Am
  { bass: 41, pad: [53, 57, 60] }, // F
  { bass: 36, pad: [60, 64, 67] }, // C
  { bass: 43, pad: [55, 59, 62] }, // G
];

// Мелодия меню: MIDI-ноты по шагам (null — пауза), 4 такта по 8 шагов.
const MENU_LEAD = [
  69, null, null, 72, null, null, 71, null,
  69, null, null, 72, null, 77, null, null,
  null, 67, null, null, 76, null, 74, null,
  74, null, 71, null, null, 67, null, 69,
];

// Бой: энергичная прогрессия Em – C – G – D.
const BATTLE_CHORDS = [
  { bass: 40, arp: [64, 67, 71] }, // Em
  { bass: 36, arp: [60, 64, 67] }, // C
  { bass: 43, arp: [67, 71, 74] }, // G
  { bass: 38, arp: [62, 66, 69] }, // D
];

// Ритм баса на такт (16 шагов): смещение в полутонах от тоники, null — пауза.
const BATTLE_BASS = [
  0, null, 0, null, 12, null, 0, 0,
  0, null, 0, null, 12, null, 7, 12,
];

const BATTLE_ARP = [0, 1, 2, 1, 0, 1, 2, 1];
const BATTLE_KICK_STEPS = [0, 4, 8, 12];
const BATTLE_SNARE_STEPS = [4, 12];

function midiToFreq(midi) {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export class SoundManager {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.initialized = false;
    this.enabled = true;
    this.volume = CONFIG.soundVolume;
    this.muted = CONFIG.soundMuted;
    this.noiseBuffer = null;

    // Фоновая музыка: желаемый режим ('menu' | 'battle' | 'off')
    // и фактически запущенный планировщик.
    this.musicGain = null;
    this.musicMode = 'off';
    this._activeMusicMode = 'off';
    this._musicConfig = null;
    this._musicTimer = null;
    this._musicStep = 0;
    this._musicNextTime = 0;
    this._musicSources = new Set();

    const unlock = () => this.init();
    window.addEventListener('pointerdown', unlock, { once: true });
    window.addEventListener('keydown',     unlock, { once: true });
  }

  init() {
    if (this.initialized) return;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this._effectiveGain();
      this.masterGain.connect(this.ctx.destination);

      this.initialized = true;
      this._resume();
      this._syncMusic();
    } catch (e) {
      console.warn('Sound disabled:', e);
    }
  }

  _resume() {
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  _effectiveGain() {
    if (!this.enabled || this.muted) return 0;
    return this.volume;
  }

  _applyGain() {
    if (!this.masterGain) return;
    const value = this._effectiveGain();
    if (this.ctx) {
      this.masterGain.gain.setTargetAtTime(value, this.ctx.currentTime, 0.015);
    } else {
      this.masterGain.gain.value = value;
    }
  }

  setVolume(value) {
    const volume = Number(value);
    if (!Number.isFinite(volume)) return;
    this.volume = Math.max(0, Math.min(1, volume));
    this._applyGain();
  }

  setMuted(muted) {
    this.muted = !!muted;
    this._applyGain();
  }

  toggleMuted() {
    this.setMuted(!this.muted);
  }

  applySettings(settings = {}) {
    if (settings.volume !== undefined) {
      const volume = Number(settings.volume);
      if (Number.isFinite(volume)) {
        this.volume = Math.max(0, Math.min(1, volume));
      }
    }
    if (settings.muted !== undefined) {
      this.muted = !!settings.muted;
    }
    this._applyGain();
  }

  _getNoise() {
    if (this.noiseBuffer) return this.noiseBuffer;
    const sr = this.ctx.sampleRate;
    const length = sr;
    const buffer = this.ctx.createBuffer(1, length, sr);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
    return buffer;
  }

  _playNoise(t, duration, gainValue, filterType, freqStart, freqEnd, q = 1) {
    const noise = this.ctx.createBufferSource();
    noise.buffer = this._getNoise();

    const filter = this.ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(freqStart, t);
    filter.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), t + duration);
    if (filterType === 'bandpass') filter.Q.value = q;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(gainValue, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + duration);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);

    const maxOffset = Math.max(0, this._getNoise().duration - duration);
    const offset = Math.random() * maxOffset;
    noise.start(t, offset, duration);
    noise.stop(t + duration + 0.01);
  }

  _playTone(t, type, freqStart, freqEnd, duration, gainValue) {
    const osc = this.ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), t + duration);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(gainValue, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + duration);

    osc.connect(gain);
    gain.connect(this.masterGain);

    osc.start(t);
    osc.stop(t + duration + 0.01);
  }

  // === Фоновая музыка ===

  /**
   * Переключить фоновую музыку.
   * @param {'menu'|'battle'|'off'} mode
   */
  setMusicMode(mode) {
    const next = MUSIC_MODES[mode] ? mode : 'off';
    if (this.musicMode === next) return;
    this.musicMode = next;
    if (this.initialized) this._syncMusic();
  }

  _syncMusic() {
    if (!this.initialized || !this.ctx) return;
    if (this._activeMusicMode === this.musicMode) return;

    this._stopMusic();
    if (this.musicMode === 'off') return;

    const cfg = MUSIC_MODES[this.musicMode];
    if (!cfg) return;

    // Отдельная шина на трек: старая музыка дозатухает на своей шине,
    // а новая плавно появляется на свежей, не перебивая друг друга.
    const bus = this.ctx.createGain();
    const now = this.ctx.currentTime;
    bus.gain.setValueAtTime(0.0001, now);
    bus.gain.setTargetAtTime(cfg.gain, now, 0.35);
    bus.connect(this.masterGain);
    this.musicGain = bus;

    this._activeMusicMode = this.musicMode;
    this._musicConfig = cfg;
    this._musicStep = 0;
    this._musicNextTime = now + 0.1;

    this._musicTimer = setInterval(() => this._scheduleMusic(), MUSIC_TICK_MS);
    this._scheduleMusic();
  }

  _stopMusic() {
    if (this._musicTimer) {
      clearInterval(this._musicTimer);
      this._musicTimer = null;
    }
    this._activeMusicMode = 'off';
    this._musicConfig = null;

    const oldBus = this.musicGain;
    this.musicGain = null;
    this._musicSources.clear();

    if (!this.ctx || !oldBus) return;

    const now = this.ctx.currentTime;
    const gain = oldBus.gain;
    if (typeof gain.cancelAndHoldAtTime === 'function') {
      gain.cancelAndHoldAtTime(now);
    } else {
      gain.cancelScheduledValues(now);
    }
    gain.setTargetAtTime(0.0001, now, 0.06);

    // Ноты на старой шине дозвучат и остановятся сами; шину отключаем,
    // когда затухание гарантированно завершено.
    setTimeout(() => {
      try { oldBus.disconnect(); } catch (_) {}
    }, 500);
  }

  _scheduleMusic() {
    if (!this.ctx || !this.musicGain || this._activeMusicMode === 'off') return;
    const cfg = this._musicConfig;
    if (!cfg) return;

    const stepDuration = 60 / cfg.bpm / cfg.stepsPerBeat;
    const now = this.ctx.currentTime;
    if (this._musicNextTime < now) this._musicNextTime = now + 0.05;

    const horizon = now + MUSIC_LOOKAHEAD;
    while (this._musicNextTime < horizon) {
      if (this._activeMusicMode === 'menu') {
        this._scheduleMenuStep(this._musicStep, this._musicNextTime, stepDuration);
      } else {
        this._scheduleBattleStep(this._musicStep, this._musicNextTime, stepDuration);
      }
      this._musicStep = (this._musicStep + 1) % cfg.loopSteps;
      this._musicNextTime += stepDuration;
    }
  }

  _trackMusicSource(source) {
    this._musicSources.add(source);
    source.onended = () => this._musicSources.delete(source);
  }

  _musicTone(t, type, freq, duration, gainValue, attack = 0.006, endFreq = null) {
    if (!this.ctx || !this.musicGain) return;
    const safeDuration = Math.max(0.03, duration);
    const safeAttack = Math.min(Math.max(0.002, attack), safeDuration * 0.5);

    const osc = this.ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, freq), t);
    if (endFreq !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t + safeDuration);
    }

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(gainValue, t + safeAttack);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + safeDuration);

    osc.connect(gain);
    gain.connect(this.musicGain);
    osc.start(t);
    osc.stop(t + safeDuration + 0.02);
    this._trackMusicSource(osc);
  }

  /** Длинная нота с атакой, удержанием и плавным затуханием (пэд). */
  _musicPad(t, freq, duration, gainValue) {
    if (!this.ctx || !this.musicGain) return;
    const safeDuration = Math.max(0.2, duration);
    const attack = Math.min(0.4, safeDuration * 0.2);
    const release = Math.min(0.5, safeDuration * 0.25);
    const sustainUntil = Math.max(t + attack + 0.01, t + safeDuration - release);

    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(Math.max(20, freq), t);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(gainValue, t + attack);
    gain.gain.setValueAtTime(gainValue, sustainUntil);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + safeDuration);

    osc.connect(gain);
    gain.connect(this.musicGain);
    osc.start(t);
    osc.stop(t + safeDuration + 0.02);
    this._trackMusicSource(osc);
  }

  _musicNoise(t, duration, gainValue, filterType, freqStart, freqEnd, q = 1) {
    if (!this.ctx || !this.musicGain) return;
    const safeDuration = Math.max(0.02, duration);
    const noise = this.ctx.createBufferSource();
    noise.buffer = this._getNoise();

    const filter = this.ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(freqStart, t);
    filter.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), t + safeDuration);
    if (filterType === 'bandpass') filter.Q.value = q;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(gainValue, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + safeDuration);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicGain);

    const bufferDuration = noise.buffer.duration;
    const maxOffset = Math.max(0, bufferDuration - safeDuration);
    noise.start(t, Math.random() * maxOffset, safeDuration);
    noise.stop(t + safeDuration + 0.02);
    this._trackMusicSource(noise);
  }

  _musicKick(t) {
    if (!this.ctx || !this.musicGain) return;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(160, t);
    osc.frequency.exponentialRampToValueAtTime(45, t + 0.12);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.35, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);

    osc.connect(gain);
    gain.connect(this.musicGain);
    osc.start(t);
    osc.stop(t + 0.18);
    this._trackMusicSource(osc);
  }

  _musicSnare(t) {
    this._musicNoise(t, 0.12, 0.11, 'bandpass', 1800, 1200, 0.8);
    this._musicTone(t, 'triangle', 190, 0.09, 0.08, 0.003, 120);
  }

  _scheduleMenuStep(step, t, stepDuration) {
    const bar = Math.floor(step / 8) % MENU_CHORDS.length;
    const inBar = step % 8;
    const chord = MENU_CHORDS[bar];
    const barDuration = stepDuration * 8;

    if (inBar === 0) {
      for (const note of chord.pad) {
        this._musicPad(t, midiToFreq(note), barDuration * 0.98, 0.045);
      }
      this._musicTone(t, 'triangle', midiToFreq(chord.bass), barDuration * 0.85, 0.12, 0.04);
    }

    if (inBar === 4) {
      this._musicTone(t, 'triangle', midiToFreq(chord.bass + 12), stepDuration * 1.8, 0.05, 0.03);
    }

    const lead = MENU_LEAD[step % MENU_LEAD.length];
    if (lead !== null && lead !== undefined) {
      this._musicTone(t, 'triangle', midiToFreq(lead), stepDuration * 1.7, 0.075, 0.03);
    }
  }

  _scheduleBattleStep(step, t, stepDuration) {
    const bar = Math.floor(step / 16) % BATTLE_CHORDS.length;
    const inBar = step % 16;
    const chord = BATTLE_CHORDS[bar];

    const bassOffset = BATTLE_BASS[inBar];
    if (bassOffset !== null) {
      const freq = midiToFreq(chord.bass + bassOffset);
      this._musicTone(t, 'triangle', freq, stepDuration * 1.7, 0.16, 0.006);
      this._musicTone(t, 'square', freq, stepDuration * 1.1, 0.025, 0.006);
    }

    if (inBar % 2 === 0) {
      const arpIndex = BATTLE_ARP[inBar / 2];
      const note = chord.arp[arpIndex % chord.arp.length];
      const freq = midiToFreq(note);
      this._musicTone(t, 'triangle', freq, stepDuration * 1.4, 0.045, 0.005);
      this._musicTone(t, 'square', freq, stepDuration * 1.3, 0.035, 0.005);
    }

    if (BATTLE_KICK_STEPS.includes(inBar)) this._musicKick(t);
    if (BATTLE_SNARE_STEPS.includes(inBar)) this._musicSnare(t);

    if (inBar % 2 === 0) {
      const hatGain = inBar % 4 === 2 ? 0.06 : 0.035;
      this._musicNoise(t, 0.035, hatGain, 'highpass', 7000, 7000);
    }
  }

  playShoot() {
    if (!this.enabled || this.muted || this.volume <= 0) return;
    this.init();
    if (!this.ctx) return;
    this._resume();
    const t = this.ctx.currentTime;

    this._playNoise(t, 0.05, 0.45, 'bandpass', 2200, 700, 1.2);

    const baseFreq = 150 + Math.random() * 30;
    this._playTone(t, 'square', baseFreq, 50, 0.06, 0.18);
  }

  playHit() {
    if (!this.enabled || this.muted || this.volume <= 0) return;
    this.init();
    if (!this.ctx) return;
    this._resume();
    const t = this.ctx.currentTime;

    const baseFreq = 900 + Math.random() * 400;
    this._playTone(t, 'triangle', baseFreq, 300, 0.055, 0.3);
    this._playNoise(t, 0.03, 0.15, 'highpass', 2500, 2500);
  }

  /** Электрический разряд: короткий высокочастотный треск. */
  playZap() {
    if (!this.enabled || this.muted || this.volume <= 0) return;
    this.init();
    if (!this.ctx) return;
    this._resume();
    const t = this.ctx.currentTime;

    this._playTone(t, 'sawtooth', 1800, 400, 0.08, 0.22);
    this._playTone(t, 'square', 1200, 300, 0.06, 0.15);
    this._playNoise(t, 0.06, 0.2, 'highpass', 3000, 2000);
  }

  /** Поджиг фитиля подрывника: короткий нарастающий писк + шипение. */
  playFuse() {
    if (!this.enabled || this.muted || this.volume <= 0) return;
    this.init();
    if (!this.ctx) return;
    this._resume();
    const t = this.ctx.currentTime;

    this._playTone(t, 'square', 880, 1320, 0.18, 0.12);
    this._playNoise(t, 0.12, 0.12, 'highpass', 2500, 4000);
  }

  /** Рывок штурмовика-тарана: короткий низкий «вжух». */
  playDash() {
    if (!this.enabled || this.muted || this.volume <= 0) return;
    this.init();
    if (!this.ctx) return;
    this._resume();
    const t = this.ctx.currentTime;

    this._playNoise(t, 0.16, 0.30, 'bandpass', 900, 220, 1.1);
    this._playTone(t, 'sawtooth', 160, 70, 0.15, 0.18);
  }

  /** Выстрел снайпера: резкий высокочастотный щелчок. */
  playSniperShot() {
    if (!this.enabled || this.muted || this.volume <= 0) return;
    this.init();
    if (!this.ctx) return;
    this._resume();
    const t = this.ctx.currentTime;

    this._playTone(t, 'sawtooth', 1900, 240, 0.14, 0.30);
    this._playNoise(t, 0.10, 0.32, 'highpass', 2600, 900);
  }

  playExplosion() {
    if (!this.enabled || this.muted || this.volume <= 0) return;
    this.init();
    if (!this.ctx) return;
    this._resume();
    const t = this.ctx.currentTime;

    this._playTone(t, 'sine', 90, 30, 0.45, 0.55);
    this._playNoise(t, 0.5, 0.55, 'lowpass', 2500, 200);
    this._playNoise(t, 0.15, 0.35, 'highpass', 1800, 600);
  }

  /** Выброс горячего пара (заводская арена). */
  playSteam() {
    if (!this.enabled || this.muted || this.volume <= 0) return;
    this.init();
    if (!this.ctx) return;
    this._resume();
    const t = this.ctx.currentTime;

    this._playNoise(t, 0.28, 0.28, 'bandpass', 1600, 420, 1.4);
    this._playTone(t, 'sine', 130, 55, 0.22, 0.12);
  }

  playPlayerHit() {
    if (!this.enabled || this.muted || this.volume <= 0) return;
    this.init();
    if (!this.ctx) return;
    this._resume();
    const t = this.ctx.currentTime;

    this._playTone(t, 'sawtooth', 220, 70, 0.16, 0.45);
    this._playNoise(t, 0.08, 0.2, 'bandpass', 1200, 400, 1.5);
  }

  playPlayerDeath() {
    if (!this.enabled || this.muted || this.volume <= 0) return;
    this.init();
    if (!this.ctx) return;
    this._resume();
    const t = this.ctx.currentTime;

    this._playTone(t, 'sine', 70, 25, 0.75, 0.75);
    this._playNoise(t, 0.8, 0.7, 'lowpass', 3500, 150);
    this._playNoise(t, 0.25, 0.45, 'highpass', 1600, 600);
    this._playTone(t + 0.12, 'sine', 55, 20, 0.6, 0.5);
  }

  /** Короткий щелчок интерфейса (кнопки меню, навигация). */
  playUIClick() {
    if (!this.enabled || this.muted || this.volume <= 0) return;
    this.init();
    if (!this.ctx) return;
    this._resume();
    const t = this.ctx.currentTime;

    this._playTone(t, 'square', 720, 460, 0.055, 0.12);
    this._playNoise(t, 0.025, 0.07, 'highpass', 2400, 2400);
  }

  /** Короткий восходящий сигнал успешной разблокировки в магазине. */
  playUnlock() {
    if (!this.enabled || this.muted || this.volume <= 0) return;
    this.init();
    if (!this.ctx) return;
    this._resume();
    const t = this.ctx.currentTime;

    this._playTone(t, 'triangle', 523.25, 523.25, 0.09, 0.20);
    this._playTone(t + 0.08, 'triangle', 659.25, 659.25, 0.11, 0.22);
    this._playTone(t + 0.17, 'triangle', 880, 880, 0.20, 0.26);
  }

  /** Короткая победная фанфара: C5 E5 G5 C6 + финальный подъём. */
  playVictory() {
    if (!this.enabled || this.muted || this.volume <= 0) return;
    this.init();
    if (!this.ctx) return;
    this._resume();
    const t = this.ctx.currentTime;

    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, i) => {
      this._playTone(t + i * 0.12, 'triangle', f, f, 0.18, 0.25);
    });
    this._playTone(t + notes.length * 0.12, 'sine', 1046.5, 1568, 0.5, 0.3);
  }
}