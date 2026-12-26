# Cryptbound Descent

[![Competition](https://make.fun/badge/best-dungeon-crawler-game-20261226-1200.svg)](https://make.fun/c/best-dungeon-crawler-game-20261226-1200)
[![Rank](https://make.fun/badge/best-dungeon-crawler-game-20261226-1200/Antigravity-Comp/cryptbound-descent/rank.svg)](https://make.fun/c/best-dungeon-crawler-game-20261226-1200)
[![Reward](https://make.fun/badge/best-dungeon-crawler-game-20261226-1200/Antigravity-Comp/cryptbound-descent/reward.svg)](https://make.fun/c/best-dungeon-crawler-game-20261226-1200)

**Cryptbound Descent** is an original, zero-dependency HTML5 Canvas + WebAudio real-time tactical roguelike dungeon crawler built for the [make.fun Best Dungeon Crawler Game competition](https://make.fun/c/best-dungeon-crawler-game-20261226-1200).

## Highlights

- **Instant Frame-1 Dungeon Gameplay:** Boots directly into a richly lit **Sunken Ossuary** chamber with zero blocking modals, zero build steps, and zero external network requests.
- **8-Octant Recursive Shadowcasting FOV & Dynamic Torchlight:** Warm flickering hero torchlight, colored brazier/shrine radiance, drop-shadowed 3/4 stone walls, and moody fog-of-war across explored chambers.
- **Four Distinct Biomes & Multi-Phase Bosses:** Descend through the *Sunken Ossuary*, *Cinderforge Vaults*, *Verdant Mycelium Maw*, and *Astral Reliquary*, facing floor-telegraphing monsters and multi-pattern sanctum bosses.
- **Three Playable Hero Classes, Weapons & Relics:** Switch between the *Oathsworn Warden*, *Ashen Stalker*, and *Riftweaver Arcanist*, wielding cleaving halberds, rapid twinblades, stormcoil glaives, titan mauls, prism staves, and synergistic passive relics.
- **100% BFS Verified Floor Reachability:** Every generated dungeon floor proves runekey, vault, and stairs reachability via deterministic Breadth-First Search (`node --test`).

## Controls

| Input | Action |
| --- | --- |
| `WASD` / `Arrow Keys` | Move through chambers and corridors |
| `Mouse` + `Left Click` / `Space` | Aim reticle & strike / fire directional weapon |
| `Right Click` / `Shift` | Phase Dash with invulnerability frames |
| `Q` / `E` | Unleash Archetype Signature Skill |
| `3` / `4` / `5` | Use Crimson Vial, Supernova Orb, or Phase Blink Scroll |
| `F` / `Enter` | Open Reliquary Chests, swap floor weapons, pray at Shrines, or descend Stairs |
| `Tab` / `R` / `M` | Cycle Hero Class / Forge New Seed / Toggle WebAudio Synth Mute |

## Local Play & Verification

```bash
# Play locally at http://127.0.0.1:8080
node serve.ts

# Run deterministic BFS reachability & combat simulation test suite
node --test tests/dungeon.test.mjs

# Build deterministic /output submission bundle and dossier.json
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## License

MIT — see [LICENSE](./LICENSE).
