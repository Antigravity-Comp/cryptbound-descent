// High-contrast dungeon crawler HUD: vital bars, explored floor minimap, 6-slot inventory/gear bar, boss gauge, and reticle.

import { TILE_RUNIC_GATE, TILE_STAIRS, TILE_WALL } from './dungeon-gen.js';
import { renderItemWorldSprite } from './sprites-art.js';

function drawPanelBox(ctx, x, y, w, h, borderColor = '#334155', bgAlpha = 0.88) {
  ctx.fillStyle = `rgba(9, 13, 24, ${bgAlpha})`;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 1.8;
  ctx.strokeRect(x, y, w, h);
}

function fitText(ctx, text, maxWidth) {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let cut = text;
  while (cut.length > 3 && ctx.measureText(`${cut}…`).width > maxWidth) {
    cut = cut.slice(0, -1);
  }
  return `${cut}…`;
}

export function renderHealthAndEssenceOrbs(ctx, world) {
  const { hero } = world;
  const x = 16;
  const y = 14;
  const w = 348;
  const h = 118;

  drawPanelBox(ctx, x, y, w, h, hero.archetype.accentColor, 0.9);

  ctx.fillStyle = hero.archetype.accentColor;
  ctx.font = 'bold 11.5px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`LV.${hero.level} ${hero.archetype.name.toUpperCase()}`, x + 12, y + 20);

  ctx.fillStyle = '#fde68a';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(`${hero.gold}g • ${hero.kills} Slain`, x + w - 12, y + 20);

  const barX = x + 12;
  const barW = w - 24;
  const hpPct = Math.max(0, Math.min(1, hero.hp / hero.maxHp));
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(barX, y + 28, barW, 20);
  const hpGrad = ctx.createLinearGradient(barX, 0, barX + barW, 0);
  hpGrad.addColorStop(0, '#dc2626');
  hpGrad.addColorStop(1, '#fb7185');
  ctx.fillStyle = hpGrad;
  ctx.fillRect(barX, y + 28, barW * hpPct, 20);
  if (hero.shield > 0) {
    const shPct = Math.min(1, hero.shield / hero.maxHp);
    ctx.fillStyle = 'rgba(100, 223, 223, 0.78)';
    ctx.fillRect(barX, y + 28, barW * shPct, 5);
  }
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 1;
  ctx.strokeRect(barX, y + 28, barW, 20);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11.5px system-ui, sans-serif';
  ctx.textAlign = 'center';
  const shieldSuffix = hero.shield > 0 ? ` (+${Math.round(hero.shield)} SHD)` : '';
  ctx.fillText(`HP ${Math.ceil(hero.hp)} / ${hero.maxHp}${shieldSuffix}`, barX + barW / 2, y + 42);

  // Arcane Essence Bar
  const essPct = Math.max(0, Math.min(1, hero.essence / hero.maxEssence));
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(barX, y + 53, barW, 14);
  ctx.fillStyle = '#0284c7';
  ctx.fillRect(barX, y + 53, barW * essPct, 14);
  ctx.fillStyle = '#e0f2fe';
  ctx.font = 'bold 10px system-ui, sans-serif';
  ctx.fillText(`ESSENCE ${Math.floor(hero.essence)} / ${hero.maxEssence}`, barX + barW / 2, y + 64);

  // Separate dedicated rows for Key Status and Relics so they never collide!
  ctx.textAlign = 'left';
  ctx.font = 'bold 10.5px system-ui, sans-serif';
  ctx.fillStyle = hero.hasRunekey ? '#ffd166' : '#94a3b8';
  ctx.fillText(hero.hasRunekey ? 'KEY: ASTRAL RUNEKEY ACQUIRED' : 'KEY: GUARDED IN VAULT CHAMBER', barX, y + 84);

  ctx.fillStyle = '#cbd5e1';
  ctx.fillText('RELICS:', barX, y + 104);
  let rx = barX + 52;
  for (let i = 0; i < Math.min(3, hero.relics.length); i += 1) {
    const rel = hero.relics[i];
    ctx.fillStyle = rel.color;
    const tag = `[${rel.shortLabel}]`;
    ctx.fillText(tag, rx, y + 104);
    rx += ctx.measureText(tag).width + 8;
  }
}

export function renderFloorAndBossBanner(ctx, world, viewW) {
  const { floor, activeBoss } = world;
  const title = `CRYPTBOUND DESCENT  •  FLOOR ${world.floorNumber}: ${floor.biome.name.toUpperCase()}`;
  ctx.font = 'bold 13px system-ui, sans-serif';
  const w = Math.max(410, Math.ceil(ctx.measureText(title).width) + 32);
  const x = Math.round((viewW - w) / 2);
  const y = 14;

  drawPanelBox(ctx, x, y, w, 38, floor.biome.palette.bannerAccent, 0.88);
  ctx.fillStyle = floor.biome.palette.bannerAccent;
  ctx.textAlign = 'center';
  ctx.fillText(title, x + w / 2, y + 24);

  if (activeBoss && (activeBoss.alerted || Math.hypot(activeBoss.x - world.hero.x, activeBoss.y - world.hero.y) < 10)) {
    const bw = 440;
    const bx = Math.round((viewW - bw) / 2);
    const by = 58;
    drawPanelBox(ctx, bx, by, bw, 38, '#ff4d6d', 0.92);
    const pct = Math.max(0, Math.min(1, activeBoss.hp / activeBoss.maxHp));
    ctx.fillStyle = '#4c0519';
    ctx.fillRect(bx + 10, by + 20, bw - 20, 11);
    ctx.fillStyle = '#fb7185';
    ctx.fillRect(bx + 10, by + 20, (bw - 20) * pct, 11);

    ctx.fillStyle = '#ffe4e6';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.fillText(
      `SANCTUM BOSS: ${activeBoss.name.toUpperCase()} (${Math.max(0, Math.ceil(activeBoss.hp))} / ${activeBoss.maxHp})`,
      bx + bw / 2,
      by + 14
    );
  }
}

export function renderExploredMinimap(ctx, world, viewW) {
  const { floor, hero, monsters, groundLoot, chests } = world;
  const scale = 4;
  const mapW = floor.width * scale;
  const mapH = floor.height * scale;
  const pad = 10;
  const panelW = mapW + pad * 2;
  const panelH = mapH + 28;
  const x = viewW - panelW - 16;
  const y = 14;

  drawPanelBox(ctx, x, y, panelW, panelH, floor.biome.palette.bannerAccent, 0.9);

  ctx.fillStyle = '#cbd5e1';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`EXPLORED MAP  •  F${world.floorNumber}`, x + pad, y + 16);

  const ox = x + pad;
  const oy = y + 22;

  for (let ty = 0; ty < floor.height; ty += 1) {
    for (let tx = 0; tx < floor.width; tx += 1) {
      const idx = ty * floor.width + tx;
      if (!floor.explored[idx]) continue;
      const tile = floor.tiles[idx];
      if (tile === TILE_WALL) {
        ctx.fillStyle = '#334155';
      } else if (tile === TILE_STAIRS) {
        ctx.fillStyle = '#34d399';
      } else if (tile === TILE_RUNIC_GATE) {
        ctx.fillStyle = '#fbbf24';
      } else {
        ctx.fillStyle = floor.visible[idx] ? '#64748b' : '#1e293b';
      }
      ctx.fillRect(ox + tx * scale, oy + ty * scale, scale, scale);
    }
  }

  ctx.fillStyle = '#ffd166';
  for (let i = 0; i < groundLoot.length; i += 1) {
    const l = groundLoot[i];
    if (floor.explored[Math.floor(l.y) * floor.width + Math.floor(l.x)]) {
      ctx.fillRect(ox + l.x * scale - 1.5, oy + l.y * scale - 1.5, 3, 3);
    }
  }
  for (let i = 0; i < chests.length; i += 1) {
    const c = chests[i];
    if (!c.opened && floor.explored[Math.floor(c.y) * floor.width + Math.floor(c.x)]) {
      ctx.fillRect(ox + c.x * scale - 1.5, oy + c.y * scale - 1.5, 3, 3);
    }
  }

  for (let i = 0; i < monsters.length; i += 1) {
    const m = monsters[i];
    if (floor.explored[Math.floor(m.y) * floor.width + Math.floor(m.x)]) {
      ctx.fillStyle = m.isBoss ? '#f43f5e' : '#fb7185';
      const sz = m.isBoss ? 5.5 : 3.8;
      ctx.fillRect(ox + m.x * scale - sz / 2, oy + m.y * scale - sz / 2, sz, sz);
    }
  }

  if (floor.explored[floor.stairsPos.y * floor.width + floor.stairsPos.x]) {
    ctx.fillStyle = '#10b981';
    ctx.fillRect(ox + floor.stairsPos.x * scale - 1, oy + floor.stairsPos.y * scale - 1, 5, 5);
  }

  ctx.fillStyle = '#38bdf8';
  ctx.beginPath();
  ctx.arc(ox + hero.x * scale, oy + hero.y * scale, 4, 0, Math.PI * 2);
  ctx.fill();
}

export function renderInventoryAndRelicBar(ctx, world, viewW, viewH) {
  const { hero, combatLog } = world;
  const slotCount = 6;
  const slotW = 148;
  const slotH = 58;
  const gap = 8;
  const totalW = slotCount * slotW + (slotCount - 1) * gap + 20;
  const barX = Math.round((viewW - totalW) / 2);
  const barY = viewH - slotH - 18;

  drawPanelBox(ctx, barX, barY - 40, totalW, 34, '#334155', 0.84);
  ctx.textAlign = 'left';
  ctx.font = '11.5px system-ui, sans-serif';
  ctx.fillStyle = '#f8fafc';
  ctx.fillText(fitText(ctx, `• ${combatLog[0] ?? ''}`, totalW - 24), barX + 12, barY - 24);
  if (combatLog[1]) {
    ctx.fillStyle = '#94a3b8';
    ctx.fillText(fitText(ctx, `• ${combatLog[1]}`, totalW - 24), barX + 12, barY - 9);
  }

  drawPanelBox(ctx, barX, barY, totalW, slotH + 10, '#475569', 0.92);

  const slots = [
    {
      key: '[LMB] WEAPON',
      title: hero.weapon.name,
      sub: `${hero.weapon.damage} DMG • ${hero.weapon.style}`,
      item: hero.weapon,
      accent: hero.weapon.color,
      cooldownPct: hero.attackCooldown / Math.max(0.1, hero.weapon.cooldown),
    },
    {
      key: 'EQUIPPED ARMOR',
      title: hero.armor ? hero.armor.name : 'Cloth Tunic',
      sub: `+${hero.stats.defense} DEF • +${hero.armor?.maxHpBonus ?? 0} HP`,
      item: { kind: 'armor', color: hero.armor?.color ?? '#94a3b8' },
      accent: hero.armor?.color ?? '#94a3b8',
      cooldownPct: 0,
    },
    {
      key: '[Q] CLASS SKILL',
      title: hero.archetype.skillName,
      sub: hero.skillCooldown > 0 ? `CD ${hero.skillCooldown.toFixed(1)}s` : '35 Essence',
      item: { kind: 'relic', color: hero.archetype.accentColor },
      accent: hero.archetype.accentColor,
      cooldownPct: hero.skillCooldown / 3.2,
    },
  ];

  for (let b = 0; b < 3; b += 1) {
    const bagItem = hero.bag[b];
    slots.push({
      key: `[${b + 3}] CONSUMABLE`,
      title: bagItem ? `${bagItem.name} x${bagItem.count}` : 'Empty Slot',
      sub: bagItem ? bagItem.desc : 'Walk over loot',
      item: bagItem ?? null,
      accent: bagItem ? bagItem.color : '#334155',
      cooldownPct: 0,
    });
  }

  for (let i = 0; i < slots.length; i += 1) {
    const s = slots[i];
    const sx = barX + 10 + i * (slotW + gap);
    const sy = barY + 5;

    ctx.fillStyle = '#0f172a';
    ctx.fillRect(sx, sy, slotW, slotH);
    ctx.strokeStyle = s.accent;
    ctx.lineWidth = i === 0 ? 2 : 1.3;
    ctx.strokeRect(sx, sy, slotW, slotH);

    if (s.cooldownPct > 0.01) {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
      ctx.fillRect(sx, sy + slotH * (1 - Math.min(1, s.cooldownPct)), slotW, slotH * Math.min(1, s.cooldownPct));
    }

    ctx.fillStyle = s.accent;
    ctx.font = 'bold 9.5px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(s.key, sx + 7, sy + 13);

    if (s.item) {
      renderItemWorldSprite(ctx, s.item, sx + 16, sy + 35);
    }

    ctx.fillStyle = '#f1f5f9';
    ctx.font = 'bold 10.5px system-ui, sans-serif';
    ctx.fillText(fitText(ctx, s.title, slotW - 36), sx + 30, sy + 31);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '9.5px system-ui, sans-serif';
    ctx.fillText(fitText(ctx, s.sub, slotW - 36), sx + 30, sy + 46);
  }
}

export function renderAimReticleAndTooltips(ctx, world, cursorScreenX, cursorScreenY, viewW, viewH) {
  if (typeof cursorScreenX === 'number' && typeof cursorScreenY === 'number') {
    ctx.save();
    ctx.strokeStyle = world.hero.archetype.accentColor;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(cursorScreenX, cursorScreenY, 10, 0, Math.PI * 2);
    ctx.moveTo(cursorScreenX - 15, cursorScreenY);
    ctx.lineTo(cursorScreenX - 6, cursorScreenY);
    ctx.moveTo(cursorScreenX + 6, cursorScreenY);
    ctx.lineTo(cursorScreenX + 15, cursorScreenY);
    ctx.moveTo(cursorScreenX, cursorScreenY - 15);
    ctx.lineTo(cursorScreenX, cursorScreenY - 6);
    ctx.moveTo(cursorScreenX, cursorScreenY + 6);
    ctx.lineTo(cursorScreenX, cursorScreenY + 15);
    ctx.stroke();
    ctx.restore();
  }

  if (world.status === 'gameover') {
    drawPanelBox(ctx, viewW / 2 - 210, viewH / 2 - 65, 420, 130, '#ff4d6d', 0.94);
    ctx.fillStyle = '#ff4d6d';
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('FALLEN IN THE CRYPT', viewW / 2, viewH / 2 - 20);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '14px system-ui, sans-serif';
    ctx.fillText(
      `Reached Floor ${world.floorNumber} • ${world.hero.kills} Monsters Slain • ${world.hero.gold} Gold`,
      viewW / 2,
      viewH / 2 + 12
    );
    ctx.fillStyle = '#ffd166';
    ctx.fillText('Press [R] to Rise Again or [Tab] to Switch Hero Class', viewW / 2, viewH / 2 + 40);
  }
}

export function renderDungeonHud(ctx, world, viewW, viewH, cursorScreenX, cursorScreenY) {
  renderHealthAndEssenceOrbs(ctx, world);
  renderFloorAndBossBanner(ctx, world, viewW);
  renderExploredMinimap(ctx, world, viewW);
  renderInventoryAndRelicBar(ctx, world, viewW, viewH);
  renderAimReticleAndTooltips(ctx, world, cursorScreenX, cursorScreenY, viewW, viewH);
}
