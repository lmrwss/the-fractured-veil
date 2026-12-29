import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js'; // three renamed RGBELoader to HDRLoader in r180
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { VRMLoaderPlugin, VRMUtils, VRMHumanoid, VRMSpringBoneManager, VRMSpringBoneJoint } from '@pixiv/three-vrm';

/* =====================================================================================
   1. DATA TABLES. The engine only reads these; it never branches on a specific skill,
   weapon, accessory or enemy id. To add content, add a row.

   Every attack (player skill, enemy skill, ally skill) is a TIMELINE of ops:
     { t: seconds, op: 'name in ACTION_OPS', ...params }   plus  n / every  to repeat.
   ===================================================================================== */
const COMBAT = {
  chainWindow: 4, chainBonus: 1.25, critMul: 1.75, critBase: 0.08, impactFrame: 0.15,
  spRegen: 5, runSpeed: 6.6, sprintSpeed: 10, jumpSpeed: 7, dashTime: 0.26, dashDist: 5.2, dashRecharge: 1.1, dashCharges: 3, perfectWindow: 0.24,
  maxLevel: 60, xpNext: l => Math.round(70 + l * 46),
  playerHP: l => 240 + l * 26, playerATK: l => 18 + l * 3.6, enemyScale: l => 1 + (l - 1) * 0.17, enemyAtkScale: l => 1 + (l - 1) * 0.1,
};
/* multipliers on the enemy tables. `foe` is everyone but the bosses, who are hard enough to need less.
   pace: time between attacks. crowd: how many may attack at once */
const DIFFICULTY_DATA = {
  easy:   { name: 'Easy', desc: 'Enemies hit softer and wait longer between attacks.', foe: { hp: 1.2, atk: .65, poise: 1, pace: 1.2 }, boss: { hp: .7, atk: .7, poise: 1, pace: 1.2 }, crowd: 2 },
  normal: { name: 'Normal', desc: 'Enemies take real work. Dodging matters.', foe: { hp: 1.7, atk: .95, poise: 1.4, pace: .85 }, boss: { hp: .95, atk: .95, poise: 1, pace: 1 }, crowd: 2 },
  hard:   { name: 'Hard', desc: 'Enemies last longer, hit harder and attack three at a time.', foe: { hp: 2.2, atk: 1.3, poise: 1.8, pace: .7 }, boss: { hp: 1.2, atk: 1.2, poise: 1.2, pace: .85 }, crowd: 3 },
};
const RARITY = {
  Common:    { rank: 0, color: '#c9c6bd', ink: 5,   craft: 20 },
  Uncommon:  { rank: 1, color: '#6fd08a', ink: 9,   craft: 35 },
  Rare:      { rank: 2, color: '#5aa9ff', ink: 16,  craft: 60 },
  Epic:      { rank: 3, color: '#c27bff', ink: 30,  craft: 110 },
  Legendary: { rank: 4, color: '#ffb13d', ink: 60,  craft: 220 },
  Mythic:    { rank: 5, color: '#3df0b0', ink: 95,  craft: 360 },
  Unreal:    { rank: 6, color: '#8f6bff', ink: 140, craft: 520 },
  Secret:    { rank: 7, color: '#ffffff', ink: 200, craft: 900 },
};
const TRANSFORM_MIN_RANK = RARITY.Legendary.rank;   // only these rarities may carry a `mode`

const WEAPON_DATA = {
  katana: { name: 'Kurosawa Katana', type: 'Sword', rarity: 'Common', kanji: '刀', mesh: 'katana', atk: 1, idle: 'idleSword', run: 'trail',
    desc: 'Left on the pavement the night the veil snapped. It remembers how to cut.', play: 'Wide cuts and good reach. Its cards throw blades of light and fire.', trail: ['#dff2ff', '#5aa0ff'],
    combo: [
      { clip: 's1', dur: .46, hit: .15, r: 2.9, a: 150, m: .85, lunge: 1.1, slash: { roll: 14, dir: 1 }, sfx: 'swing' },
      { clip: 's2', dur: .46, hit: .14, r: 2.9, a: 150, m: .95, lunge: 1.1, slash: { roll: -18, dir: -1 }, sfx: 'swing' },
      { clip: 's3', dur: .64, hit: .22, r: 3.3, a: 110, m: 1.55, lunge: 1.9, kb: 7, slash: { roll: 82, dir: -1, r: 3 }, sfx: 'swingHeavy', stop: .07 } ] },
  staff: { name: 'Ashen Spirit Staff', type: 'Staff', rarity: 'Uncommon', kanji: '杖', mesh: 'staff', atk: 1.25, ranged: true, idle: 'idleStaff', run: 'trail',
    desc: 'Burnt shrine cedar. The rings still chime when something is listening.', play: 'Ranged spirit bolts and a piercing wave that keep enemies at distance. Its cards control the whole arena.', trail: ['#fff4c9', '#e8a83c'],
    combo: [
      { clip: 's1', dur: .44, hit: .14, m: .8, mobile: .35, proj: { kind: 'bolt', inkPool: 'staff', speed: 30, life: .65, r: .62, homing: 6, c1: '#ecfff9', c2: '#24e09f', kb: 1.4, stop: .02, y: 1.25 }, sfx: 'swing' },
      { clip: 's2', dur: .44, hit: .14, m: .45, mobile: .35, proj: { kind: 'bolt', inkPool: 'staff', reps: 2, every: .05, alt: .34, speed: 32, life: .65, r: .56, homing: 7, c1: '#ecfff9', c2: '#24e09f', kb: 1.2, stop: .018, y: 1.25 }, sfx: 'swing' },
      { clip: 'slam', dur: .66, hit: .24, m: 1.45, kb: 6, proj: { kind: 'crescent', inkPool: 'staff', speed: 26, life: .72, r: 1.55, pierce: true, c1: '#ecfff9', c2: '#24e09f', roll: 10, dust: true, kb: 6, poise: 26, stop: .05, shake: .28, y: 1.15 }, sfx: 'thud', stop: .05 } ] },
  wraps: { name: 'Iron Wraps', type: 'Gauntlets', rarity: 'Uncommon', kanji: '拳', mesh: 'gauntlets', atk: 1.3, idle: 'idleFist', run: 'pump',
    desc: 'Cloth, iron plate and somebody else’s broken knuckles.', play: 'The fastest hands and the shortest reach. Its cards close the gap and hit hard.', trail: ['#c9fbff', '#2fd6ff'],
    combo: [
      { clip: 'p1', dur: .32, hit: .1, r: 2.1, a: 100, m: .6, lunge: .9, punch: 1, sfx: 'punch' },
      { clip: 'p2', dur: .34, hit: .11, r: 2.1, a: 100, m: .7, lunge: .9, punch: 1, sfx: 'punch' },
      { clip: 'p3', dur: .56, hit: .19, r: 2.5, a: 120, m: 1.5, lunge: 1.5, kb: 8, punch: 1.7, sfx: 'punchHeavy', stop: .08 } ] },
};

/* Renji carries one weapon, chosen before the opening. Its four cards, in story order: opener, breaker,
   finisher, then the strongest. Rewards name them 'c:0' to 'c:3', so every weapon gets a card it can use. */
const CARD_SET = { katana: ['crescent', 'solar', 'severing', 'ninefold'], staff: ['snap', 'frost', 'starfall', 'singularity'], wraps: ['piston', 'volt', 'blackflash', 'overclock'] };

/* Awakening / transformation modes, referenced by skills of Legendary rarity or higher. */
const MODE_DATA = {
  ninefold:  { name: 'Nine-Fold Wrath', dur: 15, atk: 1.2, meleeArcs: 3, aura: ['#ffd35a', '#17c98a'], trail: ['#fff3b0', '#1fe39b'], attach: 'blades', emit: { c: ['#ffd35a', '#3df0b0'], every: .05, size: .1 } },
  overclock: { name: 'Overclock: Pulse', dur: 15, atk: 1.25, speed: 1.4, dash: 1.4, aura: ['#ff5040', '#8c0a1e'], trail: ['#ffe2d6', '#ff2a3a'], steam: true, emit: { c: ['#ff6a4a', '#d8203a'], every: .06, size: .09 } },
  residue:   { name: 'Null Residue', dur: 6, atk: 1.15, aura: ['#9a6bff', '#1b0b3a'], trail: ['#d9c6ff', '#6a2cff'], emit: { c: ['#8f6bff', '#2a1360'], every: .07, size: .1 } },
  eclipse:   { name: 'Pale Eclipse', dur: 10, atk: 1.35, enemyTime: .2, sky: 'ink', impactEveryHit: true, aura: ['#ffffff', '#111111'], trail: ['#ffffff', '#0a0a0a'], emit: { c: ['#ffffff', '#111111'], every: .05, size: .1, ink: 1 } },
};

const SKILL_DATA = {
  crescent: { name: 'Crescent Rend', type: 'Sword', rarity: 'Common', tag: 'Opener', cd: 3.5, sp: 12, kanji: '月', icon: 'crescent', c: ['#e6f6ff', '#4f9dff'], clip: 'cleaveUp', dur: .6, free: .42,
    desc: 'A wide diagonal sweep that throws a compressed crescent through everything in line.',
    timeline: [ { t: .04, op: 'sfx', id: 'crescent' }, { t: .12, op: 'lunge', d: 1.2, dur: .14 },
      { t: .15, op: 'slash', r: 3.1, w: .55, arc: 230, roll: 36, dir: 1, c1: '#ffffff', c2: '#4f9dff', life: .32 },
      { t: .16, op: 'strike', shape: 'cone', r: 3.2, a: 170, m: 1.0, kb: 3, stop: .05, shake: .25, fx: 'cut' },
      { t: .17, op: 'proj', kind: 'crescent', speed: 25, life: .62, r: 1.7, m: 1.4, pierce: true, c1: '#ffffff', c2: '#4f9dff', roll: 32, dust: true } ] },
  solar: { name: 'Solar Wheel', type: 'Sword', rarity: 'Rare', tag: 'Breaker', cd: 8, sp: 26, kanji: '炎', icon: 'wheel', c: ['#ffd27a', '#ff4a1c'], clip: 'wheel', dur: .95, free: .8,
    desc: 'Leap and turn a full circle of fire. Embers keep falling after you land.',
    timeline: [ { t: 0, op: 'sfx', id: 'solar' }, { t: .06, op: 'leap', v: 6.4 }, { t: .06, op: 'lunge', d: 3, dur: .5 },
      { t: .16, op: 'slash', r: 2.7, w: .85, arc: 350, roll: 90, dir: -1, c1: '#fff0b8', c2: '#ff4a1c', life: .55, flame: 1, ink: 1, y: .8 },
      { t: .24, op: 'slash', r: 3.2, w: .7, arc: 330, roll: 74, dir: -1, c1: '#ffc46a', c2: '#e02612', life: .55, flame: 1, ink: 1, y: .8 },
      { t: .12, op: 'burst', n: 10, every: .07, reps: 7, c: ['#ffcf6a', '#ff5a1f', '#ff2a10'], speed: 5, size: .13, life: .9, up: 2.4, grav: -3, y: 1.2 },
      { t: .22, op: 'strike', every: .15, reps: 3, shape: 'circle', r: 3.3, off: .8, m: .75, kb: 1.5, stop: .025, shake: .2, fx: 'fire' },
      { t: .68, op: 'strike', shape: 'circle', r: 3.9, off: 1, m: 1.9, kb: 7, stop: .1, shake: .7, fx: 'fire', sfx: 'boom' },
      { t: .68, op: 'ring', r: 4.6, c: '#ff7a2a', life: .5, off: 1 }, { t: .68, op: 'burst', n: 46, c: ['#ffcf6a', '#ff5a1f', '#ff2a10'], speed: 9, size: .16, life: 1.3, up: 5, grav: -8, off: 1, y: .3 } ] },
  severing: { name: 'Severing Gale', type: 'Sword', rarity: 'Epic', tag: 'Finisher', cd: 11, sp: 34, kanji: '断', icon: 'grid', c: ['#ffffff', '#ff2a44'], clip: 'flick', dur: .62, free: .4,
    desc: 'One lazy flick. A wire grid closes on every enemy ahead, then opens a quarter second later.',
    timeline: [ { t: .1, op: 'sfx', id: 'severSoft' }, { t: .12, op: 'slash', r: 2.4, w: .12, arc: 160, roll: 10, dir: -1, c1: '#ffffff', c2: '#ff2a44', life: .2 },
      { t: .14, op: 'grid', r: 10, a: 130, max: 7, delay: .25, m: 3.3, c1: '#ffffff', c2: '#ff2a44', sfx: 'severBurst' } ] },
  ninefold: { name: 'Nine-Fold Wrath', type: 'Sword', rarity: 'Mythic', tag: 'Awakening', cd: 40, sp: 40, kanji: '九', icon: 'blades', c: ['#ffe07a', '#17c98a'], clip: 'awaken', dur: .95, free: .85, mode: 'ninefold',
    desc: 'For 15 seconds spectral blades orbit behind you and every melee slash lands three times.',
    timeline: [ { t: .1, op: 'sfx', id: 'ninefold' }, { t: .3, op: 'mode' }, { t: .3, op: 'awakenBurst', c1: '#ffd35a', c2: '#17c98a' }, { t: .3, op: 'strike', shape: 'circle', r: 5, m: 1, kb: 9, poise: 30, stop: .08, shake: .9, fx: 'cut' } ] },

  snap: { name: 'Snap Volley', type: 'Staff', rarity: 'Common', tag: 'Opener', cd: 4, sp: 14, kanji: '閃', icon: 'bolt', c: ['#fffbe0', '#ffc62e'], clip: 'volley', dur: .72, free: .6, mobile: .75,
    desc: 'Six snapped bolts from alternating hands. You can keep strafing while you fire.',
    timeline: [ { t: .08, op: 'proj', every: .1, reps: 6, kind: 'bolt', speed: 30, life: .9, r: .55, m: .46, homing: 5, alt: .34, c1: '#fffdf0', c2: '#ffc62e', sfx: 'snap', smoke: true, y: 1.35 } ] },
  frost: { name: 'Frost Glacier', type: 'Staff', rarity: 'Rare', tag: 'Breaker', cd: 8, sp: 26, kanji: '氷', icon: 'ice', c: ['#eafcff', '#49b8ff'], clip: 'stomp', dur: .85, free: .65,
    desc: 'Stomp a wall of glacier out of the street in a wide cone. Breaks guard.',
    timeline: [ { t: .16, op: 'sfx', id: 'frost' }, { t: .26, op: 'shake', v: .6 }, { t: .26, op: 'spikes', kind: 'ice', pattern: 'cone', len: 9, a: 72, n: 46, h: 3.1, life: 1.25 },
      { t: .3, op: 'strike', shape: 'cone', r: 4, a: 100, m: 1.1, kb: 5, poise: 50, stop: .06, fx: 'ice', slow: 2.5 }, { t: .42, op: 'strike', shape: 'cone', r: 9.4, a: 84, m: 1.3, kb: 4, poise: 60, stop: .05, shake: .4, fx: 'ice', slow: 2.5 },
      { t: .3, op: 'burst', n: 34, c: ['#ffffff', '#bfeaff'], speed: 6, size: .85, life: 1.3, up: .8, grav: 0, kind: 'smoke', off: 3, y: .4 } ] },
  starfall: { name: 'Starfall Volley', type: 'Staff', rarity: 'Epic', tag: 'Finisher', cd: 12, sp: 36, kanji: '星', icon: 'spears', c: ['#fff6cf', '#ffb52e'], clip: 'floatCast', dur: 1.5, free: 1.3,
    desc: 'Hang a metre off the ground while golden gates rain twelve spears of light.',
    timeline: [ { t: 0, op: 'sfx', id: 'starfall' }, { t: .02, op: 'float', y: 1, dur: 1.35 }, { t: .1, op: 'portals', n: 6, life: 1.35, c1: '#fff6cf', c2: '#ffb52e' },
      { t: .34, op: 'spear', every: .075, reps: 12, r: 1.8, m: .42, range: 14, c1: '#fff9de', c2: '#ffb52e', sfx: 'spear' } ] },
  singularity: { name: 'Null Singularity', type: 'Staff', rarity: 'Unreal', tag: 'Finisher', cd: 26, sp: 58, kanji: '虚', icon: 'orb', c: ['#c9a6ff', '#5a1cff'], clip: 'collide', dur: 2.15, free: 2.0, mode: 'residue',
    desc: 'Crimson and cobalt meet in an open palm. What is left between them erases the street.',
    timeline: [ { t: 0, op: 'sfx', id: 'nullCharge' }, { t: 0, op: 'dim', v: .16, dur: 2.1 }, { t: .05, op: 'orbs', dur: .85, c1: '#ff2038', c2: '#2a5cff' },
      { t: .92, op: 'sfx', id: 'nullDrop' }, { t: .92, op: 'impact', v: 1 }, { t: .94, op: 'nullBeam', len: 19, r: 2.1, life: 1.1, c1: '#b98cff', c2: '#3a0c9c' },
      { t: .98, op: 'strike', every: .12, reps: 7, shape: 'line', len: 20, w: 2.6, m: .72, kb: 1.4, poise: 14, stop: .02, shake: .6, fx: 'null' }, { t: 1.86, op: 'strike', shape: 'line', len: 20, w: 3, m: 2.2, kb: 9, stop: .12, shake: 1, fx: 'null', sfx: 'boom' }, { t: 1.9, op: 'mode' } ] },

  piston: { name: 'Piston Flurry', type: 'Gauntlets', rarity: 'Common', tag: 'Opener', cd: 4, sp: 14, kanji: '連', icon: 'fists', c: ['#d6fdff', '#22cfff'], clip: 'flurry', dur: .95, free: .85, mobile: .25,
    desc: 'Twelve straight punches in under a second. The afterimages hit too.',
    timeline: [ { t: .02, op: 'lunge', d: 4.5, dur: .1, toTarget: 1.5 }, { t: .08, op: 'fists', every: .062, reps: 12, c: '#7cf0ff' }, { t: .08, op: 'sfx', every: .062, reps: 12, id: 'piston' }, { t: .1, op: 'strike', every: .062, reps: 12, shape: 'cone', r: 3, a: 62, m: .24, kb: .5, shake: .12, stop: .008, fx: 'blunt' } ] },
  volt: { name: 'Volt Palm', type: 'Gauntlets', rarity: 'Uncommon', tag: 'Breaker', cd: 7, sp: 20, kanji: '雷', icon: 'palm', c: ['#eaffff', '#38d8ff'], clip: 'voltDash', dur: .85, free: .72,
    desc: 'Stay low, drag lightning along the ground, and finish with a thunderclap.',
    timeline: [ { t: 0, op: 'sfx', id: 'voltCharge' }, { t: .1, op: 'lunge', d: 7.5, dur: .32, iframe: true, toTarget: 1.5 }, { t: .1, op: 'groundVolt', every: .03, reps: 11, c1: '#ffffff', c2: '#38d8ff' }, { t: .1, op: 'ghost', every: .07, reps: 5, c: '#38d8ff' },
      { t: .46, op: 'strike', shape: 'cone', r: 3.6, a: 130, m: 2.3, kb: 10, poise: 70, stop: .09, shake: .85, fx: 'volt', sfx: 'thunder' }, { t: .46, op: 'boltStar', n: 9, r: 4, c1: '#ffffff', c2: '#38d8ff', life: .3 }, { t: .46, op: 'ring', r: 4.5, c: '#7ce9ff', life: .35, off: 1.4 } ] },
  blackflash: { name: 'Black Flash Strike', type: 'Gauntlets', rarity: 'Rare', tag: 'Finisher', cd: 9, sp: 24, kanji: '黒', icon: 'crack', c: ['#ff3048', '#0a0508'], clip: 'straight', dur: .72, free: .56,
    desc: 'One honest straight, timed to the instant space gives way.',
    timeline: [ { t: .06, op: 'sfx', id: 'swingHeavy' }, { t: .14, op: 'lunge', d: 3.2, dur: .12, toTarget: 1.3 },
      { t: .25, op: 'sfx', id: 'blackflash' }, { t: .25, op: 'boltStar', n: 13, r: 4.6, c1: '#050205', c2: '#ff1230', life: .42, ink: 1, wide: 1.7 }, { t: .25, op: 'strike', shape: 'cone', r: 3, a: 100, m: 3.2, kb: 12, poise: 80, stop: .15, shake: 1, fx: 'black', impact: 1 } ] },
  overclock: { name: 'Overclock: Pulse', type: 'Gauntlets', rarity: 'Legendary', tag: 'Awakening', cd: 38, sp: 36, kanji: '脈', icon: 'heart', c: ['#ffd9cc', '#ff2a3a'], clip: 'awaken', dur: .95, free: .85, mode: 'overclock',
    desc: 'Force the heart past its limit for 15 seconds. Attacks 40% faster, longer dashes.',
    timeline: [ { t: 0, op: 'sfx', id: 'overclock' }, { t: .32, op: 'mode' }, { t: .32, op: 'awakenBurst', c1: '#ffb0a0', c2: '#ff2a3a' }, { t: .32, op: 'burst', n: 40, c: ['#ffffff', '#ffe6e0'], speed: 6, size: .9, life: 1.1, up: 3, grav: 1, kind: 'smoke', y: 1.4 }, { t: .32, op: 'strike', shape: 'circle', r: 4.5, m: .8, kb: 9, poise: 30, stop: .07, shake: .8, fx: 'fire' } ] },

  eclipse: { name: 'Pale Eclipse', type: 'Any', rarity: 'Secret', tag: 'Awakening', cd: 60, sp: 50, kanji: '蝕', icon: 'eclipse', c: ['#ffffff', '#111111'], clip: 'awaken', dur: 1.15, free: 1.05, mode: 'eclipse',
    desc: 'Ten seconds inside the monochrome dream. Everything that hunts you moves at a fifth of its speed.',
    timeline: [ { t: 0, op: 'sfx', id: 'eclipse' }, { t: .4, op: 'mode' }, { t: .4, op: 'impact', v: 1 }, { t: .4, op: 'awakenBurst', c1: '#5c5c5c', c2: '#050505' }, { t: .4, op: 'shake', v: .7 } ] },
};

const ACCESSORY_DATA = {
  coat:  { name: 'Warden’s Tattered Coat', slot: 'Outerwear', kanji: '衣', price: 900, desc: 'Dashing leaves a decoy that explodes.', effect: { dashDecoy: { m: 1.6, r: 3.2, delay: .55 } } },
  bell:  { name: 'Cracked Shrine Bell', slot: 'Talisman', kanji: '鈴', price: 600, desc: 'A perfect dodge restores 15% SP.', effect: { perfectSP: .15 } },
  seal:  { name: 'Iron Seal', slot: 'Ring / Seal', kanji: '印', price: 750, desc: 'Common and Uncommon skills deal 40% more damage.', effect: { lowRarityDmg: 1.4 } },
  relic: { name: 'Kagero’s Broken Blade', slot: 'Boss Relic', kanji: '折', price: 0, desc: 'The first skill you cast in each fight always crits.', effect: { openingCrit: true } },
};
const ACC_SLOTS = ['Outerwear', 'Talisman', 'Ring / Seal', 'Boss Relic'];

/* tier 1 opens when Kuroda agrees to teach you, tier 2 when Kagero falls */
const SKILL_TREE_DATA = {
  Vanguard: { color: '#ff6a5a', nodes: [
    { id: 'phantom', name: 'Phantom Step', cost: 1, tier: 1, desc: 'A perfect dodge slows the world for 1.5s and refills stamina.', perk: { phantomStep: 1.5 } },
    { id: 'cancel', name: 'Cancel Mastery', cost: 2, tier: 2, desc: 'Cancel melee recovery straight into a skill.', perk: { cancelMelee: true } } ] },
  Resonance: { color: '#7fbfff', nodes: [
    { id: 'siphon', name: 'Spirit Siphon', cost: 1, tier: 1, desc: 'Melee combos restore 30% more SP.', perk: { meleeSP: 1.3 } },
    { id: 'cycling', name: 'Card Cycling', cost: 2, tier: 2, desc: 'Common and Uncommon skills shave 2s off Awakening cooldowns.', perk: { cycle: 2 } } ] },
  Awakening: { color: '#e8b64a', nodes: [
    { id: 'sight', name: 'True Sight', cost: 1, tier: 1, desc: 'See a crimson glint 0.2s before an enemy attack lands.', perk: { trueSight: .2 } },
    { id: 'adrenaline', name: 'Adrenaline Snap', cost: 2, tier: 2, desc: 'Falling below 25% HP releases a shockwave and makes skills free for 5s.', perk: { adrenaline: { at: .25, dur: 5, cd: 45 } } } ] },
};
const STAT_DATA = { vit: { name: 'Vitality', desc: '+30 max HP' }, str: { name: 'Strength', desc: '+4% damage' }, spi: { name: 'Spirit', desc: '+8 max SP' } };

/* ---- enemies. `skills[].impact` is the moment the hit lands (True Sight reads it).
   drop: chance to leave a card (or, rarely, an accessory). Bosses always pay out in the story and use `redrop` in rematches. ---- */
const ENEMY_DATA = {
  drifter: { name: 'Hollowed Drifter', tier: 1, look: 'drifter', hp: 218, atk: 22, speed: 3.6, poise: 24, xp: 58, yen: [30, 60], drop: 0, keep: 1.7, cool: [.9, 1.9], blood: ['#6a2cff', '#120a1c'],
    skills: [
      { id: 'claw', name: 'Claw', w: 3, min: 0, max: 2.4, cd: 1.5, clip: 'claw', dur: 1.15, impact: .5, timeline: [ { t: .42, op: 'lunge', d: 1.1, dur: .12 }, { t: .5, op: 'slash', r: 2, w: .4, arc: 130, roll: 40, dir: 1, c1: '#caa0ff', c2: '#4a12a0', life: .22, ink: 1 }, { t: .5, op: 'strike', shape: 'cone', r: 2.3, a: 100, m: .9, kb: 3, sfx: 'claw' } ] },
      { id: 'rift', name: 'Rift Spikes', w: 2, min: 3, max: 11, cd: 6, clip: 'groundCast', dur: 1.5, impact: .7, timeline: [ { t: .1, op: 'tele', shape: 'circle', at: 'target', r: 1.9, dur: .6 }, { t: .7, op: 'spikes', kind: 'obsidian', pattern: 'at', at: 'mark', n: 3, h: 2.9, life: .8 }, { t: .7, op: 'strike', shape: 'circle', at: 'mark', r: 1.9, m: 1.25, kb: 4, shake: .3, sfx: 'rift' } ] },
      { id: 'siphon', name: 'Siphon Lunge', w: 2, min: 2.6, max: 6.5, cd: 5, clip: 'pounce', dur: 1.35, impact: .62, timeline: [ { t: .1, op: 'tele', shape: 'line', at: 'self', len: 6, w: 1.1, dur: .48 }, { t: .56, op: 'lunge', d: 5.6, dur: .26 }, { t: .56, op: 'darkTrail', every: .03, reps: 8 }, { t: .62, op: 'strike', every: .08, reps: 3, shape: 'cone', r: 1.7, a: 120, m: 1, kb: 3, drain: .05, once: true, sfx: 'bite' } ] } ] },
  warden: { name: 'Masked Warden', tier: 2, look: 'warden', hp: 420, atk: 23, speed: 2.9, poise: 70, xp: 135, yen: [80, 140], drop: .05, keep: 2.5, cool: [1, 2], blood: ['#d8203a', '#1a0a0e'],
    skills: [
      { id: 'club', name: 'Overhead', w: 3, min: 0, max: 3.4, cd: 2.4, clip: 'heavySlam', dur: 1.6, impact: .78, timeline: [ { t: .15, op: 'tele', shape: 'circle', at: 'front', off: 1.8, r: 2.1, dur: .63 }, { t: .78, op: 'strike', shape: 'circle', at: 'mark', r: 2.1, m: 1.5, kb: 8, shake: .6, sfx: 'thud' }, { t: .78, op: 'ring', at: 'mark', r: 2.8, c: '#ff8a70', life: .35 } ] },
      { id: 'sweep', name: 'Sweep', w: 2, min: 0, max: 3, cd: 3, clip: 's1slow', dur: 1.25, impact: .56, timeline: [ { t: .56, op: 'slash', r: 3, w: .4, arc: 190, roll: 4, dir: 1, c1: '#ffd0c8', c2: '#8c1020', life: .28, ink: 1 }, { t: .56, op: 'strike', shape: 'cone', r: 3.1, a: 190, m: 1, kb: 5, sfx: 'swingHeavy' } ] },
      { id: 'cage', name: 'Cage of Chains', w: 2, min: 3, max: 13, cd: 14, clip: 'cast', dur: 1.5, impact: .85, timeline: [ { t: .15, op: 'sfx', id: 'chains' }, { t: .15, op: 'tele', shape: 'circle', at: 'target', r: 3, dur: .7 }, { t: .85, op: 'cage', at: 'mark', r: 3, dur: 4 } ] },
      { id: 'gaze', name: 'Gaze of Paralysis', w: 2, min: 2, max: 12, cd: 11, clip: 'gaze', dur: 1.6, impact: .95, timeline: [ { t: .05, op: 'eye', dur: .9 }, { t: .95, op: 'gaze', r: 13, slow: 2.6 } ] } ] },
  captain: { name: 'White-Coat Captain', tier: 3, look: 'captain', hp: 680, atk: 28, speed: 4, poise: 90, xp: 260, yen: [180, 300], drop: .12, keep: 2.6, cool: [.9, 1.8], blood: ['#ffffff', '#b8892a'],
    skills: [
      { id: 'iai', name: 'Drawn Cut', w: 3, min: 0, max: 3.6, cd: 1.8, clip: 's2slow', dur: 1.05, impact: .46, timeline: [ { t: .38, op: 'lunge', d: 1.6, dur: .1 }, { t: .46, op: 'slash', r: 3, w: .34, arc: 200, roll: -12, dir: -1, c1: '#ffffff', c2: '#d9a632', life: .26 }, { t: .46, op: 'strike', shape: 'cone', r: 3.1, a: 170, m: 1, kb: 4, sfx: 'swing' } ] },
      { id: 'wave', name: 'Writ', w: 1, min: 4, max: 13, cd: 5, clip: 's1slow', dur: 1.2, impact: .56, timeline: [ { t: .15, op: 'tele', shape: 'line', at: 'self', len: 13, w: 1.6, dur: .4 }, { t: .56, op: 'proj', kind: 'crescent', speed: 22, life: .6, r: 1.1, m: 1, pierce: true, c1: '#ffffff', c2: '#d9a632', roll: 70, sfx: 'crescent' } ] },
      { id: 'verdict', name: 'Executioner’s Verdict', w: 2, min: 0, max: 5, cd: 10, clip: 'stance', dur: 1.75, impact: 9, timeline: [ { t: .05, op: 'stance', dur: 1.5, counter: { m: 1.9, r: 3.4, a: 140 } } ] },
      { id: 'mirror', name: 'Mirror Step', w: 2, min: 3, max: 12, cd: 9, clip: 'stance', dur: 1.9, impact: .85, timeline: [ { t: .1, op: 'mirror', n: 3, r: 6, wind: .75, m: .85 } ] } ] },
  kagero: { name: 'Kagero', epithet: 'The Pale Arbiter', kanji: '裁', tier: 4, boss: true, look: 'kagero', hp: 3200, atk: 29, speed: 4.4, poise: 190, xp: 1150, yen: [1200, 1200], drop: 1, redrop: .2, relic: 'relic', keep: 3, cool: [.7, 1.5], blood: ['#ff2038', '#1a0208'], aura: ['#ff2038', '#0a0005'],
    phase: { at: .5, sky: 'blood', name: 'False Horizon', force: 'skysplit', cool: .7 },
    skills: [
      { id: 'cut', name: 'Arbiter’s Cut', w: 3, min: 0, max: 4.4, cd: 1.6, clip: 'boss3', dur: 1.75, impact: .5, timeline: [ { t: .42, op: 'lunge', d: 2, dur: .1 }, { t: .5, op: 'slash', r: 3.8, w: .55, arc: 200, roll: 16, dir: 1, c1: '#ffe2e2', c2: '#d8102c', life: .28, ink: 1 }, { t: .5, op: 'strike', shape: 'cone', r: 3.9, a: 160, m: .9, kb: 3, sfx: 'swingHeavy' }, { t: .86, op: 'lunge', d: 1.8, dur: .1 }, { t: .94, op: 'slash', r: 3.8, w: .55, arc: 200, roll: -20, dir: -1, c1: '#ffe2e2', c2: '#d8102c', life: .28, ink: 1 }, { t: .94, op: 'strike', shape: 'cone', r: 3.9, a: 160, m: .9, kb: 6, sfx: 'swingHeavy' } ] },
      { id: 'verdictWave', name: 'Pale Sentence', w: 2, min: 5, max: 20, cd: 4, clip: 's1slow', dur: 1.35, impact: .56, timeline: [ { t: .1, op: 'tele', shape: 'line', at: 'self', len: 18, w: 2.2, dur: .46 }, { t: .56, op: 'proj', kind: 'crescent', speed: 26, life: .75, r: 1.7, m: 1.1, pierce: true, c1: '#ffe2e2', c2: '#d8102c', roll: 20, sfx: 'crescent' }, { t: .72, op: 'proj', kind: 'crescent', speed: 26, life: .75, r: 1.7, m: 1.1, pierce: true, c1: '#ffe2e2', c2: '#d8102c', roll: -60, sfx: 'crescent' } ] },
      { id: 'step', name: 'Hollow Step', w: 2, min: 4, max: 20, cd: 5, clip: 'heavySlam', dur: 1.45, impact: .78, timeline: [ { t: .12, op: 'blink', d: 2.4 }, { t: .2, op: 'tele', shape: 'circle', at: 'self', r: 4, dur: .58 }, { t: .78, op: 'strike', shape: 'circle', at: 'mark', r: 4, m: 1.3, kb: 8, shake: .8, sfx: 'thud' }, { t: .78, op: 'spikes', kind: 'obsidian', pattern: 'ring', at: 'mark', n: 12, h: 2.2, rr: 3.3, life: .8 } ] },
      { id: 'gravebloom', name: 'Grave Bloom', w: 2, min: 0, max: 20, cd: 8, clip: 'groundCast', dur: 1.9, impact: .85, timeline: [ { t: .1, op: 'tele', every: .22, reps: 3, shape: 'circle', at: 'target', r: 2.3, dur: .75, boom: { m: 1.05, spikes: 4, h: 3 } } ] },
      { id: 'skysplit', name: 'Sky-Split Reckoning', w: 1, min: 0, max: 40, cd: 17, phase: 2, armor: true, clip: 'levitate', dur: 4.3, impact: 2.95, timeline: [ { t: 0, op: 'sfx', id: 'darkSun' }, { t: 0, op: 'float', y: 3.4, dur: 3.1 }, { t: .15, op: 'darkSun', charge: 2.6, r: 7.5, m: 2.4, hazards: 5, hr: 2.3, hdur: 7 } ] } ] },
  soryu: { name: 'Soryu', epithet: 'The Iron Banner', kanji: '旗', tier: 4, boss: true, look: 'soryu', hp: 4200, atk: 32, speed: 3.9, poise: 240, xp: 2400, yen: [2400, 2400], drop: 1, redrop: .25, keep: 3.6, cool: [.6, 1.4], blood: ['#8fc7ff', '#0a1626'], aura: ['#8fc7ff', '#050d1a'],
    phase: { at: .5, sky: 'blood', name: 'Raised Standard', force: 'bannerfall', cool: .6 },
    skills: [
      { id: 'thrust', name: 'Banner Thrust', w: 3, min: 0, max: 7.5, cd: 2, clip: 'thrust', dur: 1.3, impact: .56, timeline: [ { t: .08, op: 'tele', shape: 'line', at: 'self', len: 8, w: 1.7, dur: .46 }, { t: .54, op: 'lunge', d: 4, dur: .12 }, { t: .56, op: 'strike', shape: 'line', at: 'mark', len: 8.5, w: 1.8, m: 1.2, kb: 7, shake: .4, sfx: 'swingHeavy' }, { t: .56, op: 'ring', off: 3, r: 2.2, c: '#a9d4ff', life: .3 } ] },
      { id: 'iron', name: 'Iron Circle', w: 2, min: 0, max: 4.6, cd: 4, clip: 's1slow', dur: 1.4, impact: .56, timeline: [ { t: .1, op: 'tele', shape: 'circle', at: 'self', r: 4.6, dur: .46 }, { t: .56, op: 'slash', r: 4.6, w: .6, arc: 350, roll: 3, dir: 1, c1: '#f0f8ff', c2: '#2f6fc4', life: .36, ink: 1 }, { t: .56, op: 'strike', shape: 'circle', r: 4.6, m: 1.2, kb: 9, shake: .5, sfx: 'swingHeavy' } ] },
      { id: 'mirrorB', name: 'Rank and File', w: 2, min: 4, max: 20, cd: 9, clip: 'stance', dur: 2, impact: .9, timeline: [ { t: .1, op: 'mirror', n: 5, r: 8, wind: .8, m: .7 } ] },
      { id: 'bannerfall', name: 'Banner Fall', w: 2, min: 0, max: 40, cd: 12, phase: 2, armor: true, clip: 'levitate', dur: 3, impact: .9, timeline: [ { t: 0, op: 'sfx', id: 'darkSun' }, { t: 0, op: 'float', y: 2, dur: 2.2 }, { t: .15, op: 'tele', every: .2, reps: 9, shape: 'circle', at: 'target', scatter: 3.4, r: 2, dur: .8, boom: { m: 1.05, spikes: 3, h: 3.4 } } ] } ] },
};

/* story allies, driven by the same timelines */
const ALLY_DATA = {
  riku: { name: 'Riku', look: 'riku', atk: .62, speed: 7, keep: 1.7, cool: [.5, 1.2], aggro: 4, handGlow: '#38d8ff',
    barks: ['Too slow!', 'This one’s mine!', 'Eyes on me, ugly!', 'Keep up, Renji!'],
    skills: [ { id: 'surge', name: 'Cyan Kinetic Surge', w: 2, min: 2.5, max: 13, cd: 3.4, clip: 'voltDash', dur: .8, impact: .46, timeline: [ { t: .06, op: 'sfx', id: 'voltCharge' }, { t: .1, op: 'lunge', d: 9, dur: .32, toTarget: 1.4 }, { t: .1, op: 'ghost', every: .08, reps: 4, c: '#38d8ff' }, { t: .46, op: 'strike', shape: 'circle', off: .8, r: 3, m: 1.5, kb: 6, poise: 60, shake: .35, fx: 'volt', sfx: 'punchHeavy' }, { t: .46, op: 'ring', off: .8, r: 3.6, c: '#38d8ff', life: .35 } ] },
      { id: 'rush', name: 'Rush', w: 3, min: 0, max: 2.6, cd: .7, clip: 'flurry', dur: .5, impact: .1, timeline: [ { t: .1, op: 'strike', every: .11, reps: 4, shape: 'cone', r: 2.6, a: 100, m: .34, kb: .8, poise: 9, fx: 'volt', sfx: 'punch' }, { t: .1, op: 'fists', every: .08, reps: 5, c: '#38d8ff' } ] } ] },
  akane: { name: 'Akane', look: 'akane', atk: .55, speed: 5.5, keep: 7, cool: [.7, 1.5],
    guard: { below: .4, cd: 18, shield: .3, dur: 6, heal: .12, lines: ['Honestly, do you ever look where you’re standing?!', 'Behind the ward, idiot! …Please.', 'I’m not doing this because I’m worried, okay?!'] },
    barks: ['Stop hogging all the hits.', 'Left side, Renji!', 'Don’t make me carry you home.'],
    skills: [ { id: 'needles', name: 'Crimson Tactical Wards', w: 3, min: 0, max: 15, cd: 1.7, clip: 'volley', dur: .75, impact: .1, timeline: [ { t: .06, op: 'wardCircle', c: '#ff3a55' }, { t: .1, op: 'proj', every: .08, reps: 5, kind: 'needle', speed: 32, life: .8, r: .5, m: .34, homing: 5, alt: .5, poise: 7, c1: '#ffe0e4', c2: '#ff1f3f', sfx: 'needle', y: 1.5 } ] },
      { id: 'pin', name: 'Pinning Ward', w: 1, min: 0, max: 13, cd: 7, clip: 'cast', dur: .9, impact: .4, timeline: [ { t: .1, op: 'tele', shape: 'circle', at: 'target', r: 2.6, dur: .35, friendly: true }, { t: .45, op: 'strike', shape: 'circle', at: 'mark', r: 2.7, m: 1, kb: 1, poise: 70, fx: 'cut', sfx: 'severBurst' }, { t: .45, op: 'ring', at: 'mark', r: 3, c: '#ff3a55', life: .4 } ] } ] },
};

/* env.glb / env.hdr are the district's art. scale, yaw (degrees) and offset fit a model that was
   exported in other units or off-centre. bounds is the playable rectangle until the .glb exists. */
const DISTRICT_DATA = {
  kurosawa: { name: 'Kurosawa Ward', kanji: '黒沢', band: [1, 10], env: { glb: './assets/environments/kurosawa_ward.glb', hdr: './assets/hdri/night_city.hdr', scale: 1, yaw: 0, offset: [0, 0, 0], light: 1, sky: 1 }, fog: ['#141829', .0155], hemi: ['#7284c8', '#2b2234', 1.15], sun: ['#b9c9ff', 1.7, [-14, 26, 12]], weather: 'rain', bounds: [-46, 34, -61, 55],
    spawn: [-5.5, 33, 1.2], arena: { c: [0, -39], r: 17 }, bossSpot: [0, -48],
    npcs: [ { id: 'akane', look: 'akane', at: [-4.3, 17.6], yaw: 1.9, idle: 'idleArms' }, { id: 'riku', look: 'riku', at: [5.6, -13.6], yaw: -2.2, idle: 'idleHip' }, { id: 'kuroda', look: 'kuroda', at: [22.6, 29.6], yaw: -1.9, idle: 'idleStand', away: [['crownfell', 'spireway'], ['crossed', 'ending']] }, { id: 'broker', look: 'broker', at: [7.4, 7], yaw: -1.57, idle: 'idleStand' }, { id: 'vendor', look: 'ramen_vendor', at: [-7.8, 14], yaw: 1.57, idle: 'idleStand', silent: true }, { id: 'rider', look: 'civilian', at: [-5.2, 10.6], yaw: 1.2, idle: 'idleStand', needs: 'rider' } ],
    spots: [ { id: 'ramen', at: [-6, 14], r: 2.4, label: 'Eat ramen', act: 'ramen', cost: 40 }, { id: 'plaza', at: [0, -26], r: 3, label: 'Take a bounty from the Pawnbroker’s list', act: 'hunt' }, { id: 'gate', at: [0, -56.5], r: 3.4, label: 'Step through the gate', act: 'gate', to: 'shirono', needs: 'tree2', shut: 'The gate holds. Whoever runs this ward is keeping it shut.' } ],
    civilians: 11, roam: { enemy: 'drifter', n: 4, at: [[-30, 1], [-22, -2], [-38, 2], [-27, 33]], respawn: 28 },
    hunt: { title: 'Bounty from the Pawnbroker', pools: [['drifter', 'drifter', 'drifter', 'warden'], ['drifter', 'drifter', 'warden', 'warden'], ['drifter', 'drifter', 'drifter', 'warden', 'captain']] },
    loot: { base: { Common: 46, Uncommon: 30, Rare: 20, Epic: 4 }, cleared: { Common: 38, Uncommon: 30, Rare: 24, Epic: 8 } } },
  shirono: { name: 'Shirono Sanctum', kanji: '白野', band: [11, 22], env: { glb: './assets/environments/shirono_sanctum.glb', hdr: './assets/hdri/sanctum_sky.hdr', scale: 1, yaw: 0, offset: [0, 0, 0], light: 1, sky: 1 }, fog: ['#a9a5ba', .0095], bloom: [.16, 1], hemi: ['#cfd8f6', '#8a7a82', .62], sun: ['#ffd9b0', 1.75, [16, 22, 10]], weather: 'petals', bounds: [-22, 22, -37, 49],
    spawn: [0, 39, Math.PI], arena: { c: [0, -15], r: 18 }, bossSpot: [0, -26],
    npcs: [ { id: 'rikuS', look: 'riku', who: 'riku', at: [-5.5, 35], yaw: 1.8, idle: 'idleHip' }, { id: 'akaneS', look: 'akane', who: 'akane', at: [5.4, 36.5], yaw: -2, idle: 'idleArms' }, { id: 'isori', look: 'captain', at: [4.6, 13.5], yaw: -.6, idle: 'idleStand', needs: 'yield', away: [['recalled', 'dreamway']] } ],
    spots: [ { id: 'back', at: [0, 47], r: 3, label: 'Return to Kurosawa Ward', act: 'gate', to: 'kurosawa' }, { id: 'tea', at: [-6.4, 40], r: 2.2, label: 'Drink from the basin', act: 'ramen' }, { id: 'court', at: [0, 1.5], r: 3, label: 'Take a name from Isori’s list', act: 'hunt' }, { id: 'ash', at: [0, -35.2], r: 3, label: 'Follow the carts into the Ash Dunes', act: 'gate', to: 'ash', needs: 'ashway', shut: 'The cart gate is barred. Isori might know what goes through it.' } ],
    civilians: 0, roam: null, hunt: { title: 'Bounty from Isori’s list', pools: [['warden', 'warden', 'drifter', 'drifter', 'captain'], ['captain', 'captain', 'warden'], ['captain', 'captain', 'warden', 'warden']] },
    loot: { base: { Common: 22, Uncommon: 30, Rare: 32, Epic: 16 }, cleared: { Common: 12, Uncommon: 20, Rare: 28, Epic: 22, Legendary: 9, Mythic: 5, Unreal: 3, Secret: 1 } } },
};

/* One connected quest per arc. type: talk (npc, lines) | slay (enemies wait at `at`; say = words before
   the fight, after = words once it is over) | boss | warp. Every step is played alone:
   friends give quests, advice and charms, and never fight in one. flag: set when the step is done; an npc with `needs` appears once that flag is set. */
const STORY_ARC_DATA = [
  { id: 1, title: 'Awakening', quest: 'The Missing Rider', district: 'kurosawa', levels: 'Lv 1–10', playable: true, boss: 'Kagero, The Pale Arbiter',
    text: 'A delivery rider from the ramen stall never came back from the last order. Following the trail alone, on tips from the people who live there, Renji learns that nobody on this street vanishes by accident: Kurosawa Ward is a Syndicate harvesting zone, and somebody is counting.',
    unlocks: 'Second tier of the Skill Tree, and the gate to Shirono Sanctum.',
    steps: [
      { type: 'talk', npc: 'riku', text: 'Find Riku near the plaza steps', xp: 60, reward: ['c:1'], lines: [
        ['riku', 'There he is. First night with your eyes open and you’re still standing. Respect.'], ['renji', 'You said you needed a hand.'],
        ['riku', 'The ramen stall’s rider went out on a delivery three hours ago. Bike’s still on the cross street. Rider isn’t.'], ['riku', 'I’ve got the south side to check, so the bike is yours. Take this card, it won’t sit still for me. If something ate that kid’s shift, hit it twice.'] ] },
      { type: 'slay', at: [-27, 1.5], enemies: ['drifter', 'drifter', 'drifter'], text: 'Search the cross street for the rider', fight: 'Put down the Hollowed', xp: 40, reward: ['c:0'],
        say: [['renji', 'There’s the bike. And there’s what’s sniffing around it.'], ['renji', 'They’re waiting for someone to come back for it. Fine. Here I am.']],
        after: [['renji', 'A delivery tag. Eight orders on it, all ticked off. The rider finished the shift.'], ['renji', 'So nobody got lost on the way out. Somebody took them on the way home. The Stall Keeper wrote this tag. I’ll start there.']] },
      { type: 'talk', npc: 'vendor', text: 'Show the tag to the Stall Keeper', xp: 60, reward: ['c:2'], lines: [
        ['vendor', 'That’s my handwriting. Where did you find it?'], ['renji', 'By the bike. Did anybody ask about your rider tonight?'],
        ['vendor', 'A suit in a red mask. Didn’t order. Stood there counting my customers, and chalked something on the counter when I turned around.'], ['vendor', 'The girl in red across the street went pale when she saw it. Ask her. And take this, a customer left it as payment. It hums when you hold it.'] ] },
      { type: 'talk', npc: 'akane', text: 'Ask Akane about the chalk mark', xp: 60, gives: 'charm', lines: [
        ['akane', 'You showed that mark to people? Do you want it on your own door next?'], ['renji', 'You know what it is.'],
        ['akane', 'It’s a ward turned inside out. Mine keep Hollowed away. This one calls them. Whoever it’s drawn on gets followed home.'], ['akane', 'There’s a fresh one in the middle of the main street, and it’s already answering. I have a whole row of doors to ward before it spreads, so the mark is yours. Take the charms. All of them.'] ] },
      { type: 'slay', at: [0, -4], enemies: ['drifter', 'drifter', 'drifter', 'drifter'], text: 'Break the calling mark on the main street', fight: 'Hold the street', xp: 60, reward: ['c:1'],
        say: [['renji', 'Four of them already, standing on it like it’s a bus stop.'], ['renji', 'Last stop. Everybody off.']],
        after: [['renji', 'The mark is dead. But this chalk is bone dust and card shavings. You can’t buy that in a shop.'], ['renji', 'You can buy it from one shop. The Pawnbroker doesn’t ask questions. I will.']] },
      { type: 'talk', npc: 'broker', text: 'Ask the Pawnbroker who buys card dust', xp: 60, reward: ['a:bell'], lines: [
        ['broker', 'Card dust? I sell to whoever pays. Tonight that was a man in a red mask, and he paid in delivery money.'], ['renji', 'That was the rider’s money.'],
        ['broker', 'I do not ask where yen comes from. I do notice where it goes. He collects in the west alley, past the lanterns, and he does not work alone.'], ['broker', 'Take the cracked bell off my wall. If he stops coming, my stock is safer. Call it an investment.'] ] },
      { type: 'slay', at: [-24, 33], enemies: ['warden', 'drifter', 'warden', 'drifter'], text: 'Confront the collector in the west alley', fight: 'Stop the collector', xp: 80, reward: ['c:0'], flag: 'rider',
        say: [['warden', 'Stall rider, one. Exhausted, unregistered, no family in the ward. That is a clean entry. Do not smudge it.'], ['renji', 'That’s a person.'], ['warden', 'It is a quota. Kagero sets it, I fill it. You were not on tonight’s page.'], ['renji', 'Write me in, then.']],
        after: [['renji', 'Behind the crates, breathing. It’s the rider! Cold, but breathing.'], ['rider', '...Did the last order get there?'], ['renji', 'Every bowl. Come on, lean on me. I’ll get you back to the stall.'], ['renji', 'Kagero. The old man at the shrine warned me before any of this started. He’ll know that name.']] },
      { type: 'talk', npc: 'kuroda', text: 'Ask Kuroda at the Moss Shrine about Kagero', xp: 60, reward: ['c:2'], points: 1, flag: 'tree1', lines: [
        ['kuroda', 'You brought somebody back. In nine years I have seen that happen twice. Then you’re worth ten minutes of a tired man’s night.'], ['renji', 'Who is Kagero?'],
        ['kuroda', 'The one your collector reports to. That one is not Hollowed, kid. That is management. Counts heads in the plaza, and tonight the count came up one short.'], ['renji', 'What are these cards? They moved my hands for me.'],
        ['kuroda', 'What’s left of people like us. You socket the memory, you borrow the dead. Bring me duplicates and I’ll grind them to Spirit Ink.'], ['kuroda', 'Your two friends will keep people out of the plaza. What happens inside it is yours alone. Halfway through, Kagero stops counting. Do not slow down when that happens.'] ] },
      { type: 'boss', enemy: 'kagero', text: 'Face Kagero in the Combat Plaza', at: [0, -34], xp: 0, reward: ['c:1'], points: 2, flag: 'tree2',
        after: [['kagero', 'One ward. You have emptied one page... of a very long ledger.'], ['renji', 'Where is it kept?'], ['kagero', 'Behind the gate. With your name... already in the margin.'], ['renji', 'It just opened by itself. Then I’ll go and read it.']] },
      { type: 'warp', to: 'shirono', text: 'Go through the gate north of the plaza', at: [0, -56] } ] },
  { id: 2, title: 'The Hidden Order', quest: 'Names in the Ledger', district: 'shirono', levels: 'Lv 11–22', playable: true, boss: 'Soryu, The Iron Banner',
    text: 'Behind the gate stands a chalk-white citadel where the ledger is kept. Its White-Coat Captains are not monsters. They are disciplined people who keep the harvest on schedule, and one of them is tired of it.',
    unlocks: 'Legendary, Mythic, Unreal and Secret drops.',
    steps: [
      { type: 'talk', npc: 'riku', text: 'Find Riku inside the Sanctum', xp: 200, lines: [
        ['riku', 'We slipped in behind you. White walls, white coats, not one bag of trash. I hate it here.'], ['akane', 'The ledger is past the court. Everyone Kagero ever counted is written in it, and so are we.'],
        ['renji', 'Then I take the page, and the ledger with it.'], ['riku', 'Gatehouse first. Two masks and a white coat, all yours. We hold this door, or nobody’s walking home.'] ] },
      { type: 'slay', at: [0, 17], enemies: ['captain', 'warden', 'warden'], text: 'Get past the gatehouse guard', fight: 'Take the gatehouse', xp: 300, reward: ['c:2'], flag: 'yield',
        say: [['captain', 'Renji Sato. You are early. Your entry is dated for tomorrow.'], ['renji', 'You wrote down a date for me?'], ['captain', 'Everyone has a date. Yours can be corrected.']],
        after: [['isori', 'Stop. Please. I put my saber down. Look, it is on the floor.'], ['renji', 'You never drew. The whole fight, you just stood by the wall.'], ['isori', 'I was hoping you would win.'], ['renji', 'Then we talk.']] },
      { type: 'talk', npc: 'isori', text: 'Hear out the captain who laid down the saber', xp: 200, lines: [
        ['isori', 'Isori, third captain. I copied the page with your ramen stall on it. I read the rider’s name out loud, and I could not write it.'], ['renji', 'You could have stopped it.'],
        ['isori', 'Yes. I will carry that. Carry this instead: Soryu keeps the ledger behind the banner, and will not come out while the court captains stand.'], ['isori', 'Two of them, in the outer court. Beat them where he can see it, and he has to answer.'] ] },
      { type: 'slay', at: [0, 2], enemies: ['captain', 'captain', 'warden', 'warden'], text: 'Beat the court captains in front of the banner', fight: 'Break the court', xp: 300, reward: ['c:1'],
        say: [['captain', 'Isori let you through. Then Isori’s name goes in the book beneath yours.'], ['renji', 'You’re going to run out of pages.']],
        after: [['renji', 'The banner is moving. There’s no wind in here.'], ['renji', 'He’s calling me out by myself. Good. That’s how I came.']] },
      { type: 'boss', enemy: 'soryu', text: 'Defeat Soryu and take the ledger', at: [0, -14], reward: ['c:3'], points: 3,
        after: [['soryu', 'Take it. Read it. You will find there is no last page.'], ['renji', 'It goes on past the ward. Past the city...'], ['renji', 'Kuroda needs to see this.']] },
      { type: 'talk', npc: 'kuroda', text: 'Bring the ledger to Kuroda at the Moss Shrine', at: [22.6, 29.6], xp: 300, reward: ['c:3'], points: 1, lines: [
        ['kuroda', 'So the white coats bleed. And one of them can still read a name out loud. That’s worth more than the book.'], ['renji', 'Your name is in here, Kuroda. Nine years ago. Crossed out.'],
        ['kuroda', 'Somebody took my place on that page. I have been sitting at this shrine ever since.'], ['kuroda', 'They will come for the three of you now.'], ['renji', 'Let them. The rider went back to work today. That’s the page I care about.'],
        ['kuroda', 'Past the citadel there is a desert where they throw what is left of us. Take this. It belonged to somebody who made it that far.'] ] } ] },
];

/* cam: [from xyz, to xyz, look xyz, roll degrees, fov, seconds] */
const OPENING_CUTSCENE_SCRIPT = [
  { beat: 'Monochrome Dream', mono: 1, invert: true, sfx: 'dream', actors: { renji: [-3, 20, Math.PI, 'idleStand'] },
    lines: [ { who: 'renji', vo: true, text: 'Same dream again. Inverted skyscrapers hanging over an empty sky... and static ringing in my ears.', cam: [[0, 9, 47], [0, 6, 34], [0, 15, -20], 180, 62, 9] },
      { who: 'renji', vo: true, text: 'Every time I wake up, the city feels a little colder.', cam: [[-1.4, 1.5, 17.2], [-1.9, 1.62, 17.7], [-3, 1.62, 20], 172, 38, 7] } ] },
  { beat: 'Kurosawa Alley', actors: { renji: [-25, 33, 1.57, 'walk', 1.05], kuroda: [-17.5, 35, 2.9, 'idleStand'] },
    lines: [ { who: 'kuroda', text: 'Hey. Night shift. Stop dragging your feet—you’ve got two of ’em feeding off your shadow.', cam: [[-15.6, 1.5, 32.4], [-16, 1.55, 32.9], [-17.7, 1.6, 35], 3, 36, 7], do: 'stopRenji' },
      { who: 'renji', text: 'Look, old man, I just survived a six-hour lecture and a closing shift. Whatever you’re selling, I’m broke.', cam: [[-18.4, 1.45, 34.1], [-18.9, 1.55, 33.9], [-20.6, 1.62, 33], -2, 36, 8] },
      { who: 'kuroda', text: 'Not selling. Warning. When the veil snaps, grab the card on the pavement. Don’t freeze.', cam: [[-23.4, 2.1, 31.2], [-23, 1.9, 31.5], [-18, 1.25, 34.2], 0, 44, 7] } ] },
  { beat: 'The Veil Snaps', mono: 1, flash: true, sfx: 'shatter', actors: { renji: [-20.6, 33, 1.57, 'idleStand'], drifterA: [-14.6, 32, -1.6, 'pounceIdle'], drifterB: [-13.4, 34.2, -1.7, 'pounceIdle'], civ: [-11.5, 33.1, -1.57, 'walk', .9] },
    lines: [ { who: 'renji', text: 'Hey—watch out! Are you blind?!', cam: [[-22.6, 1.8, 34.3], [-22.2, 1.7, 34.1], [-13.6, 1.1, 33], -6, 50, 5] },
      { who: 'renji', text: '...Wait. They can’t see it.', cam: [[-18.9, 1.5, 32.6], [-19.3, 1.58, 32.75], [-20.6, 1.64, 33], 5, 30, 5] },
      { who: 'renji', vo: true, text: 'The card on the pavement. Grab it. Don’t freeze.', cam: [[-18.6, .5, 31.6], [-18.8, .8, 31.8], [-20.4, .9, 33], -9, 42, 5], do: 'grabCard' } ] },
  { beat: 'Riku and Akane Step In', actors: { renji: [-20.6, 33, 1.57, 'armed'], riku: [-17.4, 34.2, -2, 'idleHip'], akane: [-17.6, 31.7, -1.15, 'idleArms'] }, armed: true,
    lines: [ { who: 'riku', text: 'Hold up—Renji?! Your eyes finally snapped open? About damn time! C’mon, let’s see if you can keep up!', cam: [[-19.7, 1.5, 33.2], [-19.4, 1.55, 33.3], [-17.4, 1.62, 34.2], -4, 36, 8] },
      { who: 'akane', text: 'Idiots, both of you. Renji, if you’re going to get ambushed, at least don’t look so reckless doing it.', cam: [[-19.6, 1.5, 32.7], [-19.3, 1.55, 32.5], [-17.6, 1.52, 31.7], 3, 36, 8] },
      { who: 'akane', text: 'Here—take this healing charm. I just happened to buy an extra, okay? Don’t get yourself killed.', cam: [[-19.1, 1.6, 32.3], [-18.95, 1.6, 32.2], [-17.6, 1.55, 31.7], 0, 28, 7] },
      { who: 'renji', text: 'Guess I’m not getting any sleep tonight.', cam: [[-18.7, 1.25, 33.1], [-19, 1.4, 33.05], [-20.6, 1.66, 33], -6, 32, 6] } ] },
];

/* everyday conversations; the quest's own words are in STORY_ARC_DATA. `gives` is read by the dialogue runner */
const DIALOGUE_DATA = {
  akane: [
    { gives: 'charm', lines: [['akane', 'You’re bleeding on my shoes. Do you have any idea how reckless you look from over here?'], ['renji', 'I had it under control.'], ['akane', 'You had it under a dumpster. Take these charms. I accidentally bought extra.']] },
    { gives: 'charm', lines: [['akane', 'You came back for ramen or for me? D-don’t answer that. Just hold still and take the charm.']] },
    { gives: 'charm', lines: [['akane', 'When Riku says “keep up”, he means “stop getting hit”. I mean it too. I just say it nicer.'], ['renji', 'You really don’t.']] } ],
  riku: [
    { lines: [['riku', 'Plaza’s crawling tonight. You open them up, I crack their guard, you finish it. That’s a Resonance Chain, my guy.'], ['renji', 'You named it?'], ['riku', 'Kuroda named it. I made it look good.']] },
    { lines: [['riku', 'One weapon, that’s all you need. Opener, Breaker, Finisher, four seconds a link. Miss the window and you start over.']] },
    { lines: [['riku', 'Those suits with the masks? People, Renji. Actual people. Think about that later. Right now, think about not blinking.']] } ],
  kuroda: [
    { lines: [['kuroda', 'The shrine is quiet. Use it.']] },
    { lines: [['kuroda', 'Riku swings first. Akane worries first. You look first. Between the three of you there is one decent fighter.']] } ],
  vendor: [ { lines: [['vendor', 'Sit, eat. The rider’s bowl is always on the house now.']] } ],
  rider: [
    { lines: [['rider', 'I remember locking my bike. Then a red mask. Then you, carrying me like a bag of rice.'], ['renji', 'Take a night off.'], ['rider', 'On what this place pays? I’m on again tomorrow.']] },
    { lines: [['rider', 'I can’t see whatever it is you see. But I walk home by the lanterns now.']] } ],
  isori: [ { lines: [['isori', 'I am copying the ledger. Only the names this time, so that somebody can go and find the families.']] } ],
  broker: [ { lines: [['broker', 'Dead men’s trinkets, fair prices. I do not ask where your yen comes from.']] } ],
};
const LORE_DATA = [
  ['The Hollowed', 'Parasites that feed on exhaustion, stress and burnout. The sudden collapse on the last train, the coworker who never came back from lunch: most of those had something standing behind them.'],
  ['The Veil', 'A perceptual barrier over the whole city. A Hollowed can tear through a crowded street and commuters will step around what is left without registering it.'],
  ['The Awakening', 'Perception opens after a near-death encounter, or when a mind fractures inside the recurring monochrome nightmare. Once you can see the Hollowed, they can see you.'],
  ['Weapon Accessories and Skill Cards', 'Fallen Awakened leave their combat memory behind as crystal: blades, staves, gauntlets, and cards. A weapon answers to one pair of hands and those hands answer to one weapon. Socket a matching card and you inherit the technique, the muscle memory and the aura.'],
  ['The Syndicate', 'Human Awakened in a strict hierarchy of Wardens, White-Coat Captains and Arc Bosses. They run whole districts as feeding pens and harvest the high-rarity cards that outbreaks produce.'],
  ['Who carries cards', 'Hollowed never do. A Warden sometimes has one in a pocket, a White-Coat Captain a little more often, and an Arc Boss always does the first time. Most nights you go home with yen and nothing else.'],
  ['Renji Sato', 'Twenty-one, finishing a degree he pays for with closing shifts. He is not trying to be a hero. He just refuses to let the people around him get picked off in the dark.'],
  ['Akane Shimizu', 'Twenty-one. Awakened before Renji and never told him. Fights with Crimson Tactical Wards, keeps buying exactly one healing charm too many.'],
  ['Riku Takahashi', 'Twenty-two. Awakened months ago and enjoying it more than he should. Cyan Kinetic Surge, no brakes. Checks the south side every night, and says he is only out for a walk.'],
  ['Kuroda', 'The man muttering at the Moss Shrine is a retired Awakened who lost his weapon years ago. He teaches because the alternative is burying students.'],
];
/* name, colour, and the model for the portrait when it is not the same id */
const SPEAKERS = { renji: ['Renji', '#ff6a78'], akane: ['Akane', '#ff9aa6'], riku: ['Riku', '#7ce9ff'], kuroda: ['Kuroda', '#d9c39a'], broker: ['Pawnbroker', '#b9a4ff'],
  vendor: ['Stall Keeper', '#ffc98a', 'ramen_vendor'], rider: ['Stall Rider', '#a9d8b0', 'civilian'], isori: ['Captain Isori', '#f3e6c4', 'captain'],
  warden: ['Masked Warden', '#ff5a60'], captain: ['White-Coat Captain', '#e8dcc0'], kagero: ['Kagero', '#ff4a60'], soryu: ['Soryu', '#7fb0ff'] };

/* ---- character models. `look` ids above resolve here. Drop <id>.vrm into assets/models/.
   h: height factor (1 = Renji). weapon: held by default. hunch: extra stoop while moving.
   color: placeholder capsule until the .vrm exists.
   head: head size against the body, .83 unless set (sample models have big, young-looking heads). lids: how far the eyes rest closed. brow: how stern, 0 to 1.
   tint: grades parts of the model, { part: [colour, saturation, gain] } with parts skin, hair, cloth, eye and face (brows, lashes, mouth). ---- */
const MODEL_DATA = {
  renji: { url: './assets/models/renji.vrm', h: 1.02, color: '#c2263a', lids: .2, brow: .35 },
  akane: { url: './assets/models/akane.vrm', h: .98, color: '#ff8a9a', lids: .24, brow: .3, tint: { hair: ['#c02a3c', 0, 1.9], eye: ['#ff5a60', .2, 1.4] } },
  riku: { url: './assets/models/riku.vrm', h: 1.05, color: '#38d8ff', head: .8, lids: .3, brow: .5, tint: { hair: ['#8fd0ff', .3, 1.2] } },
  kuroda: { url: './assets/models/kuroda.vrm', h: 1.05, color: '#8a8064', head: .82, lids: .4, brow: .5, tint: { hair: ['#dcdce2', 0, 1.7], cloth: ['#b8a888', .2, .7] } },
  broker: { url: './assets/models/broker.vrm', h: 1.02, color: '#7a5cc0', head: .8, lids: .42, tint: { hair: ['#6a5a9a', 0, .55], cloth: ['#7a5cc0', .1, .4], eye: ['#c0a0ff', .2, 1.3] } },
  drifter: { url: './assets/models/riku.vrm', h: 1.02, color: '#4a3a70', hunch: true, lids: .1, brow: .8, tint: { skin: ['#a99ad0', .1, .7], hair: ['#6a4ab0', 0, .8], cloth: ['#8a74d0', 0, .45], eye: ['#b070ff', 0, 5], face: ['#3a2060', 0, 1] } },
  warden: { url: './assets/models/kuroda.vrm', h: 1.12, color: '#8a2432', weapon: 'kanabo', head: .8, brow: 1, tint: { skin: ['#2a1a20', 0, .6], hair: ['#5a1420', 0, 1], cloth: ['#c03a48', .1, .9], eye: ['#ff3a40', 0, 6], face: ['#100608', 0, 1] } },
  captain: { url: './assets/models/civilian.vrm', h: 1.09, color: '#e8dcc0', weapon: 'saber', head: .8, lids: .36, brow: .7, tint: { hair: ['#f0dca8', 0, 3], eye: ['#ffc850', 0, 2.4] } },
  kagero: { url: './assets/models/kagero.vrm', h: 1.2, color: '#d8203a', weapon: 'nodachi', head: .78, lids: .3, brow: .8, tint: { skin: ['#fff0f0', .3, 1], hair: ['#fff4f4', 0, 2.1], cloth: ['#d02a40', .1, 1.3], eye: ['#ff2038', 0, 4] } },
  soryu: { url: './assets/models/soryu.vrm', h: 1.22, color: '#2f5fa8', weapon: 'spear', head: .78, lids: .28, brow: .8 },
  ramen_vendor: { url: './assets/models/civilian.vrm', h: 1.02, color: '#23304a', lids: .3 },
  civilian: { url: './assets/models/civilian.vrm', h: 1, color: '#5e6474', lids: .3, tint: { cloth: ['#c8ccd8', .5, .8] } },
};
