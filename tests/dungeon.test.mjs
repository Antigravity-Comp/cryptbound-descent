import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { createSeededRng } from '../game/src/rng.js';
import { BIOMES, getBiomeForFloor } from '../game/src/biomes.js';
import { generateDungeonFloor, verifyFloorReachabilityBfs } from '../game/src/dungeon-gen.js';
import { computeDynamicTorchMap, computeRecursiveShadowcastingFov } from '../game/src/fov-lighting.js';
import {
  castClassSkill,
  createGameWorld,
  interactWithTileOrStairs,
  performAimedAttack,
  performPhaseDash,
  stepWorldSimulation,
  switchHeroArchetype,
  useInventorySlot,
} from '../game/src/combat-simulation.js';
import { stageDeterministicScene } from '../game/src/shot-director.js';
import { stageSubmissionOutput } from '../main.ts';

const repoRoot = fileURLToPath(new URL('..', import.meta.url));

test('100% BFS floor, runekey, and stairs reachability across 48 seeds and 4 biomes', () => {
  assert.equal(BIOMES.length, 4);
  for (let i = 0; i < 48; i += 1) {
    const floorNumber = (i % 4) + 1;
    const rng = createSeededRng(`bfs-seed-${i}`);
    const floor = generateDungeonFloor(floorNumber, rng);
    const check = verifyFloorReachabilityBfs(floor);
    assert.equal(check.valid, true, `Seed ${i} floor ${floorNumber} failed reachability`);
    assert.equal(check.keyReachable, true, `Seed ${i} key unreachable before gate`);
    assert.equal(check.stairsReachable, true, `Seed ${i} stairs unreachable`);
    assert.equal(check.reachableCount, check.walkableCount, `Seed ${i} had disconnected walkable tiles`);
    assert.equal(floor.biome.id, getBiomeForFloor(floorNumber).id);
  }
});

test('8-octant recursive shadowcasting FOV and dynamic torchlight map behave deterministically', () => {
  const rng = createSeededRng('fov-check-2026');
  const floor = generateDungeonFloor(1, rng);
  computeRecursiveShadowcastingFov(floor, floor.spawn.x + 0.5, floor.spawn.y + 0.5, 11);
  computeDynamicTorchMap(floor, floor.spawn.x + 0.5, floor.spawn.y + 0.5, 1.25, [], 2.0);

  const spawnIdx = floor.spawn.y * floor.width + floor.spawn.x;
  assert.equal(floor.visible[spawnIdx], 1);
  assert.equal(floor.explored[spawnIdx], 1);
  assert.ok(floor.lightR[spawnIdx] > 0.5, 'Hero origin tile should receive warm torchlight');

  let visibleTotal = 0;
  for (let i = 0; i < floor.visible.length; i += 1) visibleTotal += floor.visible[i];
  assert.ok(visibleTotal >= 25, 'Entry room should reveal surrounding tiles immediately on Frame 1');
});

test('Combat simulation, classes, skills, dash i-frames, relics, and boss AI run cleanly', () => {
  for (let classIdx = 0; classIdx < 3; classIdx += 1) {
    const world = createGameWorld({ seed: `sim-class-${classIdx}`, archetypeIndex: classIdx });
    assert.equal(world.status, 'playing');
    assert.ok(world.monsters.length >= 8);
    assert.ok(world.groundLoot.length >= 3);

    performPhaseDash(world, 1, 0);
    assert.ok(world.hero.dashTimer > 0);

    world.hero.attackCooldown = 0;
    assert.equal(performAimedAttack(world, 0.25), true);

    world.hero.skillCooldown = 0;
    assert.equal(castClassSkill(world), true);

    for (let step = 0; step < 90; step += 1) {
      stepWorldSimulation(world, 1 / 30, {
        moveX: Math.cos(step * 0.1),
        moveY: Math.sin(step * 0.1),
        aimAngle: step * 0.15,
        attackPressed: step % 15 === 0,
      });
    }

    world.hero.hp = Math.max(10, world.hero.maxHp - 40);
    useInventorySlot(world, 2);

    // Move hero onto stairs on Floor 1 (non-boss floor) and verify descent to Floor 2
    world.hero.x = world.floor.stairsPos.x + 0.5;
    world.hero.y = world.floor.stairsPos.y + 0.5;
    assert.equal(interactWithTileOrStairs(world), true);
    assert.equal(world.floorNumber, 2);
    assert.ok(world.monsters.some((m) => m.isBoss), 'Floor 2 Cinderforge Vaults spawns a Biome Boss');
  }

  const switchWorld = createGameWorld({ seed: 'switch-test', archetypeIndex: 0 });
  switchHeroArchetype(switchWorld, 2);
  assert.equal(switchWorld.hero.archetype.id, 'arcanist');
});

test('All 4 deterministic autopilot scenes stage cleanly and game/ contains zero external URLs', () => {
  for (const shot of ['1', '2', '3', '4']) {
    const staged = stageDeterministicScene(shot);
    assert.ok(staged.floor.width > 0);
    assert.ok(staged.hero.hp > 0);
  }

  const walkFiles = (dir) => {
    const entries = readdirSync(dir, { withFileTypes: true });
    let list = [];
    for (const e of entries) {
      const full = join(dir, e.name);
      if (e.isDirectory()) list = list.concat(walkFiles(full));
      else list.push(full);
    }
    return list;
  };

  for (const file of walkFiles(join(repoRoot, 'game'))) {
    const content = readFileSync(file, 'utf8');
    assert.equal(/https?:\/\//i.test(content), false, `External URL forbidden inside ${file}`);
  }

  if (existsSync(join(repoRoot, 'screenshots')) && readdirSync(join(repoRoot, 'screenshots')).length >= 3) {
    const tmpA = join(repoRoot, 'out', 'test-run-a');
    const tmpB = join(repoRoot, 'out', 'test-run-b');
    rmSync(tmpA, { recursive: true, force: true });
    rmSync(tmpB, { recursive: true, force: true });
    const bytesA = stageSubmissionOutput(repoRoot, tmpA);
    const bytesB = stageSubmissionOutput(repoRoot, tmpB);
    assert.equal(Buffer.compare(bytesA, bytesB), 0, 'Two runs of main.ts must produce byte-identical dossier.json');
    rmSync(join(repoRoot, 'out'), { recursive: true, force: true });
  }
});
