// Keyboard and mouse input controller for real-time tactical movement, cursor aiming, dashing, skills, and inventory.

import { TILE_PX } from './sprites-art.js';

export function createInputController(canvas, callbacks = {}) {
  const heldKeys = new Set();
  const state = {
    mouseX: 760,
    mouseY: 390,
    mouseDownLeft: false,
    dashQueued: false,
    skillQueued: false,
    interactQueued: false,
  };

  function toCanvasCoords(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return { x: clientX, y: clientY };
    return {
      x: ((clientX - rect.left) / rect.width) * canvas.width,
      y: ((clientY - rect.top) / rect.height) * canvas.height,
    };
  }

  window.addEventListener('keydown', (e) => {
    const code = e.code;
    heldKeys.add(code);
    if (callbacks.onUserGesture) callbacks.onUserGesture();

    if (code === 'ShiftLeft' || code === 'ShiftRight') {
      state.dashQueued = true;
    } else if (code === 'KeyQ' || code === 'KeyE') {
      state.skillQueued = true;
    } else if (code === 'KeyF' || code === 'Enter') {
      state.interactQueued = true;
    } else if (code === 'Digit3') {
      callbacks.onUseSlot?.(2);
    } else if (code === 'Digit4') {
      callbacks.onUseSlot?.(3);
    } else if (code === 'Digit5') {
      callbacks.onUseSlot?.(4);
    } else if (code === 'Tab') {
      e.preventDefault();
      callbacks.onSwitchClass?.();
    } else if (code === 'KeyR') {
      callbacks.onRestart?.();
    } else if (code === 'KeyM') {
      callbacks.onToggleMute?.();
    }
  });

  window.addEventListener('keyup', (e) => {
    heldKeys.delete(e.code);
  });

  canvas.addEventListener('mousemove', (e) => {
    const pt = toCanvasCoords(e.clientX, e.clientY);
    state.mouseX = pt.x;
    state.mouseY = pt.y;
  });

  canvas.addEventListener('mousedown', (e) => {
    if (callbacks.onUserGesture) callbacks.onUserGesture();
    const pt = toCanvasCoords(e.clientX, e.clientY);
    state.mouseX = pt.x;
    state.mouseY = pt.y;
    if (e.button === 0) {
      state.mouseDownLeft = true;
    } else if (e.button === 2) {
      state.dashQueued = true;
    }
  });

  window.addEventListener('mouseup', (e) => {
    if (e.button === 0) state.mouseDownLeft = false;
  });

  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  return {
    sampleControls(hero, camX, camY) {
      let moveX = 0;
      let moveY = 0;
      if (heldKeys.has('KeyW') || heldKeys.has('ArrowUp')) moveY -= 1;
      if (heldKeys.has('KeyS') || heldKeys.has('ArrowDown')) moveY += 1;
      if (heldKeys.has('KeyA') || heldKeys.has('ArrowLeft')) moveX -= 1;
      if (heldKeys.has('KeyD') || heldKeys.has('ArrowRight')) moveX += 1;

      const cursorWorldX = (state.mouseX + camX) / TILE_PX;
      const cursorWorldY = (state.mouseY + camY) / TILE_PX;
      const aimAngle = Math.atan2(cursorWorldY - hero.y, cursorWorldX - hero.x);

      const controls = {
        moveX,
        moveY,
        aimAngle,
        cursorWorldX,
        cursorWorldY,
        attackPressed: state.mouseDownLeft || heldKeys.has('Space'),
        dashPressed: state.dashQueued,
        skillPressed: state.skillQueued,
        interactPressed: state.interactQueued,
      };

      state.dashQueued = false;
      state.skillQueued = false;
      state.interactQueued = false;
      return controls;
    },
    getCursorScreen() {
      return { x: state.mouseX, y: state.mouseY };
    },
  };
}
