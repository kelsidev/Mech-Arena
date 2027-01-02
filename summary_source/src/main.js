import { CONFIG } from './config/config.js';
import { WEAPONS } from './config/weapons.js';
import { SoundManager } from './audio/sound-manager.js?v=2';
import { ScreenManager } from './render/screen-manager.js?v=2';
import { InputManager } from './input/input-manager.js?v=3';
import { Game } from './game/game.js?v=13';

// ============================================================
//  FULLSCREEN + LOCK ORIENTATION
// ============================================================
let enteredFullscreen = false;

async function enterFullscreenAndLock() {
  if (enteredFullscreen) return;
  enteredFullscreen = true;

  try {
    const el = document.documentElement;
    if (!document.fullscreenElement && el.requestFullscreen) {
      await el.requestFullscreen({ navigationUI: 'hide' });
    }
  } catch (_) {}

  try {
    if (screen.orientation && screen.orientation.lock) {
      await screen.orientation.lock('landscape');
    }
  } catch (_) {}
}

window.addEventListener('pointerdown', enterFullscreenAndLock, { once: true });

// ============================================================
//  BOOTSTRAP
// ============================================================
window.addEventListener('DOMContentLoaded', () => {
  const canvas = document.getElementById('game');
  const screen = new ScreenManager(canvas);
  const input  = new InputManager(screen);
  const sound  = new SoundManager();
  const game   = new Game(screen, input, sound);

  window.__game = { screen, input, game, sound, CONFIG, WEAPONS };
});