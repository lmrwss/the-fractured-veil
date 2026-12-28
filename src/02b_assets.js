
/* =====================================================================================
   1b. EXTERNAL ASSET TABLES, from data/assets.json: every .glb's file, size, palette, bone
   socket, VFX anchors, mount offset and reference prompt. The gameplay tables above keep
   balance and skills; this block links the two.
   ===================================================================================== */
const ASSET = /*@data/assets.json@*/;
/* who a gameplay look is in the asset tables; two entries take turns */
const CAST_ROWS = { ...ASSET.CHARACTER_DATA, ...ASSET.NPC_DATA, ...ASSET.ENEMY_DATA }, CAST_OF = { broker: ['pawnbroker'], civilian: ['civilian_m', 'civilian_f'],
  drifter_ash: ['drifter'], drifter_storm: ['drifter'], drifter_ink: ['drifter'], warden_ash: ['warden'], warden_storm: ['warden'], captain_ink: ['captain'], salvager: ['pawnbroker'], engineer: ['kuroda'] };
const castIds = look => (CAST_OF[look] || [look]).filter(id => CAST_ROWS[id]);
for (const [id, asset] of Object.entries({ katana: 'kurosawa_katana', staff: 'ashen_staff', wraps: 'iron_wraps' })) WEAPON_DATA[id].mesh = asset;
for (const [id, asset] of Object.entries({ coat: 'tattered_coat', bell: 'shrine_bell', seal: 'iron_seal', relic: 'kagero_broken_blade', scarf: 'crimson_scarf', mask: 'hollow_mask' })) ACCESSORY_DATA[id].asset = asset;
for (const [id, r] of Object.entries(CAST_ROWS)) if (r.weapon) (MODEL_DATA[id] ||= {}).weapon = r.weapon;
for (const [id, w] of Object.entries({ warden_ash: 'warden_spear', warden_storm: 'warden_spear', captain_ink: 'kurosawa_katana', vespera: 'warden_spear', architect: 'nodachi' })) MODEL_DATA[id].weapon = w;
for (const [id, r] of Object.entries(ASSET.ENVIRONMENT_DATA)) if (DISTRICT_DATA[id]) DISTRICT_DATA[id].env = { glb: r.file, hdr: r.hdri, scale: r.scale, yaw: r.yaw, offset: r.offset, light: r.light, sky: r.sky, wet: r.wet };
/* Until a .glb exists, the sample art stands in. ?interim=0, or the switch in the F9 menu, turns it
   off, so missing files show as plain diagnostic shapes. */
const INTERIM = (() => { const q = new URLSearchParams(location.search).get('interim'); if (q !== null) return q !== '0'; try { return localStorage.getItem('fractured-veil-interim') !== '0'; } catch { return true; } })();
/* built-in weapons, for interim mode only */
const INTERIM_MESH = { kurosawa_katana: 'katana', nodachi: 'nodachi', ashen_staff: 'staff', iron_wraps: 'gauntlets', warden_spear: 'spear', soryu_banner_spear: 'spear' };
