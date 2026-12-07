import { clamp } from '../utils/MathUtils.js';
import { PLAYER } from '../constants.js';

const ACTION_KEYS = {
  KeyE: 'commune',
  KeyQ: 'hush',
  KeyC: 'collection',
  KeyM: 'sound',
  Tab: 'map',
  Escape: 'escape',
};

const KEY_TO_CODE = {
  w: 'KeyW',
  a: 'KeyA',
  s: 'KeyS',
  d: 'KeyD',
  shift: 'ShiftLeft',
  e: 'KeyE',
  q: 'KeyQ',
  c: 'KeyC',
  m: 'KeyM',
  tab: 'Tab',
  escape: 'Escape',
  esc: 'Escape',
};

const KNOWN_CODES = new Set([
  'KeyW',
  'KeyA',
  'KeyS',
  'KeyD',
  'ShiftLeft',
  'ShiftRight',
  ...Object.keys(ACTION_KEYS),
]);

function resolveKeyCode(e) {
  if (!e) return null;
  if (typeof e.code === 'string' && KNOWN_CODES.has(e.code)) {
    return e.code;
  }
  const key = typeof e.key === 'string' ? e.key.toLowerCase() : '';
  if (key && KEY_TO_CODE[key]) {
    return KEY_TO_CODE[key];
  }
  if (typeof e.code === 'string' && e.code.length > 0) {
    return e.code;
  }
  return null;
}

export function requestPointerLockSafe(el) {
  if (!el || typeof el.requestPointerLock !== 'function') return;
  try {
    const res = el.requestPointerLock();
    if (res && typeof res.catch === 'function') {
      res.catch(() => {});
    }
  } catch {
    // Silencioso: navegadores podem recusar lock logo após Esc
  }
}

export function exitPointerLockSafe() {
  if (typeof document === 'undefined') return;
  if (document.pointerLockElement && typeof document.exitPointerLock === 'function') {
    try {
      const res = document.exitPointerLock();
      if (res && typeof res.catch === 'function') {
        res.catch(() => {});
      }
    } catch {
      // Silencioso
    }
  }
}

export class InputManager {
  constructor(canvas, bus) {
    this.canvas = canvas;
    this.bus = bus;
    this.yaw = 0;
    this.pitch = -0.15;
    this.pressed = new Set();
    this.inverted = false;
    this.locked = false;
    this.enabled = false;

    this._onMouseMove = this._onMouseMove.bind(this);
    this._onKeyDown = this._onKeyDown.bind(this);
    this._onKeyUp = this._onKeyUp.bind(this);
    this._onPointerLockChange = this._onPointerLockChange.bind(this);
    this._onCanvasClick = this._onCanvasClick.bind(this);
    this._onWindowBlur = this._onWindowBlur.bind(this);
    this._onVisibilityChange = this._onVisibilityChange.bind(this);

    canvas.addEventListener('click', this._onCanvasClick);
    document.addEventListener('pointerlockchange', this._onPointerLockChange);
    document.addEventListener('mousemove', this._onMouseMove);
    document.addEventListener('keydown', this._onKeyDown);
    document.addEventListener('keyup', this._onKeyUp);
    if (typeof window !== 'undefined') {
      window.addEventListener('blur', this._onWindowBlur);
    }
    document.addEventListener('visibilitychange', this._onVisibilityChange);
  }

  setEnabled(enabled) {
    this.enabled = Boolean(enabled);
    if (!this.enabled) this.pressed.clear();
  }

  _onCanvasClick() {
    if (!this.enabled) return;
    this.bus.emit('canvas-click');
    if (!this.locked) requestPointerLockSafe(this.canvas);
  }

  _onPointerLockChange() {
    this.locked = document.pointerLockElement === this.canvas;
    // solta todas as teclas ao perder o lock para não ficar "andando sozinho"
    if (!this.locked) this.pressed.clear();
    this.bus.emit('pointer-lock-changed', this.locked);
  }

  _onMouseMove(e) {
    if (!this.locked || !this.enabled) return;
    this.yaw -= e.movementX * PLAYER.lookSensitivity;
    this.pitch -= e.movementY * PLAYER.lookSensitivity;
    this.pitch = clamp(this.pitch, -PLAYER.pitchLimit, PLAYER.pitchLimit);
  }

  _onWindowBlur() {
    this.pressed.clear();
  }

  _onVisibilityChange() {
    this.pressed.clear();
  }

  _onKeyDown(e) {
    if (!this.enabled) return;

    const code = resolveKeyCode(e);
    if (!code) return;

    // Permite navegação Tab interna durante confirmação inline no painel de coleção
    if (code === 'Tab') {
      if (e.target && typeof e.target.closest === 'function' && e.target.closest('[data-trap-tab]')) {
        return;
      }
      e.preventDefault();
    }

    if (this.pressed.has(code)) return;
    this.pressed.add(code);
    const action = ACTION_KEYS[code];
    if (action) this.bus.emit(`action-${action}`);
  }

  _onKeyUp(e) {
    const code = resolveKeyCode(e);
    if (code) this.pressed.delete(code);
  }

  setInverted(active) {
    this.inverted = active;
  }

  isSurging() {
    return this.pressed.has('ShiftLeft') || this.pressed.has('ShiftRight');
  }

  getMoveInput() {
    let x = 0; // direita positivo
    let z = 0; // frente positivo
    if (this.pressed.has('KeyW')) z += 1;
    if (this.pressed.has('KeyS')) z -= 1;
    if (this.pressed.has('KeyD')) x += 1;
    if (this.pressed.has('KeyA')) x -= 1;
    if (this.inverted) {
      x = -x;
      z = -z;
    }
    return { x, z };
  }

  dispose() {
    this.canvas.removeEventListener('click', this._onCanvasClick);
    document.removeEventListener('pointerlockchange', this._onPointerLockChange);
    document.removeEventListener('mousemove', this._onMouseMove);
    document.removeEventListener('keydown', this._onKeyDown);
    document.removeEventListener('keyup', this._onKeyUp);
    if (typeof window !== 'undefined') {
      window.removeEventListener('blur', this._onWindowBlur);
    }
    document.removeEventListener('visibilitychange', this._onVisibilityChange);
  }
}
