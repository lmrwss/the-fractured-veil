/* =====================================================================================
   10. ACTORS. Player, allies and enemies are the same class running the same timelines.
   ===================================================================================== */
const POOL = {};
const hardness = () => DIFFICULTY_DATA[S.diff];
/* an enemy's numbers for its level and the chosen difficulty; run again when the difficulty changes mid-fight */
function toughen(e) { const d = e.def, m = hardness()[d.boss ? 'boss' : 'foe'], hp = e.hp / e.max, po = e.poise / e.poiseMax; e.max = Math.round(d.hp * COMBAT.enemyScale(e.lvl) * m.hp); e.hp = e.max * hp; e.atk = d.atk * COMBAT.enemyAtkScale(e.lvl) * m.atk; e.poiseMax = (d.poise || 60) * m.poise; e.poise = e.poiseMax * po; }
const IDLE_OF = look => { const m = MODEL_DATA[look] || {}; return m.hunch ? 'pounceIdle' : /spear|staff/.test(m.weapon) ? 'idleStaff' : m.weapon ? 'idleSword' : 'idleStand'; };
/* a parsed .vrm is reused after its owner dies, so fights do not re-parse files */
async function acquire(look, opt = {}) {
  const ch = (POOL[look] ||= []).pop() || await loadCharacter(look, opt); ch.stop(); ch.setPhase(1); ch.dis.value = 0; ch.flash = 0; ch.lastPos.set(NaN, 0, 0); ch.idle = opt.idle || IDLE_OF(look); ch.runStyle = opt.run || 'pump'; ch.root.visible = true; ch.root.rotation.set(0, 0, 0); scene.add(ch.root); return ch;
}
function release(look, ch) { ch.root.removeFromParent(); (POOL[look] ||= []).push(ch); }

class Actor {
  constructor(side, id, def, ch, lvl) {
    Object.assign(this, { side, id, def, ch, lvl, look: def.look || id, pos: v3(), yaw: 0, vy: 0, float: null, lunge: null, kb: v3(), act: null, cds: {}, cool: rand(.4, 1.2), st: 0, dead: false, deadT: 0, inv: 0, dashAge: 9, slow: 0, stance: null, target: null, retarget: 0, strafe: pick([-1, 1]), speedNow: 0, bound: null, modes: {}, phase: 1, shield: 0, regenT: 0, barkT: rand(4, 9) });
    const e = side === 'e'; this.max = this.hp = this.atk = 1; this.poiseMax = this.poise = def.poise || 60; if (e) toughen(this); this.trail = side === 'p' || def.boss || MODEL_DATA[this.look]?.weapon ? new Trail() : null; this.trailC = def.aura || def.blood || ['#dff2ff', '#5aa0ff'];
  }
  get boss() { return !!this.def.boss; }
  head(out = v3()) { return out.copy(this.pos).setY(this.pos.y + 1.55 * this.ch.h); }
  chest(out = v3()) { return out.copy(this.pos).setY(this.pos.y + 1.1 * this.ch.h); }
  place(x, z, yaw = this.yaw) { this.pos.set(x, 0, z); this.yaw = yaw; this.sync(); }
  sync() { this.ch.root.position.copy(this.pos); this.ch.root.rotation.y = this.yaw; }
  step(dt, move) {
    const t0 = this.pos.y; let mx = 0, mz = 0; this.inv = Math.max(0, this.inv - dt); this.slow = Math.max(0, this.slow - dt); this.dashAge += dt; for (const k in this.cds) this.cds[k] = Math.max(0, this.cds[k] - dt);
    if (this.stance && (this.stance.t -= dt) <= 0) this.stance = null; if ((this.regenT -= dt) <= 0 && this.st <= 0) this.poise = Math.min(this.poiseMax, this.poise + this.poiseMax * .35 * dt);
    if (this.st > 0) { this.st -= dt; if (this.st <= 0) { this.poise = this.poiseMax; if (!this.act) this.ch.stop(); } }
    if (this.act) runAct(this, dt);
    if (move && this.st <= 0) { const k = this.slow > 0 ? .5 : 1; mx += move.x * k; mz += move.z * k; }
    this.speedNow = Math.hypot(mx, mz);
    if (this.lunge) { const l = this.lunge, d = Math.min(dt, l.t); mx = mx * .2 + l.x * d / dt; mz = mz * .2 + l.z * d / dt; if ((l.t -= dt) <= 0) this.lunge = null; }
    mx += this.kb.x; mz += this.kb.z; this.kb.multiplyScalar(Math.exp(-dt * 7)); if (mx || mz) moveActor(this, mx * dt, mz * dt, this.boss ? .6 : .45);
    if (this.float) { this.pos.y = damp(this.pos.y, this.float.y, 9, dt); this.vy = 0; if ((this.float.t -= dt) <= 0) this.float = null; } else if (this.pos.y > 0 || this.vy > 0) { this.vy -= 18 * dt; this.pos.y = Math.max(0, this.pos.y + this.vy * dt); if (!this.pos.y) { this.vy = 0; if (t0 > .3 && !this.jumping) ringFx(this.pos, 1.4, '#9aa4c4', .25); } }
    this.anim(dt);
  }
  anim(dt) { this.sync(); this.ch.update(dt, this.lunge && !this.act ? 0 : this.speedNow, { mobile: !this.act || !!this.act.def.mobile }); this.trail?.update(this.ch, !!this.act && this.act.t < this.act.def.dur * .72 && !this.act.def.noTrail, this.trailC, dt); }
  remove() { endAct(this); this.trail?.dispose(); this.gone = true; }
}
const foesOf = a => a.side === 'e' ? [G.player, ...G.allies].filter(x => x && !x.dead) : G.enemies.filter(x => !x.dead && !x.intro);
const faceTo = (a, p) => Math.atan2(p.x - a.pos.x, p.z - a.pos.z);
const nearest = (a, list, max = 99) => { let b = null, bd = max; for (const x of list) { const d = dist2D(a.pos, x.pos); if (d < bd) { bd = d; b = x; } } return b; };
const later = (t, fn, foe) => G.timers.push({ t, fn, foe });
const modeMul = (a, k) => { let v = 1; for (const m in a.modes) v *= MODE_DATA[m][k] || 1; return v; };
const modeHas = (a, k) => { for (const m in a.modes) if (MODE_DATA[m][k]) return MODE_DATA[m]; return null; };

/* =====================================================================================
   11. ACTION RUNNER + OPS. A timeline row { t, op, ... } calls ACTION_OPS[op].
   ===================================================================================== */
function startAct(a, def, o = {}) {
  endAct(a); const ev = []; for (const r of def.timeline) for (let i = 0; i < (r.reps || 1); i++) ev.push({ t: r.t + i * (r.every || 0), r, i }); ev.sort((x, y) => x.t - y.t);
  a.act = { def, ev, k: 0, t: 0, speed: 1, mul: 1, hits: new Set(), fx: [], mark: null, chained: false, ...o }; if (def.clip) a.ch.play(def.clip, a.act.speed); return a.act;
}
function endAct(a, broken) { const c = a.act; if (!c) return;
  if (c.previewWeapon && c.previewWeapon !== curWeapon()) a.ch.setWeapon(WEAPON_DATA[curWeapon()].mesh);
  a.act = null; a.stance = null; if (broken) { for (const e of c.fx) e.dead = true; a.float = null; a.lunge = null; } if (a.ch.clipName === c.def.clip) a.ch.stop(); }
function runAct(a, dt) {
  const c = a.act; c.t += dt * c.speed; while (a.act === c && c.k < c.ev.length && c.ev[c.k].t <= c.t) { const e = c.ev[c.k++];
    if (!CardInk.styles[c.skill] || !CardInk.event(a, e.r, c, e.i)) ACTION_OPS[e.r.op](a, e.r, c, e.i); }
  if (a.act !== c) return; if (!c.glint && a.side === 'e' && PERK.trueSight && c.def.impact < 9 && c.t >= c.def.impact - PERK.trueSight) { c.glint = true; starFx(a.head(), 2.2, '#ff2038', .24); sfx('glint', a.pos); }
  if (c.t >= c.def.dur) endAct(a);
}
const aimOf = (a, c) => { const t = c.target && !c.target.dead ? c.target : a.target; return t && !t.dead ? t : null; };
const at = (a, o, c) => { const m = o.at === 'mark' && c.mark, yaw = m ? m.yaw : a.yaw, d = fwd(yaw), k = o.off || 0; return v3((m ? m.x : a.pos.x) + d.x * k, 0, (m ? m.z : a.pos.z) + d.z * k); };
const TELE_C = { foe: '#ff2a44', friend: '#7ce9ff' };
const inShape = (o, p, yaw, x, pad = .4) => {
  const dx = x.pos.x - p.x, dz = x.pos.z - p.z, d = Math.hypot(dx, dz); if (o.shape === 'circle') return d <= o.r + pad;
  if (o.shape === 'line') { const f = fwd(yaw), u = dx * f.x + dz * f.z, v = Math.abs(dx * f.z - dz * f.x); return u > -.6 && u < (o.len || 6) + pad && v < o.w / 2 + pad; }
  return d <= o.r + pad && (d < .7 || Math.abs(angDiff(yaw, Math.atan2(dx, dz))) <= o.a * DEG / 2 + .12);
};
const ACTION_OPS = {
  sfx: (a, o) => sfx(o.id, a.pos),
  lunge(a, o, c) {
    const t = aimOf(a, c); let d = o.d; if (t) { const r = dist2D(a.pos, t.pos), stop = o.toTarget ?? (a.side === 'p' ? 1.35 : 1.1); if (a.side === 'p' && r < 7 || o.toTarget) a.yaw = faceTo(a, t.pos); if (Math.abs(angDiff(a.yaw, faceTo(a, t.pos))) < 1) d = o.toTarget ? Math.min(o.d, Math.max(0, r - stop)) : Math.min(o.d, Math.max(a.side === 'p' ? 0 : .2, r - stop)); }
    const f = fwd(a.yaw), v = d / o.dur * c.speed; a.lunge = { x: f.x * v, z: f.z * v, t: o.dur / c.speed }; if (o.iframe) a.inv = Math.max(a.inv, o.dur + .08);
  },
  leap(a, o) { a.vy = o.v; a.pos.y = Math.max(a.pos.y, .02); }, float(a, o) { a.float = { y: o.y, t: o.dur }; },
  slash(a, o, c) { slashFx(v3(a.pos.x, a.pos.y + (o.y ?? 1.08), a.pos.z), a.yaw, { ...o, foe: a.side === 'e' }); if (o.flame) flashLight(a.pos, o.c2, 34, .4); },
  strike(a, o, c) { strike(a, o, c, at(a, o, c), o.at === 'mark' && c.mark ? c.mark.yaw : a.yaw); },
  proj(a, o, c, i) { const s = o.alt ? (i % 2 ? 1 : -1) * o.alt : 0, f = fwd(a.yaw); fireProj(a, o, c, v3(a.pos.x + f.x * .7 + f.z * s, a.pos.y + (o.y || 1.1), a.pos.z + f.z * .7 - f.x * s), a.yaw); },
  ring: (a, o, c) => ringFx(at(a, o, c), o.r, o.c, o.life, a.side === 'e'),
  burst(a, o, c) { const p = at(a, o, c); p.y = a.pos.y + (o.y ?? 1); burst(p, { r: .3, ...o }); },
  shake(a, o) { G.shake = Math.max(G.shake, o.v); }, impact(a, o) { impactFrame(o.v); }, dim(a, o) { G.dimT = o.dur; G.dimV = o.v; },
  ghost: (a, o) => ghostFx(a.ch, o.c, .32),
  grid(a, o, c) {
    const hit = foesOf(a).filter(x => inShape({ shape: 'cone', r: o.r, a: o.a }, a.pos, a.yaw, x)).slice(0, o.max); sfx('chains', a.pos, .4);
    const lines = (p, s) => { if (CardInk.styles[c.skill]) return CardInk.cross(c.skill,p,s,o.delay+.16); for (let i = 0; i < 8; i++) { const an = i / 8 * Math.PI + rand(.2), e = rand(-.6, .6), d = v3(Math.cos(an) * s, e * s * .6, Math.sin(an) * s); boltFx(v3().subVectors(p, d), v3().addVectors(p, d), { w: .028, c1: o.c1, c2: o.c2, life: o.delay + .16, jag: 0, n: 1 }); } };
    if (!hit.length) { const f = fwd(a.yaw); lines(v3(a.pos.x + f.x * 5, 1.2, a.pos.z + f.z * 5), 3); return; }
    for (const x of hit) { lines(x.chest(), 1.7); x.slow = Math.max(x.slow, .5); }
    later(o.delay, () => { sfx(o.sfx, a.pos); G.shake = Math.max(G.shake, .7); for (const x of hit) if (!x.dead) { const p = x.chest(); if (CardInk.styles[c.skill]) CardInk.cross(c.skill,p,2,.28,5); else for (let i = 0; i < 3; i++) slashFx(p, rand(TAU), { r: 1.7, w: .2, arc: 170, roll: rand(-80, 80), dir: pick([-1, 1]), c1: o.c1, c2: o.c2, life: .26 }); hurt(x, a, { m: o.m, kb: 4, poise: 45, stop: .09, fx: 'cut', act: c, from: a.pos }); } });
  },
  mode(a, o, c) { const id = c.def.mode; if (id) setMode(a, id); },
  awakenBurst(a, o) { const p = a.chest(); ringFx(a.pos, 6, o.c1, .6); ringFx(a.pos, 3.6, o.c2, .8); burst(p, { n: 60, c: [o.c1, o.c2], speed: 11, size: .13, life: 1, up: 6, grav: -5 }); boltStarFx(p, { n: 9, r: 3.4, c1: o.c1, c2: o.c2, life: .4, ink: o.c2 === '#050505' ? 1 : 0, wide: .8 }); pillarFx(a.pos, 2.2, 9, o.c1, .9); wardFx(a.pos, 3, o.c1, 1.2); },
  spikes(a, o, c) {
    const p = at(a, o, c), L = [], foe = a.side === 'e'; if (o.pattern === 'cone') for (let i = 0; i < o.n; i++) { const d = 1.2 + Math.sqrt(i / o.n) * (o.len - 1.2), y = a.yaw + rand(-.5, .5) * o.a * DEG; L.push({ x: a.pos.x + Math.sin(y) * d, z: a.pos.z + Math.cos(y) * d, h: o.h * rand(.35, 1) * (.45 + d / o.len * .6), w: rand(.2, .5), delay: d * .02, yaw: a.yaw, lean: .3 }); }
    else for (let i = 0; i < o.n; i++) { const y = i / o.n * TAU + rand(.4), d = o.pattern === 'ring' ? o.rr : i ? rand(.4, .9) : 0; L.push({ x: p.x + Math.sin(y) * d, z: p.z + Math.cos(y) * d, h: o.h * (i && o.pattern !== 'ring' ? rand(.5, .8) : 1), w: .3, delay: 0, yaw: y, lean: d ? .3 : 0 }); }
    spikesFx(L, o.kind, o.life, foe);
  },
  portals(a, o, c) { c.ports = []; for (let i = 0; i < o.n; i++) { const k = i / (o.n - 1) - .5, f = fwd(a.yaw), p = v3(a.pos.x + f.x * .6 + f.z * k * 8, 4.1 + Math.cos(k * 3) * 1.1, a.pos.z + f.z * .6 - f.x * k * 8), m = new THREE.Mesh(FXG.quad, portalMat(o.c1, o.c2)); m.position.copy(p); m.rotation.set(-.35, a.yaw, 0, 'YXZ'); c.ports.push(p); FX.add(m, o.life, q => m.scale.setScalar(Math.max(.001, 1.5 * outBack(clamp(q * 7)) * (1 - smooth(.88, 1, q))))); } },
  spear(a, o, c, i) {
    const L = foesOf(a).filter(x => dist2D(x.pos, a.pos) < o.range), t = L.length ? (i % 2 && aimOf(a, c)) || pick(L) : null, f = fwd(a.yaw), p = t ? t.pos.clone().add(v3(rand(-.5, .5), 0, rand(-.5, .5))) : v3(a.pos.x + f.x * rand(4, 9) + rand(-2, 2), 0, a.pos.z + f.z * rand(4, 9) + rand(-2, 2)); p.y = 0;
    const from = c.ports?.[i % c.ports.length] || a.head(), marker = CardInk.styles[c.skill] && CardInk.marker(), m = marker || FX.mesh(FXG.dart, 'orb', { uC1: o.c1, uC2: o.c2 }); m.scale.set(.1, .1, 2.4); m.position.copy(from); m.lookAt(p); if (marker) CardInk.tracked(c.skill,m,.17,.13); sfx(o.sfx, p, .7);
    FX.add(m, .17, k => m.position.lerpVectors(from, p, k * k), { end: () => { burst(v3(p.x, .2, p.z), { n: 10, c: [o.c1, o.c2], speed: 6, up: 4, size: .09, life: .5 }); if (marker) {
      CardInk.release(marker);
      CardInk.ring(c.skill,p,1.7,.3); CardInk.cross(c.skill,p,.86,.18,4);
    } else { ringFx(p, 1.7, o.c2, .3); starFx(v3(p.x, .5, p.z), 1.8, o.c1); } strike(a, { shape: 'circle', r: o.r, m: o.m, kb: 1, poise: 9, stop: .015, shake: .18, fx: 'cut' }, c, p, 0); } });
  },
  orbs(a, o) { for (const [s, k] of [[1, o.c1], [-1, o.c2]]) { const m = FX.mesh(FXG.ball, 'orb', { uC1: '#ffffff', uC2: k }); FX.add(m, o.dur, q => { const f = fwd(a.yaw), w = s * (1 - q * q) * 1.5; m.position.set(a.pos.x + f.x * .9 + f.z * w, a.pos.y + 1.3 + Math.sin(q * 9 + s) * .12, a.pos.z + f.z * .9 - f.x * w); m.scale.setScalar(.16 + q * .2); if (Math.random() < .5) burst(m.position, { n: 1, c: [k], speed: 2, size: .08, life: .4, up: .5, grav: 0 }); }); } flashLight(a.pos, o.c1, 20, .9); },
  nullBeam(a, o) { const f = fwd(a.yaw), p = v3(a.pos.x + f.x * .9, a.pos.y + 1.25, a.pos.z + f.z * .9); for (const [r, c1, c2, ink] of [[1, o.c1, o.c2, .7], [.45, '#ffffff', o.c1, 0]]) { const m = FX.mesh(FXG.tube, 'beam', { uC1: c1, uC2: c2, uInk: ink }); m.position.copy(p); m.rotation.y = a.yaw; m.rotation.order = 'YXZ'; FX.add(m, o.life, k => { setT(m, k); const s = o.r * r * (.5 + .5 * smooth(0, .12, k)) * (1 + Math.sin(k * 60) * .04); m.scale.set(s, s, o.len * smooth(0, .1, k)); }); } for (let i = 1; i < 7; i++) later(i * .05, () => ringFx(v3(p.x + f.x * i * 2.7, 0, p.z + f.z * i * 2.7), 2.6, o.c1, .5)); flashLight(p, o.c1, 80, 1); },
  fists(a, o, c, i) { const f = fwd(a.yaw), s = rand(-.5, .5), h = rand(.8, 1.6), m = FX.mesh(FXG.ball, 'orb', { uC1: '#ffffff', uC2: o.c }); FX.add(m, .12, k => { const d = .6 + k * 2; m.position.set(a.pos.x + f.x * d + f.z * s, a.pos.y + h, a.pos.z + f.z * d - f.x * s); m.scale.set(.15, .15, .34); m.rotation.y = a.yaw; m.material.uniforms.uA.value = 1 - k * .6; }, { end: () => starFx(m.position, .8, o.c, .1) }); },
  groundVolt(a, o) { const f = fwd(a.yaw), p = v3(a.pos.x - f.x * .4 + rand(-.3, .3), .08, a.pos.z - f.z * .4 + rand(-.3, .3)); boltFx(p, v3(p.x - f.x * 1.6 + rand(-.9, .9), rand(.05, .7), p.z - f.z * 1.6 + rand(-.9, .9)), { c1: o.c1, c2: o.c2, life: .28, w: .07 }); burst(p, { n: 4, c: [o.c1, o.c2], speed: 4, size: .07, life: .4 }); },
  boltStar(a, o) { const f = fwd(a.yaw); boltStarFx(v3(a.pos.x + f.x * 1.3, a.pos.y + 1.15, a.pos.z + f.z * 1.3), o); },
  tele(a, o, c) {
    const t = aimOf(a, c), foe = a.side === 'e'; let x = a.pos.x, z = a.pos.z, yaw = a.yaw; if (t && (o.at === 'self' || o.at === 'front') && o.shape === 'line') yaw = a.yaw = faceTo(a, t.pos);
    if (o.at === 'target' && t) { x = t.pos.x; z = t.pos.z; } else if (o.at === 'front') { const f = fwd(yaw); x += f.x * o.off; z += f.z * o.off; } if (o.scatter) { x += rand(-o.scatter, o.scatter); z += rand(-o.scatter, o.scatter); }
    const mark = c.mark = { x, z, yaw }, e = teleFx(mark, o, foe, foe ? TELE_C.foe : TELE_C.friend); c.locked = o.shape === 'line'; if (!o.boom) { c.fx.push(e); return; }
    later(o.dur, () => { if (a.dead) return; const p = v3(x, 0, z), kind = a.boss && a.phase > 1 ? 'blood' : 'obsidian'; spikesFx(Array.from({ length: o.boom.spikes }, (_, i) => ({ x: x + (i ? rand(-.9, .9) : 0), z: z + (i ? rand(-.9, .9) : 0), h: o.boom.h * (i ? rand(.5, .8) : 1), w: .32, yaw: rand(TAU), lean: i ? .3 : 0 })), kind, .75, foe); sfx('rift', p); G.shake = Math.max(G.shake, .3); strike(a, { shape: 'circle', r: o.r, m: o.boom.m, kb: 5 }, { hits: new Set(), mul: 1 }, p, 0); }, foe);
  },
  darkTrail(a) { burst(a.chest(), { n: 5, c: a.def.blood, speed: 2, size: .3, life: .5, up: .5, grav: 0, kind: 'smoke' }); if (Math.random() < .4) ghostFx(a.ch, a.def.blood[0], .3, { ink: .6 }); },
  cage(a, o, c) {
    const m = c.mark || a.pos, foe = a.side === 'e', got = foesOf(a).filter(x => dist2D(x.pos, m) < o.r); wardFx(m, o.r + .2, a.def.blood[0], o.dur, foe); sfx('chains', m);
    for (let i = 0; i < 10; i++) { const y = i / 10 * TAU, p = v3(m.x + Math.cos(y) * o.r, .05, m.z + Math.sin(y) * o.r); for (let k = 0; k < 2; k++) boltFx(p, v3(p.x + rand(-.5, .5), 3.2, p.z + rand(-.5, .5)), { w: .045, c1: '#b8323f', c2: '#4a0810', life: got.length ? o.dur * .9 : .5, jag: .05, n: 5 }); }
    for (const x of got) { x.bound = { x: m.x, z: m.z, r: o.r, by: a }; if (x.side === 'p') toast('Caged. Break the Warden or wait it out.'); const b = x.bound; later(o.dur, () => { if (x.bound === b) x.bound = null; }, foe); }
  },
  eye(a, o, c) { const m = FX.mesh(FXG.ball, 'orb', { uC1: '#ff5a6c', uC2: '#6a0014', uHole: 1 }); c.fx.push(FX.add(m, o.dur, k => { a.head(m.position); m.position.y += .75; m.scale.set(.42 * smooth(0, .3, k), .06 + .3 * smooth(.3, .9, k), .42 * smooth(0, .3, k)); }, { foe: true })); sfx('gaze', a.pos); if (dist2D(a.pos, G.player.pos) < 14) popText(a.head(), 'Look away', 'txt'); },
  gaze(a, o) { ringFx(a.pos, o.r, a.def.blood[0], .5, true); impactFlash('#ff2038', .18); for (const x of foesOf(a)) if (dist2D(a.pos, x.pos) < o.r && Math.abs(angDiff(x.yaw, faceTo(x, a.pos))) < 1.1 && x.inv <= 0) { x.slow = o.slow; if (x.side === 'p') popText(x.head(), 'Slowed', 'hurt'); } },
  stance(a, o) { a.stance = { t: o.dur, counter: o.counter }; wardFx(a.pos, 1.7, a.def.blood[1], o.dur, true); popText(a.head(), 'Counter stance', 'txt'); sfx('glint', a.pos); },
  mirror(a, o, c) {
    const t = aimOf(a, c) || G.player, b = rand(TAU); sfx('vanish', a.pos); for (let i = 0; i < o.n; i++) { const y = b + i / o.n * TAU, x = t.pos.x + Math.sin(y) * o.r, z = t.pos.z + Math.cos(y) * o.r, yaw = y + Math.PI, mark = { x, z, yaw }; ghostFx(a.ch, a.def.blood[0], o.wind + .15, { offset: v3(x - a.pos.x, 0, z - a.pos.z) }); burst(v3(x, 1, z), { n: 8, c: a.def.blood, speed: 3, size: .12, life: .5 });
      teleFx(mark, { shape: 'line', len: o.r + 2.5, w: 1.3, dur: o.wind + i * .1 }, true, TELE_C.foe); later(o.wind + i * .1, () => { if (a.dead) return; const f = fwd(yaw); slashFx(v3(x + f.x * o.r * .8, 1.1, z + f.z * o.r * .8), yaw, { r: 2.6, w: .3, arc: 180, roll: rand(-50, 50), c1: '#ffffff', c2: a.def.blood[0], life: .24, foe: true }); sfx('swing', t.pos); strike(a, { shape: 'line', len: o.r + 2.5, w: 1.3, m: o.m, kb: 3 }, { hits: new Set(), mul: 1 }, v3(x, 0, z), yaw); }, true); }
  },
  blink(a, o, c) { const t = aimOf(a, c); if (!t) return; sfx('vanish', a.pos); ghostFx(a.ch, a.def.blood[0], .4, { ink: .5 }); burst(a.chest(), { n: 22, c: a.def.blood, speed: 5, size: .22, life: .6, kind: 'smoke' }); const y = t.yaw + Math.PI + rand(-.5, .5); for (const d of [o.d, o.d * .6, -o.d]) { const x = t.pos.x + Math.sin(y) * d, z = t.pos.z + Math.cos(y) * d; if (walkable(null, x, z, .6)) { a.pos.set(x, 0, z); break; } } a.yaw = faceTo(a, t.pos); burst(a.chest(), { n: 22, c: a.def.blood, speed: 5, size: .22, life: .6, kind: 'smoke' }); },
  darkSun(a, o, c) {
    const t = aimOf(a, c) || G.player, m = FX.mesh(FXG.ball, 'orb', { uC1: a.def.blood[0], uC2: a.def.blood[1], uHole: 1 }), mark = { x: t.pos.x, z: t.pos.z, yaw: 0 }, top = v3(); let locked = false; popText(a.head(), c.def.name, 'txt');
    const tele = teleFx(mark, { shape: 'circle', r: o.r, dur: o.charge + .2 }, true, TELE_C.foe); c.sun = true;
    FX.add(m, o.charge + .2, (k, e, dt) => {
      if (a.dead) { e.dead = tele.dead = true; return; } const g = clamp(e.t / o.charge); if (g < .72) { mark.x = damp(mark.x, t.pos.x, 2.2, dt); mark.z = damp(mark.z, t.pos.z, 2.2, dt); tele.obj.position.set(mark.x, .04, mark.z); } else if (!locked) { locked = true; sfx('glint', mark); }
      top.copy(a.pos).setY(a.pos.y + 4.2); const f = clamp((e.t - o.charge) / .2); m.position.lerpVectors(top, v3(mark.x, .5, mark.z), f * f); m.scale.setScalar(.2 + 2.2 * smooth(0, 1, g)); if (Math.random() < .6) { const y = rand(TAU); burst(v3(top.x + Math.cos(y) * 3, top.y + rand(-1, 1), top.z + Math.sin(y) * 3), { n: 1, c: a.def.blood, speed: 1, size: .2, life: .5, up: 0, grav: 0, dir: v3(-Math.cos(y), 0, -Math.sin(y)), spread: .1 }); }
    }, { foe: true, end: () => {
      if (a.dead || G.mode !== 'play') return; const p = v3(mark.x, 0, mark.z); sfx('slam', p); impactFrame(1); G.shake = 1.4; flashLight(p, a.def.blood[0], 90, .6); ringFx(p, o.r * 1.2, a.def.blood[0], .6, true); burst(v3(p.x, .5, p.z), { n: 90, c: [a.def.blood[0], '#ff8a90'], speed: 16, size: .2, life: 1.2, up: 9, grav: -14, ink: 1 }); spikesFx(Array.from({ length: 26 }, (_, i) => { const y = i / 26 * TAU, d = rand(2, o.r * .9); return { x: p.x + Math.sin(y) * d, z: p.z + Math.cos(y) * d, h: rand(1.2, 3.4), w: rand(.25, .5), yaw: y, lean: .5, delay: d * .02 }; }), 'blood', 1.2, true); strike(a, { shape: 'circle', r: o.r, m: o.m, kb: 13, shake: 1 }, { hits: new Set(), mul: 1 }, p, 0);
      for (let i = 0; i < o.hazards; i++) { const y = i / o.hazards * TAU + rand(.6), d = rand(3, o.r + 2), h = v3(p.x + Math.sin(y) * d, 0, p.z + Math.cos(y) * d); poolFx(h, o.hr, a.def.blood[0], o.hdur, true); G.hazards.push({ x: h.x, z: h.z, r: o.hr, t: o.hdur, tick: .6, src: a, m: .28 }); }
    } });
  },
  wardCircle(a, o) { const f = fwd(a.yaw), m = FX.mesh(FXG.flat, 'ground', { uM: 3, uC: o.c }); m.position.set(a.pos.x + f.x * .8, a.pos.y + 1.3, a.pos.z + f.z * .8); m.rotation.set(Math.PI / 2, a.yaw, 0, 'YXZ'); m.scale.setScalar(.85); FX.add(m, .7, k => setT(m, k)); },
};
function pillarFx(p, w, h, c, life) { const m = FX.mesh(FXG.quad, 'pillar', { uC: c }); m.position.set(p.x, 0, p.z); m.scale.set(w, h, 1); return FX.add(m, life, k => { m.material.uniforms.uA.value = 1 - k; }); }
function impactFrame(v = 1) { if (G.reduceFlash) { G.shake = Math.max(G.shake, .5); return; } G.impactT = COMBAT.impactFrame * v; G.impactInv = Math.random() < .5 ? 1 : 0; }
function impactFlash(c, o) { if (G.reduceFlash) return; const f = $('#flash'); f.style.background = c; f.getAnimations().forEach(x => x.cancel()); f.animate([{ opacity: o }, { opacity: 0 }], { duration: 260, easing: 'ease-out' }); }

function strike(a, o, c, p, yaw) {
  let n = 0; for (const x of foesOf(a)) {
    if (o.once && c.hits.has(x)) continue; if (x.pos.y > 2.6 && o.fx !== 'null' && a.side !== 'p') continue; if (!inShape(o, p, yaw, x, x.boss ? .7 : .4)) continue; c.hits.add(x);
    if (hurt(x, a, { ...o, act: c, from: o.shape === 'circle' ? p : a.pos, close: dist2D(a.pos, x.pos) < 5 })) {
      if (!n && o.punchStep !== undefined) CombatFX.punch(x.chest(),yaw,o.punchStep);
      n++;
    }
  }
  if (o.sfx) sfx(o.sfx, p); if (o.shake && (n || o.shape !== 'cone')) G.shake = Math.max(G.shake, o.shake * clamp(1.3 - dist2D(p, G.player.pos) / 22)); return n;
}

/* =====================================================================================
   12. DAMAGE, STAGGER, RESONANCE CHAIN
   ===================================================================================== */
const chainTime = () => PERK.chainWindow || COMBAT.chainWindow, spCost = s => Math.ceil(s.sp * (PERK.spCost || 1));
const TAGS = ['Opener', 'Breaker', 'Finisher'];
function chainStep(tag) {
  const C = G.chain; if (tag === 'Opener') { C.stage = 1; C.t = chainTime(); return false; } if (tag === 'Breaker' && C.stage === 1) { C.stage = 2; C.t = chainTime(); return false; }
  if (tag === 'Finisher' && C.stage === 2) { C.stage = 0; C.t = 0; return true; } return false;
}
function hurt(t, src, h) {
  if (t.dead || t.intro || G.mode !== 'play') return false; const c = h.act || {}, skill = c.skill && SKILL_DATA[c.skill], P = G.player;
  if (t.inv > 0) { if (t.side === 'p' && t.dashAge < COMBAT.perfectWindow) perfectDodge(t); return false; }
  if (t.stance && h.close && src.side !== 'e') { const k = t.stance.counter; t.stance = null; sfx('parry', t.pos); starFx(t.chest(), 3, '#ffffff', .25); popText(t.head(), 'Countered', 'hurt'); src.st = src.side === 'p' ? .25 : 0; t.target = src; t.yaw = faceTo(t, src.pos); startAct(t, { name: 'Counter', clip: 'counter', dur: 1, impact: .44, timeline: [{ t: .05, op: 'tele', shape: 'circle', at: 'front', off: 1.2, r: k.r * .72, dur: .37 }, { t: .3, op: 'lunge', d: 1.6, dur: .1 }, { t: .42, op: 'slash', r: k.r, w: .6, arc: 200, roll: 80, dir: -1, c1: '#ffffff', c2: '#d9a632', life: .3 }, { t: .42, op: 'strike', shape: 'cone', r: k.r, a: k.a, m: k.m, kb: 9, shake: .7, sfx: 'swingHeavy' }] }, { target: src }); return false; }
  let mul = c.mul || 1, crit = false; const rank = skill ? RARITY[skill.rarity].rank : 9, hero = src.side === 'p';
  if (hero) {
    if (skill && !c.chained && TAGS.includes(skill.tag)) { c.chained = true; if (chainStep(skill.tag)) { c.mul = mul = COMBAT.chainBonus; chainPop(t,c.skill); } }
    if (skill && rank <= 1 && PERK.lowRarityDmg) mul *= PERK.lowRarityDmg; if (skill) mul *= 1 + ((S.cards[c.skill]?.lv || 1) - 1) * .08; mul *= modeMul(src, 'atk');
    if (skill && PERK.openingCrit && !G.openingCrit) c.forceCrit = G.openingCrit = true; if (G.player.nextCrit) { G.player.nextCrit = false; c.forceCrit = true; } crit = c.forceCrit || Math.random() < COMBAT.critBase; if (crit) mul *= COMBAT.critMul; if (c.melee) { gainSP(3.2 * (PERK.meleeSP || 1)); if (modeHas(src, 'impactEveryHit')) h.impact = 1; }
  }
  if (t.st > 0 && t.side === 'e') mul *= 1.2; const base = src.side === 'a' ? P.atk * src.def.atk : src.atk; let dmg = Math.max(1, Math.round(base * h.m * mul * rand(.94, 1.06)));
  const dir = v3(t.pos.x - (h.from?.x ?? src.pos.x), .25, t.pos.z - (h.from?.z ?? src.pos.z)); if (Math.hypot(dir.x, dir.z) < .05) dir.copy(fwd(src.yaw)); dir.normalize(); const p = t.chest().addScaledVector(dir, -.3);
  if (t.side !== 'e') {
    if (t.side === 'a') { t.ch.flash = .6; if (h.kb > 5) { t.kb.addScaledVector(dir, h.kb * .5); } hitFx(p, 'claw', dir, false); return true; }
    if (t.shield > 0) { const s = Math.min(t.shield, dmg); t.shield -= s; dmg -= s; sfx('shield', t.pos, .5); burst(p, { n: 12, c: ['#ff9aa6', '#ffffff'], speed: 6, size: .1 }); if (t.shield <= 0) popText(t.head(), 'Ward broken', 'txt'); if (dmg <= 0) return true; }
    if (!G.training) t.hp -= dmg; t.inv = .32; t.ch.flash = .8; popText(t.head(), dmg, 'hurt'); hitFx(p, 'claw', dir, false); sfx('hurt'); G.shake = Math.max(G.shake, h.shake || .35); G.hurtT = 1; G.combatT = 5; G.hitstop = Math.max(G.hitstop, .04);
    if (h.drain && src.side === 'e') { S_sp(-h.drain); src.hp = Math.min(src.max, src.hp + src.max * .04); popText(src.head(), 'Drained', 'txt'); }
    const heavy = (h.kb || 0) >= 5; t.kb.addScaledVector(dir, (h.kb || 0) * .9).setY(0); if (heavy && !(t.act?.def.mode) && t.pos.y < .6) { endAct(t, true); t.st = .34; t.ch.play('stagger', 1.5); t.inv = .6; } if (PERK.adrenaline && t.hp > 0 && t.hp < t.max * PERK.adrenaline.at && !(t.cds.adr > 0)) adrenaline(t);
    if (t.hp <= 0 && PERK.lastStand && !(t.cds.last > 0)) { t.cds.last = PERK.lastStand.cd; t.hp = Math.ceil(t.max * PERK.lastStand.hp); t.inv = 1.2; sfx('overclock'); popText(t.head(), 'Not tonight', 'crit'); ringFx(t.pos, 6, '#e0b050', .5); impactFrame(1); }
    if (t.hp <= 0) { t.hp = 0; playerDown(); } return true;
  }
  if (!t.awake) wake(t); if (!G.training) t.hp -= dmg; t.ch.flash = crit ? 1 : .75; if (src === G.player || dist2D(t.pos, G.player.pos) < 18) G.combatT = 5; if (src.side !== 'a') G.hitstop = Math.max(G.hitstop, (h.stop || 0) * (crit ? 1.5 : 1)); if (h.slow) t.slow = Math.max(t.slow, h.slow); if (h.impact) impactFrame(h.impact);
  popText(p.clone().add(v3(rand(-.3, .3), .5, rand(-.3, .3))), dmg, crit ? 'crit' : ''); hitFx(p, h.fx, dir, crit, t.def.blood, c.skill); sfx(crit ? 'crit' : (HIT_FX[h.fx] || HIT_FX.cut).sfx, t.pos, src.side === 'a' ? .5 : 1); if (hero) t.agg = 3;
  const armor = t.act?.def.armor; t.kb.addScaledVector(dir, (h.kb || 0) * (t.boss ? .18 : t.def.tier > 1 ? .55 : .9)).setY(0); t.regenT = 2.5;
  if (t.hp > 0 && t.st <= 0) { t.poise -= (h.poise ?? h.m * 14) * (hero ? PERK.poiseMul || 1 : 1); if (t.poise <= 0 && !armor) { stagger(t, src, c.skill); } else if (!t.boss && t.def.tier === 1 && !t.act) { t.ch.play('stagger', 2.4); later(.2, () => { if (!t.act && t.st <= 0 && !t.dead) t.ch.stop(); }); } }
  if (t.boss) bossCheck(t); if (t.hp <= 0) kill(t, src); return true;
}
function stagger(t, src, skill) {
  endAct(t, true); t.st = t.boss ? 2.1 : 1.35; t.poise = 0; t.ch.play('stagger', .8); if (t.bound) t.bound = null; popText(t.head(), src.side === 'a' ? `${src.def.name} broke guard` : 'Guard broken', 'txt'); if (CardInk.styles[skill]) CardInk.ring(skill,t.pos,2.4,.4); else ringFx(t.pos, 2.4, '#e8b64a', .4); burst(t.chest(), { n: 16, c: ['#e8b64a', '#ffffff'], speed: 8, size: .09 });
  if (src.side === 'a' && G.chain.stage === 1) chainStep('Breaker'); // an ally's break links the chain
}
function chainPop(t,skill) { G.stats.chains++; const e = $('#chainpop'); e.classList.remove('go'); void e.offsetWidth; e.classList.add('go'); sfx('chainPop'); impactFrame(1); G.hitstop = Math.max(G.hitstop, .12); G.linesT = .4; if (CardInk.styles[skill]) CardInk.ring(skill,t.pos,5,.5); else ringFx(t.pos, 5, '#ffffff', .5); }
function perfectDodge(p) {
  if (p.perfected) return; p.perfected = true; sfx('perfect'); popText(p.head(), 'Perfect dodge', 'txt'); ghostFx(p.ch, '#ffffff', .5); G.slowT = Math.max(G.slowT, PERK.phantomStep || .4); if (PERK.phantomStep) p.sta = COMBAT.dashCharges; if (PERK.perfectSP) S_sp(PERK.perfectSP); if (PERK.dodgeCrit) p.nextCrit = true; G.linesT = .25;
}
function adrenaline(p) { const d = PERK.adrenaline; p.cds.adr = d.cd; p.freeT = d.dur; sfx('overclock'); popText(p.head(), 'Adrenaline', 'crit'); ringFx(p.pos, 6, '#ff4b5c', .5); impactFrame(1); strike(p, { shape: 'circle', r: 5.5, m: 1.2, kb: 12, poise: 60, shake: .8, fx: 'fire' }, { hits: new Set(), mul: 1 }, p.pos, 0); }
const maxSP = () => 100 + S.stat.spi * 8;
const S_sp = frac => { const p = G.player; p.sp = clamp(p.sp + maxSP() * frac, 0, maxSP()); }, gainSP = n => { const p = G.player; p.sp = clamp(p.sp + n, 0, maxSP()); };
function setMode(a, id) { const d = MODE_DATA[id]; a.modes[id] = d.dur; if (a.side !== 'p') return; toast(d.name); if (d.sky) G.skyWant = d.sky; buildBlades(a); refreshTrail(); }
function refreshTrail() { const p = G.player, m = Object.keys(p.modes).at(-1); p.trailC = m ? MODE_DATA[m].trail : WEAPON_DATA[curWeapon()].trail; }
// The persistent nine-blade halo uses the same instance batch as the burst.
function buildBlades(a) {
  if (a.blades || !modeHas(a, 'attach')) return;
  a.blades = Array.from({length:9}, () => SkillInk.emit('shard','nine',a.pos,0,Infinity,.055,.13,.85,'#fff3b0','#17c98a'));
}
function tickModes(a, dt) {
  for (const id in a.modes) { const d = MODE_DATA[id]; if ((a.modes[id] -= dt) <= 0) { delete a.modes[id]; if (d.sky && G.skyWant === d.sky) G.skyWant = G.boss?.phase > 1 ? G.boss.def.phase.sky : null; refreshTrail(); toast(`${d.name} fades`); continue; }
    d._t = (d._t || 0) - dt; if (d._t <= 0) { d._t = d.emit.every; const y = rand(TAU), r = rand(.25, .55); burst(v3(a.pos.x + Math.cos(y) * r, a.pos.y + rand(.1, 1.5), a.pos.z + Math.sin(y) * r), { n: 2, c: d.emit.c, speed: .8, size: d.emit.size, life: .7, up: 2.2, grav: 1, kind: d.emit.ink ? 'ink' : undefined }); if (d.steam && Math.random() < .3) burst(a.head(), { n: 1, c: ['#ffe6e0'], speed: 1, size: .5, life: .8, up: 1.6, grav: .5, kind: 'smoke' }); } }
  const b = a.blades; if (b) { if (!modeHas(a, 'attach')) { for (const blade of b) blade.active=false; a.blades = null; } else b.forEach((slot, i) => { const m=slot.node, k = i / 8 - .5, y = a.yaw + Math.PI + k * 2.5, r = 1.05 + Math.sin(G.t * 2 + i) * .06; m.position.set(a.pos.x + Math.sin(y) * r, a.pos.y + 1.5 + Math.cos(k * 3) * .5 + Math.sin(G.t * 2.4 + i) * .07, a.pos.z + Math.cos(y) * r); m.rotation.set(-1.15 + Math.abs(k) * .7, y, 0, 'YXZ'); }); }
}

/* ---- projectiles ---- */
function fireProj(a, o, c, p, yaw) {
  const foe = a.side === 'e', cres = o.kind === 'crescent', t = aimOf(a, c); if (o.sfx) sfx(o.sfx, p);
  const tracked = !!(CardInk.styles[c.skill] || o.inkPool);
  const marker = tracked && CardInk.marker();
  const m = marker || (cres ? FX.mesh(FXG.strip, 'slash', { uR: o.r, uW: .95, uArc: 2.7, uHold: 1, uC1: o.c1, uC2: o.c2, uInk: foe ? .7 : .1 }) : FX.mesh(FXG.dart, 'orb', { uC1: o.c1, uC2: o.c2 })); if (cres) m.rotation.set(0, yaw, (o.roll || 0) * DEG, 'YXZ'); else { m.scale.set(.09, .09, o.kind === 'needle' ? .8 : .62); m.rotation.y = yaw; } m.position.copy(p);
  if (marker) {
    if (CardInk.styles[c.skill]) CardInk.tracked(c.skill, m, o.life, cres ? o.r : .115);
    else CardInk.trackCustom(o.inkPool, m, o.life, cres ? o.r : .13, cres, o.c1, o.c2);
  } else scene.add(m);
  const v = fwd(yaw); if (t && !cres) v.subVectors(t.chest(), p).normalize(); v.multiplyScalar(o.speed); G.proj.push({ a, o, c, m, v, t: o.life, hit: new Set(), foe, aim: t }); if (o.smoke) burst(p, { n: 2, c: ['#fff2c0'], speed: 1, size: .35, life: .35, up: .4, grav: 0, kind: 'smoke' }); if (!cres && !marker) starFx(p, .8, o.c2, .09);
}
const _pv = v3();
function updateProj(dt0) {
  for (let i = G.proj.length - 1; i >= 0; i--) {
    const q = G.proj[i], dt = dt0 * (q.foe ? G.enemyTime : 1), { o, m } = q; q.t -= dt; let end = q.t <= 0;
    if (o.homing) { const t = q.aim && !q.aim.dead ? q.aim : (q.aim = nearest({ pos: m.position }, foesOf(q.a), 18)); if (t) { t.chest(_pv).sub(m.position).normalize().multiplyScalar(o.speed); q.v.lerp(_pv, 1 - Math.exp(-o.homing * dt)).setLength(o.speed); } m.lookAt(_pv.addVectors(m.position, q.v)); }
    const steps = Math.max(1, Math.ceil(o.speed * dt / .6)); for (let s = 0; s < steps && !end; s++) { m.position.addScaledVector(q.v, dt / steps); if (G.world.boxes.some(b => m.position.y < b.y1 && pushOut(b, { x: m.position.x, z: m.position.z }, .08))) end = true; for (const x of foesOf(q.a)) { if (q.hit.has(x) || dist2D(x.pos, m.position) > o.r + .4 || Math.abs(x.pos.y + 1 - m.position.y) > 1.7) continue; q.hit.add(x); const ok = hurt(x, q.a, { m: o.m, kb: o.kb ?? (o.pierce ? 3 : .8), poise: o.poise, stop: o.stop ?? (o.pierce ? .035 : .01), fx: o.kind === 'needle' ? 'black' : 'cut', act: q.c, from: _pv.copy(m.position).addScaledVector(q.v, -.1).clone() }); if (ok && o.shake) G.shake = Math.max(G.shake, o.shake * clamp(1.3 - dist2D(m.position, G.player.pos) / 22)); if (!o.pierce && ok) { end = true; break; } } }
    if (o.kind === 'crescent') { if (m.material) m.material.uniforms.uC1.value.copy(col(o.c1)).multiplyScalar(clamp(q.t / .15)); if (o.dust !== undefined || q.foe) burst(v3(m.position.x, .15, m.position.z), { n: 1, c: [o.c2, '#ffffff'], speed: 3, up: 2, size: .1, life: .5 }); } else burst(m.position, { n: 1, c: [o.c2], speed: .5, size: .13, life: .22, up: 0, grav: 0, r: .02 });
    if (end) { burst(m.position, { n: 7, c: [o.c1, o.c2], speed: 5, size: .08, life: .35 }); CardInk.release(m); G.proj.splice(i, 1); }
  }
}
function updateHazards(dt0) { const p = G.player; for (let i = G.hazards.length - 1; i >= 0; i--) { const h = G.hazards[i], dt = dt0 * G.enemyTime; h.t -= dt; h.tick -= dt; if (h.t <= 0 || h.src.dead) { G.hazards.splice(i, 1); continue; } if (h.tick <= 0 && p.pos.y < .5 && Math.hypot(p.pos.x - h.x, p.pos.z - h.z) < h.r) { h.tick = .55; hurt(p, h.src, { m: h.m, kb: 0 }); } } }

/* =====================================================================================
   13. PLAYER
   ===================================================================================== */
/* one weapon for the whole story */
const curWeapon = () => S.weapon;
const slotsOf = () => S.slots;
const fits = skill => SKILL_DATA[skill].type === 'Any' || SKILL_DATA[skill].type === WEAPON_DATA[S.weapon].type, usable = () => Object.keys(SKILL_DATA).filter(fits);
function refreshStats(heal) { const p = G.player, w = WEAPON_DATA[curWeapon()]; refreshPerks(); const old = p.max || 1; p.max = COMBAT.playerHP(S.lvl) + S.stat.vit * 30; p.atk = COMBAT.playerATK(S.lvl) * (1 + S.stat.str * .04) * w.atk; p.hp = heal ? p.max : Math.min(p.max, p.hp * (p.max / old)); p.sp = heal ? maxSP() : Math.min(p.sp, maxSP()); p.lvl = S.lvl; }
function equipVisual() { const p = G.player, d = WEAPON_DATA[curWeapon()]; p.ch.setWeapon(d.mesh); p.ch.idle = d.idle; p.ch.runStyle = d.run; refreshTrail(); }
async function makePlayer() { const ch = await loadCharacter('renji', {}); scene.add(ch.root); const p = G.player = new Actor('p', 'renji', { name: 'Renji', look: 'renji', poise: 60 }, ch, S.lvl); Object.assign(p, { sta: COMBAT.dashCharges, combo: 0, comboT: 0, buf: null, freeT: 0, sp: 100, charmCd: 0 }); refreshStats(true); equipVisual(); return p; }
/* a melee step becomes an ordinary timeline */
const meleeCache = new Map();
ACTION_OPS.comboStart = (a,o) => {
  CombatFX.aura(a,o.w,o.i);
  if (o.w === 'katana') flashLight(a.pos,'#9b3cff',1.8,.25,5);
};
ACTION_OPS.coilPunch = a => CombatFX.forks(a.ch.bones.hR.getWorldPosition(v3()),a.yaw,4,1,.1,false,true);
ACTION_OPS.comboSwing = (a,o) => CombatFX.swing(a,o.w,o.i);
function meleeAct(wid, i, arcs) {
  return cached(meleeCache, wid + i + arcs, () => {
    const s = WEAPON_DATA[wid].combo[i], fist = wid === 'wraps', staff = wid === 'staff';
    const T = [{ t: 0, op: 'comboStart', w: wid, i },
      { t: s.hit - .05, op: 'sfx', id: (fist ? 'surge' : staff ? 'gale' : 'coil') + (i + 1) },
      { t: s.hit - .02, op: 'comboSwing', w: wid, i }];
    if (s.lunge) T.push({ t: Math.max(0, s.hit - .1), op: 'lunge', d: s.lunge, dur: .1 });
    if (fist && i === 2) T.push({ t: s.hit - .1, op: 'coilPunch' });
    for (let k = 0; k < arcs; k++) {
      const t = s.hit + k * .07;
      if (s.proj) {
        T.push({ t, op: 'proj', ...s.proj, m: k ? s.m * .6 : s.m, ...(k ? { reps: 1, alt: (s.proj.alt || .45) * (k % 2 ? 1 : -1) } : {}) });
        continue;
      }
      if (k && s.slash) T.push({ t: t - .02, op: 'slash', r: s.slash.r || s.r * .95, w: .4, arc: Math.min(s.a + 40, 220), roll: s.slash.roll + (k % 2 ? 38 : -44), dir: s.slash.dir * (k % 2 ? -1 : 1), c1: '#fff3b0', c2: '#1fe39b', life: .24 });
      if (k && s.punch) T.push({ t, op: 'fists', c: WEAPON_DATA[wid].trail[1] });
      if (k && s.ring) T.push({ t, op: 'ring', r: s.r, c: WEAPON_DATA[wid].trail[1], life: .35 });
      const stop = fist ? (i === 2 ? .07 : .03) : i === 2 ? (staff ? .05 : .06) : .035;
      T.push({ t, op: 'strike', shape: s.a === 360 ? 'circle' : 'cone', r: s.r, a: s.a, m: k ? s.m * .6 : s.m, kb: s.kb || 1.2, stop, shake: s.kb ? (wid === 'katana' ? .18 : .3) : .1, fx: fist ? 'blunt' : 'cut', punchStep: fist && !k ? i : undefined });
    }
    return { clip: s.clip, dur: s.dur, free: s.dur * .8, next: Math.min(s.hit + .12, s.dur * .72), hit: s.hit, mobile: s.mobile || 0, timeline: T, noTrail: true };
  });
}
function aim(p, range = 9, dir) { if (G.lock && !G.lock.dead && dist2D(p.pos, G.lock.pos) < range + 6) return G.lock; let b = null, bs = 1e9; const yaw = dir ?? p.yaw; for (const e of foesOf(p)) { const d = dist2D(p.pos, e.pos); if (d > range) continue; const s = d + Math.abs(angDiff(yaw, faceTo(p, e.pos))) * 2.2; if (s < bs) { bs = s; b = e; } } return b; }
function castSkill(p, i, dir, id = slotsOf()[i]) {
  if (!id) { sfx('deny'); hudDeny(i); return true; } const s = SKILL_DATA[id]; if (p.cds[id] > 0) { hudDeny(i); return false; } if (!G.training && p.freeT <= 0 && p.sp < spCost(s)) { sfx('deny'); hudDeny(i); popText(p.head(), 'Not enough SP', 'txt'); return true; }
  if (!G.training && p.freeT <= 0) p.sp -= spCost(s); p.cds[id] = G.training?.instant ? 0 : s.cd * (PERK.cdMul || 1); if (PERK.cycle && RARITY[s.rarity].rank <= 1) for (const k in SKILL_DATA) if (SKILL_DATA[k].tag === 'Awakening' && p.cds[k] > 0) p.cds[k] = Math.max(0, p.cds[k] - PERK.cycle);
  const t = aim(p, 14, dir); p.target = t; p.yaw = t ? faceTo(p, t.pos) : dir ?? p.yaw; startAct(p, s, { skill: id, target: t, speed: modeMul(p, 'speed') }); p.combo = 0; const e = $('#skillname'); e.replaceChildren(Object.assign(document.createElement('small'), { textContent: s.tag }), s.name); e.classList.remove('go'); void e.offsetWidth; e.classList.add('go'); return true;
}
function doDash(p, dir) {
  if (p.sta < 1) { sfx('deny'); return; } p.sta -= 1; endAct(p, true); p.ch.stop(); const y = dir ?? p.yaw, f = fwd(y), k = COMBAT.dashDist * modeMul(p, 'dash') / COMBAT.dashTime; p.yaw = y; p.lunge = { x: f.x * k, z: f.z * k, t: COMBAT.dashTime }; p.inv = COMBAT.dashTime + .06; p.dashAge = 0; p.perfected = false; p.dashing = COMBAT.dashTime; p.ghostT = 0; p.ch.play('dash'); sfx('dash'); burst(v3(p.pos.x, .15, p.pos.z), { n: 8, c: ['#aeb8d8'], speed: 3, size: .4, life: .4, up: .5, grav: 0, kind: 'smoke' });
  if (curWeapon() === 'katana' && p.comboT > 0) flashLight(p.pos,'#9b3cff',1.8,.22,5);
  if (PERK.dashDecoy) { const d = PERK.dashDecoy, at0 = p.pos.clone(); ghostFx(p.ch, '#ff5a6c', d.delay + .1); later(d.delay, () => { sfx('boom', at0, .6); ringFx(at0, d.r, '#ff4b5c', .4); burst(v3(at0.x, 1, at0.z), { n: 30, c: ['#ff8a70', '#d8203a'], speed: 9, size: .13 }); strike(p, { shape: 'circle', r: d.r, m: d.m, kb: 6, fx: 'fire' }, { hits: new Set(), mul: 1 }, at0, 0); }); }
}
function doJump(p) { endAct(p, true); p.dashing = 0; p.lunge = null; p.vy = COMBAT.jumpSpeed; p.pos.y = .02; p.jumping = true; p.ch.play('jump'); sfx('jump'); burst(v3(p.pos.x, .12, p.pos.z), { n: 6, c: ['#aeb8d8'], speed: 2.4, size: .34, life: .35, up: .4, grav: 0, kind: 'smoke' }); }
function stepPlayer(dt) {
  const p = G.player, I = G.input; p.sp = Math.min(maxSP(), p.sp + COMBAT.spRegen * dt); p.sta = Math.min(COMBAT.dashCharges, p.sta + dt / COMBAT.dashRecharge * (PERK.dashCd || 1)); p.freeT = Math.max(0, p.freeT - dt); p.charmCd = Math.max(0, p.charmCd - dt); p.comboT -= dt; if (p.comboT <= 0 && !p.act) p.combo = 0;
  const fx = (I.KeyW ? 1 : 0) - (I.KeyS ? 1 : 0), fz = (I.KeyA ? 1 : 0) - (I.KeyD ? 1 : 0), has = fx || fz, dir = has ? CAM.yaw + Math.PI + Math.atan2(fz, fx) : undefined;
  if (p.buf && (p.buf.t -= dt) <= 0) p.buf = null; const b = p.buf, c = p.act;
  if (b && p.st <= 0 && !p.dead) {
    let used = false; if (b.k === 'dash') { if (!c || c.melee || c.t >= c.def.free || c.t < .08) { doDash(p, dir); used = true; } }
    else if (b.k === 'jump') { if (p.pos.y <= .01 && !p.float && !(p.dashing > .06) && (!c || c.t >= c.def.free)) { doJump(p); used = true; } }
    else if (b.k === 'skill') { if (!(p.dashing > .1) && (!c || (c.melee ? c.t >= (PERK.cancelMelee ? c.def.hit + .02 : c.def.free) : c.t >= c.def.free))) used = castSkill(p, b.i, dir); }
    else if (b.k === 'atk') { if (!(p.dashing > .08) && (!c || (c.melee ? c.t >= c.def.next : c.t >= c.def.free))) { const w = curWeapon(), n = WEAPON_DATA[w].combo.length, i = p.combo % n; const t = aim(p, WEAPON_DATA[w].ranged ? 16 : 5.5, dir); p.target = t; p.yaw = t ? faceTo(p, t.pos) : dir ?? p.yaw; startAct(p, meleeAct(w, i, modeHas(p, 'meleeArcs')?.meleeArcs || 1), { melee: true, target: t, speed: modeMul(p, 'speed') }); p.combo = i + 1; p.comboT = .9; used = true; } }
    if (used) p.buf = null;
  }
  if (p.dashing > 0) { p.dashing -= dt; if ((p.ghostT -= dt) <= 0) { p.ghostT = .055; ghostFx(p.ch, modeHas(p, 'trail')?.trail[1] || '#7fb4ff', .3); } if (p.dashing <= 0 && !p.act) p.ch.stop(); }
  p.idleT = has ? 0 : (p.idleT || 0) + dt; if (p.idleT > .25) p.runOn = false; p.sprint = !!(has && (I.ShiftLeft || I.ShiftRight || p.runOn) && !p.act && !p.dead && p.st <= 0);
  let move = null; const a = p.act; if (has && !p.dead && !(p.dashing > 0) && p.st <= 0) { const k = a ? (a.def.mobile || 0) : 1; if (k) { const f = fwd(dir), v = (p.sprint ? COMBAT.sprintSpeed : COMBAT.runSpeed) * k * (Object.keys(p.modes).length ? 1.08 : 1); move = { x: f.x * v, z: f.z * v }; if (!a) p.yaw = dampAng(p.yaw, dir, 15, dt); } }
  if (a?.def.mobile && a.target && !a.target.dead) p.yaw = dampAng(p.yaw, faceTo(p, a.target.pos), 14, dt); p.step(dt, move); if (p.jumping && p.pos.y <= 0) { p.jumping = false; if (p.ch.clipName === 'jump') p.ch.stop(); sfx('land'); } tickModes(p, dt);
  if (p.ward) { p.ward.t -= dt; if (p.ward.t <= 0 || p.shield <= 0) { p.shield = 0; p.ward.e.dead = true; p.ward = null; } }
}
function useCharm() { const p = G.player; if (p.dead || p.charmCd > 0) return; if (!S.charms) { sfx('deny'); toast('No healing charms left. Akane usually has spares.'); return; } if (p.hp >= p.max) { toast('You are already at full health.'); return; } S.charms--; p.charmCd = 1.2; heal(p, .4); }
function heal(p, frac) { const n = Math.round(Math.min(p.max * frac, p.max - p.hp)); p.hp += n; sfx('heal'); popText(p.head(), '+' + n, 'heal'); wardFx(p.pos, 1.5, '#8dffb0', .9); burst(p.chest(), { n: 20, c: ['#8dffb0', '#ffffff'], speed: 2, size: .09, life: 1, up: 2.5, grav: 1, r: .4 }); }

/* =====================================================================================
   14. ENEMY + ALLY MINDS
   ===================================================================================== */
const wake = a => { a.awake = true; a.cool = rand(.5, 1.4); };
function chooseTarget(a) { if (a.side === 'a') return (G.lock && !G.lock.dead && Math.random() < .5 ? G.lock : null) || nearest(a, foesOf(a).filter(e => e.awake && dist2D(e.pos, G.player.pos) < 24), 30); const L = foesOf(a), w = L.map(x => (x.side === 'p' ? 2.2 : (x.def.aggro || .4)) / (3 + dist2D(a.pos, x.pos))); let r = rand(w.reduce((s, x) => s + x, 0)); for (let i = 0; i < L.length; i++) if ((r -= w[i]) <= 0) return L[i]; return L[0]; }
function think(a, dt) {
  if (G.training && !G.training.aggressive) { a.kb.set(0, 0, 0); return null; }
  const D = a.def; if (a.st > 0) return null; if ((a.retarget -= dt) <= 0 || !a.target || a.target.dead) { a.retarget = rand(2.2, 4); a.target = chooseTarget(a); } const t = a.target; if (!t || (a.side === 'a' && !a.act && dist2D(a.pos, G.player.pos) > 22)) return a.side === 'a' ? followPlayer(a, dt) : null;
  const d = dist2D(a.pos, t.pos), want = faceTo(a, t.pos), c = a.act; if (c) { if (!c.locked && c.t < (c.def.impact < 9 ? c.def.impact : 1) - .1) a.yaw = dampAng(a.yaw, want, 7, dt); return null; }
  if (a.side === 'e' && !a.awake) { if (d < 9) wake(a); else return roam(a, dt); } if (a.side === 'e' && a.home && d > 26) { a.awake = false; return roam(a, dt); }
  a.yaw = dampAng(a.yaw, want, 9, dt); a.cool -= dt * (a.phase > 1 ? 1.35 : 1); const busy = a.side === 'e' && !a.boss && G.enemies.filter(e => e.act && !e.boss && !e.dead).length >= hardness().crowd;
  if (a.cool <= 0 && !busy) { const L = D.skills.filter(s => !(a.cds[s.id] > 0) && (!s.phase || a.phase >= s.phase)), R = L.filter(s => d >= s.min && d <= s.max), f = a.force && D.skills.find(s => s.id === a.force); let s = f; if (!s && R.length) { let r = rand(R.reduce((n, x) => n + x.w, 0)); s = R.find(x => (r -= x.w) <= 0) || R[0]; } if (s) { a.force = null; a.yaw = want; a.cds[s.id] = s.cd; a.cool = rand(...D.cool) * (a.phase > 1 ? D.phase.cool : 1) + (a.side === 'e' && !a.boss ? .3 : 0); if (a.side === 'e') a.cool *= hardness()[a.boss ? 'boss' : 'foe'].pace; startAct(a, s, { target: t }); return null; } }
  const sp = D.speed, f = fwd(want); let k = 0, s = 0; const keep = a.cool <= 0 && !busy ? Math.min(D.keep, 1.9) : D.keep + (busy ? 1.6 : 0); if (d > keep + .5) k = d > keep + 4 ? 1.25 : 1; else if (d < keep - .6) k = -.55; if (Math.abs(d - keep) < 2.2 && a.cool > 0) { s = a.strafe * .4; if (Math.random() < dt * .4) a.strafe *= -1; }
  const m = { x: (f.x * k + f.z * s) * sp, z: (f.z * k - f.x * s) * sp }; for (const o of a.side === 'e' ? G.enemies : G.allies) if (o !== a && !o.dead) { const x = a.pos.x - o.pos.x, z = a.pos.z - o.pos.z, q = Math.hypot(x, z); if (q < 1.5 && q > .01) { m.x += x / q * (1.5 - q) * 4; m.z += z / q * (1.5 - q) * 4; } } return m;
}
function roam(a, dt) { if (!a.home) return null; a.wT = (a.wT ?? rand(3)) - dt; if (a.wT <= 0) { a.wT = rand(2, 5); a.wY = Math.random() < .5 ? null : Math.hypot(a.pos.x - a.home[0], a.pos.z - a.home[1]) > 5 ? Math.atan2(a.home[0] - a.pos.x, a.home[1] - a.pos.z) : rand(TAU); } if (a.wY == null) return null; a.yaw = dampAng(a.yaw, a.wY, 4, dt); const f = fwd(a.yaw); return { x: f.x * 1.1, z: f.z * 1.1 }; }
function followPlayer(a, dt) { const p = G.player, d = dist2D(a.pos, p.pos), i = G.allies.indexOf(a), y = p.yaw + Math.PI + (i ? 1.15 : -1.15), gx = p.pos.x + Math.sin(y) * 2.4, gz = p.pos.z + Math.cos(y) * 2.4, dx = gx - a.pos.x, dz = gz - a.pos.z, q = Math.hypot(dx, dz); if (d > 24) { a.pos.set(p.pos.x, 0, p.pos.z); return null; } if (q < 1) return null; a.yaw = dampAng(a.yaw, Math.atan2(dx, dz), 10, dt); const v = Math.min(Math.max(8, p.speedNow * 1.1), q * 2.2); return { x: dx / q * v, z: dz / q * v }; }
function stepAlly(a, dt) {
  const g = a.def.guard, p = G.player; if (g && !p.dead && p.hp < p.max * g.below && !(a.cds.guard > 0) && G.enemies.some(e => e.awake && !e.dead)) { a.cds.guard = g.cd; p.shield = p.max * g.shield; sfx('shield'); heal(p, g.heal); bark(a, pick(g.lines)); const m = FX.mesh(FXG.ball, 'orb', { uC1: '#ffd0d6', uC2: '#ff3a55' }); m.scale.setScalar(1.25); if (p.ward) p.ward.e.dead = true; p.ward = { t: g.dur, e: FX.add(m, g.dur + 1, () => { m.position.copy(p.pos).y += 1; m.material.uniforms.uA.value = .75; }) }; a.ch.play('cast'); later(.8, () => { if (!a.act) a.ch.stop(); }); }
  if (G.enemies.some(e => e.awake && !e.dead) && (a.barkT -= dt) <= 0) { a.barkT = rand(9, 16); bark(a, pick(a.def.barks)); } a.step(dt, think(a, dt));
}
function bossCheck(b) { const P = b.def.phase; if (P && b.phase === 1 && b.hp <= b.max * P.at && b.hp > 0) { b.phase = 2; b.ch.setPhase(2); b.hp = Math.max(b.hp, 1); b.poise = b.poiseMax; b.st = 0; b.force = P.force; b.cool = .6; endAct(b, true); b.inv = 1.1; G.skyWant = P.sky; sfx('bossAura'); toast(`${b.def.name}: ${P.name}`); impactFrame(1); G.shake = 1.2; ringFx(b.pos, 9, b.def.blood[0], .8, true); boltStarFx(b.chest(), { n: 14, r: 6, c1: b.def.blood[1], c2: b.def.blood[0], life: .6, ink: 1, wide: 1.5 }); b.ch.play('awaken'); later(.9, () => { if (!b.act && !b.dead) b.ch.stop(); }); } }

/* spawn / death / loot */
async function spawnEnemy(id, x, z, o = {}) {
  const D = ENEMY_DATA[id], run = G.run, ch = await acquire(D.look, { run: 'trail' }); if (run !== G.run) { release(D.look, ch); return null; } const [lo, hi] = G.D.band, a = new Actor('e', id, D, ch, clamp(S.lvl + (D.boss ? 1 : 0), lo, hi + 1)); a.home = o.home; a.place(x, z, o.yaw ?? (G.player ? faceTo({ pos: { x, z } }, G.player.pos) : 0)); if (!o.home) wake(a); G.enemies.push(a); if (!o.quiet) { sfx('spawn', a.pos); burst(v3(x, .6, z), { n: 26, c: [...D.blood, '#000000'], speed: 4, size: .4, life: .8, up: 3, grav: 0, kind: 'smoke' }); ringFx(a.pos, 2, D.blood[0], .5, true); a.inv = .5; ch.dis.value = .95; later(.02, function up() { ch.dis.value = Math.max(0, ch.dis.value - .05); if (ch.dis.value > 0 && !a.dead) later(.02, up); }); } return a;
}
function kill(t, src) {
  t.dead = true; t.hp = 0; endAct(t, true); t.st = 0; t.stance = null; t.ch.play('dead'); sfx('die', t.pos); burst(t.chest(), { n: 34, c: t.def.blood, speed: 6, size: .2, life: 1, up: 3, grav: -6, kind: 'ink' }); if (G.lock === t) G.lock = nearest(G.player, G.enemies.filter(e => !e.dead), 14); if (G.player.bound?.by === t) G.player.bound = null; for (const a of G.allies) if (a.bound?.by === t) a.bound = null;
  gainXP(Math.round(t.def.xp * (1 + (t.lvl - 1) * .12))); const y = Math.round(rand(...t.def.yen)); S.yen += y; G.stats.kills++; if (PERK.killHeal && !G.player.dead) heal(G.player, PERK.killHeal); const L = G.D.loot; if (!t.noDrop && Math.random() < (t.boss && !G.fight?.st ? t.def.redrop : t.def.drop)) dropLoot(t.pos, rollDrop(S.arc > arcOf(G.district) ? L.cleared : L.base, t)); if (t.def.relic && !S.accs.includes(t.def.relic)) dropLoot(t.pos, 'a:' + t.def.relic);
  if (t.boss) { G.timeScale = .22; G.tsT = 1.1; impactFrame(1); G.shake = 1.2; G.skyWant = null; sfx('boom'); G.proj.filter(q => q.foe).forEach(q => { q.t = 0; }); G.hazards.length = 0; }
}
function rollDrop(table, enemy) {
  if (Math.random() < .07) { const L = Object.keys(ACCESSORY_DATA).filter(k => ACCESSORY_DATA[k].price && !S.accs.includes(k)); if (L.length) return 'a:' + pick(L); }
  let r = rand(Object.values(table).reduce((a, b) => a + b, 0)), q = 'Common'; for (const k in table) if ((r -= table[k]) <= 0) { q = k; break; }
  const late = arcOf(G.district) >= 1, boss = !!enemy?.boss;
  // First-clear Sanctum has no high rarity rolls. Reserve a small subset of
  // successful card drops there and on bosses, without changing drop frequency.
  if ((late || boss) && Math.random() < (boss ? .28 : .08)) {
    const high = Object.keys(NEW_CARDS).filter(k => fits(k) && k !== 'absolute_repulse');
    if (high.length) return 's:' + pick(high);
  }
  const eligible = k => !NEW_CARDS[k] || late || (k === 'absolute_repulse' ? enemy?.def.tier === 3 : boss);
  const rk = k => RARITY[SKILL_DATA[k].rarity].rank, U = usable().filter(k => eligible(k) && rk(k) <= RARITY[q].rank), top = Math.max(...U.map(rk)); return 's:' + pick(U.filter(k => rk(k) === top)); // no such card for this weapon: the next rarity down
}
G.drops = []; G.stats = { kills: 0, chains: 0 };
function dropLoot(p, ref) { const it = itemOf(ref), c = RARITY[rarityOf(it)].color, g = new THREE.Group(), m = new THREE.Mesh(FXG.card, new THREE.MeshBasicMaterial({ map: cardTexture(ref), side: THREE.DoubleSide, transparent: true })), h = FX.mesh(FXG.quad, 'glow', { uC: c, uS: [2, 2.4] }), l = FX.mesh(FXG.quad, 'pillar', { uC: c }), a = rand(TAU), x = p.x + Math.cos(a) * 1.2, z = p.z + Math.sin(a) * 1.2; m.position.y = h.position.y = 1; h.material.uniforms.uA.value = .4; l.scale.set(.8, 6, 1); g.add(h, l, m); g.position.set(x, 0, z); if (!walkable(null, x, z)) g.position.set(p.x, 0, p.z); scene.add(g); G.drops.push({ g, m, ref, t: 0 }); sfx('swap', p); }
function updateDrops(dt) { const p = G.player; for (let i = G.drops.length - 1; i >= 0; i--) { const d = G.drops[i]; d.t += dt; d.m.rotation.y += dt * 1.8; d.m.position.y = 1 + Math.sin(d.t * 2) * .08; const r = dist2D(d.g.position, p.pos); if (d.t > .7 && r < 4.5) d.g.position.lerp(_pv.copy(p.pos).setY(0), 1 - Math.exp(-dt * 7)); if (d.t > .8 && r < 1.1) { removeDrop(d); G.drops.splice(i, 1); gainItem(d.ref); } } }
const removeDrop = d => { d.g.removeFromParent(); d.g.children.forEach(m => m.material.dispose()); };
function gainXP(n) { if (S.lvl >= COMBAT.maxLevel) return; const was = S.lvl; S.xp += n; while (S.lvl < COMBAT.maxLevel && S.xp >= COMBAT.xpNext(S.lvl)) { S.xp -= COMBAT.xpNext(S.lvl); S.lvl++; S.statPts++; if (S.lvl % 5 === 0) S.sp++; } if (S.lvl === was) return; refreshStats(true); sfx('level'); toast(`Level ${S.lvl}. ${S.statPts} stat point${S.statPts > 1 ? 's' : ''} to spend (K)`, 'level'); const p = G.player; ringFx(p.pos, 4, '#a87f2c', .7); pillarFx(p.pos, 1.8, 7, '#8a6620', 1.1); }
/* adds an item, and equips it if there is an obvious empty place for it */
function gainItem(ref, quiet) {
  const { k, id, d } = itemOf(ref); let note = d.name;
  if (k === 's') { const own = S.cards[id]; if (own) { own.n++; note = `${d.name}, duplicate`; } else { S.cards[id] = { n: 1, lv: 1 }; note = `${d.name} ${autoSlot(id) ? 'socketed' : 'acquired'}`; } }
  else { if (S.accs.includes(id)) { S.yen += 200; note = `${d.name} sold for ¥200`; } else { S.accs.push(id); if (!S.eq.acc[d.slot]) S.eq.acc[d.slot] = id; note = `${d.name} equipped`; refreshPerks(); } }
  save(); hudDirty(); if (!quiet) reveal(ref, note);
}
/* a story reward. 'c:n' is card n of the chosen weapon's set; one you already hold goes up a level instead */
function award(ref, quiet) {
  if (ref[0] === 'c') ref = 's:' + CARD_SET[S.weapon][+ref.slice(2)]; const id = ref.slice(2), own = ref[0] === 's' && S.cards[id]; if (!own || own.lv >= 5) return gainItem(ref, quiet);
  own.lv++; save(); hudDirty(); if (!quiet) reveal(ref, `${SKILL_DATA[id].name} deepened to level ${own.lv}`);
}
function autoSlot(card) { const s = slotsOf(), i = s.indexOf(null); if (!fits(card) || s.includes(card)) return false; if (i < 0) return false; s[i] = card; return true; }

function clearCombat() { G.attackKick = null; G.run = (G.run || 0) + 1; for (const e of G.enemies) { e.dead = true; e.remove(); release(e.look, e.ch); } for (const a of G.allies) { a.remove(); release(a.look, a.ch); } G.enemies = []; G.allies = []; for (const q of G.proj) { CardInk.release(q.m); } G.proj = []; G.hazards = []; G.timers = []; FX.clear(); if (G.player) { G.player.blades=null; buildBlades(G.player); } G.boss = null; G.lock = null; G.skyWant = null; G.combatT = 0; G.slowT = 0; G.timeScale = 1; G.tsT = 0; G.hitstop = 0; G.dimT = 0; G.chain.stage = 0; if (G.player) { const p = G.player; p.bound = null; p.shield = 0; p.ward = null; p.st = 0; p.lunge = null; p.float = null; p.kb.set(0, 0, 0); p.pos.y = 0; p.vy = 0; p.jumping = p.sprint = false; p.buf = null; p.dashing = 0; endAct(p); p.ch.stop(); } }
async function addAlly(id) { if (G.allies.some(a => a.id === id)) return; const D = ALLY_DATA[id], run = G.run, p = G.player; G.allyWait ||= new Set(); if (G.allyWait.has(id)) return; G.allyWait.add(id); const ch = await acquire(D.look, { idle: id === 'riku' ? 'idleFist' : 'idleStand' }); G.allyWait.delete(id); if (run !== G.run) { release(D.look, ch); syncParty(); return; } const a = new Actor('a', id, D, ch, S.lvl), y = p.yaw + Math.PI + (id === 'riku' ? .8 : -.8); let x = p.pos.x + Math.sin(y) * 2.4, z = p.pos.z + Math.cos(y) * 2.4; if (!walkable(null, x, z)) { x = p.pos.x; z = p.pos.z; } const n = G.npcs.find(n => n.who === id && dist2D(n.pos, p.pos) < 7); if (n) { x = n.pos.x; z = n.pos.z; } a.place(x, z, p.yaw); G.allies.push(a); syncNpcs(); burst(a.chest(), { n: 24, c: [D.handGlow || '#ff3a55', '#ffffff'], speed: 6, size: .12 }); bark(a, pick(D.barks)); return a; }
function dropAlly(id) { const i = G.allies.findIndex(a => a.id === id); if (i < 0) return; const a = G.allies[i]; G.allies.splice(i, 1); a.remove(); release(a.look, a.ch); syncNpcs(); }
function stepCombat(dt) {
  for (let i = G.timers.length - 1; i >= 0; i--) { const x = G.timers[i]; if (!x) continue; if ((x.t -= dt * (x.foe ? G.enemyTime : 1)) <= 0) { G.timers.splice(i, 1); x.fn(); if (G.mode !== 'play') return; } }
  stepPlayer(dt); if (G.mode !== 'play') return; const et = dt * G.enemyTime; for (const a of [...G.allies]) stepAlly(a, dt);
  for (let i = G.enemies.length - 1; i >= 0; i--) { const e = G.enemies[i]; if (e.dead) { e.deadT += dt; e.kb.multiplyScalar(.9); e.act = null; e.pos.y = Math.max(0, e.pos.y - dt * 5); e.anim(dt); e.ch.dis.value = clamp((e.deadT - .45) / .9); if (e.deadT > 1.4) { G.enemies.splice(i, 1); e.remove(); release(e.look, e.ch); if (G.boss === e) G.boss = null; } continue; } const s = e.slow > 0 ? .55 : 1; e.step(et * s, think(e, et * s)); if (G.mode !== 'play') return; if (e.boss) { e.auraT = (e.auraT || 0) - dt; if (e.auraT <= 0) { e.auraT = e.phase > 1 ? .035 : .08; const y = rand(TAU); burst(v3(e.pos.x + Math.cos(y) * .5, e.pos.y + rand(1.6), e.pos.z + Math.sin(y) * .5), { n: 1, c: e.def.aura, speed: .6, size: .2, life: .8, up: 2.4, grav: 1, ink: 1 }); } } }
  updateProj(dt); updateHazards(dt); updateDrops(dt);
  if (G.training) G.player.sp = maxSP();
  if (G.chain.stage) { G.chain.t -= dt; if (G.chain.t <= 0) G.chain.stage = 0; }
  if (G.enemies.some(e => e.awake && !e.dead && dist2D(e.pos, G.player.pos) < 18)) { if (G.combatT <= 0) G.openingCrit = false; G.combatT = Math.max(G.combatT, 2.5); } else G.combatT = Math.max(0, G.combatT - dt); if (G.lock && (G.lock.dead || dist2D(G.lock.pos, G.player.pos) > 24)) G.lock = null;
}
