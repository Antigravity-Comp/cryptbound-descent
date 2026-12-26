// Procedural dungeon floor generator with looped vault rooms, runic key-gates, shrines, and BFS reachability proof.

import { getBiomeForFloor } from './biomes.js';

export const TILE_WALL = 0;
export const TILE_FLOOR = 1;
export const TILE_PILLAR = 2;
export const TILE_HAZARD = 3;
export const TILE_DOOR_OPEN = 4;
export const TILE_RUNIC_GATE = 5;
export const TILE_STAIRS = 6;
export const TILE_SHRINE = 7;

export function isWalkableTile(tile, hasRunekey = false) {
  if (tile === TILE_WALL || tile === TILE_PILLAR) return false;
  if (tile === TILE_RUNIC_GATE) return Boolean(hasRunekey);
  return true;
}

export function isOpaqueTile(tile) {
  return tile === TILE_WALL || tile === TILE_PILLAR;
}

function rectsOverlapWithPadding(a, b, pad = 2) {
  return (
    a.x - pad < b.x + b.w &&
    a.x + a.w + pad > b.x &&
    a.y - pad < b.y + b.h &&
    a.y + a.h + pad > b.y
  );
}

function roomCenter(room) {
  return {
    x: Math.floor(room.x + room.w / 2),
    y: Math.floor(room.y + room.h / 2),
  };
}

export function carveVaultRooms(tiles, width, height, rng, targetRooms = 11) {
  const rooms = [];
  const startRoom = {
    id: 0,
    x: 5,
    y: Math.floor(height / 2) - 4,
    w: 9,
    h: 8,
    role: 'entry',
  };
  rooms.push(startRoom);

  let attempts = 0;
  while (rooms.length < targetRooms && attempts < 260) {
    attempts += 1;
    const w = rng.nextInt(6, 10);
    const h = rng.nextInt(6, 9);
    const x = rng.nextInt(3, width - w - 4);
    const y = rng.nextInt(3, height - h - 4);
    const candidate = { id: rooms.length, x, y, w, h, role: 'combat' };
    let clashes = false;
    for (let i = 0; i < rooms.length; i += 1) {
      if (rectsOverlapWithPadding(candidate, rooms[i], 2)) {
        clashes = true;
        break;
      }
    }
    if (!clashes) rooms.push(candidate);
  }

  for (let r = 0; r < rooms.length; r += 1) {
    const room = rooms[r];
    for (let y = room.y; y < room.y + room.h; y += 1) {
      for (let x = room.x; x < room.x + room.w; x += 1) {
        tiles[y * width + x] = TILE_FLOOR;
      }
    }
    // Add symmetric tactical corner pillars in larger chambers while keeping 2-tile walkways clear
    if (room.w >= 8 && room.h >= 7 && r > 0 && rng.chance(0.68)) {
      const px1 = room.x + 2;
      const px2 = room.x + room.w - 3;
      const py1 = room.y + 2;
      const py2 = room.y + room.h - 3;
      tiles[py1 * width + px1] = TILE_PILLAR;
      tiles[py1 * width + px2] = TILE_PILLAR;
      tiles[py2 * width + px1] = TILE_PILLAR;
      tiles[py2 * width + px2] = TILE_PILLAR;
    }
  }
  return rooms;
}

function carveWideCorridor(tiles, width, height, fromPt, toPt, rng) {
  let cx = fromPt.x;
  let cy = fromPt.y;
  const horizontalFirst = rng.chance(0.5);

  const stamp = (x, y) => {
    for (let dy = 0; dy <= 1; dy += 1) {
      for (let dx = 0; dx <= 1; dx += 1) {
        const nx = Math.max(2, Math.min(width - 3, x + dx));
        const ny = Math.max(2, Math.min(height - 3, y + dy));
        if (tiles[ny * width + nx] === TILE_WALL) {
          tiles[ny * width + nx] = TILE_FLOOR;
        }
      }
    }
  };

  if (horizontalFirst) {
    while (cx !== toPt.x) {
      stamp(cx, cy);
      cx += cx < toPt.x ? 1 : -1;
    }
    while (cy !== toPt.y) {
      stamp(cx, cy);
      cy += cy < toPt.y ? 1 : -1;
    }
  } else {
    while (cy !== toPt.y) {
      stamp(cx, cy);
      cy += cy < toPt.y ? 1 : -1;
    }
    while (cx !== toPt.x) {
      stamp(cx, cy);
      cx += cx < toPt.x ? 1 : -1;
    }
  }
  stamp(toPt.x, toPt.y);
}

export function connectRoomsWithLoops(tiles, width, height, rooms, rng) {
  const connected = new Set([0]);
  const edges = [];

  while (connected.size < rooms.length) {
    let bestA = -1;
    let bestB = -1;
    let bestDist = Infinity;
    for (const a of connected) {
      const ca = roomCenter(rooms[a]);
      for (let b = 0; b < rooms.length; b += 1) {
        if (connected.has(b)) continue;
        const cb = roomCenter(rooms[b]);
        const d = Math.hypot(ca.x - cb.x, ca.y - cb.y);
        if (d < bestDist) {
          bestDist = d;
          bestA = a;
          bestB = b;
        }
      }
    }
    if (bestB === -1) break;
    connected.add(bestB);
    edges.push([bestA, bestB]);
    carveWideCorridor(tiles, width, height, roomCenter(rooms[bestA]), roomCenter(rooms[bestB]), rng);
  }

  // Add 2 extra loop corridors so players can flank monsters instead of backtracking dead ends
  const extraCount = Math.min(2, Math.max(1, Math.floor(rooms.length / 4)));
  for (let k = 0; k < extraCount; k += 1) {
    const a = rng.nextInt(0, rooms.length - 1);
    const b = rng.nextInt(0, rooms.length - 1);
    if (a !== b) {
      carveWideCorridor(tiles, width, height, roomCenter(rooms[a]), roomCenter(rooms[b]), rng);
      edges.push([a, b]);
    }
  }
  return edges;
}

export function computeDijkstraDistanceMap(tiles, width, height, startX, startY, allowGate = false) {
  const dist = new Int32Array(width * height).fill(-1);
  const startIdx = startY * width + startX;
  if (!isWalkableTile(tiles[startIdx], allowGate)) return dist;

  const queueX = new Int32Array(width * height);
  const queueY = new Int32Array(width * height);
  let head = 0;
  let tail = 0;
  dist[startIdx] = 0;
  queueX[tail] = startX;
  queueY[tail] = startY;
  tail += 1;

  const dirs = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];

  while (head < tail) {
    const x = queueX[head];
    const y = queueY[head];
    head += 1;
    const baseDist = dist[y * width + x];

    for (let d = 0; d < 4; d += 1) {
      const nx = x + dirs[d][0];
      const ny = y + dirs[d][1];
      if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
      const nIdx = ny * width + nx;
      if (dist[nIdx] !== -1) continue;
      if (!isWalkableTile(tiles[nIdx], allowGate)) continue;
      dist[nIdx] = baseDist + 1;
      queueX[tail] = nx;
      queueY[tail] = ny;
      tail += 1;
    }
  }
  return dist;
}

export function placeLockedVaultAndKey(tiles, width, height, rooms, spawn, stairsPos) {
  // Place a Runic Vault alcove inside a mid-floor chamber so main stairs are 100% reachable with key,
  // and place a Runic Gate on a small side-reliquary cache while guaranteeing Runekey is reachable BEFORE any gate!
  let keyRoom = rooms[1] ?? rooms[0];
  let bestKeyScore = -1;
  const baseDist = computeDijkstraDistanceMap(tiles, width, height, spawn.x, spawn.y, false);

  for (let i = 1; i < rooms.length; i += 1) {
    const c = roomCenter(rooms[i]);
    if (c.x === stairsPos.x && c.y === stairsPos.y) continue;
    const d = baseDist[c.y * width + c.x];
    if (d > bestKeyScore && i < rooms.length - 1) {
      bestKeyScore = d;
      keyRoom = rooms[i];
    }
  }
  keyRoom.role = 'key-guardian';
  const keyPos = roomCenter(keyRoom);
  tiles[keyPos.y * width + keyPos.x] = TILE_FLOOR;

  // Place a Runic Gate right in front of the stairs tile ONLY as a single-tile mystic seal on stairs?
  // Wait: even cooler & 100% deadlock-proof: build a 3x3 sealed Runic Reliquary cage around a Mythic Chest, OR
  // put a Runic Gate tile right beside a vault cache so opening it with the Runekey feels awesome and never traps movement!
  let vaultGatePos = null;
  for (let i = rooms.length - 1; i >= 1; i -= 1) {
    const room = rooms[i];
    if (room === keyRoom) continue;
    const gx = room.x + 1;
    const gy = room.y + 1;
    if (
      gx !== spawn.x &&
      gy !== spawn.y &&
      gx !== stairsPos.x &&
      gy !== stairsPos.y &&
      gx !== keyPos.x &&
      gy !== keyPos.y &&
      tiles[gy * width + gx] === TILE_FLOOR
    ) {
      tiles[gy * width + gx] = TILE_RUNIC_GATE;
      vaultGatePos = { x: gx, y: gy };
      break;
    }
  }

  return { keyPos, vaultGatePos };
}

export function verifyFloorReachabilityBfs(floorData) {
  const { tiles, width, height, spawn, keyPos, stairsPos } = floorData;
  const distWithoutKey = computeDijkstraDistanceMap(tiles, width, height, spawn.x, spawn.y, false);
  const keyReachable = keyPos ? distWithoutKey[keyPos.y * width + keyPos.x] >= 0 : true;

  const distWithKey = computeDijkstraDistanceMap(tiles, width, height, spawn.x, spawn.y, true);
  const stairsReachable = distWithKey[stairsPos.y * width + stairsPos.x] >= 0;

  let walkableCount = 0;
  let reachableCount = 0;
  for (let i = 0; i < tiles.length; i += 1) {
    if (isWalkableTile(tiles[i], true)) {
      walkableCount += 1;
      if (distWithKey[i] >= 0) reachableCount += 1;
    }
  }

  return {
    valid: keyReachable && stairsReachable && walkableCount > 40 && reachableCount === walkableCount,
    keyReachable,
    stairsReachable,
    walkableCount,
    reachableCount,
    stairsDistance: distWithKey[stairsPos.y * width + stairsPos.x],
  };
}

export function generateDungeonFloor(floorNumber, rng) {
  const width = 48;
  const height = 34;
  const biome = getBiomeForFloor(floorNumber);

  for (let attempt = 0; attempt < 16; attempt += 1) {
    const tiles = new Uint8Array(width * height).fill(TILE_WALL);
    const rooms = carveVaultRooms(tiles, width, height, rng, 10 + Math.min(4, floorNumber));
    connectRoomsWithLoops(tiles, width, height, rooms, rng);

    const spawn = roomCenter(rooms[0]);
    tiles[spawn.y * width + spawn.x] = TILE_FLOOR;

    // Pick farthest room from spawn for descending stairs (and Boss arena on boss floors)
    const distFromSpawn = computeDijkstraDistanceMap(tiles, width, height, spawn.x, spawn.y, false);
    let stairsRoom = rooms[rooms.length - 1];
    let maxDist = -1;
    for (let i = 1; i < rooms.length; i += 1) {
      const c = roomCenter(rooms[i]);
      const d = distFromSpawn[c.y * width + c.x];
      if (d > maxDist) {
        maxDist = d;
        stairsRoom = rooms[i];
      }
    }
    stairsRoom.role = 'sanctum';
    const stairsPos = roomCenter(stairsRoom);
    // Clear pillars in boss/stairs room so arena fights feel open and crisp
    for (let y = stairsRoom.y + 1; y < stairsRoom.y + stairsRoom.h - 1; y += 1) {
      for (let x = stairsRoom.x + 1; x < stairsRoom.x + stairsRoom.w - 1; x += 1) {
        if (tiles[y * width + x] === TILE_PILLAR) tiles[y * width + x] = TILE_FLOOR;
      }
    }
    tiles[stairsPos.y * width + stairsPos.x] = TILE_STAIRS;

    const { keyPos, vaultGatePos } = placeLockedVaultAndKey(tiles, width, height, rooms, spawn, stairsPos);

    // Place a Blood/Astral Shrine in a mid-distance room
    let shrinePos = null;
    for (let i = 2; i < rooms.length; i += 1) {
      const room = rooms[i];
      if (room.role !== 'combat') continue;
      const c = roomCenter(room);
      if (tiles[c.y * width + c.x] === TILE_FLOOR) {
        room.role = 'shrine';
        tiles[c.y * width + c.x] = TILE_SHRINE;
        shrinePos = c;
        break;
      }
    }

    // Sprinkle biome hazard tiles away from room centers/corridors so players can knock monsters into them!
    const braziers = [];
    for (let i = 0; i < rooms.length; i += 1) {
      const r = rooms[i];
      const bx1 = r.x + 1;
      const by1 = r.y + 1;
      const bx2 = r.x + r.w - 2;
      const by2 = r.y + r.h - 2;
      if (tiles[by1 * width + bx2] === TILE_FLOOR) {
        braziers.push({ x: bx2 + 0.5, y: by1 + 0.5, kind: i === 0 ? 'torch' : 'brazier' });
      }
      if (r.w >= 7 && tiles[by2 * width + bx1] === TILE_FLOOR) {
        braziers.push({ x: bx1 + 0.5, y: by2 + 0.5, kind: 'torch' });
      }

      if (i > 0 && r.w >= 7 && r.h >= 7 && rng.chance(0.65)) {
        const hx = r.x + Math.floor(r.w / 2) + (rng.chance(0.5) ? 1 : -1);
        const hy = r.y + Math.floor(r.h / 2) + (rng.chance(0.5) ? 1 : -1);
        const idx = hy * width + hx;
        if (
          tiles[idx] === TILE_FLOOR &&
          (hx !== keyPos.x || hy !== keyPos.y) &&
          (hx !== stairsPos.x || hy !== stairsPos.y)
        ) {
          tiles[idx] = TILE_HAZARD;
        }
      }
    }

    const floorData = {
      floorNumber,
      width,
      height,
      biome,
      tiles,
      explored: new Uint8Array(width * height),
      visible: new Uint8Array(width * height),
      lightR: new Float32Array(width * height),
      lightG: new Float32Array(width * height),
      lightB: new Float32Array(width * height),
      rooms,
      spawn,
      keyPos,
      vaultGatePos,
      stairsPos,
      shrinePos,
      braziers,
    };

    const check = verifyFloorReachabilityBfs(floorData);
    if (check.valid) {
      floorData.reachability = check;
      return floorData;
    }
  }

  throw new Error(`Failed to generate reachable floor ${floorNumber}`);
}
