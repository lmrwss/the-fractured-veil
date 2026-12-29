
/* =====================================================================================
   2. UTILITIES + GAME STATE
   ===================================================================================== */
const $ = s => document.querySelector(s);
const V3 = THREE.Vector3, C3 = THREE.Color;
const v3 = (x = 0, y = 0, z = 0) => new V3(x, y, z);
const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
const rand = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];
const DEG = Math.PI / 180, TAU = Math.PI * 2;
const angDiff = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
const dampAng = (a, b, k, dt) => a + angDiff(a, b) * (1 - Math.exp(-k * dt));
const fwd = (yaw, out = v3()) => out.set(Math.sin(yaw), 0, Math.cos(yaw));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const outBack = t => 1 + 2.7 * Math.pow(t - 1, 3) + 1.7 * Math.pow(t - 1, 2);
const outCubic = t => 1 - Math.pow(1 - t, 3);
function seeded(s) { return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const dist2D = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const hexCol = {}; const col = c => hexCol[c] || (hexCol[c] = new C3(c));
const makeCanvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

const G = { mode: 'title', t: 0, sim: 0, hitstop: 0, timeScale: 1, tsT: 0, enemyTime: 1, slowT: 0, shake: 0, district: null, D: null, actors: [], enemies: [], allies: [], npcs: [], civs: [], proj: [], hazards: [], timers: [],
  player: null, boss: null, lock: null, combatT: 0, openingCrit: false, chain: { stage: 0, t: 0 }, reduceFlash: false, bw: 0, impactT: 0, dimT: 0, dimV: 1, skyWant: null };
/* persistent progress: plain JSON so it can be saved */
const freshSave = (w = 'katana') => ({ v: 1, quest: 3, diff: 'normal', weapon: w, slots: [CARD_SET[w][0], null, null, null], lvl: 1, xp: 0, sp: 0, stat: { vit: 0, str: 0, spi: 0 }, statPts: 0, yen: 120, ink: 20, charms: 1, tree: {}, cards: { [CARD_SET[w][0]]: { n: 1, lv: 1 } }, accs: [], eq: { acc: {} }, arc: 0, step: 0, flags: {}, district: 'kurosawa', talk: {} });
/* saves from before the connected quest counted fewer steps: move them to the matching one */
function upgradeSave(o) { if (o.quest >= 2) return o; o.step = ([[0, 7, 8, 9], [0, 4, 5]][o.arc] || [])[o.step] || 0; if (o.arc > 0 || o.step >= 7) o.flags.rider = 1; if (o.arc > 1 || (o.arc === 1 && o.step >= 4)) o.flags.yield = 1; delete o.flags.wave; o.quest = 2; return o; }
/* saves from when several weapons could be carried: the cards of the others become the kept weapon's own */
function keepOne(o, w) {
  const had = o.weapons?.[w]?.slots || [], cards = {}; for (const id in o.cards) { const c = o.cards[id], set = Object.values(CARD_SET).find(s => s.includes(id)), to = set ? CARD_SET[w][set.indexOf(id)] : id, have = cards[to]; if (have) { have.lv = Math.max(have.lv, c.lv); have.n += c.n; } else cards[to] = { ...c }; }
  const first = CARD_SET[w][0]; cards[first] ||= { n: 1, lv: 1 }; const slots = [0, 1, 2, 3].map(i => cards[had[i]] ? had[i] : null); for (const id of [...CARD_SET[w], ...Object.keys(cards)]) if (cards[id] && !slots.includes(id) && slots.includes(null)) slots[slots.indexOf(null)] = id;
  Object.assign(o, { weapon: w, slots, cards, eq: { acc: o.eq.acc }, quest: 3 }); delete o.weapons; return o;
}
let S = freshSave();
const SAVE_KEY = 'fractured-veil-save';
const save = () => { if (G.training) return; try { localStorage.setItem(SAVE_KEY, JSON.stringify(S)); } catch { /* private mode */ } };
const after = (t, fn) => G.timers.push({ t, fn });

/* ---- combined perks from tree + accessories: the only place effects are gathered ---- */
let PERK = {};
function refreshPerks() {
  PERK = {};
  for (const b of Object.values(SKILL_TREE_DATA)) for (const n of b.nodes) if (S.tree[n.id]) Object.assign(PERK, n.perk);
  for (const id of Object.values(S.eq.acc)) if (id) Object.assign(PERK, ACCESSORY_DATA[id].effect);
  G.player?.ch.setAccessories(Object.values(S.eq.acc).map(id => ACCESSORY_DATA[id]?.asset).filter(Boolean));
}

/* =====================================================================================
   3. AUDIO. Every sound is a list of synth layers.
   n: noise [filter, f0, f1, dur, gain, delay, q]   o: osc [wave, f0, f1, dur, gain, delay]
   m: metal [freq, dur, gain, delay]                r: repeat [layer, count, gap]
   ===================================================================================== */
const SFX_DATA = {
  swing: [['n', 'bandpass', 900, 3400, .16, .34, 0, 1.4]], swingHeavy: [['n', 'bandpass', 420, 2400, .26, .5, 0, 1.2], ['o', 'sine', 150, 60, .2, .25, 0]],
  hit: [['n', 'lowpass', 3800, 400, .11, .6, 0, 1], ['o', 'triangle', 210, 60, .13, .5, 0]], cut: [['n', 'highpass', 2600, 6000, .1, .42, 0, 1], ['m', 1900, .16, .1, 0], ['o', 'triangle', 240, 70, .1, .4, 0]],
  crit: [['m', 2500, .32, .2, 0], ['n', 'lowpass', 5200, 300, .2, .7, 0, 1], ['o', 'sine', 120, 42, .28, .8, 0]],
  crescent: [['m', 1320, .75, .2, 0], ['m', 2210, .5, .1, .02], ['n', 'bandpass', 3800, 700, .42, .6, .08, 2.2]],
  solar: [['n', 'lowpass', 260, 2600, .85, .95, 0, 1], ['n', 'bandpass', 700, 220, .9, .5, .12, .8], ['r', ['n', 'highpass', 3200, 1800, .03, .32, .1, 1], 14, .052]],
  boom: [['o', 'sine', 115, 32, .6, 1.1, 0], ['n', 'lowpass', 1600, 90, .5, .9, 0, 1]],
  severSoft: [['n', 'highpass', 5200, 8800, .13, .12, 0, 1]], severBurst: [['r', ['m', 2700, .2, .1, 0], 6, .032], ['r', ['n', 'highpass', 3400, 7000, .05, .3, 0, 1], 7, .028]],
  ninefold: [['o', 'sine', 98, 40, 1.1, 1.3, .2], ['n', 'lowpass', 420, 60, .35, .9, .2, 1], ['r', ['m', 1150, .7, .1, .24], 9, .058], ['r', ['m', 1870, .4, .06, .26], 9, .063]],
  snap: [['n', 'highpass', 2400, 5200, .035, .5, 0, 1], ['o', 'square', 1500, 380, .09, .16, 0], ['o', 'sine', 2300, 700, .1, .16, 0]],
  frost: [['o', 'sawtooth', 62, 34, .7, .32, 0], ['n', 'lowpass', 320, 1300, .5, .7, 0, 5], ['r', ['m', 3300, .26, .055, .16], 9, .046], ['r', ['n', 'highpass', 4300, 8000, .05, .26, .12, 1], 12, .052]],
  starfall: [['r', ['m', 1760, .9, .045, 0], 8, .07], ['o', 'sine', 330, 660, .9, .12, 0]], spear: [['o', 'sine', 2600, 500, .13, .12, 0], ['n', 'lowpass', 2400, 200, .16, .42, .09, 1], ['m', 2093, .3, .05, .09]],
  nullCharge: [['rn', 200, 6400, .92, .55], ['o', 'sine', 60, 340, .92, .3, 0], ['r', ['m', 4100, .1, .06, .1], 12, .06]], nullDrop: [['o', 'sine', 76, 21, 1.8, 1.7, 0], ['o', 'sawtooth', 48, 24, 1.2, .35, 0], ['n', 'lowpass', 900, 50, 1.1, 1.0, 0, 1]],
  piston: [['n', 'bandpass', 2100, 1200, .035, .75, 0, 1.6], ['o', 'sine', 105, 42, .08, .7, 0]], punch: [['n', 'bandpass', 1500, 600, .06, .5, 0, 1.2], ['o', 'sine', 150, 55, .1, .5, 0]], punchHeavy: [['n', 'lowpass', 2600, 240, .16, .8, 0, 1], ['o', 'sine', 125, 36, .3, 1, 0]],
  voltCharge: [['r', ['o', 'square', 3100, 1500, .022, .12, 0], 13, .034], ['n', 'highpass', 2600, 7800, .42, .16, 0, 1]], thunder: [['n', 'highpass', 5200, 900, .14, .85, 0, 1], ['n', 'lowpass', 2700, 60, .95, 1.1, .02, 1], ['o', 'sine', 95, 28, .7, 1, 0]],
  blackflash: [['o', 'sawtooth', 210, 24, .75, .5, 0], ['o', 'sine', 130, 26, .85, 1.3, 0], ['n', 'highpass', 7600, 1300, .06, .95, 0, 1], ['m', 3700, .14, .14, 0]],
  overclock: [['o', 'sine', 74, 38, .2, 1.4, 0], ['o', 'sine', 66, 34, .28, 1.4, .24], ['n', 'highpass', 5400, 2100, .85, .4, .32, 1]],
  eclipse: [['m', 940, .06, .4, 0], ['m', 720, .08, .34, .36], ['o', 'sawtooth', 58, 55, 2.3, .22, .4], ['o', 'sawtooth', 58.8, 56, 2.3, .22, .4], ['n', 'bandpass', 330, 250, 2.1, .16, .4, 9]],
  jump: [['n', 'bandpass', 420, 1300, .14, .24, 0, 1.1]], land: [['n', 'lowpass', 520, 120, .12, .34, 0, 1]],
  dash: [['n', 'bandpass', 520, 2700, .17, .42, 0, 1.2]], perfect: [['m', 2637, .75, .16, 0], ['m', 3951, .5, .08, .05], ['n', 'highpass', 6000, 1500, .3, .2, 0, 1]],
  hurt: [['o', 'sawtooth', 170, 58, .2, .32, 0], ['n', 'lowpass', 1300, 200, .2, .6, 0, 1]], claw: [['n', 'bandpass', 1400, 360, .18, .5, 0, 2]], rift: [['n', 'lowpass', 1900, 100, .36, .85, 0, 2], ['o', 'sawtooth', 84, 40, .3, .35, 0]], bite: [['n', 'bandpass', 700, 230, .16, .7, 0, 3], ['o', 'square', 100, 46, .15, .16, 0]],
  thud: [['o', 'sine', 105, 34, .4, 1, 0], ['n', 'lowpass', 1100, 110, .28, .8, 0, 1]], chains: [['r', ['m', 820, .13, .09, 0], 14, .055], ['r', ['m', 1430, .1, .06, .02], 12, .061]], gaze: [['o', 'sine', 880, 830, .8, .22, 0], ['o', 'sine', 932, 890, .8, .22, 0]], glint: [['m', 3520, .22, .16, 0]],
  parry: [['m', 1650, .85, .28, 0], ['m', 2480, .5, .18, 0], ['n', 'highpass', 4200, 9000, .07, .6, 0, 1]], vanish: [['n', 'bandpass', 3800, 380, .24, .4, 0, 2]], darkSun: [['o', 'sine', 36, 74, 2.8, 1.1, 0], ['n', 'lowpass', 110, 760, 2.8, .55, 0, 3]],
  needle: [['m', 2800, .1, .08, 0], ['n', 'highpass', 4600, 7400, .05, .24, 0, 1]], shield: [['m', 660, .9, .11, 0], ['m', 990, .8, .08, .06], ['m', 1320, .7, .06, .12]], heal: [['o', 'sine', 523, 523, .26, .16, 0], ['o', 'sine', 659, 659, .28, .16, .09], ['o', 'sine', 784, 784, .42, .16, .18]],
  card: [['n', 'highpass', 3200, 5600, .05, .4, 0, 1], ['n', 'bandpass', 1900, 3400, .14, .3, .55, 2], ['m', 1568, .85, .12, .72], ['m', 2093, .8, .09, .8]], level: [['m', 784, .8, .15, 0], ['m', 988, .8, .15, .1], ['m', 1175, .9, .15, .2], ['m', 1568, 1.3, .17, .3]], ui: [['n', 'bandpass', 2400, 3300, .03, .22, 0, 2]], deny: [['o', 'square', 180, 130, .1, .1, 0]], swap: [['m', 1100, .16, .12, 0], ['n', 'bandpass', 1300, 3600, .1, .3, 0, 1.4]],
  chainPop: [['o', 'sine', 90, 30, .7, 1.3, 0], ['m', 1320, .95, .2, 0], ['m', 1980, .85, .14, .04], ['n', 'highpass', 5600, 900, .16, .6, 0, 1]], shatter: [['n', 'highpass', 7600, 2300, .5, .85, 0, 1], ['r', ['m', 3000, .5, .1, 0], 16, .037], ['o', 'sine', 64, 24, 1.2, 1.2, 0]], dream: [['o', 'sine', 110, 108, 5, .16, 0], ['o', 'sine', 116.5, 115, 5, .13, 0], ['n', 'highpass', 6500, 6900, 5, .022, 0, 1]],
  bossAura: [['o', 'sine', 28, 54, 1.5, 1.5, 0], ['o', 'sine', 60, 21, 2.3, 1.7, 1.35], ['n', 'lowpass', 80, 560, 1.5, .9, 0, 2], ['n', 'lowpass', 760, 50, 1.6, 1, 1.4, 1], ['o', 'sawtooth', 41, 38, 3.2, .16, 0]], slam: [['o', 'sine', 96, 26, .9, 1.5, 0], ['n', 'lowpass', 3200, 80, .4, 1.1, 0, 1], ['m', 440, 1.3, .2, 0]], spawn: [['n', 'bandpass', 240, 1700, .42, .4, 0, 3], ['o', 'sine', 88, 46, .42, .4, 0]], die: [['n', 'bandpass', 1900, 170, .5, .5, 0, 2], ['o', 'sine', 230, 38, .46, .35, 0]],
};
const AudioSys = {
  ctx: null, muted: false, last: {},
  start() {
    if (this.ctx) { this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    const x = this.ctx = new AC();
    this.master = x.createGain(); this.master.gain.value = this.muted ? 0 : .5;
    const comp = x.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 5; comp.attack.value = .003; comp.release.value = .18;
    this.vacuum = x.createGain();
    this.master.connect(this.vacuum).connect(comp).connect(x.destination);
    const len = x.sampleRate * 2; this.noise = x.createBuffer(1, len, x.sampleRate); const d = this.noise.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const ir = x.createBuffer(2, x.sampleRate * 1.9, x.sampleRate); for (let c = 0; c < 2; c++) { const a = ir.getChannelData(c); for (let i = 0; i < a.length; i++) a[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / a.length, 3.1); }
    this.rev = x.createConvolver(); this.rev.buffer = ir; const rg = x.createGain(); rg.gain.value = .22; this.rev.connect(rg).connect(this.master);
    this.fx = x.createGain(); this.fx.connect(this.master); this.fx.connect(this.rev);
    this.mus = x.createGain(); this.mus.gain.value = .5; this.bed = x.createGain();
    this.mus.connect(this.bed); this.bed.connect(this.master); this.mus.connect(this.rev);
    const r = x.createBufferSource(); r.buffer = this.noise; r.loop = true; const f = x.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 2600; f.Q.value = .35; this.rain = x.createGain(); this.rain.gain.value = 0; r.connect(f).connect(this.rain).connect(this.bed); r.start();
    if (typeof impactSamples !== 'undefined') impactSamples.load(this);
    this.next = x.currentTime + .1; this.step = 0;
  },
  mute() { this.muted = !this.muted; if (this.ctx) this.master.gain.setTargetAtTime(this.muted ? 0 : .5, this.ctx.currentTime, .03); return this.muted; },
  env(g, t, a, d, v) { g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(v, .0002), t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + d); },
  layer(l, t, out, p, vol) {
    const x = this.ctx, k = l[0];
    if (k === 'n') { const [, type, f0, f1, d, v, dl, q] = l, s = x.createBufferSource(); s.buffer = this.noise; const f = x.createBiquadFilter(); f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0 * p, t + dl); f.frequency.exponentialRampToValueAtTime(f1 * p, t + dl + d); const g = x.createGain(); this.env(g, t + dl, Math.min(.012, d * .2), d, v * vol); s.connect(f).connect(g).connect(out); s.start(t + dl, Math.random()); s.stop(t + dl + d + .06); }
    else if (k === 'rn') { const [, f0, f1, d, v] = l, s = x.createBufferSource(); s.buffer = this.noise; const f = x.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 3; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + d); const g = x.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v * vol, t + d); g.gain.linearRampToValueAtTime(0, t + d + .012); s.connect(f).connect(g).connect(out); s.start(t); s.stop(t + d + .03); }
    else if (k === 'o') { const [, w, f0, f1, d, v, dl] = l, o = x.createOscillator(); o.type = w; o.frequency.setValueAtTime(f0 * p, t + dl); o.frequency.exponentialRampToValueAtTime(f1 * p, t + dl + d); const g = x.createGain(); this.env(g, t + dl, .006, d, v * vol); o.connect(g).connect(out); o.start(t + dl); o.stop(t + dl + d + .06); }
    else if (k === 'm') { const [, f, d, v, dl] = l; [[1, 1], [2.76, .5], [5.4, .24]].forEach(([r, a]) => { const o = x.createOscillator(); o.frequency.value = Math.min(f * r * p, 17000); const g = x.createGain(); this.env(g, t + dl, .002, d / Math.sqrt(r), v * a * vol); o.connect(g).connect(out); o.start(t + dl); o.stop(t + dl + d + .05); }); }
    else if (k === 'r') for (let i = 0; i < l[2]; i++) this.layer(l[1], t + i * l[3], out, p * (.86 + Math.random() * .32), vol);
  },
  play(id, at, vol = 1) {
    const def = SFX_DATA[id]; if (!def || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime; if (now - (this.last[id] || 0) < .022) return; this.last[id] = now;
    if (at && G.player) vol *= clamp(1.25 - dist2D(at, G.player.pos) / 30, .12, 1);
    if (typeof impactSamples !== 'undefined' && impactSamples.play(this, id, vol)) return;
    for (const l of def) this.layer(l, now + .002, this.fx, rand(.95, 1.06), vol);
  },
  /* small generative score: sparse koto while exploring, taiko + bass ostinato in fights */
  music() {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const x = this.ctx; if (this.next < x.currentTime - .5) this.next = x.currentTime + .05;
    const fight = G.mode === 'play' && G.combatT > 0, boss = fight && G.boss, spd = boss ? .105 : fight ? .117 : .2;
    this.rain.gain.setTargetAtTime(G.D && G.D.weather === 'rain' && G.mode !== 'panel' ? .035 : .006, x.currentTime, .6);
    while (this.next < x.currentTime + .14) {
      const t = this.next, s = this.step++, b = s % 16, bar = Math.floor(s / 16), root = [73.4, 73.4, 87.3, 65.4][Math.floor(bar / 2) % 4] * (boss ? .89 : 1), sc = [1, 1.122, 1.189, 1.498, 1.587, 2, 2.245, 2.378];
      if (fight) {
        if ([0, 3, 6, 10, 11].includes(b) || (boss && b === 14)) { this.layer(['o', 'sine', b ? 96 : 120, 42, .28, b ? .42 : .75, 0], t, this.mus, 1, 1); this.layer(['n', 'lowpass', 600, 100, .1, .25, 0, 1], t, this.mus, 1, 1); }
        if (b % 4 === 2) this.layer(['n', 'highpass', 6800, 7400, .04, .1, 0, 1], t, this.mus, 1, 1);
        if (b === 4 || b === 12) this.layer(['n', 'bandpass', 1900, 1300, .1, .28, 0, 1], t, this.mus, 1, 1);
        if (b % 2 === 0) this.layer(['o', 'sawtooth', root * (b % 8 === 6 ? 1.189 : 1), root, .15, .085, 0], t, this.mus, 1, 1);
        if ((bar % 4 > 1) && [0, 3, 6, 8, 11, 14].includes(b)) this.pluck(root * 4 * sc[(s * 5 + bar) % 6], t, .07);
      } else { if (b % 4 === 0 && Math.random() < .5) this.pluck(root * 4 * pick(sc), t, .085); if (b === 0) { this.layer(['o', 'sine', root, root, 3, .085, 0], t, this.mus, 1, 1); this.layer(['o', 'sine', root * 1.498, root * 1.5, 3, .045, .2], t, this.mus, 1, 1); } }
      this.next += spd;
    }
  },
  pluck(f, t, v) { this.layer(['o', 'triangle', f * 1.006, f, .9, v, 0], t, this.mus, 1, 1); this.layer(['o', 'sine', f * 2, f * 2, .35, v * .5, 0], t, this.mus, 1, 1); this.layer(['n', 'bandpass', 3000, 2000, .02, v, 0, 2], t, this.mus, 1, 1); },
};
const sfx = (id, at, vol) => AudioSys.play(id, at, vol);

/* =====================================================================================
   4. RENDERER, POST STACK, SHARED SHADERS
   ===================================================================================== */
const renderer = new THREE.WebGLRenderer({ canvas: $('#c'), antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5)); renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; // applied by OutputPass, after bloom
const scene = new THREE.Scene(); scene.fog = new THREE.FogExp2(0x141829, .0155);
const camera = new THREE.PerspectiveCamera(56, innerWidth / innerHeight, .08, 400);
const hemi = new THREE.HemisphereLight(0xffffff, 0x333344, 1), sun = new THREE.DirectionalLight(0xffffff, 1.6);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -24, right: 24, top: 24, bottom: -24, near: 1, far: 90 }); sun.shadow.bias = -.0006; sun.shadow.normalBias = .03;
scene.add(hemi, sun, sun.target);
const fxLights = Array.from({ length: 2 }, () => { const l = new THREE.PointLight(0xffffff, 0, 15, 1.4); l.userData.life = 0; scene.add(l); return l; });
let fxLightI = 0; function flashLight(pos, c, i = 30, life = .3, distance = 15) { const l = fxLights[fxLightI++ % 2]; l.distance = distance; l.position.copy(pos); l.position.y += .8; l.color.copy(col(c)); l.userData.i = i; l.userData.life = l.userData.max = life; }

const SH = { uTime: { value: 0 }, uDim: { value: 1 }, uSkyA: { value: 0 } };
const NOISE = `float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*vn(p);p=p*2.03+17.1;a*=.5;}return s;}`;

/* 3-step cel ramp */
const GRAD = (() => { const t = new THREE.DataTexture(new Uint8Array([96, 178, 255]), 3, 1, THREE.RedFormat); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t; })();
function toonPatch(s) {
  Object.assign(s.uniforms, this.userData.u, SH);
  s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vWP;\n#ifdef USE_GLOW\nattribute float glow;varying float vGlow;\n#endif`)
    .replace('#include <project_vertex>', `#include <project_vertex>\n vec4 wpp=vec4(transformed,1.);\n#ifdef USE_INSTANCING\n wpp=instanceMatrix*wpp;\n#endif\n vWP=(modelMatrix*wpp).xyz;\n#ifdef USE_GLOW\n vGlow=glow;\n#endif`);
  s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${NOISE}\nvarying vec3 vWP;uniform float uFlash,uDis,uDim,uTime;uniform vec3 uFlashC,uRim,uDisC;\n#ifdef USE_GLOW\nvarying float vGlow;\n#endif`)
    .replace('#include <opaque_fragment>', `
      float rv=1.-saturate(dot(normalize(vViewPosition),normal));
      outgoingLight+=uRim*smoothstep(.6,.68,rv)*(.35+.65*saturate(normal.y*.6+.5));
      outgoingLight*=uDim;
      #ifdef USE_GLOW
      outgoingLight=mix(outgoingLight,diffuseColor.rgb*2.1,vGlow);
      #endif
      outgoingLight=mix(outgoingLight,uFlashC,uFlash);
      if(uDis>0.){float dn=vn(vWP.xy*9.+vWP.z*7.)*.6+vn(vWP.zy*21.)*.4;if(dn<uDis)discard;outgoingLight=mix(uDisC*2.4,outgoingLight,smoothstep(0.,.09,dn-uDis));}
      #include <opaque_fragment>`);
}
function toonMat({ glow = false, vc = true, map = null, rim = .5, rimC = '#a9b8ff', emissive = 0, side = THREE.FrontSide } = {}) {
  const m = new THREE.MeshToonMaterial({ vertexColors: vc, gradientMap: GRAD, map, side });
  if (emissive) { m.emissive.setScalar(emissive); m.emissiveMap = map; }
  if (glow) m.defines.USE_GLOW = '';
  m.userData.u = { uFlash: { value: 0 }, uFlashC: { value: new C3(1.6, 1.6, 1.6) }, uDis: { value: 0 }, uDisC: { value: new C3('#a060ff') }, uRim: { value: new C3(rimC).multiplyScalar(rim) } };
  m.onBeforeCompile = toonPatch; return m;
}
/* inverted-hull ink outline; width grows with distance so it stays readable */
function outlinePatch(s) {
  Object.assign(s.uniforms, this.userData.u);
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uW;varying vec3 vWP;')
    .replace('#include <begin_vertex>', `vec3 transformed=position;{float od=distance(cameraPosition,modelMatrix[3].xyz);transformed+=normalize(normal+vec3(1e-5))*uW*clamp(od*.17,.45,3.2);}`)
    .replace('#include <project_vertex>', '#include <project_vertex>\n vWP=(modelMatrix*vec4(transformed,1.)).xyz;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${NOISE}\nvarying vec3 vWP;uniform float uDis;`)
    .replace('#include <opaque_fragment>', 'if(uDis>0.&&vn(vWP.xy*9.+vWP.z*7.)*.6+vn(vWP.zy*21.)*.4<uDis)discard;\n#include <opaque_fragment>');
}
function outlineMat(c = '#07060a', w = .011, dis = { value: 0 }) { const m = new THREE.MeshBasicMaterial({ color: c, side: THREE.BackSide }); m.userData.u = { uW: { value: w }, uDis: dis }; m.onBeforeCompile = outlinePatch; return m; }

const GradeShader = {
  uniforms: { tDiffuse: { value: null }, uBW: { value: 0 }, uImpact: { value: 0 }, uInv: { value: 0 }, uAb: { value: 0 }, uLines: { value: 0 }, uTint: { value: new V3(1, 1, 1) }, uTime: SH.uTime, uAsp: { value: 1 }, uVig: { value: .5 }, uKeep: { value: 0 }, uSlow: { value: 0 } },
  vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader: `uniform sampler2D tDiffuse;uniform float uBW,uImpact,uInv,uAb,uLines,uTime,uAsp,uVig,uKeep,uSlow;uniform vec3 uTint;varying vec2 vUv;${NOISE}
  void main(){vec2 d=vUv-.5;vec2 off=d*dot(d,d)*uAb*.09;
   vec3 c=vec3(texture2D(tDiffuse,vUv+off).r,texture2D(tDiffuse,vUv).g,texture2D(tDiffuse,vUv-off).b);
   c=clamp(c,0.,1.);c=mix(c,c*c*(3.-2.*c),.32);c*=uTint;
   float l=dot(c,vec3(.32,.55,.13));
   float red=smoothstep(.12,.32,c.r-max(c.g,c.b))*uKeep;
   vec3 bw=vec3(smoothstep(.03,.78,l));bw=mix(bw,floor(bw*5.+.5)/5.,.45);
   c=mix(c,mix(bw,vec3(c.r*1.25,c.g*.25,c.b*.35),red),uBW);
   vec2 q=vec2(d.x*uAsp,d.y);float a=atan(q.y,q.x),r=length(q);
   if(uLines>0.){float n=vn(vec2(a*26.,floor(uTime*24.)*3.7));float ln=smoothstep(.62,.95,n)*smoothstep(.34,.85,r);c=mix(c,vec3(uBW>.5?0.:1.),ln*uLines);}
   if(uImpact>0.){float t=smoothstep(.27,.31,l+.05*(vn(vUv*vec2(420.,240.))-.5));float n=vn(vec2(a*34.,floor(uTime*30.)));t=mix(t,1.,smoothstep(.7,.9,n)*smoothstep(.25,.6,r));t=mix(t,1.-t,uInv);c=mix(c,vec3(t),uImpact);}
   c=mix(c,c*vec3(.74,.88,1.12),uSlow);
   c*=1.-uVig*smoothstep(.3,1.05,r);gl_FragColor=vec4(c,1.);}`,
};
const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(innerWidth, innerHeight, { type: THREE.HalfFloatType, samples: 4 }));
composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(innerWidth, innerHeight);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), .4, .45, .85); composer.addPass(bloom);
// a sun or street lamp in an .hdr can be thousands of times brighter than white: cap what feeds the glow so it cannot fog the frame
bloom.materialHighPassFilter.fragmentShader = bloom.materialHighPassFilter.fragmentShader.replace('gl_FragColor = mix( outputColor, texel, alpha );', 'gl_FragColor = mix( outputColor, min( texel, vec4( 4. ) ), alpha );');
composer.addPass(new OutputPass());
const grade = new ShaderPass(GradeShader); composer.addPass(grade); const GU = grade.uniforms; GU.uAsp.value = innerWidth / innerHeight;
/* Picture quality aims for 60 frames a second. When the game stays below that for four seconds, first
   the street's mirror goes, then the picture is drawn a little smaller. If even the last step gains
   nothing, the graphics card was never the problem and full quality comes back. */
const GFX = {
  mode: localStorage.getItem('fractured-veil-gfx') || 'auto', level: 0, t: 0, n: 0, slow: 0, from: 0, done: false, base: renderer.getPixelRatio(), scale: [1, 1, .85, .7],
  set(l) { this.level = l; this.t = this.n = this.slow = 0; const r = this.base * this.scale[l]; if (renderer.getPixelRatio() !== r) { renderer.setPixelRatio(r); composer.setPixelRatio(r); } },
  pick(m) { this.mode = m; this.from = 0; this.done = false; localStorage.setItem('fractured-veil-gfx', m); this.set(m === 'light' ? 2 : 0); },
  frame(dt) {
    if (this.mode !== 'auto' || this.done || dt > .25 || document.hidden) return; this.t += dt; this.n++; if (this.t < 2) return; const ms = this.t / this.n * 1000; this.t = this.n = 0;
    if (ms < 18.2) { this.slow = 0; return; } if (++this.slow < 2) return; this.from ||= ms;
    if (this.level < 3) this.set(this.level + 1); else { this.done = true; if (ms > this.from * .9) this.set(0); }
  },
}; if (GFX.mode === 'light') GFX.set(2);
addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); composer.setSize(innerWidth, innerHeight); GU.uAsp.value = camera.aspect; });

/* ---- combat skies: blood eclipse and ink. They fade in over the HDRI background; the rest
   of the time the dome is hidden. Custom blending keeps it in the opaque pass, behind everything. ---- */
const skyW = { blood: 0, ink: 0 };
const skyMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { uTime: SH.uTime, uDim: SH.uDim, uM: { value: new THREE.Vector2() }, uFog: { value: new C3() } },
  vertexShader: 'varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.);gl_Position=p.xyww;}',
  fragmentShader: `uniform float uTime,uDim;uniform vec2 uM;uniform vec3 uFog;varying vec3 vD;${NOISE}
  float sky(vec3 d,float sc,float sp){return fbm(d.xz/(abs(d.y)+.22)*sc+uTime*sp);}
  // the skyline from the dream: ink towers painted on the dome, three depths
  vec3 city(vec3 d,vec3 n){float az=atan(d.x,-d.z),e=d.y/max(length(d.xz),.001);
   for(int i=0;i<3;i++){float f=float(i),k=mix(16.,7.,f*.5),q=az*k+f*3.7,id=floor(q),x=fract(q),r=h21(vec2(id,f+2.)),top=(.12+.5*r*r)*mix(1.15,.8,f*.5),in1=step(.06*r,x)*step(x,1.-.1*r);
    float mast=step(abs(x-.5),.012)*step(e,top+.09*r);float on=max(in1*step(e,top),mast*step(.55,r));vec3 b=vec3(mix(.3,.012,f*.5));
    vec2 w=vec2(x*floor(6.+r*5.),e*mix(80.,46.,f*.5));float lit=step(.8,h21(floor(w)+id*7.+f))*step(.28,fract(w.x))*step(.35,fract(w.y))*in1*step(e,top-.012);b=mix(b,vec3(.62),lit*step(.5,f));n=mix(n,b,on);}
   return n;}
  void main(){vec3 d=normalize(vD);float h=d.y;vec3 c=vec3(0.);float al=uM.x+uM.y;
   if(uM.x>0.){float s=distance(d,normalize(vec3(0.,.62,-.78)));vec3 n=mix(vec3(.34,.02,.045),vec3(.055,.0,.012),smoothstep(0.,.75,h));float cl=sky(d,2.,.03);n+=vec3(.34,.03,.04)*smoothstep(.48,.66,cl);n=mix(n,vec3(.012,0.,.006),smoothstep(.66,.8,cl));
     float a=atan(d.x,d.y-.62);float cor=exp(-abs(s-.2)*13.)*(.65+.7*vn(vec2(a*9.,uTime*.7)));n+=vec3(1.7,.13,.12)*cor*step(.196,s);n=mix(vec3(.006,0.,.003),n,smoothstep(.193,.2,s));c+=n*uM.x;}
   if(uM.y>0.){float cl=sky(d,1.7,.035);vec3 n=vec3(.6);n=mix(n,vec3(.02),smoothstep(.47,.5,cl)*.92);n=mix(n,vec3(.3),smoothstep(.41,.42,cl)*(1.-smoothstep(.46,.47,cl))*step(.5,fract((d.x+d.y)*90.)));float s=distance(d,normalize(vec3(0.,.6,-.8)));n=mix(n,vec3(.95),smoothstep(.215,.21,s));n=mix(n,vec3(0.),smoothstep(.185,.18,s));n=city(d,n);c+=n*uM.y;}
   c=mix(c/max(al,.001),uFog,smoothstep(.045,-.05,h)*.9);gl_FragColor=vec4(c*uDim,min(al,1.));}` });
const skyMesh = new THREE.Mesh(new THREE.SphereGeometry(50, 48, 32), skyMat); skyMesh.frustumCulled = false; skyMesh.renderOrder = -10; scene.add(skyMesh);

/* =====================================================================================
   5. ASSETS. Every model and sky is a file under ./assets/. A missing file is reported once
   with the exact path to fill, and the caller falls back.
   ===================================================================================== */
const DRACO_PATH = 'https://cdn.jsdelivr.net/npm/three@0.187.0/examples/jsm/libs/draco/gltf/';
const gltfLoader = new GLTFLoader().setDRACOLoader(new DRACOLoader().setDecoderPath(DRACO_PATH));
gltfLoader.register(parser => new VRMLoaderPlugin(parser));
/* objects the wet street mirrors are on this layer too; effects, labels and rain are not */
const MIRROR = 1; for (const l of [hemi, sun, ...fxLights]) l.layers.enable(MIRROR);
/* lets a posed character be skipped when it is off screen: a roomy sphere around the whole body,
   because the exact bounds change with every pose */
function cullable(o) {
  if (!o.isSkinnedMesh) return; o.frustumCulled = true; o.updateWorldMatrix(true, false); if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
  const s = o.geometry.boundingBox.getBoundingSphere(new THREE.Sphere()), hip = o.skeleton.bones[0]?.getWorldPosition(v3()), k = o.matrixWorld.getMaxScaleOnAxis() || 1; if (hip) s.center.copy(o.worldToLocal(hip)); s.radius = 2.6 / k; o.boundingSphere = s;
}
const assetFiles = new Map();
/* resolves to an ArrayBuffer, or null when the file is not there yet */
function fetchAsset(url, magic, standIn, quiet = false) {
  if (!assetFiles.has(url)) assetFiles.set(url, (async () => {
    const path = url.replace(/^\.\//, '');
    if (location.protocol === 'file:') { console.warn(`[Fractured Veil] Cannot read ${path}: browsers block file loading on pages opened from disk. Run "npx serve" in the project folder and open the http://localhost address. Showing ${standIn}.`); return null; }
    try {
      const r = await fetch(url), buf = r.ok ? await r.arrayBuffer() : null;
      if (buf && String.fromCharCode(...new Uint8Array(buf, 0, Math.min(magic.length, buf.byteLength))) === magic) return buf;
      if (!quiet || buf) console.warn(!buf ? `[Fractured Veil] Missing file. Drop it in at: ${path} (HTTP ${r.status}). Showing ${standIn}.` : `[Fractured Veil] ${path} is not a valid file of its type. Showing ${standIn}.`);
    } catch (e) { console.warn(`[Fractured Veil] Could not fetch ${path}: ${e.message}. Showing ${standIn}.`); }
    return null;
  })());
  return assetFiles.get(url);
}
/* adds the game's shared effects (world dim; plus hit flash and dissolve on characters) to any
   loaded material: MToon, standard or unlit */
function hookMaterial(m, u = null) {
  if (m.userData.veil) return; m.userData.veil = true; const prev = m.onBeforeCompile, key = m.customProgramCacheKey;
  m.onBeforeCompile = (s, r) => {
    prev.call(m, s, r); Object.assign(s.uniforms, { uDim: SH.uDim }, u);
    if (u) s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vVeil;').replace('#include <project_vertex>', '#include <project_vertex>\nvVeil=(modelMatrix*vec4(transformed,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform float uDim;\n${u ? NOISE + `
      varying vec3 vVeil;uniform float uFlash,uDis;uniform vec3 uFlashC,uDisC,uTint;uniform float uSat;
      vec3 veil(vec3 c){c=mix(vec3(dot(c,vec3(.3,.59,.11))),c,uSat)*uTint;c=mix(c*uDim,uFlashC,uFlash);if(uDis>0.){float n=vn(vVeil.xy*9.+vVeil.z*7.)*.6+vn(vVeil.zy*21.)*.4;if(n<uDis)discard;c=mix(uDisC*2.4,c,smoothstep(0.,.09,n-uDis));}return c;}` : 'vec3 veil(vec3 c){return c*uDim;}'}`)
      .replace('col += totalEmissiveRadiance;', 'col*=min(1.,.8/max(max(col.r,col.g),max(col.b,.001)));col+=totalEmissiveRadiance;') // white cloth stays under the bloom threshold, glowing parts do not
      .replaceAll('gl_FragColor = vec4( col, diffuseColor.a );', 'gl_FragColor = vec4( veil( col ), diffuseColor.a );').replace('#include <opaque_fragment>', 'outgoingLight=veil(outgoingLight);\n#include <opaque_fragment>');
  };
  m.customProgramCacheKey = () => key.call(m) + (u ? '|veil-char' : '|veil-env');
}
