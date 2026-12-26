// Original monster roster and multi-phase biome bosses with floor-painted attack telegraphs.

import { computeFloorDifficulty } from './biomes.js';
import { hasLineOfSight } from './fov-lighting.js';

export const ENEMY_ARCHETYPES = [
  {
    id: 'ossuary-skirmisher',
    name: 'Boneweaver Skirmisher',
    shape: 'skeleton',
    hp: 46,
    damage: 13,
    speed: 3.25,
    radius: 0.36,
    attackRange: 1.55,
    windupTime: 0.48,
    recoverTime: 0.55,
    telegraphKind: 'cleave-cone',
    bodyColor: '#d9e2ec',
    accentColor: '#56d6ff',
    xp: 22,
  },
  {
    id: 'gloomfang-lurker',
    name: 'Gloomfang Lurker',
    shape: 'stalker',
    hp: 38,
    damage: 15,
    speed: 4.15,
    radius: 0.33,
    attackRange: 3.6,
    windupTime: 0.52,
    recoverTime: 0.65,
    telegraphKind: 'dash-line',
    bodyColor: '#6f42c1',
    accentColor: '#ff6b8b',
    xp: 26,
  },
  {
    id: 'pyrebound-acolyte',
    name: 'Pyrebound Acolyte',
    shape: 'caster',
    hp: 42,
    damage: 16,
    speed: 2.65,
    radius: 0.35,
    attackRange: 6.4,
    windupTime: 0.62,
    recoverTime: 0.85,
    telegraphKind: 'bolt-line',
    bodyColor: '#b83b2b',
    accentColor: '#ffb703',
    xp: 28,
  },
  {
    id: 'sporehulk-brute',
    name: 'Sporehulk Crusher',
    shape: 'brute',
    hp: 84,
    damage: 22,
    speed: 2.35,
    radius: 0.46,
    attackRange: 1.95,
    windupTime: 0.68,
    recoverTime: 0.8,
    telegraphKind: 'nova-ring',
    bodyColor: '#2d6a4f',
    accentColor: '#74f2ce',
    xp: 38,
  },
  {
    id: 'voidgaze-sentinel',
    name: 'Voidgaze Sentinel',
    shape: 'construct',
    hp: 68,
    damage: 19,
    speed: 2.8,
    radius: 0.4,
    attackRange: 6.8,
    windupTime: 0.6,
    recoverTime: 0.75,
    telegraphKind: 'tri-bolt',
    bodyColor: '#4a3b7a',
    accentColor: '#e0aaff',
    xp: 36,
  },
];

export const BOSS_ARCHETYPES = [
  {
    id: 'malakor-warden',
    name: 'Malakor, Ossuary Warden',
    biomeId: 'ossuary',
    shape: 'boss-warden',
    hp: 260,
    damage: 24,
    speed: 2.75,
    radius: 0.62,
    bodyColor: '#c7d8eb',
    accentColor: '#48cae4',
    xp: 140,
  },
  {
    id: 'ignis-tyrant',
    name: 'Ignis-Vane, Forge Tyrant',
    biomeId: 'cinderforge',
    shape: 'boss-tyrant',
    hp: 340,
    damage: 28,
    speed: 2.85,
    radius: 0.65,
    bodyColor: '#9e2a2b',
    accentColor: '#ff9f1c',
    xp: 180,
  },
  {
    id: 'mycelis-sovereign',
    name: 'Mycelis, Spore Sovereign',
    biomeId: 'mycelium',
    shape: 'boss-sovereign',
    hp: 410,
    damage: 31,
    speed: 2.7,
    radius: 0.66,
    bodyColor: '#1b4332',
    accentColor: '#52b788',
    xp: 220,
  },
  {
    id: 'vaelith-archon',
    name: 'Vaelith, Astral Archon',
    biomeId: 'reliquary',
    shape: 'boss-archon',
    hp: 490,
    damage: 35,
    speed: 3.0,
    radius: 0.66,
    bodyColor: '#3c096c',
    accentColor: '#e0aaff',
    xp: 300,
  },
];

function createMonsterInstance(nextId, template, x, y, diff, isElite = false, isBoss = false) {
  const eliteMult = isElite ? 1.55 : 1.0;
  const maxHp = Math.round(template.hp * diff.monsterHpScale * eliteMult);
  return {
    id: nextId,
    templateId: template.id,
    name: isElite && !isBoss ? `Runebound ${template.name}` : template.name,
    shape: template.shape,
    isBoss,
    isElite,
    x,
    y,
    vx: 0,
    vy: 0,
    radius: isElite && !isBoss ? template.radius * 1.14 : template.radius,
    hp: maxHp,
    maxHp,
    damage: Math.round(template.damage * diff.monsterDmgScale * (isElite ? 1.25 : 1)),
    speed: template.speed,
    attackRange: template.attackRange ?? 2.2,
    windupTime: template.windupTime ?? 0.55,
    recoverTime: template.recoverTime ?? 0.65,
    telegraphKind: template.telegraphKind ?? 'cleave-cone',
    bodyColor: template.bodyColor,
    accentColor: template.accentColor,
    xp: Math.round(template.xp * (isElite ? 1.6 : 1)),
    state: 'patrol', // patrol | chase | windup | recover
    stateTimer: 0,
    aimAngle: 0,
    telegraphTargetX: x,
    telegraphTargetY: y,
    bossPatternIndex: 0,
    hitFlash: 0,
    burnTimer: 0,
    burnDps: 0,
    stunTimer: 0,
    alerted: false,
  };
}

export function spawnFloorRoster(floorData, rng) {
  const diff = computeFloorDifficulty(floorData.floorNumber);
  const monsters = [];
  let nextId = 1;

  // Place 2 welcoming vanguard skirmishers near the exit of Room 0 so Frame 1 shows visible monsters in FOV
  // at a fair reaction distance (4.5-6.2 tiles away) without instant unfair hits!
  const startRoom = floorData.rooms[0];
  const vanguardOffsets = [
    { dx: Math.min(3, Math.floor(startRoom.w / 2) - 1), dy: -2 },
    { dx: Math.min(3, Math.floor(startRoom.w / 2) - 1), dy: 2 },
  ];
  for (let i = 0; i < vanguardOffsets.length; i += 1) {
    const vx = floorData.spawn.x + vanguardOffsets[i].dx;
    const vy = floorData.spawn.y + vanguardOffsets[i].dy;
    if (vx > 1 && vy > 1 && floorData.tiles[vy * floorData.width + vx] !== 0) {
      const tmpl = ENEMY_ARCHETYPES[i % 2];
      monsters.push(createMonsterInstance(nextId++, tmpl, vx + 0.5, vy + 0.5, diff, false, false));
    }
  }

  // Populate remaining rooms
  const maxUnlockIdx = Math.min(ENEMY_ARCHETYPES.length - 1, 2 + floorData.floorNumber);
  const availablePool = ENEMY_ARCHETYPES.slice(0, maxUnlockIdx + 1);

  for (let r = 1; r < floorData.rooms.length; r += 1) {
    const room = floorData.rooms[r];
    if (room.role === 'sanctum' && diff.isBossFloor) {
      const bossTmpl =
        BOSS_ARCHETYPES.find((b) => b.biomeId === floorData.biome.id) ??
        BOSS_ARCHETYPES[(floorData.floorNumber - 1) % BOSS_ARCHETYPES.length];
      monsters.push(
        createMonsterInstance(
          nextId++,
          bossTmpl,
          floorData.stairsPos.x + 0.5,
          floorData.stairsPos.y + 0.5,
          { monsterHpScale: 1 + (floorData.floorNumber - 1) * 0.18, monsterDmgScale: 1 + (floorData.floorNumber - 1) * 0.15 },
          false,
          true
        )
      );
      continue;
    }

    const baseCount = room.role === 'key-guardian' ? 3 : rng.nextInt(2, 3);
    for (let m = 0; m < baseCount; m += 1) {
      for (let tries = 0; tries < 12; tries += 1) {
        const mx = rng.nextInt(room.x + 1, room.x + room.w - 2);
        const my = rng.nextInt(room.y + 1, room.y + room.h - 2);
        const tile = floorData.tiles[my * floorData.width + mx];
        if (tile === 1 || tile === 4) {
          const isElite = (room.role === 'key-guardian' && m === 0) || rng.chance(diff.eliteChance);
          const tmpl = rng.pick(availablePool);
          monsters.push(createMonsterInstance(nextId++, tmpl, mx + 0.5, my + 0.5, diff, isElite, false));
          break;
        }
      }
    }
  }

  return monsters;
}

export function executeBossPhasePattern(boss, hero, worldCallbacks) {
  const enraged = boss.hp <= boss.maxHp * 0.55;
  const pattern = boss.bossPatternIndex % 3;
  boss.bossPatternIndex += 1;

  if (pattern === 0) {
    // Radial Astral/Cinder Nova + ring of projectiles
    worldCallbacks.damageHeroInRadius(boss.x, boss.y, 2.75, boss.damage);
    const count = enraged ? 10 : 7;
    for (let i = 0; i < count; i += 1) {
      const angle = boss.aimAngle + (i / count) * Math.PI * 2;
      worldCallbacks.spawnEnemyProjectile(boss.x, boss.y, angle, 6.8, Math.round(boss.damage * 0.72), boss.accentColor);
    }
  } else if (pattern === 1) {
    // Crushing Lunge + Cleave Cone
    const stepDist = 2.1;
    worldCallbacks.slideEntity(boss, Math.cos(boss.aimAngle) * stepDist, Math.sin(boss.aimAngle) * stepDist);
    worldCallbacks.damageHeroInCone(boss.x, boss.y, boss.aimAngle, 2.5, 1.5, boss.damage);
  } else {
    // Aimed Barrage Fan
    const fan = enraged ? 5 : 3;
    for (let i = 0; i < fan; i += 1) {
      const offset = (i - (fan - 1) / 2) * 0.24;
      worldCallbacks.spawnEnemyProjectile(
        boss.x,
        boss.y,
        boss.aimAngle + offset,
        8.2,
        Math.round(boss.damage * 0.8),
        boss.accentColor
      );
    }
  }
}

export function updateEnemyTelegraphsAndAi(monster, dt, floor, hero, worldCallbacks) {
  if (monster.hitFlash > 0) monster.hitFlash = Math.max(0, monster.hitFlash - dt * 4.5);

  if (monster.burnTimer > 0) {
    monster.burnTimer -= dt;
    monster.hp -= monster.burnDps * dt;
    if (monster.hp <= 0) {
      worldCallbacks.onMonsterKilled(monster);
      return;
    }
  }

  // Apply knockback velocity decay
  if (Math.abs(monster.vx) > 0.05 || Math.abs(monster.vy) > 0.05) {
    worldCallbacks.slideEntity(monster, monster.vx * dt, monster.vy * dt);
    monster.vx *= Math.pow(0.02, dt);
    monster.vy *= Math.pow(0.02, dt);
  }

  if (monster.stunTimer > 0) {
    monster.stunTimer -= dt;
    return;
  }

  const dx = hero.x - monster.x;
  const dy = hero.y - monster.y;
  const dist = Math.hypot(dx, dy);
  const angleToHero = Math.atan2(dy, dx);

  if (!monster.alerted) {
    const mx = Math.floor(monster.x);
    const my = Math.floor(monster.y);
    const inFov = mx >= 0 && my >= 0 && mx < floor.width && my < floor.height && floor.visible[my * floor.width + mx] === 1;
    if ((inFov && dist < 8.8) || dist < 4.5) {
      monster.alerted = true;
      monster.state = 'chase';
      if (monster.isBoss) worldCallbacks.onBossAlerted(monster);
    } else {
      return;
    }
  }

  if (monster.state === 'recover') {
    monster.stateTimer -= dt;
    if (monster.stateTimer <= 0) monster.state = 'chase';
    return;
  }

  if (monster.state === 'windup') {
    monster.stateTimer -= dt;
    if (monster.stateTimer <= 0) {
      // Execute telegraphed strike!
      if (monster.isBoss) {
        executeBossPhasePattern(monster, hero, worldCallbacks);
      } else if (monster.telegraphKind === 'cleave-cone') {
        worldCallbacks.damageHeroInCone(monster.x, monster.y, monster.aimAngle, monster.attackRange + 0.55, 1.35, monster.damage);
      } else if (monster.telegraphKind === 'nova-ring') {
        worldCallbacks.damageHeroInRadius(monster.x, monster.y, monster.attackRange + 0.55, monster.damage);
      } else if (monster.telegraphKind === 'dash-line') {
        worldCallbacks.slideEntity(monster, Math.cos(monster.aimAngle) * 2.5, Math.sin(monster.aimAngle) * 2.5);
        worldCallbacks.damageHeroInRadius(monster.x, monster.y, 1.15, monster.damage);
      } else if (monster.telegraphKind === 'bolt-line') {
        worldCallbacks.spawnEnemyProjectile(monster.x, monster.y, monster.aimAngle, 7.6, monster.damage, monster.accentColor);
      } else if (monster.telegraphKind === 'tri-bolt') {
        for (let k = -1; k <= 1; k += 1) {
          worldCallbacks.spawnEnemyProjectile(
            monster.x,
            monster.y,
            monster.aimAngle + k * 0.25,
            7.2,
            Math.round(monster.damage * 0.82),
            monster.accentColor
          );
        }
      }
      monster.state = 'recover';
      monster.stateTimer = monster.isBoss ? 0.52 : monster.recoverTime;
    }
    return;
  }

  // Chase & position for attack
  monster.aimAngle = angleToHero;
  const effectiveRange = monster.isBoss ? 4.6 : monster.attackRange;
  const los = dist <= effectiveRange + 0.5 && hasLineOfSight(floor, monster.x, monster.y, hero.x, hero.y);

  if (dist <= effectiveRange && los) {
    monster.state = 'windup';
    if (monster.isBoss) {
      const nextPattern = monster.bossPatternIndex % 3;
      monster.telegraphKind = nextPattern === 0 ? 'nova-ring' : nextPattern === 1 ? 'cleave-cone' : 'tri-bolt';
      monster.stateTimer = monster.hp <= monster.maxHp * 0.55 ? 0.55 : 0.72;
    } else {
      monster.stateTimer = monster.windupTime;
    }
    monster.telegraphTargetX = hero.x;
    monster.telegraphTargetY = hero.y;
    return;
  }

  // Move smoothly toward hero with mild strafe so packs spread naturally
  const strafe = ((monster.id % 2 === 0 ? 1 : -1) * 0.28);
  const moveAngle = angleToHero + (dist < 3.2 ? strafe : 0);
  worldCallbacks.slideEntity(monster, Math.cos(moveAngle) * monster.speed * dt, Math.sin(moveAngle) * monster.speed * dt);
}
