import { CONFIG } from '../config/config.js';

export class InputManager {
  constructor(screen) {
    this.screen = screen;
    this.keys = new Set();
    this.pointers = new Map();

    this.justPressed = new Set();

    this.mouseScreenX = 0;
    this.mouseScreenY = 0;
    this.mouseEverMoved = false;
    this.mouseLeftDown = false;

    this.uiButtons = [];
    // Активная группа UI-кнопок: клики получают только кнопки этой группы.
    // Позволяет переключать контекст (меню / игра / панель управления) без
    // удаления и повторной регистрации обработчиков.
    this.activeUIGroup = 'game';

    window.addEventListener('keydown', (e) => {
      if (!this.keys.has(e.code)) {
        this.justPressed.add(e.code);
      }
      this.keys.add(e.code);
      if (['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Space','Tab'].includes(e.code)) {
        e.preventDefault();
      }
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => {
      this.keys.clear();
      this.pointers.clear();
      this.mouseLeftDown = false;
    });

    window.addEventListener('pointerdown', (e) => {
      const base = this.screen.clientToBase(e.clientX, e.clientY);
      const btn = this._hitUIButton(base.x, base.y);
      if (btn) {
        btn.onTap();
        return;
      }

      if (e.pointerType === 'mouse') {
        if (e.button === 0) this.mouseLeftDown = true;
        return;
      }
      this.pointers.set(e.pointerId, {
        x: e.clientX, y: e.clientY,
        startX: e.clientX, startY: e.clientY,
      });
    });

    window.addEventListener('pointermove', (e) => {
      const p = this.pointers.get(e.pointerId);
      if (p) { p.x = e.clientX; p.y = e.clientY; }

      if (e.pointerType === 'mouse') {
        this.mouseScreenX = e.clientX;
        this.mouseScreenY = e.clientY;
        this.mouseEverMoved = true;
      }
    });

    const end = (e) => {
      if (e.pointerType === 'mouse') {
        this.mouseLeftDown = false;
        return;
      }
      this.pointers.delete(e.pointerId);
    };
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
  }

  addUIButton(x, y, w, h, onTap, group = 'game') {
    this.uiButtons.push({ x, y, w, h, onTap, group });
  }

  setActiveUIGroup(group) {
    this.activeUIGroup = group;
  }

  _hitUIButton(baseX, baseY) {
    for (const b of this.uiButtons) {
      if (b.group !== this.activeUIGroup) continue;
      if (baseX >= b.x && baseX <= b.x + b.w &&
          baseY >= b.y && baseY <= b.y + b.h) {
        return b;
      }
    }
    return null;
  }

  endFrame() {
    this.justPressed.clear();
  }

  wasPressed(code) {
    return this.justPressed.has(code);
  }

  isDown(dir) {
    switch (dir) {
      case 'left':  return this.keys.has('ArrowLeft')  || this.keys.has('KeyA');
      case 'right': return this.keys.has('ArrowRight') || this.keys.has('KeyD');
      case 'up':    return this.keys.has('ArrowUp')    || this.keys.has('KeyW');
      case 'down':  return this.keys.has('ArrowDown')  || this.keys.has('KeyS');
    }
    return false;
  }

  _findLeftPointer() {
    for (const p of this.pointers.values()) {
      if (p.startX < window.innerWidth / 2) return p;
    }
    return null;
  }

  _findRightPointer() {
    for (const p of this.pointers.values()) {
      if (p.startX >= window.innerWidth / 2) return p;
    }
    return null;
  }

  _computeJoystick(pointer) {
    const base = this.screen.clientToBase(pointer.startX, pointer.startY);
    const cur  = this.screen.clientToBase(pointer.x, pointer.y);

    const dx = cur.x - base.x;
    const dy = cur.y - base.y;
    const len = Math.hypot(dx, dy);
    const maxR = CONFIG.joystickRadius;
    const clampedLen = Math.min(len, maxR);

    const knobOffsetX = len > 0 ? dx / len * clampedLen : 0;
    const knobOffsetY = len > 0 ? dy / len * clampedLen : 0;

    const active = len > maxR * CONFIG.joystickDeadzone;

    return {
      baseX: base.x,
      baseY: base.y,
      knobX: base.x + knobOffsetX,
      knobY: base.y + knobOffsetY,
      vectorX: active ? dx / len : 0,
      vectorY: active ? dy / len : 0,
      magnitude: active ? Math.min(1, len / maxR) : 0,
    };
  }

  getJoystick() {
    const pointer = this._findLeftPointer();
    return pointer ? this._computeJoystick(pointer) : null;
  }

  getAimJoystick() {
    const pointer = this._findRightPointer();
    return pointer ? this._computeJoystick(pointer) : null;
  }

  getMoveVector() {
    const joy = this.getJoystick();
    if (joy && joy.magnitude > 0) {
      return { x: joy.vectorX, y: joy.vectorY, magnitude: joy.magnitude };
    }

    let dx = 0, dy = 0;
    if (this.isDown('left'))  dx -= 1;
    if (this.isDown('right')) dx += 1;
    if (this.isDown('up'))    dy -= 1;
    if (this.isDown('down'))  dy += 1;

    if (dx === 0 && dy === 0) return { x: 0, y: 0, magnitude: 0 };

    const len = Math.hypot(dx, dy);
    return { x: dx / len, y: dy / len, magnitude: 1 };
  }

  hasMouseAim() {
    if (!this.mouseEverMoved) return false;
    const r = this.screen.rect;
    return this.mouseScreenX >= r.left && this.mouseScreenX <= r.left + r.width &&
           this.mouseScreenY >= r.top  && this.mouseScreenY <= r.top  + r.height;
  }

  getMouseBasePos() {
    return this.screen.clientToBase(this.mouseScreenX, this.mouseScreenY);
  }

  isFiring() {
    const aimJoy = this.getAimJoystick();
    if (aimJoy && aimJoy.magnitude > 0) return true;
    if (this.hasMouseAim() && this.mouseLeftDown) return true;
    if (this.keys.has('Space')) return true;
    return false;
  }
}