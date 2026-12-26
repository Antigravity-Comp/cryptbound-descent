// Core tactical dungeon crawler simulation: movement, aimed attacks, dash i-frames, skills, loot, relics, and floor progression.

import { createSeededRng } from './rng.js';
import {
  generateDungeonFloor,
  isWalkableTile,
  TILE_FLOOR,
  TILE_HAZARD,
  TILE_RUNIC_GATE,
  TILE_SHRINE,
  TILE_STAIRS,
} from './dungeon-gen.js';
import { computeDynamicTorchMap, computeRecursiveShadowcastingFov } from './fov-lighting.js';
import {
  ARMOR_TEMPLATES,
  cloneArmorWithTier,
  cloneWeaponWithTier,
   computeHeroStats,
  CONSUMABLE_CATALOG,
  HERO_ARCHETYPES,
  RELIC_CATALOG,
  rollFloorLoot,
  WEAPON_TEMPLATES,
} from './classes-gear.js';
import { spawnFloorRoster, updateEnemyTelegraphsAndAi } from './enemies-bosses.js';
import {
  createFxSystem,
  spawnDamageCallout,
  spawnDashAfterimage,
  spawnHitSparks,
  spawnShockwaveRing,
  spawnSlashArc,
  triggerScreenShake,
  updateFxSystem,
} from './particles-fx.js';

function normalizeAngleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

function createHeroState(archetypeIndex = 0) {
  const archetype = HERO_ARCHETYPES[archetypeIndex % HERO_ARCHETYPES.length];
  const weaponTmpl = WEAPON_TEMPLATES.find((w) => w.id === archetype.startingWeaponId) ?? WEAPON_TEMPLATES[0];
  const relicTmpl = RELIC_CATALOG.find((r) => r.id === archetype.startingRelicId) ?? RELIC_CATALOG[0];
  const starterArmor = cloneArmorWithTier(ARMOR_TEMPLATES[0], 0);

  const hero = {
    archetypeIndex: archetypeIndex % HERO_ARCHETYPES.length,
    archetype,
    x: 0,
    y: 0,
    radius: 0.34,
    aimAngle: 0,
    hp: archetype.maxHp + starterArmor.maxHpBonus,
    maxHp: archetype.maxHp + starterArmor.maxHpBonus,
    essence: archetype.maxEssence,
    maxEssence: archetype.maxEssence,
    shield: 0,
    level: 1,
    xp: 0,
    nextXp: 80,
    gold: 35,
    kills: 0,
    hasRunekey: false,
    weapon: cloneWeaponWithTier(weaponTmpl, 0),
    armor: starterArmor,
    relics: [{ ...relicTmpl, kind: 'relic' }],
    bag: [
      { ...CONSUMABLE_CATALOG[0], count: 2 },
      { ...CONSUMABLE_CATALOG[1], count: 1 },
      { ...CONSUMABLE_CATALOG[2], count: 1 },
    ],
    attackCooldown: 0,
    dashCooldown: 0,
    dashTimer: 0,
    dashDirX: 1,
    dashDirY: 0,
    skillCooldown: 0,
    invulnTimer: 0,
    hazardTickTimer: 0,
    walkCycle: 0,
  };
  hero.stats = computeHeroStats(hero);
  hero.maxHp = hero.stats.maxHp;
  hero.hp = hero.maxHp;
  return hero;
}

function populateFloorItemsAndProps(floorData, rng) {
  const groundLoot = [];
  let nextLootId = 1;

  // Guaranteed visible loot piece in entry room so player & screenshots immediately see glowing floor loot!
  const startRoom = floorData.rooms[0];
  const starterGift = cloneWeaponWithTier(WEAPON_TEMPLATES[(floorData.floorNumber) % WEAPON_TEMPLATES.length], floorData.floorNumber > 1 ? 1 : 0);
  groundLoot.push({
    id: nextLootId++,
    x: startRoom.x + startRoom.w - 2.5,
    y: startRoom.y + 1.7,
    item: starterGift,
    bobPhase: 0.4,
  });
  groundLoot.push({
    id: nextLootId++,
    x: startRoom.x + 2.3,
    y: startRoom.y + startRoom.h - 1.7,
    item: { ...CONSUMABLE_CATALOG[0], count: 1 },
    bobPhase: 1.9,
  });

  // Runekey in its guardian room
  if (floorData.keyPos) {
    groundLoot.push({
      id: nextLootId++,
      x: floorData.keyPos.x + 0.5,
      y: floorData.keyPos.y + 0.5,
      item: {
        id: 'runekey',
        name: 'Astral Runekey',
        kind: 'key',
        color: '#ffd166',
        rarity: 'legendary',
        desc: 'Unseals the Runic Vault & Sanctum',
      },
      bobPhase: 0,
    });
  }

  // Treasure chests & floor drops across chambers
  const chests = [];
  for (let i = 1; i < floorData.rooms.length; i += 1) {
    const room = floorData.rooms[i];
    if (room.role === 'sanctum') continue;
    if (i % 2 === 1) {
      const cx = room.x + 1.5;
      const cy = room.y + room.h - 1.5;
      if (floorData.tiles[Math.floor(cy) * floorData.width + Math.floor(cx)] === TILE_FLOOR) {
        chests.push({
          id: i,
          x: cx,
          y: cy,
          opened: false,
          locked: false,
        });
      }
    } else if (rng.chance(0.75)) {
      const lx = room.x + room.w - 1.6;
      const ly = room.y + 1.6;
      if (floorData.tiles[Math.floor(ly) * floorData.width + Math.floor(lx)] === TILE_FLOOR) {
        groundLoot.push({
          id: nextLootId++,
          x: lx,
          y: ly,
          item: rollFloorLoot(floorData.floorNumber, rng),
          bobPhase: i * 1.1,
        });
      }
    }
  }

  // Put a high-tier Relic chest right beside the Runic Gate if present
  if (floorData.vaultGatePos) {
    chests.push({
      id: 999,
      x: floorData.vaultGatePos.x + 0.5,
      y: floorData.vaultGatePos.y + 0.5,
      opened: false,
      isVaultCache: true,
    });
  }

  return { groundLoot, chests, nextLootId };
}

export function createGameWorld(options = {}) {
  const seedText = options.seed ?? 'cryptbound-descent-2026';
  const rng = createSeededRng(seedText);
  const audio = options.audio ?? null;
  const hero = createHeroState(options.archetypeIndex ?? 0);
  const fx = createFxSystem();

  const world = {
    seedText,
    rng,
    audio,
    fx,
    hero,
    floorNumber: 1,
    floor: null,
    monsters: [],
    projectiles: [],
    groundLoot: [],
    chests: [],
    nextLootId: 100,
    elapsed: 0,
    status: 'playing', // playing | victory | gameover
    combatLog: [
      'Entered the Sunken Ossuary. Slay the Crypt Guardians & claim the Astral Runekey!',
      'Tip: Aim with Mouse, [LMB/Space] Attack, [RMB/Shift] Phase Dash, [Q] Class Skill, [F] Loot/Stairs.',
    ],
    activeBoss: null,
  };

  loadFloorIntoWorld(world, 1);

  // Pre-warm initial lighting & explore immediate entryway so Frame 1 is vividly lit and ready
  if (options.prewarm !== false) {
    stepWorldSimulation(world, 0.05, { moveX: 0, moveY: 0 });
  }
  return world;
}

export function pushCombatLog(world, message) {
  world.combatLog.unshift(message);
  if (world.combatLog.length > 5) world.combatLog.length = 5;
}

export function loadFloorIntoWorld(world, floorNumber) {
  world.floorNumber = floorNumber;
  const floor = generateDungeonFloor(floorNumber, world.rng);
  world.floor = floor;
  world.hero.x = floor.spawn.x + 0.5;
  world.hero.y = floor.spawn.y + 0.5;
  world.hero.hasRunekey = false;
  world.projectiles = [];
  world.monsters = spawnFloorRoster(floor, world.rng);

  const populated = populateFloorItemsAndProps(floor, world.rng);
  world.groundLoot = populated.groundLoot;
  world.chests = populated.chests;
  world.nextLootId = populated.nextLootId;
  world.activeBoss = world.monsters.find((m) => m.isBoss) ?? null;

  computeRecursiveShadowcastingFov(floor, world.hero.x, world.hero.y, 11 + Math.floor(world.hero.stats.torchBonus));
  computeDynamicTorchMap(floor, world.hero.x, world.hero.y, world.elapsed, [], world.hero.stats.torchBonus);
}

function slideEntityOnGrid(floor, entity, dx, dy, hasRunekey = false) {
  const r = entity.radius ?? 0.33;
  const tryAxis = (nx, ny) => {
    const corners = [
      [nx - r, ny - r],
      [nx + r, ny - r],
      [nx - r, ny + r],
      [nx + r, ny + r],
    ];
    for (let i = 0; i < corners.length; i += 1) {
      const tx = Math.floor(corners[i][0]);
      const ty = Math.floor(corners[i][1]);
      if (tx < 0 || ty < 0 || tx >= floor.width || ty >= floor.height) return false;
      const tile = floor.tiles[ty * floor.width + tx];
      if (!isWalkableTile(tile, hasRunekey)) return false;
    }
    return true;
  };

  if (dx !== 0 && tryAxis(entity.x + dx, entity.y)) {
    entity.x += dx;
  }
  if (dy !== 0 && tryAxis(entity.x, entity.y + dy)) {
    entity.y += dy;
  }
}

function applyDamageToMonster(world, monster, baseDamage, knockAngle, knockForce = 2.4, canChain = true) {
  const hero = world.hero;
  const isCrit = world.rng.chance(hero.stats.critChance);
  const dmg = Math.max(1, Math.round(baseDamage * (isCrit ? 1.65 : 1)));
  monster.hp -= dmg;
  monster.hitFlash = 1.0;
  monster.alerted = true;

  if (!monster.isBoss) {
    monster.vx += Math.cos(knockAngle) * knockForce;
    monster.vy += Math.sin(knockAngle) * knockForce;
  }
  if (hero.weapon?.stunDuration && !monster.isBoss) {
    monster.stunTimer = Math.max(monster.stunTimer, hero.weapon.stunDuration);
  }
  if (hero.stats.burnDamage > 0) {
    monster.burnTimer = 2.5;
    monster.burnDps = hero.stats.burnDamage;
  }

  spawnHitSparks(world.fx, monster.x, monster.y, isCrit ? '#ffd166' : hero.weapon.color, isCrit ? 14 : 8, isCrit ? 1.3 : 1);
  spawnDamageCallout(world.fx, monster.x, monster.y, isCrit ? `CRIT -${dmg}!` : `-${dmg}`, isCrit ? '#ffd166' : '#f8f9fa', isCrit);
  triggerScreenShake(world.fx, isCrit ? 5.2 : 2.6);
  if (world.audio) world.audio.playHeavyImpactSfx(isCrit);

  // Chain lightning synergy from Stormlash Dynamo or Stormcoil Glaive
  const chainDamage = hero.stats.chainDamage + ((hero.weapon?.chainCount ?? 0) > 0 ? 11 : 0);
  if (canChain && chainDamage > 0) {
    for (let i = 0; i < world.monsters.length; i += 1) {
      const other = world.monsters[i];
      if (other.id === monster.id || other.hp <= 0) continue;
      if (Math.hypot(other.x - monster.x, other.y - monster.y) <= 3.4) {
        applyDamageToMonster(world, other, chainDamage, Math.atan2(other.y - monster.y, other.x - monster.x), 0.8, false);
        break;
      }
    }
  }

  if (monster.hp <= 0) {
    handleMonsterDeath(world, monster);
  }
}

function handleMonsterDeath(world, monster) {
  if (monster.deadHandled) return;
  monster.deadHandled = true;

  const hero = world.hero;
  hero.kills += 1;
  hero.xp += monster.xp;
  const goldGain = world.rng.nextInt(monster.isBoss ? 45 : 6, monster.isBoss ? 75 : 15);
  hero.gold += goldGain;

  if (hero.stats.leechOnKill > 0) {
    hero.hp = Math.min(hero.maxHp, hero.hp + hero.stats.leechOnKill);
  }

  spawnHitSparks(world.fx, monster.x, monster.y, monster.accentColor, monster.isBoss ? 28 : 14, 1.45);
  if (monster.isBoss) {
    spawnShockwaveRing(world.fx, monster.x, monster.y, 3.8, monster.accentColor, 0.5);
    triggerScreenShake(world.fx, 10);
    pushCombatLog(world, `Vanquished ${monster.name}! Descending Sanctum Stairs unlocked!`);
    world.groundLoot.push({
      id: world.nextLootId++,
      x: monster.x + 0.4,
      y: monster.y,
      item: rollFloorLoot(world.floorNumber + 1, world.rng, 'relic'),
      bobPhase: 0,
    });
  } else if (monster.isElite || world.rng.chance(0.38)) {
    world.groundLoot.push({
      id: world.nextLootId++,
      x: monster.x,
      y: monster.y,
      item: rollFloorLoot(world.floorNumber, world.rng),
      bobPhase: monster.id,
    });
  }

  // Level-up check
  while (hero.xp >= hero.nextXp) {
    hero.xp -= hero.nextXp;
    hero.level += 1;
    hero.nextXp = Math.round(hero.nextXp * 1.38);
    hero.stats = computeHeroStats(hero);
    hero.maxHp = hero.stats.maxHp;
    hero.hp = Math.min(hero.maxHp, hero.hp + 30);
    hero.essence = hero.maxEssence;
    spawnShockwaveRing(world.fx, hero.x, hero.y, 2.6, '#ffd166', 0.42);
    spawnDamageCallout(world.fx, hero.x, hero.y - 0.3, `LEVEL ${hero.level}!`, '#ffd166', true);
    pushCombatLog(world, `Ascended to Level ${hero.level}! Max HP increased to ${hero.maxHp}.`);
  }
}

function applyDamageToHero(world, rawDamage, sourceMonster = null) {
  const hero = world.hero;
  if (hero.invulnTimer > 0 || hero.dashTimer > 0 || world.status !== 'playing') return;

  let mitigated = Math.max(2, Math.round(rawDamage - hero.stats.defense * 0.65));
  if (hero.shield > 0) {
    const absorbed = Math.min(hero.shield, mitigated);
    hero.shield -= absorbed;
    mitigated -= absorbed;
  }

  if (mitigated > 0) {
    hero.hp = Math.max(0, hero.hp - mitigated);
    hero.invulnTimer = 0.42;
    spawnHitSparks(world.fx, hero.x, hero.y, '#ff4d6d', 10, 1.1);
    spawnDamageCallout(world.fx, hero.x, hero.y, `-${mitigated}`, '#ff4d6d', true);
    triggerScreenShake(world.fx, 6.0);
    if (world.audio) world.audio.playHeroHurtSfx();
  }

  if (sourceMonster && hero.stats.thornsDamage > 0 && sourceMonster.hp > 0) {
    applyDamageToMonster(world, sourceMonster, hero.stats.thornsDamage, 0, 0.5, false);
  }

  if (hero.hp <= 0) {
    world.status = 'gameover';
    pushCombatLog(world, 'You fell in the depths! Press [R] to forge a new expedition.');
  }
}

export function performAimedAttack(world, aimAngle = world.hero.aimAngle) {
  const hero = world.hero;
  if (world.status !== 'playing' || hero.attackCooldown > 0) return false;

  hero.aimAngle = aimAngle;
  const weapon = hero.weapon;
  hero.attackCooldown = weapon.cooldown;
  if (world.audio) world.audio.playSwordSlashSfx();

  if (weapon.style === 'bolt') {
    world.projectiles.push({
      fromHero: true,
      x: hero.x + Math.cos(aimAngle) * 0.45,
      y: hero.y + Math.sin(aimAngle) * 0.45,
      vx: Math.cos(aimAngle) * (weapon.projectileSpeed ?? 13),
      vy: Math.sin(aimAngle) * (weapon.projectileSpeed ?? 13),
      damage: weapon.damage + (hero.level - 1) * 3,
      pierce: weapon.pierce ?? 1,
      life: 0.72,
      radius: 0.24,
      color: weapon.color,
    });
    spawnSlashArc(world.fx, hero.x, hero.y, aimAngle, 1.25, 0.85, weapon.color);
    return true;
  }

  spawnSlashArc(world.fx, hero.x, hero.y, aimAngle, weapon.reach, weapon.arcRadians, weapon.color);
  if (weapon.style === 'slam') {
    spawnShockwaveRing(
      world.fx,
      hero.x + Math.cos(aimAngle) * 1.1,
      hero.y + Math.sin(aimAngle) * 1.1,
      1.6,
      weapon.color,
      0.24
    );
  }

  const baseDmg = weapon.damage + (hero.level - 1) * 3;
  for (let i = world.monsters.length - 1; i >= 0; i -= 1) {
    const m = world.monsters[i];
    if (m.hp <= 0) continue;
    const dx = m.x - hero.x;
    const dy = m.y - hero.y;
    const dist = Math.hypot(dx, dy);
    if (dist > weapon.reach + m.radius) continue;
    const angle = Math.atan2(dy, dx);
    if (Math.abs(normalizeAngleDiff(angle, aimAngle)) <= weapon.arcRadians * 0.5 + 0.18) {
      applyDamageToMonster(world, m, baseDmg, aimAngle, weapon.knockback ?? 2.5, true);
    }
  }
  return true;
}

export function performPhaseDash(world, moveX, moveY) {
  const hero = world.hero;
  if (world.status !== 'playing' || hero.dashCooldown > 0) return false;

  const hasMove = Math.hypot(moveX, moveY) > 0.1;
  const angle = hasMove ? Math.atan2(moveY, moveX) : hero.aimAngle;
  hero.dashDirX = Math.cos(angle);
  hero.dashDirY = Math.sin(angle);
  hero.dashTimer = 0.16;
  hero.dashCooldown = 0.85;
  hero.invulnTimer = Math.max(hero.invulnTimer, 0.24);

  if (world.audio) world.audio.playDashWhooshSfx();
  spawnDashAfterimage(world.fx, hero.x, hero.y, hero.archetype.accentColor);

  if (hero.stats.dashNovaDamage > 0) {
    spawnShockwaveRing(world.fx, hero.x, hero.y, 2.2, '#72efdd', 0.25);
    for (let i = world.monsters.length - 1; i >= 0; i -= 1) {
      const m = world.monsters[i];
      if (m.hp > 0 && Math.hypot(m.x - hero.x, m.y - hero.y) <= 2.2) {
        applyDamageToMonster(world, m, hero.stats.dashNovaDamage, angle, 2.0, false);
      }
    }
  }
  return true;
}

export function castClassSkill(world, cursorWorldX = null, cursorWorldY = null) {
  const hero = world.hero;
  if (world.status !== 'playing' || hero.skillCooldown > 0 || hero.essence < 35) return false;

  hero.essence -= 35;
  hero.skillCooldown = 3.2;
  const id = hero.archetype.id;

  if (id === 'warden') {
    spawnShockwaveRing(world.fx, hero.x, hero.y, 3.3, '#5ad2ff', 0.36);
    triggerScreenShake(world.fx, 6.5);
    for (let i = world.monsters.length - 1; i >= 0; i -= 1) {
      const m = world.monsters[i];
      if (m.hp <= 0) continue;
      const dist = Math.hypot(m.x - hero.x, m.y - hero.y);
      if (dist <= 3.3 + m.radius) {
        m.stunTimer = Math.max(m.stunTimer, 0.9);
        applyDamageToMonster(world, m, 36 + hero.level * 4, Math.atan2(m.y - hero.y, m.x - hero.x), 4.8, true);
      }
    }
    pushCombatLog(world, 'Unleashed Sunbreaker Shockwave!');
  } else if (id === 'stalker') {
    for (let k = -2; k <= 2; k += 1) {
      const a = hero.aimAngle + k * 0.19;
      world.projectiles.push({
        fromHero: true,
        x: hero.x + Math.cos(a) * 0.4,
        y: hero.y + Math.sin(a) * 0.4,
        vx: Math.cos(a) * 14.5,
        vy: Math.sin(a) * 14.5,
        damage: 22 + hero.level * 3,
        pierce: 2,
        life: 0.62,
        radius: 0.2,
        color: '#ff9c47',
      });
    }
    pushCombatLog(world, 'Hurled Fan of Cinderblades!');
  } else {
    const tx = cursorWorldX ?? hero.x + Math.cos(hero.aimAngle) * 3.2;
    const ty = cursorWorldY ?? hero.y + Math.sin(hero.aimAngle) * 3.2;
    spawnShockwaveRing(world.fx, tx, ty, 3.0, '#c985ff', 0.4);
    spawnHitSparks(world.fx, tx, ty, '#e0aaff', 20, 1.4);
    triggerScreenShake(world.fx, 6.0);
    for (let i = world.monsters.length - 1; i >= 0; i -= 1) {
      const m = world.monsters[i];
      if (m.hp <= 0) continue;
      if (Math.hypot(m.x - tx, m.y - ty) <= 3.1 + m.radius) {
        applyDamageToMonster(world, m, 42 + hero.level * 4, Math.atan2(ty - m.y, tx - m.x), 1.5, true);
      }
    }
    pushCombatLog(world, 'Detonated Astral Supernova!');
  }
  if (world.audio) world.audio.playHeavyImpactSfx(true);
  return true;
}

export function useInventorySlot(world, slotIndex) {
  const hero = world.hero;
  if (world.status !== 'playing') return false;
  // Slots 0 & 1 display Weapon & Armor; Slots 2..4 map to bag[0..2]
  const bagIdx = slotIndex - 2;
  if (bagIdx < 0 || bagIdx >= hero.bag.length) return false;
  const item = hero.bag[bagIdx];
  if (!item || item.count <= 0) return false;

  if (item.effect === 'heal') {
    if (hero.hp >= hero.maxHp) return false;
    hero.hp = Math.min(hero.maxHp, hero.hp + item.power);
    spawnDamageCallout(world.fx, hero.x, hero.y, `+${item.power} HP`, '#52b788', true);
    spawnShockwaveRing(world.fx, hero.x, hero.y, 1.5, '#52b788', 0.28);
    pushCombatLog(world, `Drank ${item.name} (+${item.power} HP).`);
  } else if (item.effect === 'nova') {
    spawnShockwaveRing(world.fx, hero.x, hero.y, 5.5, '#ffd166', 0.42);
    triggerScreenShake(world.fx, 7.5);
    for (let i = world.monsters.length - 1; i >= 0; i -= 1) {
      const m = world.monsters[i];
      if (m.hp <= 0) continue;
      const mx = Math.floor(m.x);
      const my = Math.floor(m.y);
      if (world.floor.visible[my * world.floor.width + mx]) {
        applyDamageToMonster(world, m, item.power, Math.atan2(m.y - hero.y, m.x - hero.x), 3.2, false);
      }
    }
    pushCombatLog(world, `Detonated ${item.name} across the chamber!`);
  } else if (item.effect === 'blink') {
    for (let step = 0; step < 8; step += 1) {
      slideEntityOnGrid(world.floor, hero, Math.cos(hero.aimAngle) * 0.45, Math.sin(hero.aimAngle) * 0.45, hero.hasRunekey);
    }
    hero.shield = Math.min(60, hero.shield + 28);
    spawnShockwaveRing(world.fx, hero.x, hero.y, 1.8, '#64dfdf', 0.3);
    pushCombatLog(world, 'Phase-blinked and gained +28 Arcane Shield!');
  }

  item.count -= 1;
  if (item.count <= 0) hero.bag.splice(bagIdx, 1);
  if (world.audio) world.audio.playLootChimeSfx();
  return true;
}

export function pickupNearbyLoot(world, autoPickupRadius = 0.85) {
  const hero = world.hero;
  let pickedAny = false;

  for (let i = world.groundLoot.length - 1; i >= 0; i -= 1) {
    const drop = world.groundLoot[i];
    if (Math.hypot(drop.x - hero.x, drop.y - hero.y) > autoPickupRadius) continue;

    const item = drop.item;
    if (item.kind === 'key') {
      hero.hasRunekey = true;
      // Unseal any Runic Gate tile on this floor immediately so vault opens visually
      for (let t = 0; t < world.floor.tiles.length; t += 1) {
        if (world.floor.tiles[t] === TILE_RUNIC_GATE) world.floor.tiles[t] = TILE_FLOOR;
      }
      spawnShockwaveRing(world.fx, hero.x, hero.y, 2.8, '#ffd166', 0.42);
      spawnDamageCallout(world.fx, hero.x, hero.y, 'RUNEKEY!', '#ffd166', true);
      pushCombatLog(world, 'Claimed the Astral Runekey! Runic Vault unsealed!');
      world.groundLoot.splice(i, 1);
      pickedAny = true;
    } else if (item.kind === 'relic') {
      if (!hero.relics.some((r) => r.id === item.id)) {
        hero.relics.push(item);
      } else {
        hero.gold += 30;
      }
      hero.stats = computeHeroStats(hero);
      hero.maxHp = hero.stats.maxHp;
      spawnDamageCallout(world.fx, hero.x, hero.y, `+${item.shortLabel}`, item.color, true);
      pushCombatLog(world, `Relic attuned: ${item.name} (${item.desc})`);
      world.groundLoot.splice(i, 1);
      pickedAny = true;
    } else if (item.kind === 'consumable') {
      const existing = hero.bag.find((b) => b.id === item.id);
      if (existing) {
        existing.count += item.count ?? 1;
        world.groundLoot.splice(i, 1);
        pickedAny = true;
      } else if (hero.bag.length < 3) {
        hero.bag.push({ ...item, count: item.count ?? 1 });
        world.groundLoot.splice(i, 1);
        pickedAny = true;
      }
      if (pickedAny) {
        spawnDamageCallout(world.fx, hero.x, hero.y, `+${item.name}`, item.color, false);
        pushCombatLog(world, `Picked up ${item.name}.`);
      }
    } else if (item.kind === 'weapon' && autoPickupRadius > 1.0) {
      // Manual [F] swaps weapons cleanly and drops previous weapon onto floor!
      const previous = hero.weapon;
      hero.weapon = item;
      hero.stats = computeHeroStats(hero);
      world.groundLoot.splice(i, 1);
      if (previous) {
        world.groundLoot.push({
          id: world.nextLootId++,
          x: hero.x + 0.35,
          y: hero.y + 0.2,
          item: previous,
          bobPhase: 0,
        });
      }
      spawnDamageCallout(world.fx, hero.x, hero.y, `Equipped ${item.name}`, item.color, true);
      pushCombatLog(world, `Equipped ${item.name} (${item.damage} DMG, ${item.desc})!`);
      pickedAny = true;
      break;
    } else if (item.kind === 'armor' && (autoPickupRadius > 1.0 || item.defense > (hero.armor?.defense ?? 0))) {
      hero.armor = item;
      hero.stats = computeHeroStats(hero);
      const diffHp = hero.stats.maxHp - hero.maxHp;
      hero.maxHp = hero.stats.maxHp;
      if (diffHp > 0) hero.hp += diffHp;
      world.groundLoot.splice(i, 1);
      spawnDamageCallout(world.fx, hero.x, hero.y, `+${item.name}`, item.color, true);
      pushCombatLog(world, `Donned ${item.name} (+${item.defense} DEF).`);
      pickedAny = true;
    }
  }

  if (pickedAny && world.audio) world.audio.playLootChimeSfx();
  return pickedAny;
}

export function interactWithTileOrStairs(world) {
  if (world.status !== 'playing') return false;
  const hero = world.hero;

  // 1. Check nearby unopened chests
  for (let i = 0; i < world.chests.length; i += 1) {
    const ch = world.chests[i];
    if (!ch.opened && Math.hypot(ch.x - hero.x, ch.y - hero.y) <= 1.55) {
      ch.opened = true;
      const reward = ch.isVaultCache
        ? rollFloorLoot(world.floorNumber + 1, world.rng, 'relic')
        : rollFloorLoot(world.floorNumber, world.rng, world.rng.chance(0.55) ? 'weapon' : 'relic');
      world.groundLoot.push({
        id: world.nextLootId++,
        x: ch.x,
        y: ch.y + 0.35,
        item: reward,
        bobPhase: 0,
      });
      hero.gold += 25;
      spawnHitSparks(world.fx, ch.x, ch.y, '#ffd166', 16, 1.3);
      pushCombatLog(world, `Opened Reliquary Chest: revealed ${reward.name} & +25g!`);
      if (world.audio) world.audio.playLootChimeSfx();
      return true;
    }
  }

  // 2. Manual weapon/loot pickup within 1.55 tiles
  if (pickupNearbyLoot(world, 1.55)) return true;

  // 3. Check Shrine blessing
  const tx = Math.floor(hero.x);
  const ty = Math.floor(hero.y);
  const standingTile = world.floor.tiles[ty * world.floor.width + tx];
  if (standingTile === TILE_SHRINE || (world.floor.shrinePos && Math.hypot(world.floor.shrinePos.x + 0.5 - hero.x, world.floor.shrinePos.y + 0.5 - hero.y) <= 1.5)) {
    const sx = world.floor.shrinePos ? world.floor.shrinePos.x : tx;
    const sy = world.floor.shrinePos ? world.floor.shrinePos.y : ty;
    if (world.floor.tiles[sy * world.floor.width + sx] === TILE_SHRINE) {
      world.floor.tiles[sy * world.floor.width + sx] = TILE_FLOOR;
      hero.hp = Math.min(hero.maxHp, hero.hp + 45);
      hero.shield = Math.min(60, hero.shield + 30);
      hero.weapon.damage += 4;
      spawnShockwaveRing(world.fx, hero.x, hero.y, 3.0, '#64dfdf', 0.42);
      spawnDamageCallout(world.fx, hero.x, hero.y, 'SHRINE BLESSING!', '#64dfdf', true);
      pushCombatLog(world, 'Sanctum Shrine blessed your weapon (+4 DMG, +45 HP, +30 Shield)!');
      if (world.audio) world.audio.playLootChimeSfx();
      return true;
    }
  }

  // 4. Descend stairs
  const stairsDist = Math.hypot(world.floor.stairsPos.x + 0.5 - hero.x, world.floor.stairsPos.y + 0.5 - hero.y);
  if (stairsDist <= 1.55) {
    const bossAlive = world.monsters.some((m) => m.isBoss && m.hp > 0);
    if (bossAlive) {
      pushCombatLog(world, 'The Sanctum Boss seals the stairs! Vanquish the Warden first!');
      return false;
    }
    if (world.audio) world.audio.playStairsDescendSfx();
    const nextFloor = world.floorNumber + 1;
    loadFloorIntoWorld(world, nextFloor);
    pushCombatLog(world, `Descended to Floor ${nextFloor}: ${world.floor.biome.name}!`);
    return true;
  }

  return false;
}

export function switchHeroArchetype(world, nextIndex = null) {
  const idx = nextIndex !== null ? nextIndex : (world.hero.archetypeIndex + 1) % HERO_ARCHETYPES.length;
  const fresh = createGameWorld({
    seed: `${world.seedText}-${idx}`,
    archetypeIndex: idx,
    audio: world.audio,
  });
  Object.assign(world, fresh);
}

export function stepWorldSimulation(world, dtInput, controls = {}) {
  const dt = Math.min(0.05, Math.max(0.001, dtInput));
  world.elapsed += dt;
  const hero = world.hero;
  const floor = world.floor;

  if (world.status === 'playing') {
    hero.attackCooldown = Math.max(0, hero.attackCooldown - dt);
    hero.dashCooldown = Math.max(0, hero.dashCooldown - dt);
    hero.skillCooldown = Math.max(0, hero.skillCooldown - dt);
    hero.invulnTimer = Math.max(0, hero.invulnTimer - dt);
    hero.essence = Math.min(hero.maxEssence, hero.essence + dt * 9.5);

    if (typeof controls.aimAngle === 'number') {
      hero.aimAngle = controls.aimAngle;
    }

    if (hero.dashTimer > 0) {
      hero.dashTimer -= dt;
      const dashSpeed = hero.stats.moveSpeed * 2.85;
      slideEntityOnGrid(floor, hero, hero.dashDirX * dashSpeed * dt, hero.dashDirY * dashSpeed * dt, hero.hasRunekey);
      if (Math.floor((hero.dashTimer * 40)) % 2 === 0) {
        spawnDashAfterimage(world.fx, hero.x, hero.y, hero.archetype.accentColor);
      }
    } else {
      let mx = controls.moveX ?? 0;
      let my = controls.moveY ?? 0;
      const mag = Math.hypot(mx, my);
      if (mag > 0.01) {
        mx /= mag;
        my /= mag;
        hero.walkCycle += dt * 11;
        slideEntityOnGrid(floor, hero, mx * hero.stats.moveSpeed * dt, my * hero.stats.moveSpeed * dt, hero.hasRunekey);
      }
    }

    if (controls.dashPressed) performPhaseDash(world, controls.moveX ?? 0, controls.moveY ?? 0);
    if (controls.attackPressed) performAimedAttack(world, hero.aimAngle);
    if (controls.skillPressed) castClassSkill(world, controls.cursorWorldX, controls.cursorWorldY);
    if (controls.interactPressed) interactWithTileOrStairs(world);

    // Auto-collect keys, potions, relics & upgrades when walking over them
    pickupNearbyLoot(world, 0.78);

    // Hazard tile check for both hero and monsters
    const htx = Math.floor(hero.x);
    const hty = Math.floor(hero.y);
    if (floor.tiles[hty * floor.width + htx] === TILE_HAZARD && hero.dashTimer <= 0) {
      hero.hazardTickTimer -= dt;
      if (hero.hazardTickTimer <= 0) {
        hero.hazardTickTimer = 0.65;
        applyDamageToHero(world, floor.biome.hazardDamage);
      }
    } else {
      hero.hazardTickTimer = Math.min(0.2, hero.hazardTickTimer);
    }

    // Update projectiles
    for (let i = world.projectiles.length - 1; i >= 0; i -= 1) {
      const proj = world.projectiles[i];
      proj.life -= dt;
      proj.x += proj.vx * dt;
      proj.y += proj.vy * dt;
      const ptx = Math.floor(proj.x);
      const pty = Math.floor(proj.y);
      if (
        proj.life <= 0 ||
        ptx < 0 ||
        pty < 0 ||
        ptx >= floor.width ||
        pty >= floor.height ||
        !isWalkableTile(floor.tiles[pty * floor.width + ptx], true)
      ) {
        spawnHitSparks(world.fx, proj.x, proj.y, proj.color, 5, 0.7);
        world.projectiles.splice(i, 1);
        continue;
      }

      if (proj.fromHero) {
        for (let mIdx = world.monsters.length - 1; mIdx >= 0; mIdx -= 1) {
          const m = world.monsters[mIdx];
          if (m.hp <= 0) continue;
          if (Math.hypot(m.x - proj.x, m.y - proj.y) <= m.radius + proj.radius) {
            applyDamageToMonster(world, m, proj.damage, Math.atan2(proj.vy, proj.vx), 1.8, true);
            proj.pierce -= 1;
            if (proj.pierce <= 0) {
              world.projectiles.splice(i, 1);
              break;
            }
          }
        }
      } else if (Math.hypot(hero.x - proj.x, hero.y - proj.y) <= hero.radius + proj.radius) {
        applyDamageToHero(world, proj.damage);
        world.projectiles.splice(i, 1);
      }
    }

    // Monster AI callbacks
    const aiCallbacks = {
      slideEntity: (ent, dx, dy) => slideEntityOnGrid(floor, ent, dx, dy, true),
      onMonsterKilled: (m) => handleMonsterDeath(world, m),
      onBossAlerted: (b) => {
        pushCombatLog(world, `BOSS AWAKENED: ${b.name}! Watch the floor telegraphs!`);
        if (world.audio) world.audio.playBossRoarSfx();
      },
      damageHeroInCone: (ox, oy, aim, range, arc, dmg) => {
        spawnSlashArc(world.fx, ox, oy, aim, range, arc, '#ff595e');
        const dist = Math.hypot(hero.x - ox, hero.y - oy);
        if (dist <= range + hero.radius) {
          const a = Math.atan2(hero.y - oy, hero.x - ox);
          if (Math.abs(normalizeAngleDiff(a, aim)) <= arc * 0.5 + 0.14) {
            applyDamageToHero(world, dmg);
          }
        }
      },
      damageHeroInRadius: (ox, oy, rad, dmg) => {
        spawnShockwaveRing(world.fx, ox, oy, rad, '#ff595e', 0.28);
        if (Math.hypot(hero.x - ox, hero.y - oy) <= rad + hero.radius) {
          applyDamageToHero(world, dmg);
        }
      },
      spawnEnemyProjectile: (ox, oy, angle, speed, dmg, color) => {
        world.projectiles.push({
          fromHero: false,
          x: ox + Math.cos(angle) * 0.4,
          y: oy + Math.sin(angle) * 0.4,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          damage: dmg,
          pierce: 1,
          life: 1.35,
          radius: 0.22,
          color,
        });
      },
    };

    for (let i = world.monsters.length - 1; i >= 0; i -= 1) {
      const m = world.monsters[i];
      if (m.hp <= 0) {
        world.monsters.splice(i, 1);
        continue;
      }
      // Monsters knocked onto biome hazards suffer hazard burn!
      const mtx = Math.floor(m.x);
      const mty = Math.floor(m.y);
      if (floor.tiles[mty * floor.width + mtx] === TILE_HAZARD && !m.isBoss) {
        m.hp -= floor.biome.hazardDamage * dt * 1.4;
        if (m.hp <= 0) {
          handleMonsterDeath(world, m);
          world.monsters.splice(i, 1);
          continue;
        }
      }
      updateEnemyTelegraphsAndAi(m, dt, floor, hero, aiCallbacks);
    }

    world.activeBoss = world.monsters.find((m) => m.isBoss && m.hp > 0) ?? null;
  }

  // Recompute FOV & dynamic colored torchlight
  const transientLights = [];
  for (let i = 0; i < world.groundLoot.length; i += 1) {
    const l = world.groundLoot[i];
    transientLights.push({ x: l.x, y: l.y, radius: 2.3, intensity: 0.35, r: 1.0, g: 0.82, b: 0.35 });
  }
  for (let i = 0; i < world.projectiles.length; i += 1) {
    const p = world.projectiles[i];
    transientLights.push({ x: p.x, y: p.y, radius: 2.6, intensity: 0.45, r: 0.9, g: 0.55, b: 1.0 });
  }
  computeRecursiveShadowcastingFov(floor, hero.x, hero.y, 11 + Math.floor(hero.stats.torchBonus));
  computeDynamicTorchMap(floor, hero.x, hero.y, world.elapsed, transientLights, hero.stats.torchBonus);
  updateFxSystem(world.fx, dt, floor, hero.x, hero.y);
}
