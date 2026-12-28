# The Fractured Veil: handoff (2026-12-28)

The game is complete: five districts, one connected story of 37 quest parts, two endings with credits, then free roam and boss rematches. There are no waves; every fight belongs to a person, an enemy or a friend in the story.

Start it with `npx --yes serve -l 5173 --no-clipboard .` in this folder, then open http://localhost:5173.

## Story

| Arc | District | Parts | Boss | Level at the boss |
| --- | --- | --- | --- | --- |
| 1 | Kurosawa Ward | 10 | Kagero | about 7 |
| 2 | Shirono Sanctum | 6 | Soryu | about 17 |
| 3 | Ash Dunes | 7 | Vespera | about 30 |
| 4 | Kurogane Spire | 7 | Raizen | about 43 |
| 5 | Fractured Dream | 7 | The Nameless Architect | about 53 |

Each arc is a list of connected parts (`talk`, `slay`, `boss`, `warp`) in `src/02_data.js` (arcs 1 and 2) or `src/02a_late_arcs.js` (arcs 3 to 5), each with its people, enemies and friends. The last choice leads to the `shatter` or `control` ending.

## Code map

Edit `src/` or `data/assets.json`, then run `node tools/build.mjs`. It writes `index.html` and `viewer.html`; do not edit those by hand. All parts share one scope, so top-level names must be unique across files.

| File | Holds |
| --- | --- |
| `src/01_shell.html` | Page, styles, import map |
| `src/02_data.js` | Data tables, arcs 1 and 2, `MODEL_DATA`, drop rates |
| `src/02a_late_arcs.js` | Arcs 3 to 5: districts, enemies, bosses, dialogue, endings |
| `src/02b_assets.js` | Links gameplay ids to rows in `data/assets.json` |
| `src/03_core.js` | Helpers, materials (`hookMaterial` applies tints) |
| `src/04_chars.js`, `src/04b_glb.js` | Characters: `.vrm` samples, and final `.glb` models |
| `src/05_world.js` | Districts, sky, colliders |
| `src/06_vfx.js` | Effects |
| `src/06a_paper.js` | Cut-paper shapes and drawings used by the interface |
| `src/07_combat.js` | Combat, spawning, drops |
| `src/08_ui.js` | HUD and panels |
| `src/09_story_main.js` | Story, hunts, bosses, saves, main loop, `window.VEIL` test handle |

`art/` holds the Blender files and build scripts. `assets/README.md` explains how to add models. `ui_preview.html` is a separate design preview and does not affect the game.

## What was tested

Scripted browser runs on Windows with an RTX 3050:

- All five arcs from start to end, both endings, credits, free roam, rematch, reload and continue. Fights in these runs were won by the script.
- Every boss, fought for real by a simple bot at the levels above with its stat points spent. A careful bot and a sloppy one both won all five, usually with every healing charm used. With stat points left unspent, the bot lost to the last three bosses.
- Skills, resonance chains, panels, shops, shrine, death and revival, and old saves.
- The interface at 1920x1080, 1024x600, 2560x1080 and 420x860.

Time per frame at 1080p, in milliseconds (the game lowers its own graphics level when frames are slow):

| District | Full quality | Lightest |
| --- | --- | --- |
| Kurosawa Ward | 21.5 | 12.0 |
| Shirono Sanctum | 5.7 | 4.3 |
| Ash Dunes | 7.8 | 5.7 |
| Kurogane Spire | 10.0 | 6.1 |
| Fractured Dream | 7.6 | 6.3 |

## Not done or not tested

- **Final character art.** Recoloured sample models stand in for it, so some faces differ from their portraits. Only the katana has a final weapon model. Files placed at the paths in `assets/README.md` replace the samples.
- **Phones and touch.** The layout fits a narrow window, but the game needs a keyboard and mouse.
- A full playthrough by a person, Blender 4.2, and the "Copy JSON" button in the F9 menu.

## Publishing

- The site is static: Vercel serves the folder as it is, minus `.vercelignore`. Run the build first.
- Vercel's free plan accepts at most 100 MB per command-line upload. `assets/` is about 91 MB, so check its size before adding models.
- Textures inside the `.vrm` files are WebP and the skies are run-length encoded, both at full size. That took the models and skies from 174 MB (218 MB with duplicate files) to 49 MB.

## Model sources ruled out

- **founden-bot/free-vrm-avatars:** the licence forbids violent content.
- **Broadside2037 packs (CC0):** big-headed cartoon style that looks younger.
- **`fem_vroid`, `masc_vroid`:** unclear licence.
