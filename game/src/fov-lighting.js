// 8-octant recursive shadowcasting Field-of-View and dynamic colored torch/brazier lighting solver.

import { isOpaqueTile, TILE_HAZARD, TILE_RUNIC_GATE, TILE_SHRINE, TILE_STAIRS } from './dungeon-gen.js';

const OCTANT_TRANSFORMS = [
  [1, 0, 0, 1],
  [0, 1, 1, 0],
  [0, -1, 1, 0],
  [-1, 0, 0, 1],
  [-1, 0, 0, -1],
  [0, -1, -1, 0],
  [0, 1, -1, 0],
  [1, 0, 0, -1],
];

export function castOctantLight(floor, originX, originY, radius, row, startSlope, endSlope, transform) {
  if (startSlope < endSlope) return;
  const [xx, xy, yx, yy] = transform;
  const radiusSq = radius * radius;
  let nextStartSlope = startSlope;

  for (let distance = row; distance <= radius; distance += 1) {
    let blocked = false;
    for (let deltaX = -distance, deltaY = -distance; deltaX <= 0; deltaX += 1) {
      const currentX = originX + deltaX * xx + deltaY * xy;
      const currentY = originY + deltaX * yx + deltaY * yy;
      const leftSlope = (deltaX - 0.5) / (deltaY + 0.5);
      const rightSlope = (deltaX + 0.5) / (deltaY - 0.5);

      if (startSlope < rightSlope) continue;
      if (endSlope > leftSlope) break;

      const inBounds = currentX >= 0 && currentY >= 0 && currentX < floor.width && currentY < floor.height;
      if (inBounds && deltaX * deltaX + deltaY * deltaY <= radiusSq) {
        const idx = currentY * floor.width + currentX;
        floor.visible[idx] = 1;
        floor.explored[idx] = 1;
      }

      const cellOpaque = !inBounds || isOpaqueTile(floor.tiles[currentY * floor.width + currentX]);
      if (blocked) {
        if (cellOpaque) {
          nextStartSlope = rightSlope;
          continue;
        } else {
          blocked = false;
          startSlope = nextStartSlope;
        }
      } else if (cellOpaque && distance < radius) {
        blocked = true;
        castOctantLight(floor, originX, originY, radius, distance + 1, startSlope, leftSlope, transform);
        nextStartSlope = rightSlope;
      }
    }
    if (blocked) break;
  }
}

export function computeRecursiveShadowcastingFov(floor, heroX, heroY, visionRadius = 11) {
  floor.visible.fill(0);
  const ox = Math.max(0, Math.min(floor.width - 1, Math.floor(heroX)));
  const oy = Math.max(0, Math.min(floor.height - 1, Math.floor(heroY)));
  const originIdx = oy * floor.width + ox;
  floor.visible[originIdx] = 1;
  floor.explored[originIdx] = 1;

  for (let oct = 0; oct < 8; oct += 1) {
    castOctantLight(floor, ox, oy, visionRadius, 1, 1.0, 0.0, OCTANT_TRANSFORMS[oct]);
  }
}

export function computeDynamicTorchMap(floor, heroX, heroY, elapsedSeconds, extraSources = [], torchBonus = 0) {
  const { width, height, visible, explored, tiles, braziers, biome } = floor;
  const { torchGlow, brazierGlow, hazardGlow, fogTint } = biome.palette;

  const flickerA = 1.0 + 0.06 * Math.sin(elapsedSeconds * 9.3) + 0.035 * Math.cos(elapsedSeconds * 17.1);
  const heroRadius = (9.6 + torchBonus) * flickerA;

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const idx = y * width + x;
      if (!explored[idx]) {
        floor.lightR[idx] = 0;
        floor.lightG[idx] = 0;
        floor.lightB[idx] = 0;
        continue;
      }
      if (!visible[idx]) {
        floor.lightR[idx] = (fogTint[0] / 255) * 3.1 + 0.14;
        floor.lightG[idx] = (fogTint[1] / 255) * 3.1 + 0.16;
        floor.lightB[idx] = (fogTint[2] / 255) * 3.2 + 0.22;
        continue;
      }

      // Base visible ambient + hero warm torch falloff so room walls and stonework read crisply
      const dx = x + 0.5 - heroX;
      const dy = y + 0.5 - heroY;
      const dist = Math.hypot(dx, dy);
      const atten = Math.max(0, 1 - dist / heroRadius);
      const warm = atten * (0.55 + 0.65 * atten);

      let r = 0.34 + warm * (torchGlow[0] / 255);
      let g = 0.35 + warm * (torchGlow[1] / 255);
      let b = 0.42 + warm * (torchGlow[2] / 255);

      const tile = tiles[idx];
      if (tile === TILE_HAZARD) {
        const pulse = 0.35 + 0.12 * Math.sin(elapsedSeconds * 5.2 + x + y);
        r += pulse * (hazardGlow[0] / 255);
        g += pulse * (hazardGlow[1] / 255);
        b += pulse * (hazardGlow[2] / 255);
      } else if (tile === TILE_SHRINE || tile === TILE_RUNIC_GATE || tile === TILE_STAIRS) {
        r += 0.22 * (brazierGlow[0] / 255);
        g += 0.28 * (brazierGlow[1] / 255);
        b += 0.34 * (brazierGlow[2] / 255);
      }

      floor.lightR[idx] = r;
      floor.lightG[idx] = g;
      floor.lightB[idx] = b;
    }
  }

  // Add localized radiance from room braziers & wall sconces inside visible tiles
  for (let i = 0; i < braziers.length; i += 1) {
    const br = braziers[i];
    const bFlicker = 0.92 + 0.1 * Math.sin(elapsedSeconds * 7.5 + i * 2.1);
    const rad = (br.kind === 'brazier' ? 4.8 : 3.9) * bFlicker;
    const color = br.kind === 'brazier' ? brazierGlow : torchGlow;
    const minX = Math.max(0, Math.floor(br.x - rad));
    const maxX = Math.min(width - 1, Math.ceil(br.x + rad));
    const minY = Math.max(0, Math.floor(br.y - rad));
    const maxY = Math.min(height - 1, Math.ceil(br.y + rad));

    for (let y = minY; y <= maxY; y += 1) {
      for (let x = minX; x <= maxX; x += 1) {
        const idx = y * width + x;
        if (!visible[idx]) continue;
        const d = Math.hypot(x + 0.5 - br.x, y + 0.5 - br.y);
        if (d >= rad) continue;
        const k = (1 - d / rad) * (1 - d / rad) * 0.55;
        floor.lightR[idx] = Math.min(1.45, floor.lightR[idx] + k * (color[0] / 255));
        floor.lightG[idx] = Math.min(1.45, floor.lightG[idx] + k * (color[1] / 255));
        floor.lightB[idx] = Math.min(1.45, floor.lightB[idx] + k * (color[2] / 255));
      }
    }
  }

  // Add transient radiance from spells, loot beacons, or boss telegraphs
  for (let i = 0; i < extraSources.length; i += 1) {
    const src = extraSources[i];
    const rad = src.radius ?? 3.2;
    const minX = Math.max(0, Math.floor(src.x - rad));
    const maxX = Math.min(width - 1, Math.ceil(src.x + rad));
    const minY = Math.max(0, Math.floor(src.y - rad));
    const maxY = Math.min(height - 1, Math.ceil(src.y + rad));
    for (let y = minY; y <= maxY; y += 1) {
      for (let x = minX; x <= maxX; x += 1) {
        const idx = y * width + x;
        if (!visible[idx]) continue;
        const d = Math.hypot(x + 0.5 - src.x, y + 0.5 - src.y);
        if (d >= rad) continue;
        const k = (1 - d / rad) * (src.intensity ?? 0.5);
        floor.lightR[idx] = Math.min(1.5, floor.lightR[idx] + k * src.r);
        floor.lightG[idx] = Math.min(1.5, floor.lightG[idx] + k * src.g);
        floor.lightB[idx] = Math.min(1.5, floor.lightB[idx] + k * src.b);
      }
    }
  }
}

export function hasLineOfSight(floor, x0, y0, x1, y1) {
  const steps = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 3));
  for (let i = 1; i < steps; i += 1) {
    const t = i / steps;
    const tx = Math.floor(x0 + (x1 - x0) * t);
    const ty = Math.floor(y0 + (y1 - y0) * t);
    if (tx < 0 || ty < 0 || tx >= floor.width || ty >= floor.height) return false;
    if (isOpaqueTile(floor.tiles[ty * floor.width + tx])) return false;
  }
  return true;
}
