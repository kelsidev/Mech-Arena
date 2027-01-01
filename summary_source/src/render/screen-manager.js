import { CONFIG } from '../config/config.js';

export class ScreenManager {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });

    this.canvas.width  = CONFIG.baseWidth;
    this.canvas.height = CONFIG.baseHeight;
    this.ctx.imageSmoothingEnabled = false;

    this.scale = 1;
    this.pixelScaleX = 1;
    this.pixelScaleY = 1;
    this.rect = { left: 0, top: 0, width: 0, height: 0 };
    this.overlay = document.getElementById('rotate-overlay');

    this.onResize = this.onResize.bind(this);
    window.addEventListener('resize', this.onResize);
    window.addEventListener('orientationchange', this.onResize);
    if (screen.orientation) screen.orientation.addEventListener('change', this.onResize);
    if (window.visualViewport) window.visualViewport.addEventListener('resize', this.onResize);

    this.onResize();
  }

  get isPortrait() {
    return window.innerHeight > window.innerWidth * CONFIG.portraitRatio;
  }

  onResize() {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const scale = Math.min(vw / CONFIG.baseWidth, vh / CONFIG.baseHeight);
    this.scale = scale;

    const cssWidth  = Math.floor(CONFIG.baseWidth  * scale);
    const cssHeight = Math.floor(CONFIG.baseHeight * scale);
    const dpr = window.devicePixelRatio || 1;

    // Внутреннее разрешение canvas соответствует физическим пикселям экрана,
    // а логическая система координат остаётся baseWidth × baseHeight.
    const pixelWidth  = Math.max(1, Math.round(cssWidth  * dpr));
    const pixelHeight = Math.max(1, Math.round(cssHeight * dpr));

    if (this.canvas.width !== pixelWidth || this.canvas.height !== pixelHeight) {
      this.canvas.width  = pixelWidth;
      this.canvas.height = pixelHeight;
    }

    this.canvas.style.width  = cssWidth + 'px';
    this.canvas.style.height = cssHeight + 'px';

    this.pixelScaleX = pixelWidth  / CONFIG.baseWidth;
    this.pixelScaleY = pixelHeight / CONFIG.baseHeight;
    this.applyTransform();

    this.overlay.classList.toggle('visible', this.isPortrait);

    const r = this.canvas.getBoundingClientRect();
    this.rect = { left: r.left, top: r.top, width: r.width, height: r.height };
  }

  applyTransform() {
    this.ctx.setTransform(this.pixelScaleX, 0, 0, this.pixelScaleY, 0, 0);
    this.ctx.imageSmoothingEnabled = false;
  }

  clientToBase(clientX, clientY) {
    return {
      x: (clientX - this.rect.left) / this.scale,
      y: (clientY - this.rect.top)  / this.scale,
    };
  }
}
