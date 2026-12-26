// Deterministic Mulberry32 pseudo-random generator for reproducible dungeon seeds and combat rolls.

export function hashSeedString(seedInput) {
  const text = String(seedInput ?? 'cryptbound-2026');
  let h = 2166136261 >>> 0;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h || 0x9e3779b9;
}

export function createSeededRng(seedValue) {
  let state = (typeof seedValue === 'number' ? seedValue : hashSeedString(seedValue)) >>> 0;
  if (state === 0) state = 0x6d2b79f5;

  function nextFloat() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  function nextInt(minInclusive, maxInclusive) {
    if (maxInclusive <= minInclusive) return minInclusive;
    return minInclusive + Math.floor(nextFloat() * (maxInclusive - minInclusive + 1));
  }

  function chance(probability) {
    return nextFloat() < probability;
  }

  function pick(items) {
    if (!items || items.length === 0) return null;
    return items[Math.floor(nextFloat() * items.length)];
  }

  function pickWeighted(entries) {
    let total = 0;
    for (let i = 0; i < entries.length; i += 1) {
      total += Math.max(0, entries[i].weight ?? 1);
    }
    if (total <= 0) return entries[0]?.value ?? entries[0] ?? null;
    let roll = nextFloat() * total;
    for (let i = 0; i < entries.length; i += 1) {
      roll -= Math.max(0, entries[i].weight ?? 1);
      if (roll <= 0) return entries[i].value ?? entries[i];
    }
    const last = entries[entries.length - 1];
    return last?.value ?? last ?? null;
  }

  function shuffleDeterministic(array) {
    const copy = array.slice();
    for (let i = copy.length - 1; i > 0; i -= 1) {
      const j = Math.floor(nextFloat() * (i + 1));
      const tmp = copy[i];
      copy[i] = copy[j];
      copy[j] = tmp;
    }
    return copy;
  }

  return {
    nextFloat,
    nextInt,
    chance,
    pick,
    pickWeighted,
    shuffleDeterministic,
    getState: () => state,
  };
}
