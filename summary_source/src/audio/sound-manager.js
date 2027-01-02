import { CONFIG } from '../config/config.js';

export class SoundManager {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.initialized = false;
    this.enabled = true;
    this.volume = CONFIG.soundVolume;
    this.muted = CONFIG.soundMuted;
    this.noiseBuffer = null;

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