// Browser runtime entrypoint for Cryptbound Descent: instant playable Floor 1 launch with zero blocking modal.

import { createDungeonAudio } from './audio-synth.js';
import {
  createGameWorld,
  stepWorldSimulation,
  switchHeroArchetype,
  useInventorySlot,
} from './combat-simulation.js';
import { renderDungeonHud } from './hud-renderer.js';
import { createInputController } from './input.js';
import { stageDeterministicScene } from './shot-director.js';
import { renderWorldScene, TILE_PX } from './sprites-art.js';

const VIEW_WIDTH = 1280;
const VIEW_HEIGHT = 800;

const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');
canvas.width = VIEW_WIDTH;
canvas.height = VIEW_HEIGHT;

const params = new URLSearchParams(window.location.search);
const requestedShot = params.get('shot');
const audio = createDungeonAudio();

let world = requestedShot
  ? stageDeterministicScene(requestedShot)
  : createGameWorld({
      seed: params.get('seed') ?? 'cryptbound-descent-2026',
      archetypeIndex: Number(params.get('class') ?? 0) || 0,
      audio,
    });

// On normal launch (no ?shot=), pre-explore immediate doorway so Frame 1 shows lit chamber, nearby monsters, loot & minimap!
if (!requestedShot) {
  for (let i = 0; i < 18; i += 1) {
    stepWorldSimulation(world, 1 / 30, { moveX: 0.35, moveY: 0, aimAngle: 0 });
  }
}

let lastCam = {
  camX: world.hero.x * TILE_PX - VIEW_WIDTH / 2,
  camY: world.hero.y * TILE_PX - VIEW_HEIGHT / 2,
};

const input = createInputController(canvas, {
  onUserGesture: () => audio.unlock(),
  onUseSlot: (slotIndex) => useInventorySlot(world, slotIndex),
  onSwitchClass: () => switchHeroArchetype(world),
  onRestart: () => {
    world = createGameWorld({
      seed: `cryptbound-${Date.now()}`,
      archetypeIndex: world.hero.archetypeIndex,
      audio,
    });
  },
  onToggleMute: () => audio.toggleMute(),
});

function renderCurrentFrame() {
  lastCam = renderWorldScene(ctx, world, VIEW_WIDTH, VIEW_HEIGHT);
  const cursor = requestedShot
    ? {
        x: VIEW_WIDTH * 0.5 + Math.cos(world.hero.aimAngle) * 115,
        y: VIEW_HEIGHT * 0.5 + Math.sin(world.hero.aimAngle) * 115,
      }
    : input.getCursorScreen();
  renderDungeonHud(ctx, world, VIEW_WIDTH, VIEW_HEIGHT, cursor.x, cursor.y);
}

renderCurrentFrame();
window.__CRYPTBOUND_READY__ = true;

if (!requestedShot) {
  let prevTime = performance.now();
  const frameLoop = (now) => {
    const dt = Math.min(0.05, Math.max(0.001, (now - prevTime) / 1000));
    prevTime = now;
    const controls = input.sampleControls(world.hero, lastCam.camX, lastCam.camY);
    stepWorldSimulation(world, dt, controls);
    renderCurrentFrame();
    requestAnimationFrame(frameLoop);
  };
  requestAnimationFrame(frameLoop);
}
