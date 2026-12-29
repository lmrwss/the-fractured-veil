# The Fractured Veil

A third-person dark-urban-fantasy 3D action RPG that runs in the browser, built with **Three.js**. Starting with a missing delivery rider in a rain-soaked city ward, Renji Sato's story spans **five districts**, **37 connected quest parts**, **five multi-phase bosses**, and **two endings**—with post-game free roam, boss rematches, and a built-in **Training Mode**.

**Play live:** https://the-fractured-veil.vercel.app — desktop browser with keyboard and mouse; saves automatically in the browser.

![The fight with Kagero in Kurosawa Ward](docs/screenshot.jpg)

## Screenshots

| Shirono Sanctum — Arc 2 (Soryu & Ranged Staff) | The Ash Dunes — Arc 3 (Vespera & Starfall Volley) |
| :---: | :---: |
| ![Shirono Sanctum boss fight against Soryu with the ranged Ashen Spirit Staff](docs/shirono-sanctum.jpg) | ![The Ash Dunes boss fight against Vespera with Starfall Volley](docs/ash-dunes.jpg) |

| Kurogane Spire — Arc 4 (Raizen & Volt Palm) | The Fractured Dream — Arc 5 (The Nameless Architect) |
| :---: | :---: |
| ![Kurogane Spire boss fight against Raizen with Iron Wraps and Volt Palm](docs/kurogane-spire.jpg) | ![The Fractured Dream final boss fight against The Nameless Architect with The Last Page](docs/fractured-dream.jpg) |

| Training Mode — 23-Skill Sandbox | Cut-Paper Gear & Skill Card Socketing |
| :---: | :---: |
| ![Training Mode testing Blackened Oath with the F9 skill panel](docs/training-mode.jpg) | ![Gear menu showing Kurosawa Katana, four card sockets, accessories, and the skill card binder](docs/gear-panel.jpg) |

## Story & Five Districts

| Arc | District | Level Band | Boss |
| --- | --- | --- | --- |
| 1 — Awakening | **Kurosawa Ward** | Lv 1–10 | **Kagero**, The Pale Arbiter |
| 2 — The Hidden Order | **Shirono Sanctum** | Lv 11–22 | **Soryu**, The Iron Banner |
| 3 — The Graveyard of Cards | **The Ash Dunes** | Lv 23–35 | **Vespera**, The Hollow Crown |
| 4 — The Storm Battery | **Kurogane Spire** | Lv 36–48 | **Raizen**, The Severed King |
| 5 — The Monochrome Core | **The Fractured Dream** | Lv 49–60 | **The Nameless Architect**, Author of the Veil |

Every encounter belongs to the story or a district bounty and is fought solo. Choices at the climax lead to either the **Shatter the Veil** or **Take up the pen** ending, followed by credits, free roam, and boss rematches from the Journal.

## Combat & Systems

- **Three Weapons** *(chosen on New Game)*:
  - **Kurosawa Katana** — wide three-hit melee slashes with balanced reach.
  - **Ashen Spirit Staff** — ranged homing spirit bolts and a piercing crescent wave to control distance.
  - **Iron Wraps** — rapid close-quarters gauntlets with heavy poise break.
- **23 Upgradeable Skill Cards & Resonance Chains** — Socket up to four skill cards across eight rarities (*Common* through *Secret*). Linking **Opener → Breaker → Finisher** within the chain window triggers a **Resonance Chain** damage boost and impact frame. Duplicate cards can be ground into **Spirit Ink** at Kuroda's Moss Shrine to craft or deepen cards up to Level 5.
- **Awakening Modes, Skill Tree & Accessories** — Unlock high-rarity transformations (*Nine-Fold Wrath*, *Overclock: Pulse*, *Null Residue*, *Pale Eclipse*), invest skill points across three branches (*Vanguard*, *Resonance*, *Awakening*), and equip four accessory slots including Boss Relics.
- **Stylized Rendering & Layered Audio** — Cel-shaded anime erosion VFX, world-space slash/impact pools, adaptive quality scaling, and layered Web Audio SFX with synthesized fallbacks.
- **Three Difficulties & Training Mode** — Switch between *Easy*, *Normal*, and *Hard* anytime in the `Esc` menu, or launch **Training Mode** from the title screen (`F9` panel) to test all 23 skills, switch weapons, toggle cooldowns and enemy AI, and spawn any enemy or boss without touching your story save.

## Controls

| Key | Action |
| --- | --- |
| `W` `A` `S` `D` | Move |
| `Left Click` | Basic three-hit combo |
| `1` – `4` | Cast socketed skill cards |
| `Shift` / `Ctrl` | Dodge (perfect dodge slows time) / Sprint |
| `Space` | Jump |
| `Tab` | Lock on to target |
| `E` / `H` | Interact / Use healing charm |
| `I` / `K` / `J` / `M` / `Esc` | Gear / Skill tree / Journal / Map / Settings |
| `N` | Toggle sound on or off |
| `F9` | Debug & Training Mode skill drawer |

## Play Locally

```bash
npx --yes serve -l 5173 --no-clipboard .
```

Open http://localhost:5173. Opening `index.html` directly from disk will not load models because of browser CORS rules.

- `/viewer.html` — standalone viewer for every character, move, weapon, and district.
- `/ui_preview.html` — standalone cut-paper interface preview with sample data.

## Development & Build

Edit files in `src/` or `data/assets.json`, then rebuild `index.html` and `viewer.html` with:

```bash
node tools/build.mjs
```

Do not edit `index.html` or `viewer.html` by hand.

- [HANDOFF.md](HANDOFF.md) — code map, architecture notes, combat measurements, and publishing checklist
- [assets/README.md](assets/README.md) — how to drop in custom `.glb` / `.vrm` models and environments
- `art/` — Blender source files and build scripts for the districts and katana

## Credits

The characters use recoloured VRoid Studio sample models as interim art; sources and licences are listed in [assets/models/CREDITS.md](assets/models/CREDITS.md). Built with [Three.js](https://threejs.org) and [three-vrm](https://github.com/pixiv/three-vrm).
