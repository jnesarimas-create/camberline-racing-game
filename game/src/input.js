// CAMBERLINE input — keyboard driving plus mouse: title-card clicks, the
// START button, RACE AGAIN / GARAGE, and optional cursor steering. One-shot
// presses are queued as bit flags and taken once by the loop.
import { VIEW } from './config.js';

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_RESTART = 4;

const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const RESTART = new Set(['KeyR']);
const BOOST = new Set(['ShiftLeft', 'ShiftRight']);
const HANDBRAKE = new Set(['Space']);

export function createInput(target) {
  let left = false;
  let right = false;
  let up = false;
  let down = false;
  let boost = false;
  let handbrake = false;
  let actions = 0;
  let mouseX = -1;
  let mouseY = -1;
  let mouseDown = false;
  let clicked = null;

  window.addEventListener('keydown', (event) => {
    if (LEFT.has(event.code)) left = true;
    else if (RIGHT.has(event.code)) right = true;
    else if (UP.has(event.code)) up = true;
    else if (DOWN.has(event.code)) down = true;
    else if (BOOST.has(event.code)) boost = true;
    else if (HANDBRAKE.has(event.code)) handbrake = true;
    else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (RESTART.has(event.code)) {
      if (!event.repeat) actions |= ACTION_RESTART;
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (LEFT.has(event.code)) left = false;
    else if (RIGHT.has(event.code)) right = false;
    else if (UP.has(event.code)) up = false;
    else if (DOWN.has(event.code)) down = false;
    else if (BOOST.has(event.code)) boost = false;
    else if (HANDBRAKE.has(event.code)) handbrake = false;
  });
  window.addEventListener('blur', () => {
    left = right = up = down = boost = handbrake = false;
    mouseDown = false;
  });
  target.addEventListener('pointermove', (event) => {
    const r = target.getBoundingClientRect();
    mouseX = ((event.clientX - r.left) / r.width) * VIEW.width;
    mouseY = ((event.clientY - r.top) / r.height) * VIEW.height;
  });
  target.addEventListener('pointerdown', (event) => {
    const r = target.getBoundingClientRect();
    mouseX = ((event.clientX - r.left) / r.width) * VIEW.width;
    mouseY = ((event.clientY - r.top) / r.height) * VIEW.height;
    mouseDown = true;
    clicked = { x: mouseX, y: mouseY };
    if (event.button === 0) actions |= ACTION_CONFIRM;
  });
  target.addEventListener('pointerup', () => { mouseDown = false; });
  target.addEventListener('contextmenu', (event) => event.preventDefault());

  return {
    /** Driving input for one step: steer -1..1, throttle, brake, handbrake. */
    drive() {
      // Cursor steering: mouse held left/right of centre steers, left click
      // throttles and right click brakes — only while the mouse is down.
      let steer = (right ? 1 : 0) - (left ? 1 : 0);
      let throttle = up ? 1 : 0;
      let brake = down ? 1 : 0;
      if (mouseDown && mouseX >= 0) {
        const dx = (mouseX - VIEW.width / 2) / (VIEW.width / 2);
        steer = Math.max(-1, Math.min(1, dx * 1.4));
        throttle = 0.85;
      }
      return {
        steer,
        throttle,
        brake,
        handbrake: handbrake || (mouseDown && false),
        boost,
      };
    },
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    takeClick() {
      const c = clicked;
      clicked = null;
      return c;
    },
    mouse() {
      return { x: mouseX, y: mouseY, down: mouseDown };
    },
  };
}
