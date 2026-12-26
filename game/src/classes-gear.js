// Hero archetypes, weapons that transform combat geometry, passive relics, armor, and floor loot tables.

export const HERO_ARCHETYPES = [
  {
    id: 'warden',
    name: 'Oathsworn Warden',
    role: 'Vanguard Halberdier',
    maxHp: 145,
    maxEssence: 100,
    moveSpeed: 5.3,
    baseDefense: 4,
    critChance: 0.14,
    accentColor: '#5ad2ff',
    cloakColor: '#1f5e8a',
    armorTint: '#d8e6f5',
    skillName: 'Sunbreaker Shockwave',
    skillDesc: 'Unleash a 360-degree gilded shockwave that damages, stuns, and knocks back nearby foes.',
    startingWeaponId: 'sunsteel-halberd',
    startingRelicId: 'cinderheart-lantern',
  },
  {
    id: 'stalker',
    name: 'Ashen Stalker',
    role: 'Phantom Duelist',
    maxHp: 115,
    maxEssence: 110,
    moveSpeed: 6.2,
    baseDefense: 2,
    critChance: 0.28,
    accentColor: '#ff9c47',
    cloakColor: '#6e2b26',
    armorTint: '#e8d5c8',
    skillName: 'Fan of Cinderblades',
    skillDesc: 'Hurl five piercing ember daggers in a wide arc that ignite monsters on contact.',
    startingWeaponId: 'whisper-twinblades',
    startingRelicId: 'chronoshift-spurs',
  },
  {
    id: 'arcanist',
    name: 'Riftweaver Arcanist',
    role: 'Astral Battlemage',
    maxHp: 105,
    maxEssence: 135,
    moveSpeed: 5.6,
    baseDefense: 2,
    critChance: 0.2,
    accentColor: '#c985ff',
    cloakColor: '#482475',
    armorTint: '#e4d6ff',
    skillName: 'Astral Supernova',
    skillDesc: 'Detonate a starlight singularity at cursor aim, pulling and blasting clustered foes.',
    startingWeaponId: 'aether-prism-staff',
    startingRelicId: 'stormlash-dynamo',
  },
];

export const WEAPON_TEMPLATES = [
  {
    id: 'sunsteel-halberd',
    name: 'Sunsteel Halberd',
    style: 'cleave',
    damage: 24,
    cooldown: 0.36,
    reach: 2.35,
    arcRadians: 1.95,
    knockback: 3.4,
    color: '#ffd166',
    rarity: 'rare',
    desc: 'Wide sweeping polearm cleave',
  },
  {
    id: 'whisper-twinblades',
    name: 'Whisper Twinblades',
    style: 'flurry',
    damage: 17,
    cooldown: 0.22,
    reach: 1.85,
    arcRadians: 1.35,
    knockback: 1.8,
    critBonus: 0.14,
    color: '#ff8c5a',
    rarity: 'rare',
    desc: 'Rapid high-crit dual slashes',
  },
  {
    id: 'aether-prism-staff',
    name: 'Aether Prism Staff',
    style: 'bolt',
    damage: 22,
    cooldown: 0.3,
    reach: 7.8,
    arcRadians: 0.5,
    projectileSpeed: 13.5,
    pierce: 1,
    knockback: 2.1,
    color: '#c985ff',
    rarity: 'epic',
    desc: 'Fires piercing astral lances',
  },
  {
    id: 'stormcoil-glaive',
    name: 'Stormcoil Glaive',
    style: 'chain-cleave',
    damage: 29,
    cooldown: 0.34,
    reach: 2.5,
    arcRadians: 1.75,
    knockback: 3.0,
    chainCount: 2,
    color: '#5ce1ff',
    rarity: 'epic',
    desc: 'Arcs lightning between foes',
  },
  {
    id: 'obsidian-warhammer',
    name: 'Obsidian Titan Maul',
    style: 'slam',
    damage: 38,
    cooldown: 0.48,
    reach: 2.25,
    arcRadians: 2.2,
    knockback: 5.2,
    stunDuration: 0.45,
    color: '#ff6b4a',
    rarity: 'legendary',
    desc: 'Crushing shockwave & stun',
  },
];

export const ARMOR_TEMPLATES = [
  { id: 'warden-plate', name: 'Runeforged Brigandine', defense: 4, maxHpBonus: 15, rarity: 'common', color: '#7ea3cc' },
  { id: 'cinder-mail', name: 'Cinderweave Hauberk', defense: 7, maxHpBonus: 28, rarity: 'rare', color: '#ff8b54' },
  { id: 'astral-aegis', name: 'Astral Aegis Mantle', defense: 10, maxHpBonus: 45, rarity: 'epic', color: '#c58aff' },
];

export const RELIC_CATALOG = [
  {
    id: 'cinderheart-lantern',
    name: 'Cinderheart Lantern',
    shortLabel: 'Lantern',
    color: '#ffb347',
    torchBonus: 2.4,
    burnDamage: 6,
    desc: '+2.4 Torch Radius & attacks ignite foes',
  },
  {
    id: 'sanguine-fang',
    name: 'Sanguine Fang Sigil',
    shortLabel: 'VampSigil',
    color: '#ff4d6d',
    leechOnKill: 9,
    critBonus: 0.08,
    desc: 'Restore 9 HP per kill & +8% Crit',
  },
  {
    id: 'stormlash-dynamo',
    name: 'Stormlash Dynamo',
    shortLabel: 'Dynamo',
    color: '#4deeea',
    chainDamage: 12,
    desc: 'Hits spark 12-dmg chain lightning',
  },
  {
    id: 'chronoshift-spurs',
    name: 'Chronoshift Spurs',
    shortLabel: 'Spurs',
    color: '#72efdd',
    speedBonus: 0.85,
    dashNovaDamage: 18,
    desc: '+15% Move Speed & Dash blasts foes',
  },
  {
    id: 'aegis-mirror',
    name: 'Aegis Mirror Shard',
    shortLabel: 'Aegis',
    color: '#ffd166',
    defenseBonus: 3,
    thornsDamage: 14,
    desc: '+3 Defense & reflects 14 dmg on hit',
  },
];

export const CONSUMABLE_CATALOG = [
  {
    id: 'crimson-vial',
    name: 'Crimson Vial',
    kind: 'consumable',
    effect: 'heal',
    power: 52,
    color: '#ff4d6d',
    rarity: 'common',
    desc: 'Restores 52 HP instantly',
  },
  {
    id: 'supernova-orb',
    name: 'Supernova Orb',
    kind: 'consumable',
    effect: 'nova',
    power: 46,
    color: '#ffd166',
    rarity: 'rare',
    desc: 'Blasts all visible monsters for 46 dmg',
  },
  {
    id: 'blink-scroll',
    name: 'Phase Blink Scroll',
    kind: 'consumable',
    effect: 'blink',
    power: 5,
    color: '#64dfdf',
    rarity: 'rare',
    desc: 'Teleports toward cursor & grants shield',
  },
];

export function cloneWeaponWithTier(template, tierBonus = 0) {
  const plus = Math.max(0, Math.floor(tierBonus));
  return {
    ...template,
    kind: 'weapon',
    plus,
    name: plus > 0 ? `${template.name} +${plus}` : template.name,
    damage: Math.round(template.damage * (1 + plus * 0.2)),
  };
}

export function cloneArmorWithTier(template, tierBonus = 0) {
  const plus = Math.max(0, Math.floor(tierBonus));
  return {
    ...template,
    kind: 'armor',
    plus,
    name: plus > 0 ? `${template.name} +${plus}` : template.name,
    defense: template.defense + plus * 2,
    maxHpBonus: template.maxHpBonus + plus * 10,
  };
}

export function rollFloorLoot(floorNumber, rng, forceCategory = null) {
  const category =
    forceCategory ??
    rng.pickWeighted([
      { value: 'weapon', weight: 30 },
      { value: 'consumable', weight: 32 },
      { value: 'relic', weight: 20 },
      { value: 'armor', weight: 18 },
    ]);

  const tierBonus = floorNumber >= 4 ? 2 : floorNumber >= 2 && rng.chance(0.65) ? 1 : 0;

  if (category === 'weapon') {
    const pool = floorNumber === 1 ? WEAPON_TEMPLATES.slice(0, 4) : WEAPON_TEMPLATES;
    return cloneWeaponWithTier(rng.pick(pool), tierBonus);
  }
  if (category === 'armor') {
    const maxIdx = Math.min(ARMOR_TEMPLATES.length - 1, floorNumber - 1 + (rng.chance(0.35) ? 1 : 0));
    return cloneArmorWithTier(ARMOR_TEMPLATES[maxIdx], Math.max(0, tierBonus - 1));
  }
  if (category === 'relic') {
    const relic = rng.pick(RELIC_CATALOG);
    return { ...relic, kind: 'relic', rarity: 'epic' };
  }
  const cons = rng.pick(CONSUMABLE_CATALOG);
  return { ...cons, count: 1 };
}

export function computeHeroStats(hero) {
  let maxHp = hero.archetype.maxHp + (hero.level - 1) * 14;
  let defense = hero.archetype.baseDefense;
  let moveSpeed = hero.archetype.moveSpeed;
  let critChance = hero.archetype.critChance + (hero.weapon?.critBonus ?? 0);
  let torchBonus = 0;
  let burnDamage = 0;
  let leechOnKill = 0;
  let chainDamage = 0;
  let dashNovaDamage = 0;
  let thornsDamage = 0;

  if (hero.armor) {
    defense += hero.armor.defense;
    maxHp += hero.armor.maxHpBonus;
  }
  for (let i = 0; i < hero.relics.length; i += 1) {
    const rel = hero.relics[i];
    torchBonus += rel.torchBonus ?? 0;
    burnDamage += rel.burnDamage ?? 0;
    leechOnKill += rel.leechOnKill ?? 0;
    critChance += rel.critBonus ?? 0;
    chainDamage += rel.chainDamage ?? 0;
    moveSpeed += rel.speedBonus ?? 0;
    dashNovaDamage += rel.dashNovaDamage ?? 0;
    defense += rel.defenseBonus ?? 0;
    thornsDamage += rel.thornsDamage ?? 0;
  }

  return {
    maxHp,
    defense,
    moveSpeed,
    critChance: Math.min(0.75, critChance),
    torchBonus,
    burnDamage,
    leechOnKill,
    chainDamage,
    dashNovaDamage,
    thornsDamage,
  };
}
