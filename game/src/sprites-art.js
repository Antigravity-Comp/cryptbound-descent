// Procedural dungeon tile, dynamic torchlight halo, monster telegraph, hero, loot, and particle canvas renderer.

import {
  TILE_FLOOR,
  TILE_HAZARD,
  TILE_PILLAR,
  TILE_RUNIC_GATE,
  TILE_SHRINE,
  TILE_STAIRS,
  TILE_WALL,
} from './dungeon-gen.js';

export const TILE_PX = 46;

function parseHexRgb(hex) {
  const clean = hex.replace('#', '');
  const num = parseInt(clean, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function litCssColor(hex, lr, lg, lb) {
  const [r, g, b] = parseHexRgb(hex);
  const rr = Math.min(255, Math.max(0, Math.round(r * lr)));
  const gg = Math.min(255, Math.max(0, Math.round(g * lg)));
  const bb = Math.min(255, Math.max(0, Math.round(b * lb)));
  return `rgb(${rr},${gg},${bb})`;
}

function isNeighborFloor(floor, tx, ty) {
  for (let dy = -1; dy <= 1; dy += 1) {
    for (let dx = -1; dx <= 1; dx += 1) {
      const nx = tx + dx;
      const ny = ty + dy;
      if (nx >= 0 && ny >= 0 && nx < floor.width && ny < floor.height) {
        if (floor.tiles[ny * floor.width + nx] !== TILE_WALL) return true;
      }
    }
  }
  return false;
}

export function renderDungeonTile(ctx, floor, tx, ty, screenX, screenY, elapsed) {
  const idx = ty * floor.width + tx;
  if (!floor.explored[idx]) return;

  const tile = floor.tiles[idx];
  const pal = floor.biome.palette;
  const lr = floor.lightR[idx];
  const lg = floor.lightG[idx];
  const lb = floor.lightB[idx];
  const hash = ((tx * 73856093) ^ (ty * 19349663)) >>> 0;

  if (tile === TILE_WALL) {
    // Only draw structural stone wall blocks where adjacent to chambers/corridors so room walls pop cleanly!
    if (!isNeighborFloor(floor, tx, ty)) return;

    const southWalkable = ty + 1 < floor.height && floor.tiles[(ty + 1) * floor.width + tx] !== TILE_WALL;
    ctx.fillStyle = litCssColor(pal.wallTop, lr * 1.18, lg * 1.18, lb * 1.18);
    ctx.fillRect(screenX, screenY, TILE_PX, TILE_PX);

    // Chiseled stone cap mortar border
    ctx.strokeStyle = litCssColor(pal.wallHighlight, lr * 1.32, lg * 1.32, lb * 1.32);
    ctx.lineWidth = 1.4;
    ctx.strokeRect(screenX + 1, screenY + 1, TILE_PX - 2, southWalkable ? TILE_PX - 16 : TILE_PX - 2);

    if (southWalkable) {
      const faceH = 16;
      ctx.fillStyle = litCssColor(pal.wallFace, lr * 1.05, lg * 1.05, lb * 1.05);
      ctx.fillRect(screenX, screenY + TILE_PX - faceH, TILE_PX, faceH);

      // Two-course masonry brick lines on south-facing wall front
      ctx.strokeStyle = litCssColor(pal.trim, lr * 1.15, lg * 1.15, lb * 1.15);
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(screenX, screenY + TILE_PX - faceH);
      ctx.lineTo(screenX + TILE_PX, screenY + TILE_PX - faceH);
      ctx.moveTo(screenX, screenY + TILE_PX - 8);
      ctx.lineTo(screenX + TILE_PX, screenY + TILE_PX - 8);
      const seamA = hash % 2 === 0 ? 14 : 26;
      ctx.moveTo(screenX + seamA, screenY + TILE_PX - faceH);
      ctx.lineTo(screenX + seamA, screenY + TILE_PX - 8);
      ctx.moveTo(screenX + ((seamA + 18) % 40), screenY + TILE_PX - 8);
      ctx.lineTo(screenX + ((seamA + 18) % 40), screenY + TILE_PX);
      ctx.stroke();
    }
    return;
  }

  // Walkable flagstones with chiseled mortar seams & weathered stone inlays
  const baseHex = (tx + ty) % 2 === 0 ? pal.floorBase : pal.floorAlt;
  ctx.fillStyle = litCssColor(baseHex, lr, lg, lb);
  ctx.fillRect(screenX, screenY, TILE_PX, TILE_PX);

  ctx.strokeStyle = litCssColor(pal.floorAccent, lr * 0.85, lg * 0.85, lb * 0.85);
  ctx.lineWidth = 1;
  ctx.strokeRect(screenX + 0.5, screenY + 0.5, TILE_PX - 1, TILE_PX - 1);

  if (hash % 4 === 0) {
    ctx.fillStyle = litCssColor(pal.floorAccent, lr * 1.12, lg * 1.12, lb * 1.12);
    ctx.fillRect(screenX + 8 + (hash % 16), screenY + 10 + ((hash >> 4) % 16), 9, 5);
  }
  if (hash % 9 === 0 && floor.visible[idx]) {
    // Subtle biome rune/vein detail on select flagstones
    ctx.fillStyle = litCssColor(pal.trim, lr * 0.95, lg * 0.95, lb * 0.95);
    ctx.fillRect(screenX + 18, screenY + 20, 10, 2);
  }

  // Drop shadow cast from north wall
  if (ty > 0 && floor.tiles[(ty - 1) * floor.width + tx] === TILE_WALL) {
    ctx.fillStyle = 'rgba(4, 6, 14, 0.48)';
    ctx.fillRect(screenX, screenY, TILE_PX, 10);
  }

  if (tile === TILE_PILLAR) {
    ctx.fillStyle = 'rgba(0,0,0,0.48)';
    ctx.beginPath();
    ctx.ellipse(screenX + TILE_PX * 0.5, screenY + TILE_PX * 0.8, 16, 7, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = litCssColor(pal.wallTop, lr * 1.25, lg * 1.25, lb * 1.25);
    ctx.fillRect(screenX + 8, screenY + 4, TILE_PX - 16, TILE_PX - 12);
    ctx.fillStyle = litCssColor(pal.wallFace, lr * 1.05, lg * 1.05, lb * 1.05);
    ctx.fillRect(screenX + 8, screenY + TILE_PX - 18, TILE_PX - 16, 10);
    ctx.strokeStyle = litCssColor(pal.trim, lr * 1.35, lg * 1.35, lb * 1.35);
    ctx.lineWidth = 2;
    ctx.strokeRect(screenX + 8, screenY + 4, TILE_PX - 16, TILE_PX - 12);
  } else if (tile === TILE_HAZARD && floor.visible[idx]) {
    const pulse = 0.68 + 0.28 * Math.sin(elapsed * 5.4 + tx + ty);
    ctx.save();
    ctx.globalAlpha = pulse;
    ctx.fillStyle = pal.hazardPrimary;
    ctx.fillRect(screenX + 4, screenY + 4, TILE_PX - 8, TILE_PX - 8);
    ctx.strokeStyle = '#fff3b0';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(screenX + 7, screenY + 7, TILE_PX - 14, TILE_PX - 14);
    ctx.restore();
  } else if (tile === TILE_RUNIC_GATE) {
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(screenX + 3, screenY + 3, TILE_PX - 6, TILE_PX - 6);
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(screenX + 5, screenY + 5, TILE_PX - 10, TILE_PX - 10);
    ctx.beginPath();
    ctx.arc(screenX + TILE_PX / 2, screenY + TILE_PX / 2, 8, 0, Math.PI * 2);
    ctx.stroke();
  } else if (tile === TILE_SHRINE) {
    const cx = screenX + TILE_PX / 2;
    const cy = screenY + TILE_PX / 2;
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.arc(cx, cy, 17, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#64dfdf';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.fillStyle = '#80ffdb';
    ctx.beginPath();
    ctx.moveTo(cx, cy - 11);
    ctx.lineTo(cx + 8, cy);
    ctx.lineTo(cx, cy + 11);
    ctx.lineTo(-8 + cx, cy);
    ctx.closePath();
    ctx.fill();
  } else if (tile === TILE_STAIRS) {
    const cx = screenX + TILE_PX / 2;
    ctx.fillStyle = '#09111e';
    ctx.fillRect(screenX + 4, screenY + 4, TILE_PX - 8, TILE_PX - 8);
    ctx.strokeStyle = '#52f2b8';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(screenX + 4, screenY + 4, TILE_PX - 8, TILE_PX - 8);
    for (let s = 0; s < 4; s += 1) {
      ctx.fillStyle = `rgba(82, 242, 184, ${0.32 + s * 0.16})`;
      ctx.fillRect(screenX + 8 + s * 3, screenY + 9 + s * 7, TILE_PX - 16 - s * 6, 5);
    }
    if (floor.visible[idx]) {
      ctx.fillStyle = '#a8ffe0';
      ctx.font = 'bold 10px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('STAIRS', cx, screenY - 2);
    }
  }
}

export function renderPropAndLoot(ctx, world, camX, camY) {
  const { floor, chests, groundLoot, elapsed } = world;

  for (let i = 0; i < floor.braziers.length; i += 1) {
    const br = floor.braziers[i];
    const idx = Math.floor(br.y) * floor.width + Math.floor(br.x);
    if (!floor.visible[idx]) continue;
    const sx = br.x * TILE_PX - camX;
    const sy = br.y * TILE_PX - camY;
    const flicker = Math.sin(elapsed * 12 + i * 1.9) * 2.2;

    ctx.fillStyle = '#1f2937';
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(sx, sy + 3, br.kind === 'brazier' ? 9 : 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    const flameColor = br.kind === 'brazier' ? floor.biome.palette.bannerAccent : '#ff9f1c';
    ctx.fillStyle = flameColor;
    ctx.beginPath();
    ctx.arc(sx, sy, (br.kind === 'brazier' ? 7 : 5.5) + flicker * 0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff8d6';
    ctx.beginPath();
    ctx.arc(sx, sy, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }

  for (let i = 0; i < chests.length; i += 1) {
    const ch = chests[i];
    const idx = Math.floor(ch.y) * floor.width + Math.floor(ch.x);
    if (!floor.explored[idx]) continue;
    const sx = ch.x * TILE_PX - camX;
    const sy = ch.y * TILE_PX - camY;

    ctx.save();
    if (!floor.visible[idx]) ctx.globalAlpha = 0.5;
    ctx.fillStyle = 'rgba(0,0,0,0.48)';
    ctx.fillRect(sx - 15, sy + 7, 30, 7);

    ctx.fillStyle = ch.opened ? '#4a3728' : ch.isVaultCache ? '#5a189a' : '#8d5524';
    ctx.fillRect(sx - 14, sy - 10, 28, 20);
    ctx.strokeStyle = ch.opened ? '#9ca3af' : '#ffd166';
    ctx.lineWidth = 2.2;
    ctx.strokeRect(sx - 14, sy - 10, 28, 20);
    ctx.fillStyle = '#ffd166';
    ctx.fillRect(sx - 14, sy - 2, 28, 2.5);
    if (!ch.opened) {
      ctx.fillRect(sx - 3.5, sy - 4, 7, 7);
    }
    ctx.restore();
  }

  for (let i = 0; i < groundLoot.length; i += 1) {
    const drop = groundLoot[i];
    const idx = Math.floor(drop.y) * floor.width + Math.floor(drop.x);
    if (!floor.visible[idx]) continue;

    const bob = Math.sin(elapsed * 4.2 + drop.bobPhase) * 3.5;
    const sx = drop.x * TILE_PX - camX;
    const sy = drop.y * TILE_PX - camY + bob;
    const color = drop.item.color ?? '#ffd166';

    ctx.save();
    const grad = ctx.createLinearGradient(sx, sy - 28, sx, sy + 8);
    grad.addColorStop(0, 'rgba(255,255,255,0)');
    grad.addColorStop(1, color);
    ctx.globalAlpha = 0.28;
    ctx.fillStyle = grad;
    ctx.fillRect(sx - 9, sy - 28, 18, 34);

    ctx.globalAlpha = 0.9;
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.ellipse(sx, sy + 8 - bob, 12, 5.5, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    renderItemWorldSprite(ctx, drop.item, sx, sy);

    ctx.save();
    ctx.font = 'bold 11px system-ui, sans-serif';
    const label = drop.item.shortLabel ?? drop.item.name;
    const tw = ctx.measureText(label).width;
    ctx.fillStyle = 'rgba(8, 12, 22, 0.88)';
    ctx.fillRect(sx - tw / 2 - 5, sy - 25, tw + 10, 16);
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.2;
    ctx.strokeRect(sx - tw / 2 - 5, sy - 25, tw + 10, 16);
    ctx.fillStyle = color;
    ctx.textAlign = 'center';
    ctx.fillText(label, sx, sy - 13);
    ctx.restore();
  }
}

export function renderItemWorldSprite(ctx, item, sx, sy) {
  const color = item.color ?? '#ffd166';
  ctx.save();
  ctx.translate(sx, sy);
  if (item.kind === 'key') {
    ctx.fillStyle = '#ffd166';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(-4, 0, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillRect(1, -2, 11, 4);
    ctx.fillRect(8, 2, 3, 4);
  } else if (item.kind === 'weapon') {
    ctx.rotate(-0.65);
    ctx.fillStyle = color;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-2.5, 9);
    ctx.lineTo(-3.5, -6);
    ctx.lineTo(0, -13);
    ctx.lineTo(3.5, -6);
    ctx.lineTo(2.5, 9);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffd166';
    ctx.fillRect(-6.5, 5, 13, 3.2);
  } else if (item.kind === 'consumable') {
    ctx.fillStyle = color;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 2, 7.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(-3, -8, 6, 4);
  } else {
    ctx.fillStyle = color;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, -10);
    ctx.lineTo(9, 0);
    ctx.lineTo(0, 10);
    ctx.lineTo(-9, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

export function renderMonsterWithTelegraph(ctx, monster, floor, camX, camY, elapsed) {
  const mx = Math.floor(monster.x);
  const my = Math.floor(monster.y);
  if (mx < 0 || my < 0 || mx >= floor.width || my >= floor.height) return;
  if (!floor.visible[my * floor.width + mx]) return;

  const sx = monster.x * TILE_PX - camX;
  const sy = monster.y * TILE_PX - camY;
  const rPx = monster.radius * TILE_PX;

  // 1. Floor-painted attack telegraph
  if (monster.state === 'windup') {
    const totalWindup = monster.isBoss ? 0.68 : monster.windupTime;
    const progress = Math.min(1, Math.max(0.2, 1 - monster.stateTimer / totalWindup));
    ctx.save();
    if (monster.telegraphKind === 'cleave-cone') {
      const reachPx = (monster.attackRange + 0.55) * TILE_PX;
      ctx.fillStyle = `rgba(255, 68, 88, ${0.2 + progress * 0.24})`;
      ctx.strokeStyle = 'rgba(255, 115, 130, 0.95)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.arc(sx, sy, reachPx, monster.aimAngle - 0.68, monster.aimAngle + 0.68);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (monster.telegraphKind === 'nova-ring') {
      const radPx = (monster.isBoss ? 2.75 : Math.min(2.35, monster.attackRange + 0.35)) * TILE_PX;
      ctx.fillStyle = `rgba(255, 78, 92, ${0.14 + progress * 0.22})`;
      ctx.strokeStyle = '#ff595e';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(sx, sy, radPx, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(sx, sy, radPx * progress, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      const lenPx = 5.4 * TILE_PX;
      ctx.strokeStyle = 'rgba(255, 168, 38, 0.92)';
      ctx.lineWidth = 4.5;
      ctx.setLineDash([9, 6]);
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + Math.cos(monster.aimAngle) * lenPx, sy + Math.sin(monster.aimAngle) * lenPx);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.restore();
  }

  // 2. Ground shadow & elite/boss rune ring
  ctx.fillStyle = 'rgba(0, 0, 0, 0.52)';
  ctx.beginPath();
  ctx.ellipse(sx, sy + rPx * 0.78, rPx * 1.05, rPx * 0.5, 0, 0, Math.PI * 2);
  ctx.fill();

  if (monster.isBoss || monster.isElite) {
    ctx.save();
    ctx.strokeStyle = monster.accentColor;
    ctx.lineWidth = monster.isBoss ? 3 : 2;
    ctx.globalAlpha = 0.78;
    ctx.beginPath();
    ctx.ellipse(sx, sy + rPx * 0.68, rPx * 1.32, rPx * 0.68, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // 3. Detailed armored monster / boss character sprite (preserve color even during brief hit-flash)
  const bob = Math.sin(elapsed * 7 + monster.id) * 2.2;
  ctx.save();
  ctx.translate(sx, sy + bob);

  // Armored shoulder pauldrons / boss wings
  ctx.fillStyle = monster.accentColor;
  ctx.strokeStyle = '#090d16';
  ctx.lineWidth = 1.8;
  if (monster.isBoss) {
    ctx.beginPath();
    ctx.moveTo(-rPx * 0.6, -rPx * 0.2);
    ctx.lineTo(-rPx * 1.55, -rPx * 0.95);
    ctx.lineTo(-rPx * 1.25, rPx * 0.45);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(rPx * 0.6, -rPx * 0.2);
    ctx.lineTo(rPx * 1.55, -rPx * 0.95);
    ctx.lineTo(rPx * 1.25, rPx * 0.45);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.arc(-rPx * 0.78, 0, rPx * 0.36, 0, Math.PI * 2);
    ctx.arc(rPx * 0.78, 0, rPx * 0.36, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Core torso / skull / carapace
  ctx.fillStyle = monster.bodyColor;
  ctx.strokeStyle = monster.hitFlash > 0.25 ? '#ffffff' : '#090d16';
  ctx.lineWidth = monster.hitFlash > 0.25 ? 3 : 2.2;
  ctx.beginPath();
  if (monster.shape === 'construct') {
    ctx.moveTo(0, -rPx * 1.18);
    ctx.lineTo(rPx * 1.08, 0);
    ctx.lineTo(0, rPx * 1.08);
    ctx.lineTo(-rPx * 1.08, 0);
    ctx.closePath();
  } else if (monster.shape === 'brute') {
    ctx.roundRect(-rPx * 0.95, -rPx * 0.9, rPx * 1.9, rPx * 1.8, 7);
  } else {
    ctx.arc(0, 0, rPx * 0.95, 0, Math.PI * 2);
  }
  ctx.fill();
  ctx.stroke();

  // Horns / Crown
  ctx.fillStyle = monster.isBoss ? '#ffd166' : monster.accentColor;
  ctx.beginPath();
  ctx.moveTo(-rPx * 0.65, -rPx * 0.55);
  ctx.lineTo(-rPx * 0.98, -rPx * 1.32);
  ctx.lineTo(-rPx * 0.2, -rPx * 0.82);
  ctx.moveTo(rPx * 0.65, -rPx * 0.55);
  ctx.lineTo(rPx * 0.98, -rPx * 1.32);
  ctx.lineTo(rPx * 0.2, -rPx * 0.82);
  if (monster.isBoss) {
    ctx.moveTo(-rPx * 0.28, -rPx * 0.85);
    ctx.lineTo(0, -rPx * 1.62);
    ctx.lineTo(rPx * 0.28, -rPx * 0.85);
  }
  ctx.fill();

  // Dark visor slit + glowing eyes
  ctx.fillStyle = '#090d16';
  ctx.fillRect(-rPx * 0.58, -rPx * 0.28, rPx * 1.16, rPx * 0.42);
  ctx.fillStyle = monster.state === 'windup' ? '#ff3b3b' : '#fff3b0';
  ctx.fillRect(-rPx * 0.44, -rPx * 0.18, rPx * 0.3, rPx * 0.22);
  ctx.fillRect(rPx * 0.14, -rPx * 0.18, rPx * 0.3, rPx * 0.22);

  // Directional blade / staff
  ctx.rotate(monster.aimAngle);
  ctx.fillStyle = '#e2e8f0';
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(rPx * 0.55, -3.5);
  ctx.lineTo(rPx * 1.55, 0);
  ctx.lineTo(rPx * 0.55, 3.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // 4. Always show crisp Monster Health Bar & Nameplate on Elites/Bosses so monsters read unmistakably!
  const bw = monster.isBoss ? 72 : 38;
  const bh = monster.isBoss ? 6.5 : 5;
  const bx = sx - bw / 2;
  const by = sy - rPx - (monster.isBoss ? 24 : 15);
  ctx.fillStyle = 'rgba(7, 10, 18, 0.9)';
  ctx.fillRect(bx - 1, by - 1, bw + 2, bh + 2);
  const pct = Math.max(0, Math.min(1, monster.hp / monster.maxHp));
  ctx.fillStyle = monster.isBoss ? '#fb7185' : monster.isElite ? '#fbbf24' : '#ef4444';
  ctx.fillRect(bx, by, bw * pct, bh);
}

export function renderHeroCharacter(ctx, hero, camX, camY, elapsed) {
  const sx = hero.x * TILE_PX - camX;
  const sy = hero.y * TILE_PX - camY;
  const rPx = hero.radius * TILE_PX;
  const stride = Math.sin(hero.walkCycle) * 2.2;

  ctx.save();
  ctx.strokeStyle = hero.archetype.accentColor;
  ctx.globalAlpha = 0.78;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.ellipse(sx, sy + rPx * 0.75, rPx * 1.32, rPx * 0.64, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  ctx.save();
  ctx.translate(sx, sy + stride * 0.45);

  // Heroic mantle cloak
  ctx.fillStyle = hero.archetype.cloakColor;
  ctx.strokeStyle = '#090d16';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(-Math.cos(hero.aimAngle) * 5, 3, rPx * 1.12, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Shoulder plates + helm
  ctx.fillStyle = hero.archetype.armorTint;
  ctx.beginPath();
  ctx.arc(0, -1, rPx * 0.94, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#0f172a';
  ctx.fillRect(-7, -6, 14, 5.5);
  ctx.fillStyle = hero.archetype.accentColor;
  ctx.fillRect(-5.5, -4.8, 11, 3.2);

  // Off-hand crest buckler + main-hand gleaming weapon
  ctx.rotate(hero.aimAngle);
  ctx.fillStyle = hero.archetype.accentColor;
  ctx.fillRect(2, 9, 8, 5);

  ctx.fillStyle = hero.weapon.color;
  ctx.strokeStyle = '#0b0f19';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(8, -3.5);
  ctx.lineTo(27, -5);
  ctx.lineTo(34, 0);
  ctx.lineTo(27, 5);
  ctx.lineTo(8, 3.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  if (hero.shield > 0) {
    ctx.save();
    ctx.strokeStyle = '#64dfdf';
    ctx.lineWidth = 2.2;
    ctx.globalAlpha = 0.65 + 0.15 * Math.sin(elapsed * 6);
    ctx.beginPath();
    ctx.arc(sx, sy, rPx * 1.45, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

export function renderDynamicLightHalosAndFx(ctx, world, camX, camY) {
  const { floor, hero, projectiles, fx, elapsed } = world;
  const heroSx = hero.x * TILE_PX - camX;
  const heroSy = hero.y * TILE_PX - camY;

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const [tr, tg, tb] = floor.biome.palette.torchGlow;
  const torchRad = (5.2 + hero.stats.torchBonus * 0.5) * TILE_PX;
  const heroGrad = ctx.createRadialGradient(heroSx, heroSy, 8, heroSx, heroSy, torchRad);
  heroGrad.addColorStop(0, `rgba(${tr}, ${tg}, ${tb}, 0.22)`);
  heroGrad.addColorStop(0.55, `rgba(${tr}, ${tg}, ${tb}, 0.08)`);
  heroGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = heroGrad;
  ctx.beginPath();
  ctx.arc(heroSx, heroSy, torchRad, 0, Math.PI * 2);
  ctx.fill();

  const [brR, brG, brB] = floor.biome.palette.brazierGlow;
  for (let i = 0; i < floor.braziers.length; i += 1) {
    const br = floor.braziers[i];
    const idx = Math.floor(br.y) * floor.width + Math.floor(br.x);
    if (!floor.visible[idx]) continue;
    const sx = br.x * TILE_PX - camX;
    const sy = br.y * TILE_PX - camY;
    const g = ctx.createRadialGradient(sx, sy, 4, sx, sy, 3.0 * TILE_PX);
    g.addColorStop(0, `rgba(${brR}, ${brG}, ${brB}, 0.24)`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(sx, sy, 3.0 * TILE_PX, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  for (let i = 0; i < fx.afterimages.length; i += 1) {
    const a = fx.afterimages[i];
    ctx.save();
    ctx.globalAlpha = (a.life / a.maxLife) * 0.45;
    ctx.fillStyle = a.color;
    ctx.beginPath();
    ctx.arc(a.x * TILE_PX - camX, a.y * TILE_PX - camY, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  for (let i = 0; i < fx.slashes.length; i += 1) {
    const s = fx.slashes[i];
    const t = s.life / s.maxLife;
    const sx = s.x * TILE_PX - camX;
    const sy = s.y * TILE_PX - camY;
    ctx.save();
    ctx.globalAlpha = t * 0.9;
    ctx.strokeStyle = s.color;
    ctx.lineWidth = 10 * t + 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(sx, sy, s.reach * TILE_PX * 0.88, s.angle - s.arcRadians * 0.5, s.angle + s.arcRadians * 0.5);
    ctx.stroke();
    ctx.restore();
  }

  for (let i = 0; i < fx.rings.length; i += 1) {
    const r = fx.rings[i];
    const p = 1 - r.life / r.maxLife;
    ctx.save();
    ctx.globalAlpha = (1 - p) * 0.88;
    ctx.strokeStyle = r.color;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(r.x * TILE_PX - camX, r.y * TILE_PX - camY, r.maxRadius * TILE_PX * p, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  for (let i = 0; i < projectiles.length; i += 1) {
    const pr = projectiles[i];
    const sx = pr.x * TILE_PX - camX;
    const sy = pr.y * TILE_PX - camY;
    ctx.save();
    ctx.fillStyle = pr.color;
    ctx.beginPath();
    ctx.arc(sx, sy, pr.radius * TILE_PX * 1.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(sx, sy, pr.radius * TILE_PX * 0.52, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  for (let i = 0; i < fx.particles.length; i += 1) {
    const p = fx.particles[i];
    ctx.save();
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x * TILE_PX - camX - p.size / 2, p.y * TILE_PX - camY - p.size / 2, p.size, p.size);
    ctx.restore();
  }

  ctx.fillStyle = floor.biome.palette.ambientMote;
  for (let i = 0; i < fx.ambientMotes.length; i += 1) {
    const m = fx.ambientMotes[i];
    const sx = m.x * TILE_PX - camX;
    const sy = m.y * TILE_PX - camY;
    ctx.save();
    ctx.globalAlpha = 0.42 * Math.sin((m.life / m.maxLife) * Math.PI);
    ctx.beginPath();
    ctx.arc(sx, sy + Math.sin(elapsed * 3 + i) * 3, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  for (let i = 0; i < fx.callouts.length; i += 1) {
    const c = fx.callouts[i];
    const sx = c.x * TILE_PX - camX;
    const sy = c.y * TILE_PX - camY;
    ctx.save();
    ctx.globalAlpha = Math.min(1, (c.life / c.maxLife) * 1.4);
    ctx.font = c.isBig ? '900 15px system-ui, sans-serif' : 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.strokeStyle = '#05070e';
    ctx.lineWidth = 3.5;
    ctx.strokeText(c.text, sx, sy);
    ctx.fillStyle = c.color;
    ctx.fillText(c.text, sx, sy);
    ctx.restore();
  }
}

export function renderWorldScene(ctx, world, viewW, viewH) {
  const { floor, hero, monsters, fx, elapsed } = world;
  ctx.fillStyle = floor.biome.palette.voidBg;
  ctx.fillRect(0, 0, viewW, viewH);

  const camX = hero.x * TILE_PX - viewW * 0.5 + fx.shakeX;
  const camY = hero.y * TILE_PX - viewH * 0.5 + fx.shakeY;

  const minTx = Math.max(0, Math.floor(camX / TILE_PX) - 1);
  const maxTx = Math.min(floor.width - 1, Math.ceil((camX + viewW) / TILE_PX) + 1);
  const minTy = Math.max(0, Math.floor(camY / TILE_PX) - 1);
  const maxTy = Math.min(floor.height - 1, Math.ceil((camY + viewH) / TILE_PX) + 1);

  for (let ty = minTy; ty <= maxTy; ty += 1) {
    for (let tx = minTx; tx <= maxTx; tx += 1) {
      renderDungeonTile(ctx, floor, tx, ty, tx * TILE_PX - camX, ty * TILE_PX - camY, elapsed);
    }
  }

  renderPropAndLoot(ctx, world, camX, camY);

  for (let i = 0; i < monsters.length; i += 1) {
    renderMonsterWithTelegraph(ctx, monsters[i], floor, camX, camY, elapsed);
  }

  renderHeroCharacter(ctx, hero, camX, camY, elapsed);
  renderDynamicLightHalosAndFx(ctx, world, camX, camY);

  const vig = ctx.createRadialGradient(viewW / 2, viewH / 2, viewH * 0.38, viewW / 2, viewH / 2, viewW * 0.74);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(3,5,11,0.42)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, viewW, viewH);

  return { camX, camY };
}
