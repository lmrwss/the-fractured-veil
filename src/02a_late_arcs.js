/* =====================================================================================
   1a. ARCS 3 TO 5. The Ash Dunes, Kurogane Spire and the Fractured Dream: their enemies, bosses,
   people, places, quests and rewards. Same tables and formats as 02_data.js, only added to.
   ===================================================================================== */
Object.assign(ACCESSORY_DATA, {
  scarf: { name: 'Crimson Scarf', slot: 'Outerwear', kanji: '巻', price: 2600, desc: 'Every enemy that falls gives back 6% of your HP.', effect: { killHeal: .06 } },
  mask: { name: 'Split Warden Mask', slot: 'Talisman', kanji: '面', price: 3200, desc: 'Your hits break guard 30% faster.', effect: { poiseMul: 1.3 } },
  crown: { name: 'The Hollow Crown', slot: 'Boss Relic', kanji: '冠', price: 0, desc: 'Skills cost 25% less SP.', effect: { spCost: .75 } },
  coil: { name: 'Raizen’s Severed Coil', slot: 'Boss Relic', kanji: '環', price: 0, desc: 'Dashes recharge 50% faster.', effect: { dashCd: 1.5 } },
  quill: { name: 'The Architect’s Nib', slot: 'Boss Relic', kanji: '筆', price: 0, desc: 'Skill cooldowns are 25% shorter.', effect: { cdMul: .75 } },
});
/* tier 3 opens when Vespera gives up the crown */
SKILL_TREE_DATA.Vanguard.nodes.push({ id: 'keen', name: 'Open Guard', cost: 3, tier: 3, desc: 'A perfect dodge makes your next hit a guaranteed crit.', perk: { dodgeCrit: true } });
SKILL_TREE_DATA.Resonance.nodes.push({ id: 'chorus', name: 'Full Chorus', cost: 3, tier: 3, desc: 'You have 6s instead of 4s to link a Resonance Chain.', perk: { chainWindow: 6 } });
SKILL_TREE_DATA.Awakening.nodes.push({ id: 'laststand', name: 'Not Tonight', cost: 3, tier: 3, desc: 'Once every 90s, a killing blow leaves you standing with 30% HP.', perk: { lastStand: { hp: .3, cd: 90 } } });

Object.assign(SKILL_DATA, {
  requiem: { name: 'Requiem for the Unsorted', type: 'Any', rarity: 'Mythic', tag: 'Finisher', cd: 14, sp: 42, kanji: '葬', icon: 'spears', c: ['#ffffff', '#a278ff'], clip: 'floatCast', dur: 1.55, free: 1.35,
    desc: 'The dumped blades of the Ash Dunes answer you once each. Sixteen of them fall.',
    timeline: [ { t: 0, op: 'sfx', id: 'starfall' }, { t: .02, op: 'float', y: 1.1, dur: 1.35 }, { t: .08, op: 'portals', n: 7, life: 1.4, c1: '#f1e8ff', c2: '#8a5cff' }, { t: .3, op: 'spear', every: .06, reps: 16, r: 2, m: .4, range: 16, c1: '#ffffff', c2: '#a278ff', sfx: 'spear' }, { t: 1.32, op: 'strike', shape: 'circle', r: 5, m: 1.6, kb: 9, poise: 50, stop: .08, shake: .7, fx: 'cut' }, { t: 1.32, op: 'ring', r: 6, c: '#c7adff', life: .5 } ] },
  kingbolt: { name: 'King’s Conduit', type: 'Any', rarity: 'Legendary', tag: 'Breaker', cd: 10, sp: 30, kanji: '王', icon: 'palm', c: ['#eafcff', '#3bafff'], clip: 'voltDash', dur: .95, free: .8,
    desc: 'Become the shortest path between two points. Whatever stood on the line takes the storm.',
    timeline: [ { t: 0, op: 'sfx', id: 'voltCharge' }, { t: .1, op: 'lunge', d: 11, dur: .26, iframe: true, toTarget: 1.4 }, { t: .1, op: 'groundVolt', every: .025, reps: 14, c1: '#ffffff', c2: '#3bafff' }, { t: .1, op: 'ghost', every: .05, reps: 6, c: '#3bafff' }, { t: .14, op: 'strike', every: .06, reps: 4, shape: 'circle', r: 2.4, m: .45, kb: 1, poise: 14, fx: 'volt' },
      { t: .42, op: 'boltStar', n: 16, r: 6.5, c1: '#ffffff', c2: '#3bafff', life: .4, wide: 1.4 }, { t: .42, op: 'strike', shape: 'circle', r: 5, m: 2.5, kb: 11, poise: 90, stop: .1, shake: 1, fx: 'volt', sfx: 'thunder' }, { t: .42, op: 'ring', r: 6.5, c: '#7ce9ff', life: .4 } ] },
  lastpage: { name: 'The Last Page', type: 'Any', rarity: 'Unreal', tag: 'Finisher', cd: 24, sp: 55, kanji: '終', icon: 'grid', c: ['#ffffff', '#c2202e'], clip: 's3', dur: 1.7, free: 1.5,
    desc: 'Cross out everything in front of you. The line stays in the air a moment longer than it should.',
    timeline: [ { t: 0, op: 'dim', v: .25, dur: 1.5 }, { t: .05, op: 'sfx', id: 'sever' }, { t: .14, op: 'grid', r: 14, a: 150, max: 10, delay: .3, m: 3.4, c1: '#ffffff', c2: '#c2202e', sfx: 'severBurst' }, { t: .62, op: 'impact', v: 1 }, { t: .66, op: 'nullBeam', len: 18, r: 1.5, life: .7, c1: '#ffffff', c2: '#c2202e' }, { t: .68, op: 'strike', every: .1, reps: 5, shape: 'line', len: 19, w: 2.4, m: .7, kb: 1.5, poise: 16, stop: .02, shake: .5, fx: 'null' }, { t: 1.24, op: 'strike', shape: 'line', len: 19, w: 3, m: 1.8, kb: 9, stop: .1, shake: 1, fx: 'null', sfx: 'boom' } ] },
});

/* new faces on the sample bodies, graded so that nobody is mistaken for a friend */
Object.assign(MODEL_DATA, {
  drifter_ash: { ...MODEL_DATA.drifter, color: '#b9b5c2', tint: { skin: ['#e6e2ee', 0, 1.1], hair: ['#c9c2dc', 0, 1.7], cloth: ['#b9b5c8', 0, .9], eye: ['#a278ff', 0, 6], face: ['#4a4060', 0, 1] } },
  warden_ash: { ...MODEL_DATA.warden, color: '#cfc8bc', weapon: 'spear', tint: { skin: ['#3a3644', 0, .7], hair: ['#d8d4e2', 0, 1.6], cloth: ['#e4dccb', 0, 1.6], eye: ['#a278ff', 0, 6], face: ['#141018', 0, 1] } },
  drifter_storm: { ...MODEL_DATA.drifter, color: '#2a4a6a', tint: { skin: ['#7f9ab8', 0, .6], hair: ['#2f7fc0', 0, 1], cloth: ['#31445c', 0, .5], eye: ['#4fd8ff', 0, 7], face: ['#0c2030', 0, 1] } },
  warden_storm: { ...MODEL_DATA.warden, color: '#33455c', tint: { skin: ['#141c28', 0, .6], hair: ['#4a6078', 0, 1], cloth: ['#4a6484', 0, .8], eye: ['#ffd25a', 0, 6], face: ['#060a10', 0, 1] } },
  drifter_ink: { ...MODEL_DATA.drifter, color: '#111114', tint: { skin: ['#ffffff', 0, .06], hair: ['#ffffff', 0, .05], cloth: ['#ffffff', 0, .05], eye: ['#ff2a3c', 0, 7], face: ['#000000', 0, 1] } },
  captain_ink: { ...MODEL_DATA.captain, color: '#eaeaf0', tint: { skin: ['#ffffff', 0, 1.2], hair: ['#ffffff', 0, .06], cloth: ['#ffffff', 0, 1], eye: ['#ff2a3c', 0, 5], face: ['#000000', 0, 1] } },
  salvager: { url: './assets/models/broker.vrm', h: .98, color: '#8a7a9a', head: .8, lids: .34, brow: .4, tint: { hair: ['#8a7f78', 0, 1.1], cloth: ['#a08fb0', .1, .8] } },
  engineer: { url: './assets/models/kuroda.vrm', h: 1, color: '#506478', head: .82, lids: .34, brow: .6, tint: { hair: ['#50545c', 0, .7], cloth: ['#5a7a98', 0, .7] } },
  vespera: { url: './assets/models/akane.vrm', h: 1.08, color: '#e9e5dc', weapon: 'spear', head: .78, lids: .42, brow: .4, tint: { skin: ['#fff6fa', .4, 1.04], hair: ['#eceaf6', 0, 2.6], cloth: ['#f2ecdf', 0, 1.8], eye: ['#a278ff', 0, 3.4] } },
  raizen: { url: './assets/models/soryu.vrm', h: 1.24, color: '#1b212e', head: .77, lids: .3, brow: 1, tint: { hair: ['#7bc8e6', 0, 1.5], cloth: ['#34507a', 0, .55], eye: ['#ffe169', 0, 4.5] } },
  architect: { url: './assets/models/civilian.vrm', h: 1.32, color: '#f2f2f4', weapon: 'saber', head: .72, lids: .95, brow: 0, tint: { skin: ['#ffffff', 0, 1.5], hair: ['#ffffff', 0, .05], cloth: ['#ffffff', 0, .22], eye: ['#ffffff', 0, 6], face: ['#ffffff', 0, 3] } },
});
Object.assign(SPEAKERS, { sumire: ['Sumire', '#d9b8e6', 'salvager'], genzo: ['Genzo', '#9fc4dc', 'engineer'], vespera: ['Vespera', '#c7adff'], raizen: ['Raizen', '#7bc8e6'], architect: ['The Architect', '#ffffff'],
  gleaner: ['Sand Gleaner', '#c9c2dc', 'drifter_ash'], crownguard: ['Crown Guard', '#d8ccff', 'warden_ash'], foreman: ['Relay Foreman', '#ffd25a', 'warden_storm'], redactor: ['Redactor', '#ff7a86', 'captain_ink'] });

/* ---- enemies ---- */
{
  const claw = { id: 'claw', name: 'Claw', w: 3, min: 0, max: 2.4, cd: 1.4, clip: 'claw', dur: 1.1, impact: .5 }, clawLine = (c1, c2) => [ { t: .42, op: 'lunge', d: 1.2, dur: .12 }, { t: .5, op: 'slash', r: 2.1, w: .4, arc: 130, roll: 40, dir: 1, c1, c2, life: .22, ink: 1 }, { t: .5, op: 'strike', shape: 'cone', r: 2.4, a: 100, m: .9, kb: 3, sfx: 'claw' } ];
  Object.assign(ENEMY_DATA, {
    gleaner: { name: 'Sand Gleaner', tier: 1, look: 'drifter_ash', hp: 462, atk: 35, speed: 3.9, poise: 26, xp: 66, yen: [90, 140], drop: 0, keep: 1.8, cool: [.8, 1.8], blood: ['#cdbcff', '#2a2240'],
      skills: [ { ...claw, timeline: clawLine('#ffffff', '#8a6cff') },
        { id: 'toss', name: 'Scavenged Blades', w: 3, min: 5, max: 16, cd: 4.5, clip: 'cast', dur: 1.35, impact: .62, timeline: [ { t: .1, op: 'tele', shape: 'line', at: 'self', len: 13, w: 1, dur: .5 }, { t: .62, op: 'proj', every: .12, reps: 3, kind: 'needle', speed: 21, life: .9, r: .5, m: .5, alt: .4, c1: '#ffffff', c2: '#a08cff', sfx: 'spear' } ] },
        { id: 'pounce', name: 'Dune Pounce', w: 2, min: 2.6, max: 7, cd: 5, clip: 'pounce', dur: 1.3, impact: .62, timeline: [ { t: .1, op: 'tele', shape: 'line', at: 'self', len: 6.5, w: 1.1, dur: .48 }, { t: .56, op: 'lunge', d: 6, dur: .26 }, { t: .56, op: 'darkTrail', every: .03, reps: 8 }, { t: .62, op: 'strike', every: .08, reps: 3, shape: 'cone', r: 1.7, a: 120, m: 1, kb: 3, once: true, sfx: 'bite' } ] } ] },
    crownguard: { name: 'Crown Guard', tier: 2, look: 'warden_ash', hp: 966, atk: 43, speed: 3.2, poise: 80, xp: 150, yen: [180, 260], drop: .06, keep: 3.4, cool: [.9, 1.8], blood: ['#a278ff', '#14101e'],
      skills: [
        { id: 'pike', name: 'Long Thrust', w: 3, min: 0, max: 6.5, cd: 2.2, clip: 'thrust', dur: 1.35, impact: .56, timeline: [ { t: .08, op: 'tele', shape: 'line', at: 'self', len: 7, w: 1.4, dur: .46 }, { t: .54, op: 'lunge', d: 3.2, dur: .12 }, { t: .56, op: 'strike', shape: 'line', at: 'mark', len: 7.4, w: 1.5, m: 1.15, kb: 6, shake: .3, sfx: 'swingHeavy' } ] },
        { id: 'turn', name: 'Wide Turn', w: 2, min: 0, max: 3.6, cd: 3.4, clip: 's1slow', dur: 1.3, impact: .56, timeline: [ { t: .56, op: 'slash', r: 3.6, w: .4, arc: 300, roll: 3, dir: 1, c1: '#ffffff', c2: '#7a4cff', life: .3, ink: 1 }, { t: .56, op: 'strike', shape: 'circle', r: 3.6, m: 1, kb: 6, sfx: 'swingHeavy' } ] },
        { id: 'markers', name: 'Grave Markers', w: 2, min: 4, max: 15, cd: 9, clip: 'groundCast', dur: 1.7, impact: .85, timeline: [ { t: .1, op: 'tele', every: .28, reps: 3, shape: 'circle', at: 'target', scatter: 1.6, r: 1.9, dur: .75, boom: { m: .95, spikes: 3, h: 2.6 } } ] } ] },
    livewire: { name: 'Livewire', tier: 1, look: 'drifter_storm', hp: 520, atk: 32, speed: 4.4, poise: 26, xp: 74, yen: [130, 190], drop: 0, keep: 1.8, cool: [.7, 1.6], blood: ['#5fd0ff', '#08131e'],
      skills: [ { ...claw, timeline: clawLine('#ffffff', '#2fa8ff') },
        { id: 'arc', name: 'Arc Leap', w: 3, min: 3, max: 9, cd: 4.2, clip: 'voltDash', dur: 1.25, impact: .56, timeline: [ { t: .06, op: 'tele', shape: 'line', at: 'self', len: 8, w: 1.3, dur: .46 }, { t: .52, op: 'lunge', d: 7.5, dur: .2 }, { t: .52, op: 'groundVolt', every: .025, reps: 9, c1: '#ffffff', c2: '#38b8ff' }, { t: .56, op: 'strike', every: .07, reps: 3, shape: 'circle', r: 1.7, m: 1, kb: 4, once: true, fx: 'volt', sfx: 'thunder' } ] },
        { id: 'ground', name: 'Ground Fault', w: 2, min: 0, max: 5, cd: 7, clip: 'stomp', dur: 1.3, impact: .7, timeline: [ { t: .08, op: 'tele', shape: 'circle', at: 'self', r: 3.2, dur: .6 }, { t: .68, op: 'strike', shape: 'circle', at: 'mark', r: 3.2, m: 1.1, kb: 6, shake: .3, fx: 'volt', sfx: 'thunder' }, { t: .68, op: 'boltStar', n: 8, r: 3.4, c1: '#ffffff', c2: '#38b8ff', life: .3 }, { t: .68, op: 'ring', at: 'mark', r: 3.4, c: '#7ce9ff', life: .3 } ] } ] },
    foreman: { name: 'Relay Foreman', tier: 2, look: 'warden_storm', hp: 980, atk: 38, speed: 3, poise: 95, xp: 170, yen: [240, 340], drop: .07, keep: 2.6, cool: [.9, 1.8], blood: ['#ffd25a', '#0a121c'],
      skills: [
        { id: 'hammer', name: 'Breaker Bar', w: 3, min: 0, max: 3.6, cd: 2.2, clip: 'heavySlam', dur: 1.55, impact: .78, timeline: [ { t: .15, op: 'tele', shape: 'circle', at: 'front', off: 1.9, r: 2.4, dur: .63 }, { t: .78, op: 'strike', shape: 'circle', at: 'mark', r: 2.4, m: 1.5, kb: 8, shake: .6, fx: 'volt', sfx: 'thud' }, { t: .78, op: 'ring', at: 'mark', r: 3.2, c: '#ffd25a', life: .35 }, { t: .8, op: 'boltStar', n: 7, r: 3, c1: '#ffffff', c2: '#ffd25a', life: .3 } ] },
        { id: 'line', name: 'Live Rail', w: 2, min: 4, max: 15, cd: 6, clip: 'groundCast', dur: 1.5, impact: .7, timeline: [ { t: .08, op: 'tele', shape: 'line', at: 'self', len: 14, w: 1.8, dur: .62 }, { t: .7, op: 'nullBeam', len: 14, r: .8, life: .45, c1: '#dff4ff', c2: '#2f8fe0' }, { t: .7, op: 'strike', shape: 'line', at: 'mark', len: 14, w: 1.9, m: 1.2, kb: 5, shake: .4, fx: 'volt', sfx: 'thunder' } ] },
        { id: 'cage', name: 'Lockout', w: 1, min: 3, max: 12, cd: 15, clip: 'cast', dur: 1.5, impact: .85, timeline: [ { t: .15, op: 'sfx', id: 'chains' }, { t: .15, op: 'tele', shape: 'circle', at: 'target', r: 3, dur: .7 }, { t: .85, op: 'cage', at: 'mark', r: 3, dur: 3.5 } ] } ] },
    blot: { name: 'Ink Blot', tier: 1, look: 'drifter_ink', hp: 540, atk: 36, speed: 4.6, poise: 28, xp: 84, yen: [180, 260], drop: 0, keep: 1.8, cool: [.6, 1.5], blood: ['#ff2a3c', '#050506'],
      skills: [ { ...claw, timeline: clawLine('#ff5a68', '#050506') },
        { id: 'behind', name: 'Wrong Side', w: 2, min: 4, max: 16, cd: 6, clip: 'claw', dur: 1.35, impact: .72, timeline: [ { t: .06, op: 'blink', d: 2 }, { t: .14, op: 'tele', shape: 'circle', at: 'self', r: 2.6, dur: .58 }, { t: .72, op: 'strike', shape: 'circle', at: 'mark', r: 2.6, m: 1.1, kb: 5, sfx: 'claw' }, { t: .72, op: 'ring', at: 'mark', r: 2.8, c: '#ff2a3c', life: .3 } ] },
        { id: 'spill', name: 'Spill', w: 2, min: 3, max: 12, cd: 6.5, clip: 'groundCast', dur: 1.5, impact: .8, timeline: [ { t: .1, op: 'tele', every: .22, reps: 2, shape: 'circle', at: 'target', scatter: .8, r: 1.9, dur: .7, boom: { m: 1, spikes: 3, h: 2.8 } } ] } ] },
    redactor: { name: 'Redactor', tier: 3, look: 'captain_ink', hp: 1120, atk: 33, speed: 4.3, poise: 110, xp: 320, yen: [380, 520], drop: .14, keep: 2.7, cool: [.8, 1.6], blood: ['#ffffff', '#c2202e'],
      skills: [
        { id: 'strike', name: 'Strikethrough', w: 3, min: 0, max: 7, cd: 2.4, clip: 's2slow', dur: 1.15, impact: .5, timeline: [ { t: .04, op: 'tele', shape: 'line', at: 'self', len: 7.5, w: 1.3, dur: .42 }, { t: .46, op: 'lunge', d: 5.5, dur: .1 }, { t: .5, op: 'slash', r: 3, w: .3, arc: 190, roll: 4, dir: -1, c1: '#ffffff', c2: '#c2202e', life: .26, ink: 1 }, { t: .5, op: 'strike', shape: 'line', at: 'mark', len: 7.8, w: 1.5, m: 1.05, kb: 4, sfx: 'swing' } ] },
        { id: 'margins', name: 'Margins', w: 2, min: 4, max: 14, cd: 5.5, clip: 's1slow', dur: 1.4, impact: .56, timeline: [ { t: .12, op: 'tele', shape: 'line', at: 'self', len: 15, w: 1.8, dur: .42 }, { t: .56, op: 'proj', every: .16, reps: 2, kind: 'crescent', speed: 24, life: .62, r: 1.3, m: .9, pierce: true, c1: '#ffffff', c2: '#c2202e', roll: 80, sfx: 'crescent' } ] },
        { id: 'copy', name: 'Carbon Copy', w: 2, min: 3, max: 13, cd: 9, clip: 'stance', dur: 1.9, impact: .85, timeline: [ { t: .1, op: 'mirror', n: 4, r: 6.5, wind: .75, m: .8 } ] },
        { id: 'verdict', name: 'Objection', w: 1, min: 0, max: 5, cd: 12, clip: 'stance', dur: 1.7, impact: 9, timeline: [ { t: .05, op: 'stance', dur: 1.4, counter: { m: 1.8, r: 3.4, a: 140 } } ] } ] },

    vespera: { name: 'Vespera', epithet: 'The Hollow Crown', kanji: '冠', tier: 4, boss: true, look: 'vespera', hp: 3500, atk: 32, speed: 4.6, poise: 230, xp: 700, yen: [4200, 4200], drop: 1, redrop: .3, relic: 'crown', keep: 5, cool: [.6, 1.4], blood: ['#a278ff', '#120a20'], aura: ['#c7adff', '#0c0716'],
      phase: { at: .5, sky: 'blood', name: 'Every Name I Kept', force: 'choir', cool: .6 },
      skills: [
        { id: 'reap', name: 'Pale Harvest', w: 3, min: 0, max: 4.8, cd: 1.8, clip: 'boss3', dur: 1.7, impact: .5, timeline: [ { t: .42, op: 'lunge', d: 2.2, dur: .1 }, { t: .5, op: 'slash', r: 4.2, w: .6, arc: 230, roll: 8, dir: 1, c1: '#ffffff', c2: '#7a4cff', life: .3, ink: 1 }, { t: .5, op: 'strike', shape: 'cone', r: 4.2, a: 190, m: .9, kb: 3, sfx: 'swingHeavy' }, { t: .94, op: 'slash', r: 4.6, w: .6, arc: 330, roll: -6, dir: -1, c1: '#ffffff', c2: '#7a4cff', life: .32, ink: 1 }, { t: .94, op: 'strike', shape: 'circle', r: 4.5, m: .95, kb: 6, sfx: 'swingHeavy' } ] },
        { id: 'rain', name: 'Unmarked Graves', w: 2, min: 0, max: 22, cd: 7, clip: 'groundCast', dur: 1.9, impact: .85, timeline: [ { t: .1, op: 'tele', every: .16, reps: 5, shape: 'circle', at: 'target', scatter: 2.2, r: 2, dur: .8, boom: { m: 1, spikes: 4, h: 3.4 } } ] },
        { id: 'volley', name: 'Five Lost Blades', w: 2, min: 5, max: 22, cd: 5, clip: 'cast', dur: 1.7, impact: .7, timeline: [ { t: .05, op: 'portals', n: 5, life: 1.5, c1: '#f1e8ff', c2: '#6a3cff' }, { t: .7, op: 'proj', every: .13, reps: 5, kind: 'needle', speed: 23, life: 1, r: .6, m: .5, homing: 1.4, alt: 1.6, y: 2.4, c1: '#ffffff', c2: '#a278ff', sfx: 'spear' } ] },
        { id: 'veil', name: 'Behind the Veil', w: 2, min: 3, max: 20, cd: 6, clip: 'heavySlam', dur: 1.5, impact: .8, timeline: [ { t: .12, op: 'blink', d: 2.6 }, { t: .2, op: 'tele', shape: 'circle', at: 'self', r: 4.2, dur: .6 }, { t: .8, op: 'strike', shape: 'circle', at: 'mark', r: 4.2, m: 1.25, kb: 8, shake: .8, sfx: 'thud' }, { t: .8, op: 'spikes', kind: 'obsidian', pattern: 'ring', at: 'mark', n: 14, h: 2.6, rr: 3.5, life: .8 } ] },
        { id: 'choir', name: 'The Choir', w: 2, min: 0, max: 40, cd: 15, phase: 2, armor: true, clip: 'levitate', dur: 4, impact: 1, timeline: [ { t: 0, op: 'sfx', id: 'darkSun' }, { t: 0, op: 'float', y: 3, dur: 3.2 }, { t: .1, op: 'portals', n: 7, life: 3.4, c1: '#f1e8ff', c2: '#6a3cff' }, { t: .7, op: 'proj', every: .17, reps: 12, kind: 'needle', speed: 20, life: 1.3, r: .6, m: .42, homing: 1.2, alt: 2.2, y: 1.4, c1: '#ffffff', c2: '#a278ff', sfx: 'spear' }, { t: .5, op: 'tele', every: .3, reps: 8, shape: 'circle', at: 'target', scatter: 2.6, r: 2.1, dur: .85, boom: { m: 1, spikes: 3, h: 3.2 } } ] } ] },

    raizen: { name: 'Raizen', epithet: 'The Severed King', kanji: '雷', tier: 4, boss: true, look: 'raizen', hp: 5300, atk: 34, speed: 4.8, poise: 280, xp: 800, yen: [6800, 6800], drop: 1, redrop: .3, relic: 'coil', keep: 3, cool: [.5, 1.2], blood: ['#4fc4ff', '#04101c'], aura: ['#9fe4ff', '#030b14'],
      phase: { at: .5, sky: 'blood', name: 'Off the Grid', force: 'overload', cool: .5 },
      skills: [
        { id: 'fists', name: 'Three-Phase', w: 3, min: 0, max: 5, cd: 1.8, clip: 'boss3', dur: 1.7, impact: .5, timeline: [ { t: .4, op: 'lunge', d: 2.6, dur: .1 }, { t: .5, op: 'strike', shape: 'cone', r: 3.4, a: 120, m: .85, kb: 3, fx: 'volt', sfx: 'punchHeavy' }, { t: .5, op: 'boltStar', n: 6, r: 3, c1: '#ffffff', c2: '#38b8ff', life: .25 }, { t: .84, op: 'lunge', d: 2.6, dur: .1 }, { t: .94, op: 'strike', shape: 'cone', r: 3.6, a: 140, m: 1.05, kb: 7, shake: .5, fx: 'volt', sfx: 'thunder' }, { t: .94, op: 'boltStar', n: 11, r: 4.4, c1: '#ffffff', c2: '#38b8ff', life: .35 } ] },
        { id: 'conduit', name: 'Shortest Path', w: 3, min: 5, max: 20, cd: 4.5, clip: 'voltDash', dur: 1.35, impact: .56, timeline: [ { t: .06, op: 'tele', shape: 'line', at: 'self', len: 15, w: 2, dur: .46 }, { t: .52, op: 'lunge', d: 14, dur: .22 }, { t: .52, op: 'groundVolt', every: .02, reps: 14, c1: '#ffffff', c2: '#38b8ff' }, { t: .54, op: 'strike', every: .06, reps: 4, shape: 'circle', r: 2.2, m: 1.15, kb: 7, once: true, shake: .5, fx: 'volt', sfx: 'thunder' } ] },
        { id: 'rail', name: 'Main Line', w: 2, min: 6, max: 24, cd: 8, clip: 'cast', dur: 1.9, impact: .85, timeline: [ { t: .1, op: 'tele', shape: 'line', at: 'self', len: 20, w: 3, dur: .74 }, { t: .84, op: 'nullBeam', len: 20, r: 1.5, life: .7, c1: '#eafcff', c2: '#1f7fd8' }, { t: .86, op: 'strike', every: .14, reps: 3, shape: 'line', at: 'mark', len: 20, w: 3, m: .55, kb: 3, shake: .5, fx: 'volt', sfx: 'thunder' } ] },
        { id: 'earth', name: 'Earth Fault', w: 2, min: 0, max: 6, cd: 5, clip: 'stomp', dur: 1.5, impact: .72, timeline: [ { t: .08, op: 'tele', shape: 'circle', at: 'self', r: 5, dur: .62 }, { t: .7, op: 'strike', shape: 'circle', at: 'mark', r: 5, m: 1.3, kb: 10, shake: .8, fx: 'volt', sfx: 'thunder' }, { t: .7, op: 'boltStar', n: 14, r: 5.6, c1: '#ffffff', c2: '#38b8ff', life: .4 }, { t: .7, op: 'ring', at: 'mark', r: 5.6, c: '#7ce9ff', life: .4 } ] },
        { id: 'overload', name: 'Overload', w: 2, min: 0, max: 40, cd: 15, phase: 2, armor: true, clip: 'levitate', dur: 3.9, impact: .9, timeline: [ { t: 0, op: 'sfx', id: 'voltCharge' }, { t: 0, op: 'float', y: 2.4, dur: 3.1 }, { t: .12, op: 'tele', every: .18, reps: 14, shape: 'circle', at: 'target', scatter: 4, r: 2.1, dur: .78, boom: { m: 1, spikes: 2, h: 5 } }, { t: .5, op: 'boltStar', every: .4, reps: 6, n: 9, r: 5, c1: '#ffffff', c2: '#38b8ff', life: .3 } ] } ] },

    architect: { name: 'The Nameless Architect', epithet: 'Author of the Veil', kanji: '白', tier: 4, boss: true, look: 'architect', hp: 5100, atk: 35, speed: 4.4, poise: 320, xp: 850, yen: [9999, 9999], drop: 1, redrop: .35, relic: 'quill', keep: 5, cool: [.5, 1.1], blood: ['#ff2a3c', '#050506'], aura: ['#ffffff', '#050506'],
      phase: { at: .5, sky: 'blood', name: 'Second Draft', force: 'blackout', cool: .45 },
      skills: [
        { id: 'line', name: 'Ruled Line', w: 3, min: 0, max: 9, cd: 2, clip: 's1slow', dur: 1.35, impact: .54, timeline: [ { t: .06, op: 'tele', shape: 'line', at: 'self', len: 10, w: 2, dur: .46 }, { t: .52, op: 'lunge', d: 5, dur: .1 }, { t: .54, op: 'slash', r: 4.2, w: .5, arc: 210, roll: 0, dir: 1, c1: '#ffffff', c2: '#c2202e', life: .28, ink: 1 }, { t: .54, op: 'strike', shape: 'line', at: 'mark', len: 10.5, w: 2.1, m: 1.15, kb: 6, shake: .4, sfx: 'swingHeavy' } ] },
        { id: 'pages', name: 'Loose Pages', w: 2, min: 5, max: 24, cd: 4.5, clip: 's2slow', dur: 1.7, impact: .56, timeline: [ { t: .1, op: 'tele', shape: 'line', at: 'self', len: 20, w: 2.4, dur: .44 }, { t: .56, op: 'proj', every: .18, reps: 4, kind: 'crescent', speed: 25, life: .8, r: 1.7, m: .85, pierce: true, c1: '#ffffff', c2: '#c2202e', roll: 88, sfx: 'crescent' } ] },
        { id: 'revise', name: 'Revision', w: 2, min: 3, max: 22, cd: 6, clip: 'heavySlam', dur: 1.45, impact: .78, timeline: [ { t: .1, op: 'blink', d: 2.4 }, { t: .18, op: 'tele', shape: 'circle', at: 'self', r: 4.4, dur: .6 }, { t: .78, op: 'strike', shape: 'circle', at: 'mark', r: 4.4, m: 1.3, kb: 9, shake: .8, sfx: 'thud' }, { t: .78, op: 'spikes', kind: 'obsidian', pattern: 'ring', at: 'mark', n: 14, h: 2.8, rr: 3.7, life: .8 } ] },
        { id: 'copies', name: 'Six Drafts', w: 2, min: 3, max: 22, cd: 9, clip: 'stance', dur: 2.1, impact: .9, timeline: [ { t: .1, op: 'mirror', n: 6, r: 8, wind: .8, m: .68 } ] },
        { id: 'erase', name: 'Erase', w: 2, min: 5, max: 24, cd: 9, clip: 'cast', dur: 2, impact: .9, timeline: [ { t: .1, op: 'tele', shape: 'line', at: 'self', len: 22, w: 3.4, dur: .8 }, { t: .9, op: 'nullBeam', len: 22, r: 1.8, life: .8, c1: '#ffffff', c2: '#c2202e' }, { t: .92, op: 'strike', every: .14, reps: 4, shape: 'line', at: 'mark', len: 22, w: 3.4, m: .5, kb: 2, shake: .5, fx: 'null', sfx: 'boom' } ] },
        { id: 'blackout', name: 'Blackout', w: 2, min: 0, max: 40, cd: 16, phase: 2, armor: true, clip: 'levitate', dur: 4.4, impact: 2.95, timeline: [ { t: 0, op: 'sfx', id: 'darkSun' }, { t: 0, op: 'float', y: 3.6, dur: 3.3 }, { t: .15, op: 'darkSun', charge: 2.6, r: 8, m: 2.2, hazards: 6, hr: 2.3, hdur: 7 }, { t: .6, op: 'tele', every: .3, reps: 6, shape: 'circle', at: 'target', scatter: 3, r: 1.9, dur: .8, boom: { m: .85, spikes: 3, h: 3 } } ] } ] },
  });
}
/* what the late districts drop, before and after their arc is finished */
const LATE_LOOT = { base: { Common: 10, Uncommon: 20, Rare: 30, Epic: 24, Legendary: 8, Mythic: 5, Unreal: 2, Secret: 1 }, cleared: { Common: 4, Uncommon: 12, Rare: 26, Epic: 28, Legendary: 13, Mythic: 9, Unreal: 5, Secret: 3 } };
Object.assign(DISTRICT_DATA, {
  ash: { name: 'The Ash Dunes', kanji: '灰', band: [23, 35], fog: ['#565a80', .0105], hemi: ['#aab4ea', '#5a5470', 1.35], sun: ['#dfe6ff', 2.2, [-7, 20, -16]], weather: 'ash', bounds: [-30, 30, -46, 50],
    spawn: [0, 41.5, Math.PI], arena: { c: [0, -20], r: 15.5 }, bossSpot: [0, -31],
    npcs: [ { id: 'akaneA', look: 'akane', who: 'akane', at: [3.6, 38.6], yaw: -.8, idle: 'idleArms' }, { id: 'rikuA', look: 'riku', who: 'riku', at: [-3.4, 40.4], yaw: 1.6, idle: 'idleHip' }, { id: 'sumire', look: 'salvager', at: [-6.6, 36.2], yaw: 1.2, idle: 'idleStand' }, { id: 'kurodaA', look: 'kuroda', who: 'kuroda', at: [2.2, 14.6], yaw: .4, idle: 'idleStand', needs: 'crownfell', until: 'spireway' }, { id: 'vesperaA', look: 'vespera', who: 'vespera', at: [-1.2, 13.4], yaw: .5, idle: 'idleStand', needs: 'crownfell', away: [['crossed', 'ending']] } ],
    spots: [ { id: 'back', at: [0, 47.4], r: 3, label: 'Return to Shirono Sanctum', act: 'gate', to: 'shirono' }, { id: 'camp', at: [1.9, 42.6], r: 1.8, label: 'Rest by the fire', act: 'ramen' }, { id: 'pit', at: [0, 1], r: 3, label: 'Take a bounty on the gleaners', act: 'hunt' }, { id: 'kurogane', at: [15.4, -36.2], r: 3.2, label: 'Take the ash road to the Spire', act: 'gate', to: 'kurogane', needs: 'spireway', shut: 'The iron door is bolted from the far side.' } ],
    civilians: 0, roam: { enemy: 'gleaner', n: 3, at: [[-9.5, 3], [9, 15], [9.5, -1.5]], respawn: 30 }, hunt: { title: 'Bounty on the gleaners', pools: [['gleaner', 'gleaner', 'gleaner', 'crownguard'], ['crownguard', 'crownguard', 'gleaner', 'gleaner'], ['crownguard', 'crownguard', 'captain']] }, loot: LATE_LOOT },
  kurogane: { name: 'Kurogane Spire', kanji: '鋼', band: [36, 48], fog: ['#22314a', .0115], hemi: ['#9dbbe8', '#33405a', 2.9], sun: ['#b9d6ff', 3.2, [-10, 24, 12]], weather: 'rain', bounds: [-24, 24, -46, 48],
    spawn: [0, 40, Math.PI], arena: { c: [0, -20], r: 14 }, bossSpot: [0, -30],
    npcs: [ { id: 'rikuK', look: 'riku', who: 'riku', at: [3.4, 35.4], yaw: -.6, idle: 'idleHip' }, { id: 'akaneK', look: 'akane', who: 'akane', at: [-3.2, 37.4], yaw: 1.3, idle: 'idleArms' }, { id: 'genzo', look: 'engineer', at: [-8.4, 32.4], yaw: .8, idle: 'idleStand' }, { id: 'isoriK', look: 'captain', who: 'isori', at: [5.4, 11.6], yaw: -.7, idle: 'idleStand', needs: 'recalled', until: 'dreamway' } ],
    spots: [ { id: 'back', at: [0, 46.5], r: 3, label: 'Return to the Ash Dunes', act: 'gate', to: 'ash' }, { id: 'shelter', at: [-9.6, 35.4], r: 2.2, label: 'Warm up under the tarp', act: 'ramen' }, { id: 'relay', at: [0, 1], r: 3, label: 'Take a relay to break', act: 'hunt' }, { id: 'dream', at: [0, -36.6], r: 3, label: 'Step into the crack', act: 'gate', to: 'dream', needs: 'dreamway', shut: 'Lightning crawls over the great coil. There is nothing behind it yet.' } ],
    civilians: 0, roam: { enemy: 'livewire', n: 3, at: [[-11, 13], [11, 8], [-10.5, 4]], respawn: 30 }, hunt: { title: 'Break the relay', pools: [['livewire', 'livewire', 'livewire', 'foreman'], ['foreman', 'foreman', 'livewire', 'livewire'], ['foreman', 'foreman', 'captain']] }, loot: LATE_LOOT },
  dream: { name: 'The Fractured Dream', kanji: '夢', band: [49, 60], fog: ['#c9c6be', .0105], bloom: [.16, 1], hemi: ['#ffffff', '#b8b4ac', .75], sun: ['#fff8ee', 1.15, [12, 24, 10]], weather: 'ink', bounds: [-24, 24, -46, 48],
    spawn: [0, 40, Math.PI], arena: { c: [0, -20], r: 15 }, bossSpot: [0, -31],
    npcs: [ { id: 'akaneN', look: 'akane', who: 'akane', at: [3.2, 36], yaw: -.6, idle: 'idleArms' }, { id: 'rikuN', look: 'riku', who: 'riku', at: [-3.4, 34.6], yaw: 1, idle: 'idleHip' }, { id: 'riderN', look: 'civilian', who: 'rider', at: [4.2, 14.4], yaw: -.5, idle: 'idleStand', until: 'ending' }, { id: 'kurodaN', look: 'kuroda', who: 'kuroda', at: [-2.4, -1.6], yaw: .4, idle: 'idleStand', needs: 'crossed', until: 'ending' }, { id: 'vesperaN', look: 'vespera', who: 'vespera', at: [2.6, -2.2], yaw: -.4, idle: 'idleStand', needs: 'crossed', until: 'ending' } ],
    spots: [ { id: 'back', at: [0, 46.2], r: 3, label: 'Climb back to Kurogane Spire', act: 'gate', to: 'kurogane' }, { id: 'pause', at: [-6, 31], r: 2, label: 'Catch your breath', act: 'ramen' }, { id: 'draft', at: [6.2, 3], r: 2.6, label: 'Cross out a draft', act: 'hunt' } ],
    civilians: 0, roam: { enemy: 'blot', n: 3, at: [[-9, 14], [9, 9], [-9, 3]], respawn: 30 }, hunt: { title: 'Cross out a draft', pools: [['blot', 'blot', 'blot', 'redactor'], ['redactor', 'redactor', 'blot'], ['redactor', 'redactor', 'blot', 'blot']] }, loot: LATE_LOOT },
});

/* ---- the quests ---- */
STORY_ARC_DATA.push(
  { id: 3, title: 'The Graveyard of Cards', district: 'ash', levels: 'Lv 23–35', boss: 'Vespera, The Hollow Crown', playable: true, quest: 'What They Threw Away', unlocks: 'The third tier of the skill tree. The road to the Spire.',
    text: 'A moonlit desert of pale quartz behind the citadel, where the Syndicate dumps what is left of the Awakened. The cards here hum. Somebody has been listening to them for nine years.',
    steps: [
      { type: 'talk', in: 'shirono', npc: 'isori', text: 'Ask Isori about the gate behind the court', xp: 1100, flag: 'ashway', lines: [
        ['isori', 'The gate past the court is for the carts. They go out full and come back empty. Captains are not told what is in them.'], ['renji', 'And you never asked.'],
        ['isori', 'I asked once. Soryu told me it was ash.'], ['isori', 'I have found the entry that replaced your teacher’s. Nine years ago, same hand, same ink. The name is Vespera. The place is the dunes.'], ['renji', 'Then that’s where I’m going. Open it.'] ] },
      { type: 'talk', npc: 'akane', text: 'Find Akane at the salvagers’ camp in the Ash Dunes', xp: 1250, lines: [
        ['akane', 'Look at it. Every one of those was in somebody’s hand.'], ['renji', 'How many?'], ['akane', 'I stopped at four hundred. That was the first hill.'],
        ['akane', 'The people camping here dig for cards. They say something started digging back. I’m staying with the hurt ones. Go, before they lose another.'] ] },
      { type: 'slay', at: [0, 23], enemies: ['gleaner', 'gleaner', 'gleaner', 'gleaner'], text: 'Drive the gleaners off the salvagers’ dig', fight: 'Clear the dig', xp: 1550,
        say: [['renji', 'They’re not eating anybody. They’re sorting. Swords there, spears there.'], ['renji', 'And picking out the cards that still glow. Not tonight.']],
        after: [['renji', 'This card just... said something.'], ['renji', 'There’s nobody else out here. Somebody at that camp knows why. The one who never looks up.']] },
      { type: 'talk', npc: 'sumire', text: 'Ask the salvager who listens to cards', xp: 1550, reward: ['a:scarf'], lines: [
        ['sumire', 'Sumire. I dig. I used to sell what I dug. Then one of them asked me what day it was.'], ['renji', 'The cards are alive?'],
        ['sumire', 'The bright ones are people. All of them that would fit, pressed flat. Yours too. Go on, listen to it. It likes you, if that helps.'], ['renji', '...It knows my name.'],
        ['sumire', 'A girl walked in here nine years ago with somebody else’s number on her sleeve. She was supposed to be pressed like the rest. She sat down with them instead, and she never got up. The Hollow Crown, they call her now.'], ['renji', 'Vespera.'], ['sumire', 'She keeps the carts away from them. She will think you are a cart.'] ] },
      { type: 'slay', at: [0, 4], enemies: ['crownguard', 'crownguard', 'gleaner', 'gleaner'], text: 'Get past the guard before the ring', fight: 'Break the guard', xp: 1700,
        say: [['crownguard', 'No more carts. The crown has said it. Nothing else leaves the sand.'], ['renji', 'I’m not here to take them. I’m here about Kuroda.'], ['crownguard', 'Then you are here to take her.']],
        after: [['renji', 'There was nobody in the armour. Just a card, tucked in where the heart goes.'], ['renji', 'They volunteered. She didn’t make them.'], ['renji', 'Back in the sand, then. Standing up.']] },
      { type: 'boss', enemy: 'vespera', text: 'Reach the Hollow Crown in the ring of columns', at: [0, -20], reward: ['s:requiem'], points: 3, xp: 2000, flag: 'crownfell',
        after: [['vespera', 'You put my guard back in the sand. Standing up. Carts do not do that.'], ['renji', 'Kuroda’s been sitting at a shrine for nine years. Waiting for the page to turn back.'], ['vespera', 'He was meant to forget me. That was the entire point.'], ['renji', 'He never even told me you existed. He just gets quiet and says “students”.'], ['vespera', '...Is he here?']] },
      { type: 'talk', npc: 'kuroda', text: 'Bring Kuroda and Vespera together', xp: 2150, flag: 'spireway', points: 2, lines: [
        ['kuroda', 'You got tall.'], ['vespera', 'You got old. I told you not to wait.'], ['kuroda', 'You told me a great many things. You were twenty. I was supposed to be the one who went.'],
        ['vespera', 'Then listen now, teacher. The carts do not stop here. They take the brightest ones up the iron road, to the Spire, and burn them to keep the lights on.'], ['renji', 'What lights?'], ['vespera', 'All of them. Every lamp in your city.'],
        ['kuroda', 'I can teach you the last of it now. I was never sure I had the right. Go on. I will sit with her a while.'] ] } ] },
  { id: 4, title: 'The Storm Battery', district: 'kurogane', levels: 'Lv 36–48', boss: 'Raizen, The Severed King', playable: true, quest: 'The Lights Stay On', unlocks: 'The crack in the sky above the Spire.',
    text: 'A gutted steel skyscraper in a storm that never moves. It burns cards to drink the nightmares of the sleeping city below, and one man has stood at the top of it for eleven years so that nobody would wake up.',
    steps: [
      { type: 'talk', npc: 'riku', text: 'Take the ash road and meet Riku in Kurogane Spire', xp: 1950, lines: [
        ['riku', 'My hair’s standing up. That’s not a mood, that’s the floor.'], ['renji', 'Where are we?'], ['riku', 'Under the city. Or over it. I can see the ward from that window, and it’s upside down in the rain.'],
        ['akane', 'Every flash, a cart empties into the big coil. I counted eleven since we got here.'], ['riku', 'So go break the big coil. My wraps short out in here, so it has to be you. Simple night, for once.'] ] },
      { type: 'slay', at: [0, 23], enemies: ['livewire', 'livewire', 'livewire', 'livewire'], text: 'Cut through the loose current on the lower deck', fight: 'Ground the livewires', xp: 2200,
        say: [['renji', 'These were cards an hour ago. It burns them, and this is what drips off.'], ['renji', 'I’m not leaving them like this.']],
        after: [['renji', 'Somebody’s whistling. Up here. In this.'], ['renji', 'Under the tarp. Human. He’s got a lunchbox.']] },
      { type: 'talk', npc: 'genzo', text: 'Talk to the man with the lunchbox', xp: 2200, reward: ['a:mask'], lines: [
        ['genzo', 'Genzo, maintenance. Thirty-one years. Don’t touch the blue lines. Don’t touch the copper either.'], ['renji', 'You keep this thing running?'],
        ['genzo', 'I keep it from exploding. There’s a difference, and the difference is about nine million people.'], ['genzo', 'It pulls the nightmares off the city every night, so nobody dreams the same dream at once. If they ever did, something would hear them. That’s what the king says.'],
        ['renji', 'And it runs on people.'], ['genzo', 'It used to run on lightning. Then the storm got tired. He never told us what went in the carts. I knew, though. You know a thing like that.'], ['renji', 'Show me where to cut it.'] ] },
      { type: 'slay', at: [0, 4], enemies: ['foreman', 'foreman', 'livewire', 'livewire'], text: 'Break the relay crew feeding the coil', fight: 'Stop the relay crew', xp: 2400, flag: 'recalled',
        say: [['foreman', 'Shift isn’t over. Put your hands on the rail, or get off my floor.'], ['renji', 'Your cart’s talking. Can’t you hear it?'], ['foreman', 'You learn not to.']],
        after: [['renji', 'White coats on the stair. A lot of them. I’ve got maybe one more fight in me.'], ['renji', 'Wait. That’s Isori in front.']] },
      { type: 'talk', npc: 'isori', text: 'Hear what Isori brought up the stair', xp: 2400, reward: ['s:eclipse'], lines: [
        ['isori', 'The order was to bring every captain and stop you. I brought every captain.'], ['renji', 'Isori. Finish that sentence quickly.'],
        ['isori', 'I read them the names first. All the way up. Four hundred steps. By the two hundredth, they were reading with me.'], ['isori', 'They are taking the carts back down. Nobody else is burned tonight. That leaves the king with one floor of lightning and no fuel.'], ['renji', 'Thank you.'], ['isori', 'Do not thank me. Go and be quick. When it starves, it will take from him.'] ] },
      { type: 'boss', enemy: 'raizen', text: 'Face the king at the great coil', at: [0, -20], reward: ['s:kingbolt'], points: 3, xp: 2650,
        after: [['raizen', 'Eleven years. I cut my own name off so that it could not call me down. Do you know what you have switched off?'], ['renji', 'A furnace full of people.'], ['raizen', 'Yes. And a lullaby. Look up.'], ['renji', '...The sky’s got a crease in it.'], ['raizen', 'They are all dreaming at once now. It has heard them. Somebody will have to go and answer.']] },
      { type: 'talk', npc: 'genzo', text: 'Ask Genzo what is happening to the coil', xp: 2650, flag: 'dreamway', points: 2, lines: [
        ['genzo', 'She’s off. First quiet I’ve heard since I was twenty-eight. Listen to that. That’s just rain.'], ['renji', 'And the crack?'],
        ['genzo', 'Not mine. Doesn’t show on any drawing I’ve got. But there’s a red line running into it, look, and it starts at your sleeve.'], ['renji', 'The nightmare. Same one, every week since I was a kid. White city, black windows.'],
        ['genzo', 'Then you’re the only one who knows the way. I’ll keep the door open. Thirty-one years, I can hold a door.'] ] } ] },
  { id: 5, title: 'The Monochrome Core', district: 'dream', levels: 'Lv 49–60', boss: 'The Nameless Architect', playable: true, quest: 'The Last Page', unlocks: 'Every district, bounty and rematch stays open.',
    text: 'The veil breaks and drops Renji into the ink city from his nightmare, where nine million sleepers are walking the same street. At its centre waits the one who drew it, and a choice.',
    steps: [
      { type: 'talk', npc: 'akane', text: 'Step into the crack and find the others', xp: 2450, lines: [
        ['akane', 'You’re in colour. We all are. Nothing else is.'], ['renji', 'This is it. This is the one I always wake up from.'], ['akane', 'You used to call me after. At four in the morning. You’d say it was about homework.'],
        ['renji', '...It was never about homework.'], ['akane', 'I know. I did your homework anyway. Follow the red thread. It’s tied to your sleeve, so it has to be you. I’ll hold this end.'] ] },
      { type: 'slay', at: [0, 23], enemies: ['blot', 'blot', 'blot', 'blot'], text: 'Follow the red thread through the ink', fight: 'Wipe the street clean', xp: 2650,
        say: [['renji', 'The puddles have eyes.'], ['renji', 'They come out when you look at them. So look at them.']],
        after: [['renji', 'There are people in the windows. Walking. They’re all asleep.'], ['renji', 'That one’s got a bike helmet on. I know that helmet.']] },
      { type: 'talk', npc: 'rider', text: 'Talk to the sleeper with the helmet', xp: 2650, lines: [
        ['rider', 'Oh, hey. Bowl’s on the house, remember? Funny place for a delivery.'], ['renji', 'You’re dreaming. You know that?'], ['rider', 'Figured. My street doesn’t go up like that.'],
        ['rider', 'Everyone I pass is having the same one. There’s somebody at the end of the road, drawing us. When they don’t like one, they cross it out, and that person goes and stands with the cards.'], ['renji', 'Go back to bed. I’ll handle the end of the road.'], ['rider', 'Can’t. I’m on shift tomorrow. So make it quick, okay?'] ] },
      { type: 'slay', at: [0, -1], enemies: ['redactor', 'redactor', 'blot', 'blot'], text: 'Stop the Redactors crossing people out', fight: 'Stop the Redactors', xp: 2900, flag: 'crossed',
        say: [['redactor', 'Sato, Renji. Listed as a dreamer. Listed as a mistake. Hold still.'], ['renji', 'You’ve got the wrong list.']],
        after: [['renji', 'Those coats had nobody in them at all. Not even a card.'], ['renji', 'Somebody’s standing by the clock. No, two of them. Is that... Kuroda?']] },
      { type: 'talk', npc: 'kuroda', text: 'Meet the ones who came after you', xp: 2900, reward: ['s:eclipse'], points: 2, lines: [
        ['kuroda', 'Nine years I would not leave that shrine. Then somebody tells me there is a door open upstairs.'], ['vespera', 'Every card in the dunes is awake. They are holding the sleepers still, so that nobody else can be crossed out. They cannot do it for long.'],
        ['kuroda', 'It will talk to you. It is very reasonable. It drew the veil so that people would not have to see, and it has never once asked them.'], ['renji', 'Then I’ll ask.'], ['kuroda', 'You look first. I always said so.'] ] },
      { type: 'boss', enemy: 'architect', text: 'Answer the Architect at the centre of the clock', at: [0, -20], reward: ['s:lastpage'], points: 3, xp: 3600,
        after: [['architect', 'Correct. Again. I drew you to stop there, and you did not stop.'], ['renji', 'You could have shown them. All of it. From the start.'], ['architect', 'I did, once. They stopped going outside. So I drew a veil, and somebody had to stand behind it, and somebody had to be spent. It balanced.'],
          ['renji', 'It balanced for you.'], ['architect', 'The pen is on the floor. Tear the page, and they will see everything, with nobody to tell them how. Or pick it up, and draw it better than I did. It needs a hand either way. It cannot be mine.']] },
      { type: 'choice', at: [0, -20], text: 'Decide what happens to the Veil', points: 0 } ] },
);

/* the last decision of the story, and what follows from each answer */
const ENDING_DATA = {
  shatter: { kanji: '破', name: 'Shatter the Veil', text: 'Everyone will see what you see. Nobody is spent to keep it quiet again.', title: 'The Veil is gone',
    lines: [['renji', 'No more pages.'], ['akane', 'They’ll be terrified.'], ['renji', 'So was I. Then you turned up with charms.'], ['riku', 'Nine million people waking up at once. We are going to be so busy.'], ['architect', 'Then I may finally put it down.']],
    after: [['akane', 'It’s morning. An actual one. People are standing in the street, pointing at things.'], ['riku', 'An old lady just hit a Hollowed with an umbrella. I think we’re going to be fine.'], ['kuroda', 'Forty people at the shrine since dawn, asking me to teach them. I shall need a bigger shrine.'], ['renji', 'I’ve got a closing shift tonight.'], ['akane', 'I know. I’ll walk you.']] },
  control: { kanji: '継', name: 'Take up the pen', text: 'The Veil stays, and you hold it. No carts, no pens, no names crossed out.', title: 'The Veil is yours',
    lines: [['renji', 'Then I’ll hold it. And I’m not doing it from in here.'], ['akane', 'Renji. That’s forever.'], ['renji', 'It’s one shift at a time. You’ll both tell me when I’m getting it wrong.'], ['riku', 'Daily. Loudly.'], ['architect', 'I never thought to have somebody check the work.']],
    after: [['akane', 'Everyone slept through it. Nine million people, and the only thing on the news is the weather.'], ['riku', 'It stopped raining. That’s your fault, isn’t it?'], ['renji', 'I drew the clouds a bit smaller.'], ['kuroda', 'No carts came through last night. First time in nine years I have heard the crickets.'], ['akane', 'You have ink on your hands. Here. Hold still.']] },
};

/* ---- everyday talk in the new places. `if`: a story flag, or the ending that was chosen ---- */
DIALOGUE_DATA.akane.push({ if: 'crownfell', gives: 'charm', lines: [['akane', 'I put the charms I overbought on some of the swords out there. Don’t tell Riku.']] }, { if: 'ending', gives: 'charm', lines: [['akane', 'We could get ramen. As in, both of us, at a table. Not over a body.'], ['renji', 'Is that a date?'], ['akane', 'It’s RAMEN. ...Yes.']] });
DIALOGUE_DATA.riku.push({ if: 'spireway', lines: [['riku', 'I asked my card who they were. She ran a bakery. She says I punch like I’m apologising.']] }, { if: 'ending', lines: [['riku', 'So we saved the world and I still owe the ward eleven months of parking fines.']] });
DIALOGUE_DATA.kuroda.push({ if: 'crownfell', lines: [['kuroda', 'She takes sugar in her tea now. Nine years, and that is what I cannot get over.']] });
DIALOGUE_DATA.isori.push({ if: 'recalled', lines: [['isori', 'Thirty-one families found. Two of them slammed the door. I will go back to those two next week.']] });
DIALOGUE_DATA.rider.push({ if: 'shatter', lines: [['rider', 'So THAT’S what’s been knocking over my bike. I waved at it. It waved back.']] }, { if: 'control', lines: [['rider', 'Slept like a rock. Weird dream, though. You were in it, you owed me for a bowl.']] });
Object.assign(DIALOGUE_DATA, {
  sumire: [ { lines: [['sumire', 'This one was a dentist. He keeps asking whether anyone is flossing. Nobody is flossing, dear, you are in a desert.']] }, { lines: [['sumire', 'I used to get eight thousand yen for a bright one. I think about that most nights.']] } ],
  vespera: [ { lines: [['vespera', 'They argue about the weather. There is no weather here. It has been going on for six years.']] }, { lines: [['vespera', 'I was a terrible student. He will not tell you that. Ask him about the roof.']] } ],
  genzo: [ { lines: [['genzo', 'My wife thinks I work in elevators.']] }, { lines: [['genzo', 'You hear a hum, step left. You hear a click, well. You won’t be stepping anywhere.']] } ],
});
LORE_DATA.push(
  ['The Ash Dunes', 'Where the carts go. Every weapon the Syndicate could not use, and every card too dim to sell, is tipped out under the same moon.'],
  ['What a bright card is', 'Combat memory is only the part that is easy to read. A Mythic or Unreal card is the whole person, pressed flat, and most of them are still awake.'],
  ['Vespera', 'Kuroda’s last student. At twenty she wrote her own name over his in the ledger. She was sent to the dunes to be pressed, and sat down with the cards instead.'],
  ['Sumire', 'A salvager of forty-four who used to sell what she dug up. She stopped the day one of them asked her what day it was.'],
  ['The Storm Battery', 'Kurogane Spire drinks the nightmares of the sleeping city, so that nine million people never dream the same dream at once. For eleven years it has burned cards to do it.'],
  ['Raizen', 'The Spire’s king cut away his own name so that whatever listens in the dream could not call him by it. He knew what was in the carts. He thought the sum came out right.'],
  ['The Architect', 'Nobody drew the Architect. It drew the veil, the Syndicate and the ledger, in that order, and has been correcting them ever since.'],
);
