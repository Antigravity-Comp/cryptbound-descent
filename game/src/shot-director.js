// Deterministic autopilot scene director for genuine browser-rendered gameplay frames (?shot=1..4).

import { computeDijkstraDistanceMap } from './dungeon-gen.js';
import { computeDynamicTorchMap, computeRecursiveShadowcastingFov } from './fov-lighting.js';
import {
  castClassSkill,
  createGameWorld,
  loadFloorIntoWorld,
  performAimedAttack,
  performPhaseDash,
  stepWorldSimulation,
} from './combat-simulation.js';
import { CONSUMABLE_CATALOG, RELIC_CATALOG, rollFloorLoot } from './classes-gear.js';

function explorePathStep(world) {
  const { hero, floor } = world;
  const distToStairs = computeDijkstraDistanceMap(
    floor.tiles,
    floor.width,
    floor.height,
    floor.stairsPos.x,
    floor.stairsPos.y,
    true
  );
  const hx = Math.floor(hero.x);
  const hy = Math.floor(hero.y);
  let bestDir = [1, 0];
  let bestScore = Infinity;
  const dirs = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];
  for (let d = 0; d < 4; d += 1) {
    const nx = hx + dirs[d][0];
    const ny = hy + dirs[d][1];
    if (nx < 0 || ny < 0 || nx >= floor.width || ny >= floor.height) continue;
    const val = distToStairs[ny * floor.width + nx];
    if (val >= 0 && val < bestScore) {
      bestScore = val;
      bestDir = dirs[d];
    }
  }
  return {
    moveX: bestDir[0],
    moveY: bestDir[1],
    aimAngle: Math.atan2(bestDir[1], bestDir[0]),
    attackPressed: false,
    dashPressed: false,
    skillPressed: false,
  };
}

function findBestMonsterPackRoom(world) {
  let bestRoom = world.floor.rooms[1] ?? world.floor.rooms[0];
  let bestCount = -1;
  for (let i = 1; i < world.floor.rooms.length; i += 1) {
    const r = world.floor.rooms[i];
    const inRoom = world.monsters.filter(
      (m) => m.hp > 0 && m.x >= r.x && m.x <= r.x + r.w && m.y >= r.y && m.y <= r.y + r.h
    ).length;
    if (inRoom > bestCount) {
      bestCount = inRoom;
      bestRoom = r;
    }
  }
  return bestRoom;
}

function preExploreSeveralChambers(world, roomCount = 4) {
  for (let i = 0; i < Math.min(roomCount, world.floor.rooms.length); i += 1) {
    const r = world.floor.rooms[i];
    computeRecursiveShadowcastingFov(world.floor, r.x + r.w / 2, r.y + r.h / 2, 11);
  }
}

export function stageDeterministicScene(shotId) {
  const fixedDt = 1 / 30;

  if (shotId === '1' || shotId === 'cover') {
    // Cover Shot: Floor 1 Sunken Ossuary — spacious entry sanctum with 4 well-spaced telegraphing monsters,
    // mid-halberd cleave, gilded chest, flickering cyan soul-braziers, explored multi-room minimap, and floor loot!
    const world = createGameWorld({ seed: 'cryptbound-cover-77', archetypeIndex: 0 });
    preExploreSeveralChambers(world, 6);

    const startRoom = world.floor.rooms[0];
    world.hero.x = startRoom.x + 3.4;
    world.hero.y = startRoom.y + 4.1;
    world.hero.hp = 132;
    world.hero.level = 2;
    world.hero.kills = 7;
    world.hero.gold = 115;
    world.hero.hasRunekey = true;
    world.hero.relics.push({ ...RELIC_CATALOG[2], kind: 'relic' });

    // Position 4 distinct monsters around the chamber at crisp tactical spacing (2.2-4.2 tiles)
    if (world.monsters.length >= 4) {
      const spots = [
        [startRoom.x + 5.8, startRoom.y + 3.2, 'cleave-cone'],
        [startRoom.x + 6.3, startRoom.y + 5.6, 'bolt-line'],
        [startRoom.x + 2.2, startRoom.y + 2.0, 'cleave-cone'],
        [startRoom.x + 4.9, startRoom.y + 6.3, 'nova-ring'],
      ];
      for (let i = 0; i < 4; i += 1) {
        const m = world.monsters[i];
        m.x = spots[i][0];
        m.y = spots[i][1];
        m.alerted = true;
        m.state = 'windup';
        m.telegraphKind = spots[i][2];
        m.stateTimer = 0.28 + i * 0.08;
        m.aimAngle = Math.atan2(world.hero.y - m.y, world.hero.x - m.x);
      }
    }
    world.chests.push({ id: 701, x: startRoom.x + 1.8, y: startRoom.y + 5.8, opened: false });

    const target = world.monsters[0];
    if (target) {
      world.hero.aimAngle = Math.atan2(target.y - world.hero.y, target.x - world.hero.x);
      world.hero.attackCooldown = 0;
      performAimedAttack(world, world.hero.aimAngle);
      target.hitFlash = 0.15;
      stepWorldSimulation(world, 0.02, { moveX: 0, moveY: 0, aimAngle: world.hero.aimAngle });
    }
    return world;
  }

  if (shotId === '2') {
    // Shot 2: Floor 2 Cinderforge Vaults — Ashen Stalker dashing & hurling Fan of Cinderblades across molten grates & monsters
    const world = createGameWorld({ seed: 'cinderforge-vault-42', archetypeIndex: 1 });
    loadFloorIntoWorld(world, 2);
    preExploreSeveralChambers(world, 5);
    const packRoom = findBestMonsterPackRoom(world);
    world.hero.x = packRoom.x + packRoom.w * 0.38;
    world.hero.y = packRoom.y + packRoom.h * 0.55;
    world.hero.level = 3;
    world.hero.hp = Math.round(world.hero.maxHp * 0.78);
    world.hero.gold = 168;
    world.hero.kills = 14;
    world.hero.hasRunekey = true;
    world.hero.relics.push({ ...RELIC_CATALOG[1], kind: 'relic' }, { ...RELIC_CATALOG[0], kind: 'relic' });

    world.groundLoot.push({
      id: world.nextLootId++,
      x: packRoom.x + packRoom.w - 1.9,
      y: packRoom.y + 1.8,
      item: rollFloorLoot(3, world.rng, 'weapon'),
      bobPhase: 0.8,
    });

    for (let k = 0; k < 20; k += 1) {
      stepWorldSimulation(world, fixedDt, { moveX: 0.2, moveY: 0, aimAngle: 0.1 });
    }
    const target = world.monsters.reduce((best, m) =>
      !best || Math.hypot(m.x - world.hero.x, m.y - world.hero.y) < Math.hypot(best.x - world.hero.x, best.y - world.hero.y)
        ? m
        : best
    , null);
    if (target) {
      world.hero.aimAngle = Math.atan2(target.y - world.hero.y, target.x - world.hero.x);
    }
    world.hero.dashCooldown = 0;
    performPhaseDash(world, Math.cos(world.hero.aimAngle + 1.1), Math.sin(world.hero.aimAngle + 1.1));
    world.hero.skillCooldown = 0;
    world.hero.essence = 110;
    castClassSkill(world);
    stepWorldSimulation(world, 0.03, { moveX: 0, moveY: 0, aimAngle: world.hero.aimAngle });
    return world;
  }

  if (shotId === '3') {
    // Shot 3: Floor 3 Verdant Mycelium Maw — Riftweaver Arcanist firing piercing astral bolts & supernova among Sporehulk Brutes
    const world = createGameWorld({ seed: 'mycelium-sanctum-88', archetypeIndex: 2 });
    loadFloorIntoWorld(world, 3);
    preExploreSeveralChambers(world, 6);
    const packRoom = findBestMonsterPackRoom(world);
    world.hero.x = packRoom.x + packRoom.w * 0.35;
    world.hero.y = packRoom.y + packRoom.h * 0.48;
    world.hero.level = 4;
    world.hero.hp = Math.round(world.hero.maxHp * 0.88);
    world.hero.shield = 22;
    world.hero.gold = 245;
    world.hero.kills = 23;
    world.hero.hasRunekey = true;
    world.hero.relics.push({ ...RELIC_CATALOG[0], kind: 'relic' }, { ...RELIC_CATALOG[3], kind: 'relic' });

    world.groundLoot.push(
      {
        id: world.nextLootId++,
        x: packRoom.x + 1.8,
        y: packRoom.y + packRoom.h - 1.7,
        item: rollFloorLoot(3, world.rng, 'relic'),
        bobPhase: 0.4,
      },
      {
        id: world.nextLootId++,
        x: packRoom.x + packRoom.w - 1.8,
        y: packRoom.y + 1.7,
        item: rollFloorLoot(4, world.rng, 'weapon'),
        bobPhase: 1.9,
      }
    );

    for (let k = 0; k < 20; k += 1) {
      stepWorldSimulation(world, fixedDt, { moveX: 0, moveY: 0.15, aimAngle: 0.25 });
    }
    const target = world.monsters.reduce((best, m) =>
      !best || Math.hypot(m.x - world.hero.x, m.y - world.hero.y) < Math.hypot(best.x - world.hero.x, best.y - world.hero.y)
        ? m
        : best
    , null);
    if (target) {
      world.hero.aimAngle = Math.atan2(target.y - world.hero.y, target.x - world.hero.x);
      world.hero.attackCooldown = 0;
      performAimedAttack(world, world.hero.aimAngle);
      world.hero.skillCooldown = 0;
      world.hero.essence = 120;
      castClassSkill(world, target.x, target.y);
      target.hitFlash = 0.1;
    }
    stepWorldSimulation(world, 0.03, { moveX: 0, moveY: 0, aimAngle: world.hero.aimAngle });
    computeDynamicTorchMap(world.floor, world.hero.x, world.hero.y, world.elapsed, [], world.hero.stats.torchBonus);
    return world;
  }

  if (shotId === '4') {
    // Shot 4: Floor 4 Astral Reliquary — Boss Showdown vs Vaelith, Astral Archon with Boss Gauge, radial telegraph, & spiral stairs
    const world = createGameWorld({ seed: 'astral-archon-boss-99', archetypeIndex: 0 });
    loadFloorIntoWorld(world, 4);
    preExploreSeveralChambers(world, 7);
    world.hero.level = 5;
    world.hero.gold = 340;
    world.hero.kills = 34;
    world.hero.hasRunekey = true;
    world.hero.shield = 26;
    world.hero.weapon = rollFloorLoot(4, world.rng, 'weapon');
    world.hero.armor = rollFloorLoot(4, world.rng, 'armor');
    world.hero.relics.push({ ...RELIC_CATALOG[2], kind: 'relic' }, { ...RELIC_CATALOG[4], kind: 'relic' });

    const boss = world.monsters.find((m) => m.isBoss);
    if (boss) {
      world.hero.x = boss.x - 2.4;
      world.hero.y = boss.y + 0.5;
      world.hero.hp = Math.round(world.hero.maxHp * 0.79);
      world.groundLoot.push(
        {
          id: world.nextLootId++,
          x: boss.x - 1.2,
          y: boss.y + 1.9,
          item: rollFloorLoot(4, world.rng, 'weapon'),
          bobPhase: 0.5,
        },
        {
          id: world.nextLootId++,
          x: boss.x - 3.3,
          y: boss.y - 1.4,
          item: { ...CONSUMABLE_CATALOG[1], count: 1 },
          bobPhase: 1.4,
        }
      );
      for (let k = 0; k < 24; k += 1) {
        stepWorldSimulation(world, fixedDt, { moveX: 0, moveY: -0.1, aimAngle: 0 });
      }
      world.hero.aimAngle = Math.atan2(boss.y - world.hero.y, boss.x - world.hero.x);
      world.hero.attackCooldown = 0;
      performAimedAttack(world, world.hero.aimAngle);
      boss.hitFlash = 0.1;
      stepWorldSimulation(world, 0.025, { moveX: 0, moveY: 0, aimAngle: world.hero.aimAngle });
    }
    return world;
  }

  return createGameWorld();
}
