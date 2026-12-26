// Particle emitters, weapon slash arcs, shockwave rings, floating combat callouts, and directional camera shake.

export function createFxSystem() {
  return {
    particles: [],
    slashes: [],
    rings: [],
    callouts: [],
    afterimages: [],
    ambientMotes: [],
    shakeMag: 0,
    shakeX: 0,
    shakeY: 0,
  };
}

export function triggerScreenShake(fx, magnitude) {
  fx.shakeMag = Math.min(14, Math.max(fx.shakeMag, magnitude));
}

export function spawnHitSparks(fx, x, y, color = '#ffd166', count = 10, speedScale = 1) {
  for (let i = 0; i < count; i += 1) {
    const angle = (i / count) * Math.PI * 2 + ((i * 1.73) % 0.6);
    const spd = (1.8 + (i % 4) * 1.15) * speedScale;
    fx.particles.push({
      x,
      y,
      vx: Math.cos(angle) * spd,
      vy: Math.sin(angle) * spd,
      size: 2.5 + (i % 3) * 1.3,
      life: 0.28 + (i % 3) * 0.09,
      maxLife: 0.42,
      color,
    });
  }
}

export function spawnSlashArc(fx, x, y, angle, reach, arcRadians, color = '#ffd166') {
  fx.slashes.push({
    x,
    y,
    angle,
    reach,
    arcRadians,
    color,
    life: 0.18,
    maxLife: 0.18,
  });
}

export function spawnShockwaveRing(fx, x, y, maxRadius, color = '#5ad2ff', duration = 0.32) {
  fx.rings.push({
    x,
    y,
    maxRadius,
    color,
    life: duration,
    maxLife: duration,
  });
}

export function spawnDashAfterimage(fx, x, y, color = '#5ad2ff') {
  fx.afterimages.push({
    x,
    y,
    color,
    life: 0.24,
    maxLife: 0.24,
  });
}

export function spawnDamageCallout(fx, x, y, text, color = '#ffffff', isBig = false) {
  fx.callouts.push({
    x,
    y: y - 0.35,
    vy: -1.45,
    text,
    color,
    isBig,
    life: 0.78,
    maxLife: 0.78,
  });
}

export function updateFxSystem(fx, dt, floor, heroX, heroY) {
  // Camera shake decay
  if (fx.shakeMag > 0.05) {
    const t = performance.now ? performance.now() * 0.04 : fx.particles.length;
    fx.shakeX = Math.cos(t * 1.7) * fx.shakeMag;
    fx.shakeY = Math.sin(t * 2.3) * fx.shakeMag;
    fx.shakeMag *= Math.pow(0.004, dt);
  } else {
    fx.shakeMag = 0;
    fx.shakeX = 0;
    fx.shakeY = 0;
  }

  for (let i = fx.particles.length - 1; i >= 0; i -= 1) {
    const p = fx.particles[i];
    p.life -= dt;
    if (p.life <= 0) {
      fx.particles.splice(i, 1);
      continue;
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= Math.pow(0.12, dt);
    p.vy *= Math.pow(0.12, dt);
  }

  for (let i = fx.slashes.length - 1; i >= 0; i -= 1) {
    fx.slashes[i].life -= dt;
    if (fx.slashes[i].life <= 0) fx.slashes.splice(i, 1);
  }

  for (let i = fx.rings.length - 1; i >= 0; i -= 1) {
    fx.rings[i].life -= dt;
    if (fx.rings[i].life <= 0) fx.rings.splice(i, 1);
  }

  for (let i = fx.afterimages.length - 1; i >= 0; i -= 1) {
    fx.afterimages[i].life -= dt;
    if (fx.afterimages[i].life <= 0) fx.afterimages.splice(i, 1);
  }

  for (let i = fx.callouts.length - 1; i >= 0; i -= 1) {
    const c = fx.callouts[i];
    c.life -= dt;
    c.y += c.vy * dt;
    c.vy *= Math.pow(0.35, dt);
    if (c.life <= 0) fx.callouts.splice(i, 1);
  }

  // Maintain subtle ambient biome motes around hero
  if (floor && fx.ambientMotes.length < 26) {
    const idx = fx.ambientMotes.length;
    const ox = ((idx * 7.3) % 14) - 7;
    const oy = ((idx * 5.1) % 10) - 5;
    fx.ambientMotes.push({
      x: heroX + ox,
      y: heroY + oy,
      vx: ((idx % 3) - 1) * 0.25,
      vy: -0.35 - (idx % 4) * 0.12,
      life: 1.5 + (idx % 5) * 0.4,
      maxLife: 3.2,
    });
  }

  for (let i = fx.ambientMotes.length - 1; i >= 0; i -= 1) {
    const m = fx.ambientMotes[i];
    m.life -= dt;
    m.x += m.vx * dt;
    m.y += m.vy * dt;
    if (m.life <= 0) fx.ambientMotes.splice(i, 1);
  }
}
