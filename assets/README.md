# Asset drop-in guide

Put files at these exact paths. Anything missing falls back on its own, and the browser console names the file.

| Folder | Files |
| --- | --- |
| `assets/models/` | `renji`, `akane`, `riku`, `kuroda`, `ramen_vendor`, `pawnbroker`, `civilian_m`, `civilian_f`, `drifter`, `warden`, `captain`, `kagero`, `soryu`, `vespera`, `raizen`, `architect`, all `.glb` |
| `assets/weapons/` | `kurosawa_katana`, `nodachi`, `ashen_staff`, `iron_wraps_R` and `_L`, `warden_spear`, `soryu_banner_spear`, `reaper_scythe`, `twin_dagger_R` and `_L`, all `.glb` |
| `assets/accessories/` | `crimson_scarf`, `waist_jacket`, `hollow_mask`, `tattered_coat`, `shrine_bell`, `iron_seal`, `kagero_broken_blade`, all `.glb` |
| `assets/environments/` | `kurosawa_ward.glb`, `shirono_sanctum.glb`, `ash_dunes.glb`, `kurogane_spire.glb`, `fractured_dream.glb`, `effect_gate_ring.glb` |
| `assets/hdri/` | `night_city.hdr`, `sanctum_sky.hdr`, `dune_sky.hdr`, `storm_sky.hdr`, `ink_sky.hdr` |
| `assets/animations/` | `humanoid_clips.glb` (optional): clips for every character that lacks its own |

Already made: all five districts, the gate ring, the skies and `kurosawa_katana.glb`. Their Blender sources and build scripts are in `art/`.

Until a file exists, the older sample art stands in for it; each new `.glb` replaces its sample as soon as it is in place. To see what is missing, use the switch under "Art" in the F9 menu or open the game with `?interim=0`: missing characters show as see-through capsules, missing weapons and accessories as wireframe boxes, all at their real size. Those `.vrm` files are described in `models/CREDITS.md`.

`data/assets.json` holds every size, triangle budget, palette, offset and image prompt. After editing it, run `node tools/build.mjs`.

## Preparing models

Run raw files through `tools/prep_for_threejs.py` (Blender 4.2 or later). It sets the exact size, origin and direction, applies transforms, checks triangles against the budget, and writes a Draco `.glb` to the right folder:

```
blender -b -P tools/prep_for_threejs.py -- --mode CHARACTER --asset renji --input renji_raw.fbx --clip Idle=idle.fbx --clip Run=run.fbx
blender -b -P tools/prep_for_threejs.py -- --mode WEAPON --asset iron_wraps_R --input wraps.blend --mirror
```

`--mirror` also writes the `_L` file. If a weapon comes out upside down add `--flip`; if its edge points the wrong way add `--turn 180`. `--decimate` cuts triangles down to the budget.

## Characters

- Mixamo, Rigify, VRoid and Unity Humanoid bone names are recognised.
- Clip names: `Idle`, `IntroAura`, `Walk`, `Run`, `Dash`, `Attack1`, `Attack2`, `Attack3`, `ParryStance`, `SkillCast`, `Hit`, `Death`. Any that are missing use the shared clip file, then the built-in moves.
- Clips play in place. The game drops forward movement, and any stretching of bones.
- Bones named `sway_*` swing by physics. Objects named `FX_spin_*` turn and `FX_float_*` bob; neither counts toward the height.
- Material names decide the glow. The patterns are under `glow` in `data/assets.json`.

## Adjusting weapons and accessories

Press F9 and choose an item under "Weapon and accessory offsets". The sliders move it live. "Copy JSON" copies the row; merge those values into the same item in `data/assets.json`, then rebuild.

## District models

- Metres, Y up, with the walkable floor at `y = 0`. Draco compression works. Models exported in centimetres need `env.scale: 0.01` in `DISTRICT_DATA`.
- `COL_*` meshes are collision only and are hidden. `Wall_*` meshes are visible and solid.
- Each `COL_` or `Wall_` mesh becomes one box, so split an L-shaped or ring-shaped wall into straight pieces.
- `FAR_*` meshes are distant scenery. They do not count toward the playable area, cast no shadows and are left out of floor reflections.
- An empty named `MARK_spawn` moves the player start. `MARK_<id>` does the same for an NPC or spot in `DISTRICT_DATA`.
- The outer edge of the model is the edge of the playable area. The gate must be inside it: Kurosawa's is at (0, -56.5) unless you add a `MARK_gate`. Otherwise the player can't reach it and the story stops there.

## Viewing

Browsers block file loading on pages opened from disk. Run `npx serve` in the project folder and open the address it prints. That is the game; add `/viewer.html` to check models, moves, sockets, offsets and colliders.
