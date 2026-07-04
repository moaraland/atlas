import { clamp } from '../utils/MathUtils.js';
import { PLAYER } from '../constants.js';

const ACTION_KEYS = {
  KeyE: 'commune',
  KeyQ: 'hush',
  KeyC: 'collection',
  KeyM: 'sound',
  Tab: 'map',
};

export class InputManager {
  constructor(canvas, bus) {
    this.canvas = canvas;
    this.bus = bus;
    this.yaw = 0;
    this.pitch = -0.15;
    this.pressed = new Set();
    this.inverted = false;
    this.locked = false;

    this._onMouseMove = this._onMouseMove.bind(this);
    this._onKeyDown = this._onKeyDown.bind(this);
    this._onKeyUp = this._onKeyUp.bind(this);
    this._onPointerLockChange = this._onPointerLockChange.bind(this);

    canvas.addEventListener('click', () => {
      if (!this.locked) canvas.requestPointerLock();
    });
    document.addEventListener('pointerlockchange', this._onPointerLockChange);
    document.addEventListener('mousemove', this._onMouseMove);
    document.addEventListener('keydown', this._onKeyDown);
    document.addEventListener('keyup', this._onKeyUp);
  }

  _onPointerLockChange() {
    this.locked = document.pointerLockElement === this.canvas;
    // solta todas as teclas ao perder o lock para não ficar "andando sozinho"
    if (!this.locked) this.pressed.clear();
    this.bus.emit('pointer-lock-changed', this.locked);
  }

  _onMouseMove(e) {
    if (!this.locked) return;
    this.yaw -= e.movementX * PLAYER.lookSensitivity;
    this.pitch -= e.movementY * PLAYER.lookSensitivity;
    this.pitch = clamp(this.pitch, -PLAYER.pitchLimit, PLAYER.pitchLimit);
  }

  _onKeyDown(e) {
    if (e.code === 'Tab') e.preventDefault();
    if (this.pressed.has(e.code)) return;
    this.pressed.add(e.code);
    const action = ACTION_KEYS[e.code];
    if (action) this.bus.emit(`action-${action}`);
  }

  _onKeyUp(e) {
    this.pressed.delete(e.code);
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
    document.removeEventListener('pointerlockchange', this._onPointerLockChange);
    document.removeEventListener('mousemove', this._onMouseMove);
    document.removeEventListener('keydown', this._onKeyDown);
    document.removeEventListener('keyup', this._onKeyUp);
  }
}
