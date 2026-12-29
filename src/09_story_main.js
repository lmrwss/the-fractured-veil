/* =====================================================================================
   17. CAMERA + INPUT
   ===================================================================================== */
const CAM = { yaw: 0, pitch: .26, dist: 4.9, pos: v3(), look: v3(), fov: 56, cur: 4.9, snap: true };
const wallAt = (x, y, z) => G.world.boxes.some(b => y < b.y1 && y > b.y0 && pushOut(b, { x, z }, .22));
function playCamera(dt) {
  const p = G.player, L = G.lock; if (L) { const y = Math.atan2(p.pos.x - L.pos.x, p.pos.z - L.pos.z), d = dist2D(p.pos, L.pos); if (d > .8) CAM.yaw = dampAng(CAM.yaw, y + .16, 6, dt); CAM.pitch = damp(CAM.pitch, clamp(.36 - d * .012, .16, .36), 3, dt); }
  const want = CAM.dist + (G.boss ? 1.3 : 0) + (L ? .5 : 0), t = _camT.set(p.pos.x, p.pos.y * .7 + 1.38, p.pos.z); if (L) t.lerp(_camV.set(L.pos.x, 1.2, L.pos.z), clamp(1.6 / (dist2D(p.pos, L.pos) + 1), 0, .3)); if (CAM.snap) CAM.look.copy(t); else CAM.look.lerp(t, 1 - Math.exp(-dt * 13));
  const cp = Math.cos(CAM.pitch), dx = Math.sin(CAM.yaw) * cp, dy = Math.sin(CAM.pitch), dz = Math.cos(CAM.yaw) * cp; let free = want; for (let d = .5; d <= want; d += .22) if (wallAt(CAM.look.x + dx * d, CAM.look.y + dy * d, CAM.look.z + dz * d)) { free = Math.max(.7, d - .3); break; }
  CAM.cur = CAM.snap || free < CAM.cur ? free : damp(CAM.cur, free, 5, dt); CAM.snap = false; camera.position.set(CAM.look.x + dx * CAM.cur, Math.max(.22, CAM.look.y + dy * CAM.cur), CAM.look.z + dz * CAM.cur); camera.lookAt(CAM.look);
  const kick = G.attackKick;
  if (kick && kick.t > 0) {
    const strength = Math.sin(kick.t * 48) * kick.t / .13;
    camera.position.x += kick.x * strength; camera.position.z += kick.z * strength;
    kick.t -= dt;
  }
  const s = G.shake * G.shake * .22; if (s > .0005) { camera.position.x += rand(-s, s); camera.position.y += rand(-s, s); camera.rotateZ(rand(-s, s) * .25); } CAM.fov = damp(CAM.fov, 56 + (p.dashing > 0 ? 7 : p.sprint ? 5 : 0) + (Object.keys(p.modes).length ? 3 : 0), 9, dt); setFov(CAM.fov);
}
const _camT = v3(), _camV = v3(), setFov = f => { if (Math.abs(camera.fov - f) > .02) { camera.fov = f; camera.updateProjectionMatrix(); } };
G.input = {}; const cv0 = renderer.domElement; let dragging = false;
function grabMouse() { if (G.mode !== 'play' || document.pointerLockElement) return; try { cv0.requestPointerLock?.()?.catch?.(() => {}); } catch { /* the browser refused; dragging still turns the camera */ } }
const buffer = b => { if (G.mode === 'play' && !G.player.dead) G.player.buf = { t: .34, ...b }; };
addEventListener('mousedown', e => { if (G.mode === 'cut' || G.mode === 'talk') { if (!e.target.closest('#skip')) DLG.next(); return; } if (G.mode !== 'play' || e.target.closest('#debug,#menus,#panels,#minimap')) return; setMenuOpen(false); if (G.training) show(H.debug, false); dragging = true; if (e.button === 0) buffer({ k: 'atk' }); grabMouse(); });
addEventListener('mouseup', () => { dragging = false; }); addEventListener('contextmenu', e => e.preventDefault());
addEventListener('mousemove', e => { if (G.mode !== 'play' || !(document.pointerLockElement || dragging)) return; if (!G.lock) CAM.yaw -= clamp(e.movementX, -160, 160) * .0026; CAM.pitch = clamp(CAM.pitch + clamp(e.movementY, -160, 160) * .0021, -.18, 1.15); });
addEventListener('wheel', e => { if (G.mode === 'play' && !H.debug.contains(e.target)) CAM.dist = clamp(CAM.dist + Math.sign(e.deltaY) * .4, 2.8, 8); }, { passive: true });
document.addEventListener('pointerlockchange', () => { if (document.pointerLockElement && ['choice', 'panel', 'pause', 'talk'].includes(G.mode)) { G.noPause = true; document.exitPointerLock(); return; } // a capture asked for just before a screen opened
  document.documentElement.classList.toggle('locked', !!document.pointerLockElement); if (!document.pointerLockElement && G.mode === 'play' && document.hasFocus() && !G.noPause) openPanel('pause'); G.noPause = false; });
document.addEventListener('visibilitychange', () => { if (document.hidden && G.mode === 'play' && G.player && !G.player.dead) save(); });
addEventListener('blur', () => { G.input = {}; dragging = false; ctrlDown = false; if (G.player) G.player.runOn = false; });
const lockOn = () => { if (G.lock) { G.lock = null; return; } const p = G.player; let b = null, s = 1e9; for (const e of foesOf(p)) { const d = dist2D(p.pos, e.pos); if (d > 20) continue; const q = d + Math.abs(angDiff(CAM.yaw + Math.PI, faceTo(p, e.pos))) * 6; if (q < s) { s = q; b = e; } } if (b) { G.lock = b; sfx('ui'); } };
/* Ctrl sprints: tap it to keep sprinting until you stop, or hold it. Browsers close the tab on Ctrl+W and
   a page cannot stop that, so the tap means Ctrl need not stay down, and the browser asks first if it is */
let ctrlT = 0, ctrlDown = false; const isCtrl = k => k === 'ControlLeft' || k === 'ControlRight';
addEventListener('keydown', e => { if (G.mode !== 'play') return; if (isCtrl(e.code)) { if (!e.repeat) { ctrlDown = true; ctrlT = performance.now(); G.player.runOn = !G.player.runOn; } } else if (e.ctrlKey && /^(Key[SDAFEH]|Digit\d)$/.test(e.code)) e.preventDefault(); }, true);
addEventListener('keyup', e => { if (!isCtrl(e.code)) return; ctrlDown = false; if (performance.now() - ctrlT > 350 && G.player) G.player.runOn = false; });
addEventListener('beforeunload', e => { if (ctrlDown && G.mode === 'play') { save(); e.preventDefault(); } });
addEventListener('keydown', e => {
  const k = e.code; if (G.mode === 'choice' || (e.target.tagName === 'SELECT' && k !== 'F9')) return; if (['Tab', 'Space', 'F9'].includes(k) || (G.mode === 'play' && k.startsWith('Digit'))) e.preventDefault(); if (e.repeat) return; if (k === 'KeyN' && G.mode !== 'title') toast(AudioSys.mute() ? 'Sound off' : 'Sound on');
  if (G.mode === 'cut' || G.mode === 'talk') { if (k === 'Escape' && G.mode === 'cut') CUT.skip(); else if (['Space', 'Enter', 'KeyE'].includes(k)) DLG.next(); return; }
  if (UI.open) { if (k === 'Escape' || k === 'Key' + UI.open) closePanel(); else if (UI.open !== 'pause' && ['KeyI', 'KeyK', 'KeyJ', 'KeyM'].includes(k)) openPanel(k.slice(3)); return; }
  if (G.mode !== 'play') return; G.input[k] = true; const n = +k.slice(5); if (k.startsWith('Digit') && n >= 1 && n <= 4) buffer({ k: 'skill', i: n - 1 }); else if (k.startsWith('Shift')) buffer({ k: 'dash' }); else if (k === 'Space') buffer({ k: 'jump', t: .2 }); else if (k === 'Tab') lockOn(); else if (k === 'KeyH') useCharm(); else if (k === 'KeyE') { if (G.near) G.near.use(); } else if (k === 'KeyI' || k === 'KeyK' || k === 'KeyJ' || k === 'KeyM') openPanel(k.slice(3)); else if (k === 'F9') { setMenuOpen(false); toggleDebug(); } else if (k === 'Escape') { if (menuOpen()) setMenuOpen(false); else openPanel('pause'); }
});
addEventListener('keyup', e => { G.input[e.code] = false; });

/* =====================================================================================
   18. DIALOGUE + OPENING CUTSCENE
   ===================================================================================== */
const DLG = {
  lines: null, i: 0, n: 0, t: 0, onLine: null, done: null, auto: false,
  run(lines, { onLine, auto } = {}) { return new Promise(res => { this.lines = lines; this.i = -1; this.onLine = onLine; this.auto = auto; this.done = res; show(H.dlg, true); this.step(); }); },
  step() { if (++this.i >= this.lines.length) { this.end(); return; } const l = this.lines[this.i], [name] = SPEAKERS[l.who]; this.n = this.t = 0; const D = H.dlg; if (this.who !== l.who || !this.i) { this.who = l.who; D.classList.toggle('me', l.who === 'renji'); D.classList.remove('cutin'); void D.offsetWidth; D.classList.add('cutin'); $('#dlg .bu').innerHTML = PAPER.bust(l.who); $('#dlg .who').textContent = name; } D.classList.toggle('vo', !!l.vo); D.classList.toggle('cine', G.mode === 'cut'); $('#dlg .nx span').textContent = this.auto ? '' : `${this.i + 1} of ${this.lines.length}`; $('#dlg .tx').textContent = ''; this.onLine?.(l, this.i); },
  next() { if (!this.lines) return; const l = this.lines[this.i]; if (this.n < l.text.length) { this.n = l.text.length; $('#dlg .tx').textContent = l.text; } else { sfx('ui'); this.step(); } },
  end() { const d = this.done; this.lines = null; this.done = null; show(H.dlg, false); d?.(); },
  update(dt) { if (!this.lines) return; const l = this.lines[this.i]; this.t += dt; if (this.n < l.text.length) { const a = Math.floor(this.n); this.n = Math.min(l.text.length, this.n + dt * 46); if (Math.floor(this.n) !== a) $('#dlg .tx').textContent = l.text.slice(0, Math.floor(this.n)); } else if (this.auto && this.t > Math.max(l.cam?.[5] || 5, 1.6 + l.text.length * .055)) this.step(); },
};
/* the last frame breaks into flying shards */
function shatter() {
  drawFrame(); const w = innerWidth, h = innerHeight, src = makeCanvas(w, h), c = makeCanvas(w, h), x = c.getContext('2d'); src.getContext('2d').drawImage(renderer.domElement, 0, 0, w, h); c.style.cssText = 'position:fixed;inset:0;z-index:4;pointer-events:none'; document.body.append(c);
  const cx = w * .52, cy = h * .46, R = [0, .09, .2, .38, .62, 1].map(r => r * Math.hypot(w, h) * .62), N = 13, pt = R.map((r, i) => Array.from({ length: N }, (_, k) => { const a = (k + rand(-.3, .3) + i * .5) / N * TAU, q = r * rand(.85, 1.15); return [cx + Math.cos(a) * q, cy + Math.sin(a) * q]; })), T = []; for (let i = 0; i < R.length - 1; i++) for (let k = 0; k < N; k++) { const m = (k + 1) % N; for (const p of [[pt[i][k], pt[i + 1][k], pt[i + 1][m]], [pt[i][k], pt[i + 1][m], pt[i][m]]]) { const mx = (p[0][0] + p[1][0] + p[2][0]) / 3, my = (p[0][1] + p[1][1] + p[2][1]) / 3; T.push({ p, mx, my, vx: (mx - cx) * rand(.7, 1.6), vy: (my - cy) * rand(.7, 1.4) - 90, w: rand(-3, 3), d: i * .035 }); } }
  const t0 = performance.now(); (function draw() { const t = (performance.now() - t0) / 1000; x.clearRect(0, 0, w, h); if (t > 1.5) { c.remove(); return; } for (const s of T) { const q = Math.max(0, t - .16 - s.d), a = 1 - clamp((q - .5) / .6); if (a <= 0) continue; x.save(); x.globalAlpha = a; x.translate(s.mx + s.vx * q, s.my + s.vy * q + 900 * q * q); x.rotate(s.w * q); x.beginPath(); s.p.forEach(([X, Y], i) => x[i ? 'lineTo' : 'moveTo'](X - s.mx, Y - s.my)); x.closePath(); x.lineWidth = 2; x.strokeStyle = '#fff'; x.stroke(); x.clip(); x.drawImage(src, -s.mx, -s.my); x.restore(); } requestAnimationFrame(draw); })();
  if (!G.reduceFlash) impactFlash('#fff', 1);
}
const CUT = {
  on: false, cast: {}, cam: null, t: 0, look: v3(), lookO: id => id.startsWith('drifter') ? 'drifter' : id === 'civ' ? 'civilian' : id,
  async play() {
    const run = this.run = (this.run || 0) + 1; G.mode = 'cut'; this.on = true; clearCombat(); clearRoam(); for (const n of [...G.npcs, ...G.civs]) n.ch.root.visible = false; H.cut.classList.add('on'); show(H.skip, true); const p = G.player, ids = [...new Set(OPENING_CUTSCENE_SCRIPT.flatMap(b => Object.keys(b.actors)))].filter(i => i !== 'renji'); this.cast = { renji: { ch: p.ch } };
    this.cam = OPENING_CUTSCENE_SCRIPT[0].lines[0].cam; this.t = 0; await Promise.all(ids.map(async id => { const ch = await acquire(this.lookO(id)); ch.root.visible = false; if (this.run !== run) { release(this.lookO(id), ch); return; } this.cast[id] = { ch, look: this.lookO(id) }; })); if (this.run !== run) return; p.ch.setWeapon(null);
    for (const b of OPENING_CUTSCENE_SCRIPT) { if (this.run !== run) return; this.beat(b); await DLG.run(b.lines, { auto: true, onLine: l => { this.cam = l.cam; this.t = 0; if (l.do) this[l.do](); } }); if (this.run !== run) return; } this.finish();
  },
  beat(b) { if (b.flash) shatter(); if (b.sfx) sfx(b.sfx); G.bw = b.mono || 0; const ink = b.invert || (b.mono && !G.world.sky); G.skyWant = ink ? 'ink' : null; skyW.ink = ink ? 1 : 0; for (const id in this.cast) { const c = this.cast[id], a = b.actors[id]; c.ch.root.visible = !!a; if (!a) continue; const walk = a[3] === 'walk'; Object.assign(c, { pos: v3(a[0], 0, a[1]), yaw: a[2], speed: a[4] || 0 }); c.ch.stop(); c.ch.idle = walk ? 'idleStand' : a[3] === 'armed' ? WEAPON_DATA[S.weapon].idle : a[3]; c.ch.root.position.copy(c.pos); } if (b.armed) this.cast.renji.ch.setWeapon(WEAPON_DATA[S.weapon].mesh); this.card?.removeFromParent(); this.card = null; if (b.lines.some(l => l.do === 'grabCard')) { const r = this.cast.renji, f = fwd(r.yaw), m = this.card = new THREE.Mesh(FXG.card, new THREE.MeshBasicMaterial({ map: cardTexture('w:' + S.weapon), side: THREE.DoubleSide, toneMapped: false })); m.position.set(r.pos.x + f.x * .55, .05, r.pos.z + f.z * .55); m.rotation.set(-Math.PI / 2, 0, .7); m.scale.setScalar(.55); scene.add(m); } },
  stopRenji() { this.cast.renji.stopT = .8; },
  grabCard() { const r = this.cast.renji, tok = this.run; r.ch.play('grab'); sfx('card'); setTimeout(() => { if (!this.on || this.run !== tok || !this.card) return; const p = this.card.position.clone().setY(.5); this.card.removeFromParent(); this.card = null; r.ch.setWeapon(WEAPON_DATA[S.weapon].mesh); sfx('crescent'); burst(p, { n: 40, c: ['#ffffff', '#5aa0ff'], speed: 7, size: .1, up: 4 }); ringFx(p, 4, '#8fc7ff', .7); boltStarFx(p, { n: 7, r: 2.6, c1: '#ffffff', c2: '#4f9dff', life: .3 }); }, 950); },
  skip() { if (!this.on) return; this.run++; DLG.lines = null; DLG.done = null; show(H.dlg, false); this.finish(); },
  finish() { this.on = false; G.bw = 0; G.skyWant = null; skyW.ink = 0; this.card?.removeFromParent(); this.card = null; H.cut.classList.remove('on'); show(H.skip, false); for (const id in this.cast) if (id !== 'renji') release(this.cast[id].look, this.cast[id].ch); this.cast = {}; FX.clear(); equipVisual(); S.flags.opened = 1; enterDistrict('kurosawa'); },
  update(dt) { this.t += dt; for (const id in this.cast) { const c = this.cast[id]; if (!c.pos || !c.ch.root.visible) continue; if (c.stopT > 0 && (c.stopT -= dt) <= 0) c.speed = 0; if (c.speed) { const f = fwd(c.yaw); c.pos.x += f.x * c.speed * dt; c.pos.z += f.z * c.speed * dt; } c.ch.root.position.copy(c.pos); c.ch.root.rotation.y = c.yaw; c.ch.update(dt, c.speed); } const [a, b, l, roll, fov, s] = this.cam, k = smooth(0, 1, this.t / s); camera.position.set(lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)); camera.lookAt(...l); camera.rotateZ(roll * DEG); setFov(fov); this.look.set(...l); },
};

/* =====================================================================================
   19. DISTRICT LIFE: npcs, spots, roaming Hollowed, passers-by
   ===================================================================================== */
/* needs: here once that flag is set. until: gone from the next visit on. away: [from, to] pairs of flags while this person is elsewhere */
const npcHome = n => !(n.away || []).some(([a, b]) => S.flags[a] && !S.flags[b]);
const syncNpcs = () => { for (const n of G.npcs) n.ch.root.visible = !G.allies.some(a => a.id === n.who) && (!n.needs || !!S.flags[n.needs]) && npcHome(n); };
async function fillNpcs() {
  const run = G.pop = (G.pop || 0) + 1, D = G.D; for (const n of G.npcs) release(n.look, n.ch); for (const c of G.civs) release('civilian', c.ch); G.npcs = []; G.civs = [];
  const L = await Promise.all(D.npcs.filter(n => !(n.until && S.flags[n.until])).map(async n => { const ch = await acquire(n.look, { idle: n.idle }), [x, z, yaw] = placeOf(n.id, [...n.at, n.yaw]); return { id: n.id, who: n.who || n.id, look: n.look, name: SPEAKERS[n.who || n.id]?.[0] || ASSET.NPC_DATA[n.look]?.name || '', silent: n.silent, needs: n.needs, away: n.away, ch, pos: v3(x, 0, z), yaw: yaw ?? n.yaw, base: yaw ?? n.yaw }; })); if (run !== G.pop) { for (const n of L) release(n.look, n.ch); return; } G.npcs = L; syncNpcs();
  // passers-by only appear once a civilian model exists: a street of capsules helps nobody
  if (D.civilians) { const first = await acquire('civilian'); if (first.isPlaceholder || run !== G.pop) release('civilian', first); else for (let i = 0; i < Math.min(5, D.civilians); i++) { const ch = i ? await acquire('civilian') : first; if (run !== G.pop) { release('civilian', ch); break; } let x, z, k = 0; const B = G.world.bounds; do { x = rand(B[0] + 4, B[1] - 4); z = rand(-14, B[3] - 6); } while (!walkable(null, x, z) && ++k < 30); ch.runStyle = 'pump'; G.civs.push({ ch, pos: v3(x, 0, z), yaw: rand(TAU), t: rand(3, 8), sp: rand(.9, 1.3) }); } }
}
/* people far away or behind the camera are posed on every second or fourth frame; nobody can see the difference */
function poseLife(a, dt, speed) {
  const x = a.pos.x - camera.position.x, z = a.pos.z - camera.position.z, d = Math.hypot(x, z), f = camera.getWorldDirection(_camV), seen = x * f.x + z * f.z > d * .4; a.poseT = (a.poseT || 0) + dt; a.poseN = (a.poseN ?? a.ch.root.id) + 1;
  if (a.poseN % (d < 8 ? 1 : !seen ? 4 : d > 18 ? 2 : 1)) return; a.ch.update(a.poseT, speed); a.poseT = 0;
}
function stepLife(dt) {
  const p = G.player; for (const n of G.npcs) { if (!n.ch.root.visible) continue; const d = dist2D(n.pos, p.pos); n.yaw = dampAng(n.yaw, d < 4 ? faceTo(n, p.pos) : n.base, 4, dt); n.ch.root.position.copy(n.pos); n.ch.root.rotation.y = n.yaw; if (d < 40) poseLife(n, dt, 0); }
  for (const c of G.civs) { c.t -= dt; const ox = c.pos.x, oz = c.pos.z, f = fwd(c.yaw); moveActor(c, f.x * c.sp * dt, f.z * c.sp * dt, .4); if (c.t <= 0 || Math.hypot(c.pos.x - ox, c.pos.z - oz) < c.sp * dt * .4) { c.t = rand(5, 12); c.yaw += rand(1.2, 4.6); } c.ch.root.position.copy(c.pos); c.ch.root.rotation.y = dampAng(c.ch.root.rotation.y, c.yaw, 5, dt); poseLife(c, dt, c.sp); }
  const R = G.D.roam; if (R && !G.fight && !CUT.on) { G.roam ||= R.at.slice(0, R.n).map(at => ({ at, e: null, t: 0, busy: false })); for (const r of G.roam) { if (r.busy) continue; if (onQuestSpot(r.at)) { if (r.e && !r.e.dead && !r.e.awake) { vanish([r.e]); r.e = null; } continue; } if (r.e && !r.e.gone && !r.e.dead) continue; if (r.e) { r.e = null; r.t = R.respawn; } r.t -= dt; if (r.t <= 0 && dist2D({ x: r.at[0], z: r.at[1] }, p.pos) > 11 && walkable(null, ...r.at)) { r.busy = true; spawnEnemy(R.enemy, r.at[0], r.at[1], { home: r.at, quiet: true, yaw: rand(TAU) }).then(e => { r.busy = false; r.e = e; }); } } }
}
/* wandering Hollowed stay away from the place a quest fight is about to happen, and from the person you are sent to */
const onQuestSpot = at => { const st = step(); if (st?.type === 'talk') { const n = G.npcs.find(n => n.who === st.npc); return !!n && Math.hypot(at[0] - n.pos.x, at[1] - n.pos.z) < 15; } return st?.type === 'slay' && G.district === arc().district && Math.hypot(at[0] - st.at[0], at[1] - st.at[1]) < 16; };
const clearRoam = () => { G.roam = null; };
const arcOf = d => STORY_ARC_DATA.findIndex(a => a.district === d), ORDER = STORY_ARC_DATA.map(a => a.district);
/* a gate back is always open; a gate onward opens with the story */
const gateOpen = s => arcOf(s.to) < arcOf(G.district) || S.arc >= arcOf(s.to) || !!S.flags[s.needs];
/* the gate to walk through when the next step is in another district */
const gateToward = d => { const up = arcOf(d) > arcOf(G.district), g = G.D.spots.filter(s => s.act === 'gate' && (arcOf(s.to) > arcOf(G.district)) === up); return g[0]; };
function nearestUse() {
  const p = G.player.pos; let b = null, bd = 9; const st = step(); for (const n of G.npcs) { const q = st?.type === 'talk' && st.npc === n.who, d = dist2D(n.pos, p); if (q && n.ch.root.visible && d < 2.8) return { quest: true, label: `Talk to ${n.name}`, use: () => talk(n) }; if (!n.silent && n.ch.root.visible && d < 2.6 && d < bd) { bd = d; b = { label: `Talk to ${n.name}`, use: () => talk(n) }; } }
  for (const s of G.D.spots) { const [x, z] = placeOf(s.id, s.at), d = Math.hypot(x - p.x, z - p.z); if (d < s.r && d + .8 < bd) { bd = d + .8; b = { label: s.act === 'gate' && !gateOpen(s) ? 'Closed gate' : s.cost ? `${s.label}, ¥${s.cost}` : s.label, use: () => SPOT[s.act](s) }; } } return b;
}
const SPOT = {
  ramen(s) { const p = G.player; if (p.hp >= p.max && p.sp >= maxSP()) { toast('You are full already.'); return; } if (S.yen < (s.cost || 0)) { sfx('deny'); toast('Not enough yen.'); return; } S.yen -= s.cost || 0; p.sp = maxSP(); heal(p, 1); save(); },
  hunt: () => startHunt(), gate(s) { if (!gateOpen(s)) { sfx('deny'); toast(s.shut); return; } travel(s.to); },
};
/* plays [who, text] lines with the camera on n (anything with a pos) */
async function converse(lines, n) {
  const p = G.player; G.mode = 'talk'; G.talkTo = n; G.input = {}; G.noPause = true; document.exitPointerLock?.(); endAct(p, true); p.dashing = 0; p.yaw = faceTo(p, n.pos); p.ch.stop(); for (const a of [p, ...G.allies, ...G.enemies]) a.speedNow = 0; for (const a of G.allies) a.yaw = faceTo(a, a === n ? p.pos : n.pos);
  const onLine = l => { const a = l.who !== 'renji' && [...G.allies, ...G.npcs.filter(n => n.ch.root.visible), ...G.enemies.filter(e => !e.dead)].find(a => (a.who || a.id) === l.who && dist2D(a.pos, p.pos) < 16); if (!a || a === G.talkTo) return; G.talkTo = a; G.talkCut = true; p.yaw = faceTo(p, a.pos); if (G.allies.includes(a)) a.yaw = faceTo(a, p.pos); };
  const tok = G.run; await DLG.run(lines.map(([who, text]) => ({ who, text })), { onLine }); if (tok !== G.run) return false; for (const a of G.allies) a.ch.root.visible = true; G.mode = 'play'; G.talkTo = null; CAM.snap = true; grabMouse(); return true;
}
async function talk(n) {
  const who = n.who, st = step(), quest = st?.type === 'talk' && st.npc === who, pool = DIALOGUE_DATA[who].filter(x => !x.if || S.flags[x.if]), i = S.talk[who] || 0, heard = ((S.heard ||= {})[who] ||= {}), fresh = pool.find(x => x.if && !heard[x.if]), d = quest ? st : fresh || pool[i % pool.length];
  if (!await converse(d.lines, n)) return; if (!quest) { if (fresh) heard[fresh.if] = 1; else S.talk[who] = i + 1; } if (d.gives === 'charm') { if (S.charms < 3) { S.charms = Math.min(3, S.charms + 2); sfx('heal'); toast('Akane hands you healing charms (H)'); } else toast('Akane checks your charms and nods. You have plenty.'); } save(); if (quest) { advance(); return; } if (who === 'kuroda' && S.flags.tree1) openPanel('shrine'); if (who === 'broker') openPanel('shop');
}
/* Renji by himself: a shot of his face, from whichever side has room */
function aloneCamera(dt) {
  const p = G.player, n = G.talkTo, y = n.side ??= [.45, -.45, 1.1, -1.1, 1.8, -1.8].find(a => [.8, 1.5, 2.2].every(r => walkable(null, p.pos.x + Math.sin(p.yaw + a) * r, p.pos.z + Math.cos(p.yaw + a) * r))) ?? .45, f = fwd(p.yaw + y), k = G.talkCut ? 1 : 1 - Math.exp(-dt * 6); G.talkCut = false;
  camera.position.lerp(_camT.set(p.pos.x + f.x * 2.1, 1.5, p.pos.z + f.z * 2.1), k); CAM.look.lerp(_camV.set(p.pos.x + f.z * .5, 1.36, p.pos.z - f.x * .5), k); camera.lookAt(CAM.look); setFov(damp(camera.fov, 42, 6, dt));
}
function talkCamera(dt) { if (G.talkTo.alone) return aloneCamera(dt); const p = G.player, n = G.talkTo, a = faceTo(p, n.pos), h = Math.min(dist2D(p.pos, n.pos), 3) / 2, mx = n.pos.x - Math.sin(a) * h, mz = n.pos.z - Math.cos(a) * h, s = _camT.set(mx - Math.sin(a) * 1.5 + Math.cos(a) * 1.7, 1.75, mz - Math.cos(a) * 1.5 - Math.sin(a) * 1.7), k = G.talkCut ? 1 : 1 - Math.exp(-dt * 6); G.talkCut = false; camera.position.lerp(s, k); CAM.look.lerp(_camV.set(mx * .4 + n.pos.x * .6, 1.32, mz * .4 + n.pos.z * .6), k); camera.lookAt(CAM.look); setFov(damp(camera.fov, 42, 6, dt));
  // a friend standing between the camera and the speaker steps out of the picture
  const X = camera.position, lx = n.pos.x - X.x, lz = n.pos.z - X.z, L = Math.hypot(lx, lz) || 1; for (const o of G.allies) { const t = ((o.pos.x - X.x) * lx + (o.pos.z - X.z) * lz) / L, side = Math.abs((o.pos.x - X.x) * lz - (o.pos.z - X.z) * lx) / L; o.ch.root.visible = o === n || t > L || (t < 0 ? t < -.8 : side > .75 && Math.hypot(o.pos.x - X.x, o.pos.z - X.z) > 1.7); } }

let travelN = 0;
async function enterDistrict(id, at) {
  const n = ++travelN; G.mode = 'load'; H.flash.style.background = '#050507'; H.flash.style.opacity = 1; clearCombat(); G.stage = null; endFight(); clearRoam(); for (const d of G.drops) removeDrop(d); G.drops.length = 0;
  await showDistrict(id); if (n !== travelN) return; await fillNpcs(); if (n !== travelN) return; const p = G.player, [x, z, yaw] = at || placeOf('spawn', G.D.spawn); p.dead = false; p.ch.root.visible = true; p.place(x, z, yaw || 0); p.hp = Math.max(p.hp, p.max * .5); CAM.yaw = (yaw || 0) + Math.PI; CAM.pitch = .24; CAM.snap = true; S.district = id; syncGate(); save(); hudDirty(); G.mode = 'play'; H.flash.style.opacity = 0; toast(`${G.D.name}, ${levelsOf(id)}`); syncParty(); preload(crowd(id));
}
const levelsOf = id => `Lv ${DISTRICT_DATA[id].band.join('–')}`;
const syncGate = () => { for (const p of G.world.portals || []) p.m.visible = gateOpen(p.spot); };
async function travel(id) { sfx('dream'); sfx('vanish'); const st = step(); await enterDistrict(id); if (st?.type === 'warp' && st.to === id) advance(); }
/* parses the models a district will need, one at a time, while the player is busy walking */
const crowd = id => { const D = DISTRICT_DATA[id], L = [], add = (ids, cap) => { const c = {}; for (const e of ids) { const l = ENEMY_DATA[e].look || e; c[l] = (c[l] || 0) + 1; } for (const l in c) for (let n = L.filter(x => x === l).length; n < Math.min(c[l], cap); n++) L.push(l); }; if (D.roam) add(Array(D.roam.n).fill(D.roam.enemy), 4); if (S.arc < STORY_ARC_DATA.length && arc().district === id) for (const st of arc().steps.slice(S.step)) add(st.enemies || (st.type === 'boss' ? [st.enemy] : []), 4); else for (const p of D.hunt.pools) add(p, 2); return L; };
let preN = 0; async function preload(list) { const n = ++preN, need = {}; for (const l of list) need[l] = (need[l] || 0) + 1; for (const l in need) { while (n === preN) { const have = (POOL[l]?.length || 0) + G.enemies.filter(e => e.look === l).length; if (have >= need[l]) break; const ch = await loadCharacter(l, {}); (POOL[l] ||= []).push(ch); try { await renderer.compileAsync(ch.root, camera, scene); } catch { /* it compiles on first sight instead */ } await new Promise(r => setTimeout(r, 60)); } } }

/* =====================================================================================
   20. STORY: one connected quest per arc, bosses, bounties
   ===================================================================================== */
const arc = () => STORY_ARC_DATA[S.arc], step = () => arc()?.playable ? arc().steps[S.step] : null;
const stepHome = st => { const has = d => DISTRICT_DATA[d].npcs?.some(n => (n.who || n.id) === st.npc), home = arc().district; return st.in || (st.type !== 'talk' || has(home) ? home : ORDER.find(has)); };
function objective() {
  if (G.training) return { head: 'Training Mode', text: 'F9 opens the skill panel', note: 'Unlimited HP and SP' };
  const F = G.fight, st = step(); if (F) { const left = F.list.filter(e => !e.dead).length + F.pending; return { head: F.title, text: F.kind === 'boss' ? `Defeat ${F.name}` : F.wait > 0 || !left ? 'It is over' : `${F.goal}, ${left} left`, note: 'Solo' }; }
  if (!st) return { head: ENDING_DATA[S.flags.ending]?.title || 'The story is over', text: 'Take bounties, call back old bosses from the journal, or finish your deck', note: 'Every district is open' }; const home = stepHome(st), A = arc(), part = `Part ${S.step + 1} of ${A.steps.length}`;
  if (G.district === home) { const n = st.type === 'talk' && G.npcs.find(n => n.who === st.npc); return { head: A.quest, text: st.text, note: part, at: n ? [n.pos.x, n.pos.z] : st.type === 'warp' ? placeOf(gateToward(st.to)?.id, st.at) : st.type === 'slay' ? st.at : arenaC() }; }
  const g = gateToward(home); return { head: A.quest, text: st.text, note: `Travel to ${DISTRICT_DATA[home].name}`, at: g && placeOf(g.id, g.at) };
}
const arenaC = () => { const m = G.world.marks.arena; return m ? [m[0], m[1]] : G.D.arena.c; };
function titleCard(h, p, kj, ms = 2300) { H.titlecard.replaceChildren(); const s = el('div', 'rib'); s.append(el('div', 'kj', kj), el('h1', '', h), el('p', '', p)); H.titlecard.append(s); show(H.titlecard, true); clearTimeout(titleCard.t); titleCard.t = setTimeout(() => show(H.titlecard, false), ms); }
function advance() {
  const st = step(); if (!st) return; const a = arc(); if (st.reward) for (const r of st.reward) award(r); if (st.xp) gainXP(st.xp); if (st.points) { S.sp += st.points; toast(`${st.points} skill point${st.points > 1 ? 's' : ''} earned (K)`); } if (st.flag) S.flags[st.flag] = 1; if (st.flag === 'tree1') toast('Kuroda will teach you. Skill tree open (K)'); S.step++;
  if (S.step >= a.steps.length) { S.arc++; S.step = 0; titleCard('Arc complete', a.title, '完'); sfx('level'); if (S.arc >= STORY_ARC_DATA.length) setTimeout(() => toast('The story is over. Every district, bounty and rematch stays open.'), 2400); } const nx = step(); if (nx) toast(nx.text, 'quest'); syncGate(); syncNpcs(); syncParty(); save(); hudDirty();
}
/* ring wall: keeps a fight inside its arena */
function openRing(c, r) { const m = FX.mesh(FXG.flat, 'ground', { uM: 3, uC: '#8c1428' }, 2); m.position.set(c[0], .03, c[1]); m.scale.setScalar(r); setT(m, .4); scene.add(m); return { x: c[0], z: c[1], r, m }; }
function endFight() { const F = G.fight; if (!F) return; G.combatT = 0; if (F.ring) { F.ring.m.removeFromParent(); F.ring.m.material.dispose(); } G.fight = null; }
function beginFight(o) { endFight(); clearStage(); const c = arenaC(); G.fight = { list: [], pending: 0, wait: 0, i: 0, ring: openRing(c, G.D.arena.r + 1.5), ...o }; for (const e of [...G.enemies]) if (e.home) { e.dead = true; e.deadT = 9; e.noDrop = true; } clearRoam(); return G.fight; }
function spawnSet(ids) { const F = G.fight, c = arenaC(), p = G.player.pos; F.pending += ids.length; ids.forEach((id, i) => { let x, z, k = 0; do { const a = rand(TAU), r = rand(4, G.D.arena.r - 3); x = c[0] + Math.sin(a) * r; z = c[1] + Math.cos(a) * r; } while ((!walkable(null, x, z, .7) || Math.hypot(x - p.x, z - p.z) < 5) && ++k < 50); setTimeout(() => { if (G.fight !== F) return; spawnEnemy(id, x, z).then(e => { F.pending--; if (e) { if (G.fight === F) F.list.push(e); else e.noDrop = true; } }); }, i * 160); }); }
/* quest fights: the enemies already stand there when you arrive, speak, and only then attack */
const vanish = L => { for (const e of L) if (e && !e.dead) { e.dead = true; e.deadT = 9; e.noDrop = true; } };
function clearStage() { const s = G.stage; if (!s) return; G.stage = null; vanish(s.list); }
function setStage(st) {
  const s = G.stage = { st, list: [], ready: false }, [cx, cz] = st.at, p = G.player.pos, a = Math.atan2(p.x - cx, p.z - cz); for (const r of G.roam || []) if (onQuestSpot(r.at) && r.e) { vanish([r.e]); r.e = null; }
  Promise.all(st.enemies.map((id, i) => { let x = cx, z = cz, r = i ? 2.4 : 0, k = 0, y = a + Math.PI + (i % 2 ? 1 : -1) * (.5 + i * .28); do { x = cx + Math.sin(y) * r; z = cz + Math.cos(y) * r; y += .7; r += .12; } while (!walkable(null, x, z, .6) && ++k < 40); return spawnEnemy(id, x, z, { home: [x, z], quiet: true }); })).then(L => { if (G.stage !== s) { vanish(L); return; } s.list = L.filter(Boolean); for (const e of s.list) { e.wT = 1e9; e.wY = null; } s.ready = true; });
}
async function startSlay(s) {
  const st = s.st, key = `${S.arc}.${S.step}`; G.stage = null; const F = G.fight = { kind: 'slay', title: arc().quest, goal: st.fight, st, list: s.list, pending: 0, wait: 0, ring: null }; for (const e of F.list) { e.home = null; e.awake = false; }
  if (st.say && S.said !== key) { if (!await converse(st.say, F.list[0])) return; S.said = key; } for (const e of F.list) wake(e); sfx('bossAura', null, .4);
}
/* who the camera looks at after a fight: Renji, unless a friend is there for the ending */
const listener = () => { const p = G.player, a = G.allies[0], f = fwd(p.yaw); return a && dist2D(a.pos, p.pos) > .8 ? a : { alone: true, pos: v3(p.pos.x + f.x * 1.8, 0, p.pos.z + f.z * 1.8) }; };
const finishStep = async st => { if (st.flag) { S.flags[st.flag] = 1; syncNpcs(); } if (st.after && !await converse(st.after, listener())) return; advance(); };
function startHunt() { const F = beginFight({ kind: 'hunt', title: G.D.hunt.title, goal: 'Collect the bounty' }); syncParty(); spawnSet(pick(G.D.hunt.pools)); sfx('bossAura', null, .4); return F; }
function stepFight(dt) {
  const F = G.fight, p = G.player; if (p.dead) return; if (!F) {
    const st = step(); if (!st || G.district !== stepHome(st)) return; if (st.type === 'choice') { const c = arenaC(); if (Math.hypot(c[0] - p.pos.x, c[1] - p.pos.z) < G.D.arena.r - 2) lastChoice(st); return; } if (st.type === 'boss') { const c = arenaC(); if (Math.hypot(c[0] - p.pos.x, c[1] - p.pos.z) < G.D.arena.r - 2) startBoss(st.enemy, st); return; } if (st.type !== 'slay') return;
    const d = Math.hypot(st.at[0] - p.pos.x, st.at[1] - p.pos.z), s = G.stage; if (!s) { if (d < 36) setStage(st); } else if (d > 46) clearStage(); else if (s.ready && (d < 11.5 || s.list.some(e => e.awake))) startSlay(s); return;
  }
  if (F.ring) for (const a of [p, ...G.allies, ...F.list]) { const R = F.ring, x = a.pos.x - R.x, z = a.pos.z - R.z, d = Math.hypot(x, z); if (d > R.r - .4) { a.pos.x = R.x + x / d * (R.r - .4); a.pos.z = R.z + z / d * (R.r - .4); } }
  if (F.wait > 0) { F.wait -= dt; if (F.wait <= 0) F.next(); return; } if (F.kind === 'slay' && Math.hypot(F.st.at[0] - p.pos.x, F.st.at[1] - p.pos.z) > 38) { vanish(F.list); endFight(); toast('You broke away. They are still waiting there.'); return; }
  if (F.pending || !F.list.length || F.list.some(e => !e.dead)) return;
  if (F.kind === 'slay') { F.wait = 1.5; F.next = () => { endFight(); finishStep(F.st); }; }
  else if (F.kind === 'boss') { F.wait = 2.6; F.next = () => { endFight(); G.skyWant = null; if (F.st) finishStep(F.st); else { toast(`${F.name} falls again`); syncParty(); save(); } }; }
  else { const y = 120 + S.lvl * 25; S.yen += y; F.wait = .4; F.next = () => { endFight(); toast(`Bounty paid, ¥${y}`); syncParty(); save(); }; }
}
/* how hard the fights are and which weapon Renji picks up; the weapon starts the game. `old` is a save from when he could carry several */
function chooseWeapon(old) {
  G.mode = 'choice'; G.input = {}; sfx('dream'); const row = el('div', 'chrow three'), head = el('div', 'chead'), said = el('div'), lv = el('div', 'lvl'), why = el('p'); let diff = old?.diff || 'normal'; const mark = () => { for (const b of lv.querySelectorAll('button')) b.setAttribute('aria-pressed', b.dataset.id === diff); why.textContent = DIFFICULTY_DATA[diff].desc; };
  const set = el('div', 'seg'); set.setAttribute('role', 'group'); set.setAttribute('aria-label', 'Difficulty'); for (const k in DIFFICULTY_DATA) { const b = el('button', 'slab', DIFFICULTY_DATA[k].name); b.dataset.id = k; b.onclick = () => { diff = k; sfx('ui'); mark(); }; set.append(b); } lv.append(set, why); mark(); head.append(said, lv); said.append(el('h2', '', old ? 'One weapon from here on' : 'Three weapons on the pavement'), el('p', '', old ? 'Keep one. Your cards for the other two become cards for it.' : 'Take one. It stays with you for the whole story.'));
  return new Promise(res => { ['katana', 'wraps', 'staff'].forEach(k => { const d = WEAPON_DATA[k], b = el('button', 'slab chslab c' + (k === 'wraps' ? 0 : 1)); b.dataset.id = k; b.innerHTML = `<span class="wa">${PAPER.weapon(k)}</span>`; b.append(el('b', '', d.name), el('p', '', d.play)); b.onclick = () => { sfx('chainPop'); show(H.choice, false); H.choice.replaceChildren(); res({ weapon: k, diff }); }; row.append(b); }); H.choice.replaceChildren(head, row); show(H.choice, true); });
}
/* the last decision: two slabs, then the ending it leads to */
let choosing = false;
async function lastChoice(st) {
  if (choosing) return; choosing = true; const tok = G.run; G.mode = 'choice'; G.input = {}; G.noPause = true; document.exitPointerLock?.(); G.player.ch.stop(); H.toast.replaceChildren(); sfx('dream');
  const id = await new Promise(res => { const row = el('div', 'chrow'); Object.entries(ENDING_DATA).forEach(([k, d], i) => { const b = el('button', 'slab chslab c' + i); b.dataset.id = k; b.append(el('span', 'kj', d.kanji), el('b', '', d.name), el('p', '', d.text)); b.onclick = () => { sfx('chainPop'); res(k); }; row.append(b); }); H.choice.replaceChildren(el('h2', '', 'The pen is on the floor'), row); show(H.choice, true); });
  show(H.choice, false); H.choice.replaceChildren(); choosing = false; if (tok !== G.run) return; const E = ENDING_DATA[id]; S.flags.ending = id; S.flags[id] = 1; G.player.hp = G.player.max; G.skyWant = 'ink'; G.mode = 'play';
  await addAlly('akane'); await addAlly('riku'); if (!await converse(E.lines, listener())) return; if (!G.reduceFlash) shatter(); sfx('severBurst'); sfx('boom'); S.arc++; S.step = 0; S.district = 'kurosawa'; save(); await credits(E);
  await enterDistrict('kurosawa', placeOf('spawn', DISTRICT_DATA.kurosawa.spawn)); const a = G.npcs.find(n => n.who === 'akane'); if (a) { G.player.place(a.pos.x + Math.sin(a.base) * 2, a.pos.z + Math.cos(a.base) * 2, a.base + Math.PI); await converse(E.after, a); } titleCard(E.title, 'Thank you for playing', '完', 3200); toast('Every district, bounty and rematch stays open.'); save(); hudDirty();
}
function credits(E) {
  G.mode = 'choice'; G.input = {}; G.noPause = true; document.exitPointerLock?.(); H.toast.replaceChildren(); const box = el('div', 'credits'), d = Math.round(G.stats.kills), rows = [['The Fractured Veil', E.title], ['Renji', 'closes the shop, most nights'], ['Akane', 'is still buying one charm too many'], ['Riku', 'took up baking. It is not going well'], ['Kuroda and Vespera', 'argue about the roof'], ['Isori', 'is on the last page of the list'], ['Genzo', 'took his first day off in thirty-one years'], ['Tonight', `${d} Hollowed put down, ${G.stats.chains} chains rung, level ${S.lvl}`]];
  for (const [h, p] of rows) { const r = el('div'); r.append(el('b', '', h), el('span', '', p)); box.append(r); } const go = el('button', 'btn lt slab', 'Wake up'); box.append(go); H.choice.replaceChildren(box); H.choice.classList.add('dark'); show(H.choice, true);
  return new Promise(res => { go.onclick = () => { sfx('ui'); show(H.choice, false); H.choice.classList.remove('dark'); H.choice.replaceChildren(); res(); }; });
}
/* call a fallen boss back, from the journal */
async function rematch(i) { const a = STORY_ARC_DATA[i], id = a.steps.find(s => s.type === 'boss').enemy; closePanel(); if (G.district !== a.district) await enterDistrict(a.district); if (step()?.type === 'boss' && G.district === arc().district) return; clearCombat(); clearStage(); endFight(); clearRoam(); await toArena(); startBoss(id, null); }
/* every quest is played alone. Allies exist only for the ending's farewell and the debug menu */
function syncParty() { for (const id of G.allies.map(a => a.id)) if (!G.debugAlly?.[id]) dropAlly(id); }
/* boss entrance: 3.5 seconds, cannot be skipped */
async function startBoss(id, st) {
  if (G.bossBusy) return; G.bossBusy = true; const D = ENEMY_DATA[id], c = arenaC(), p = G.player, F = beginFight({ kind: 'boss', title: st ? st.text : 'Rematch', name: D.name, st }); F.pending = 1; syncParty();
  const [bx, bz] = placeOf('boss', G.D.bossSpot), e = await spawnEnemy(id, bx, bz, { quiet: true }); G.bossBusy = false; if (!e || G.fight !== F) return; F.pending = 0; F.list = [e]; e.intro = true; G.introE = e; G.introT = 0; G.mode = 'intro'; G.input = {}; p.act = null; p.ch.stop(); if (dist2D(p.pos, e.pos) < 7) { const y = Math.atan2(c[0] - bx, c[1] - bz); p.pos.set(bx + Math.sin(y) * 9, 0, bz + Math.cos(y) * 9); } p.yaw = faceTo(p, e.pos); e.yaw = faceTo(e, p.pos); p.sync(); e.sync(); e.ch.play('aura'); G.skyWant = D.phase?.sky || null; H.cut.classList.add('on'); sfx('bossAura');
}
const INTRO = 3.5;
function stepIntro(dt) {
  const e = G.introE, t0 = G.introT, t = G.introT += dt, f = fwd(e.yaw), D = e.def; e.ch.update(dt, 0); G.player.ch.update(dt, 0); G.shake = Math.max(G.shake, smooth(0, 1.4, t) * .5); for (const n of G.allies) n.ch.update(dt, 0);
  for (let i = 0; i < 4; i++) { const y = rand(TAU), r = rand(.3, 1.6); burst(v3(e.pos.x + Math.cos(y) * r, rand(.1, 1), e.pos.z + Math.sin(y) * r), { n: 1, c: D.aura, speed: 1, size: .26, life: 1.1, up: rand(2, 7), grav: 2, ink: 1 }); } const hit = s => t0 < s && t >= s; if (hit(.5)) wardFx(e.pos, 6, D.blood[0], 3, true); if (hit(1.35)) { titleCard(D.name, D.epithet, D.kanji, 2150); impactFrame(1.4); G.shake = 1.3; ringFx(e.pos, 12, D.blood[0], .9, true); boltStarFx(e.chest(), { n: 16, r: 7, c1: '#ffffff', c2: D.blood[0], life: .5, ink: 0, wide: 1.6 }); flashLight(e.pos, D.blood[0], 90, 1.2); pillarFx(e.pos, 3, 14, D.blood[0], 1.6); }
  const k = t < 1.35 ? smooth(0, 1.35, t) : 1, d = t < 1.35 ? lerp(3.4, 2.3, k) : lerp(4.6, 5.1, (t - 1.35) / 2.15), s = t < 1.35 ? .7 : -1.1; camera.position.set(e.pos.x + f.x * d + f.z * s, t < 1.35 ? lerp(.35, 1.1, k) : .55, e.pos.z + f.z * d - f.x * s); camera.lookAt(e.pos.x, t < 1.35 ? lerp(.4, 1.72, k) : 1.45, e.pos.z); camera.rotateZ((t < 1.35 ? -4 : 7) * DEG + rand(-.01, .01) * G.shake); setFov(t < 1.35 ? 34 : 50);
  if (t >= INTRO) { e.intro = false; e.ch.stop(); G.boss = e; e.cool = .8; G.mode = 'play'; G.introE = null; H.cut.classList.remove('on'); G.skyWant = null; CAM.yaw = e.yaw; CAM.pitch = .22; CAM.snap = true; G.lock = e; G.combatT = 5; }
}
function playerDown() { const p = G.player; if (p.dead) return; p.dead = true; endAct(p, true); p.dashing = 0; p.st = 0; p.modes = {}; p.ch.play('dead'); sfx('slam'); G.timeScale = .25; G.tsT = .9; G.lock = null; impactFrame(1); G.downT = 2.6; toast('You go down'); }
async function getUp() { const p = G.player, line = pick(['Akane drags you out by the collar', 'Riku carried you. He will never let you forget it']); G.debugAlly = null; refreshStats(true); await enterDistrict(G.district); p.hp = p.max; p.sp = maxSP(); toast(line); }

/* =====================================================================================
   21. DEBUG MENU (F9)
   ===================================================================================== */
function toggleDebug() { const on = H.debug.classList.contains('hide'); show(H.debug, on); if (on) { drawDebug(); G.noPause = true; document.exitPointerLock?.(); } }
function drawDebug() {
  if (G.training) return Training.draw();
  const h = t => el('h4', '', t), ally = id => { const b = btn(`${ALLY_DATA[id].name} as ally: ${G.allies.some(a => a.id === id) ? 'on' : 'off'}`, async () => { if (G.allies.some(a => a.id === id)) { if (G.debugAlly) delete G.debugAlly[id]; dropAlly(id); } else { (G.debugAlly ||= {})[id] = 1; await toArena(); await addAlly(id); if (!G.fight && !G.enemies.some(e => e.awake)) { const st = step(); if (st?.type !== 'boss') startHunt(); } } drawDebug(); }); b.classList.toggle('on', G.allies.some(a => a.id === id)); return b; };
  const previewStrike = sword => {
    const p = G.player;
    if (G.mode !== 'play' || p.dead || p.act) return toast('Wait until idle in play mode');
    if (curWeapon() !== 'katana') return toast('Use a Sword save for this test');
    if (sword) startAct(p, meleeAct('katana', 2, 1), { melee: true });
    else startAct(p, SKILL_DATA.blackened_oath, { skill: 'blackened_oath' });
  };
  const checkDuck = () => {
    AudioSys.start();
    for (const ms of [0, 65, 130, 195]) setTimeout(() => vacuumDuck(), ms);
    setTimeout(() => {
      const ok = Math.abs(AudioSys.vacuum.gain.value - 1) < .001;
      toast(ok ? 'Repulse duck recovered to 100%' : 'Duck still active. Retry when idle.');
    }, 800);
  };
  // Preview real combat timelines without changing the saved weapon or slots.
  const preview = (w, steps, id) => {
    const p = G.player;
    if (G.mode !== 'play' || p.dead || p.act) return toast('Wait until idle in play mode');
    const target = aim(p, 14);
    if (id === 'spiral_drive' && !nearest(p, foesOf(p), 12)) return toast('Move within 12 m of an enemy');
    if (target) p.yaw = faceTo(p, target.pos);
    const play = i => {
      const def = id ? SKILL_DATA[id] : meleeAct(w, steps[i], 1);
      if (i) p.act.previewWeapon = null; // Keep the preview prop mounted between hits.
      const act = startAct(p, def, { skill: id, melee: !id, target, previewWeapon: w });
      if (!i && w !== curWeapon()) p.ch.setWeapon(WEAPON_DATA[w].mesh);
      if (!id && i + 1 < steps.length) later(def.next, () => {
        if (p.act === act && !p.dead) play(i + 1);
      });
    };
    play(0);
  };
  const picker = el('select');
  picker.setAttribute('aria-label', 'Preview a skill');
  for (const type of ['Sword', 'Staff', 'Gauntlets', 'Any']) {
    const group = document.createElement('optgroup');
    group.label = type === 'Any' ? 'Universal' : type;
    for (const [id, card] of Object.entries(SKILL_DATA))
      if (card.type === type) group.append(new Option(card.name, id));
    picker.append(group);
  }
  const castPreview = () => {
    const type = SKILL_DATA[picker.value].type;
    const w = type === 'Any' ? curWeapon() : Object.keys(WEAPON_DATA).find(w => WEAPON_DATA[w].type === type);
    preview(w, null, picker.value);
  };
  H.debug.replaceChildren(btn('Enter Training Mode', Training.enter), h('Combat tests'),
    btn('Sword combo hit 3', () => previewStrike(true)),
    btn('Blackened Oath', () => previewStrike(false)),
    btn('Repulse duck overlap', checkDuck),
    picker, btn('Cast selected skill', castPreview),
    btn('Sword hits 1-2', () => preview('katana', [0, 1])),
    btn('Staff combo', () => preview('staff', [0, 1, 2])),
    btn('Gauntlets combo', () => preview('wraps', [0, 1, 2])),
    ...['ink_blossom', 'rift_draw', 'absolute_repulse', 'pyre_of_ash', 'parting_blow', 'spiral_drive'].map(id => btn('Test ' + SKILL_DATA[id].name, () =>
      preview(Object.keys(WEAPON_DATA).find(w => WEAPON_DATA[w].type === SKILL_DATA[id].type), null, id))),
    h('Scenes'), btn('Replay opening cutscene', () => { toggleDebug(); CUT.play(); }), ...STORY_ARC_DATA.map(a => a.steps.find(q => q.type === 'boss').enemy).map(id => btn(`Spawn ${ENEMY_DATA[id].name} with intro`, () => dbgBoss(id))), h('Allies in the plaza'), ally('riku'), ally('akane'), h('Drops'), btn('Random accessory', () => near('a:' + pick(Object.keys(ACCESSORY_DATA)))), btn('Random skill card', () => near('s:' + pick(usable()))), btn('Pale Eclipse', () => near('s:' + Object.keys(SKILL_DATA).find(k => SKILL_DATA[k].mode === 'eclipse'))), ...Object.keys(NEW_CARDS).map(id => btn('Drop ' + SKILL_DATA[id].name, () => near('s:' + id))), h('Weapon and accessory offsets'), offsetTuner(() => G.player.ch, () => { equipVisual(); refreshPerks(); }), h('Art'), btn(INTERIM ? 'Show missing files as diagnostic shapes' : 'Use the interim sample art', () => { localStorage.setItem('fractured-veil-interim', INTERIM ? '0' : '1'); save(); const u = new URL(location); u.searchParams.delete('interim'); location.replace(u); }), h('Travel and progress'), btn('Warp to Kurosawa Ward', () => enterDistrict('kurosawa')), ...STORY_ARC_DATA.slice(1).map((a, i) => btn(`Start arc ${i + 2}, ${DISTRICT_DATA[a.district].name} (Lv ${DISTRICT_DATA[a.district].band[0]})`, () => dbgArc(i + 1))), btn('Gain one level', () => gainXP(COMBAT.xpNext(S.lvl) - S.xp)), btn('Unlock every card', () => { for (const k of usable()) if (!S.cards[k]) gainItem('s:' + k, true); toast('Everything unlocked. Open gear with I'); }), btn('Clear current objective', () => { if (G.fight) { for (const e of G.enemies) if (!e.dead) hurt(e, G.player, { m: 1e4 }); } else advance(); }), btn('Erase save and restart', () => { localStorage.removeItem(SAVE_KEY); location.reload(); }));
}
const near = ref => { const f = fwd(G.player.yaw); dropLoot(v3(G.player.pos.x + f.x * 5, 0, G.player.pos.z + f.z * 5), ref); };
async function toArena() { const c = arenaC(), p = G.player, r = G.D.arena.r; if (Math.hypot(c[0] - p.pos.x, c[1] - p.pos.z) > r - 2) { p.place(c[0], c[1] + r - 4, Math.PI); CAM.yaw = 0; CAM.snap = true; } }
async function dbgBoss(id) { const home = STORY_ARC_DATA.find(a => a.steps?.some(s => s.enemy === id)).district; toggleDebug(); if (G.district !== home) await enterDistrict(home); clearCombat(); endFight(); clearRoam(); raise(DISTRICT_DATA[home].band[0]); const st = step(); await toArena(); startBoss(id, st?.type === 'boss' && st.enemy === id ? st : null); }
const raise = l => { while (S.lvl < l) gainXP(COMBAT.xpNext(S.lvl) - S.xp); };
/* jumps to the start of an arc with everything the earlier arcs would have given */
async function dbgArc(n) { if (!H.debug.classList.contains('hide')) toggleDebug(); STORY_ARC_DATA.slice(0, n).forEach((a, i) => { if (S.arc > i) return; for (const s of a.steps.slice(S.arc === i ? S.step : 0)) { for (const r of s.reward || []) if (!S.accs.includes(r.slice(2))) award(r, true); if (s.flag) S.flags[s.flag] = 1; S.sp += s.points || 0; } }); if (S.arc < n) { S.arc = n; S.step = 0; } raise(DISTRICT_DATA[STORY_ARC_DATA[n].district].band[0]); await enterDistrict(STORY_ARC_DATA[n].district); }

/* =====================================================================================
   22. MAIN LOOP + BOOT
   ===================================================================================== */
function tick(dt) {
  G.t += dt; if (tick.m !== G.mode) { tick.m = G.mode; document.body.classList.toggle('scene', G.mode !== 'play'); } const M = G.mode, focus = M === 'cut' ? CUT.look : M === 'intro' && G.introE ? G.introE.pos : G.player.pos; let sim = dt;
  if (M === 'play') {
    if (G.tsT > 0 && (G.tsT -= dt) <= 0) G.timeScale = 1; if (G.slowT > 0) G.slowT -= dt; let et = G.slowT > 0 ? .25 : 1; for (const m in G.player.modes) et = Math.min(et, MODE_DATA[m].enemyTime || 1); G.enemyTime = et;
    if (G.hitstop > 0) { G.hitstop -= dt; sim *= .05; } sim *= G.timeScale; stepCombat(sim); if (G.training) Training.update(); else { if (G.mode === 'play') stepFight(sim); stepLife(sim); } if (G.player.dead && (G.downT -= dt) <= 0 && G.mode === 'play') getUp(); if (G.mode === 'play') playCamera(dt);
  } else if (M === 'cut') CUT.update(dt); else if (M === 'talk') { stepLife(dt); for (const a of [G.player, ...G.allies, ...G.enemies]) if (!a.dead) a.anim(dt); talkCamera(dt); } else if (M === 'intro') stepIntro(dt); else if (M === 'title') titleView(dt); else sim = 0;
  if (M === 'cut' || M === 'talk') DLG.update(dt); G.dimT = Math.max(0, G.dimT - sim); G.shake = Math.max(0, G.shake - dt * 2.6); FX.update(sim); PARTS.update(sim); updateWorld(dt, focus); updateHUD(dt); AudioSys.music();
  G.impactT = Math.max(0, G.impactT - dt); G.linesT = Math.max(0, (G.linesT || 0) - dt); const ec = skyW.ink * (M === 'cut' ? 0 : 1); GU.uImpact.value = G.impactT > 0 ? 1 : 0; GU.uInv.value = G.impactInv || 0; GU.uBW.value = Math.max(G.bw, ec * .92); GU.uKeep.value = ec; GU.uAb.value = damp(GU.uAb.value, .12 + G.shake * .9 + (G.player.dashing > 0 ? .5 : 0), 14, dt); GU.uLines.value = clamp(G.linesT * 3) * .7; GU.uSlow.value = damp(GU.uSlow.value, G.slowT > 0 && M === 'play' ? 1 : 0, 10, dt);
}
function titleView(dt) { const p = G.player, a = p.yaw + .5 + Math.sin(G.t * .12) * .3; p.ch.update(dt, 0); stepLife(dt); camera.position.set(p.pos.x + Math.sin(a) * 3.1, .75, p.pos.z + Math.cos(a) * 3.1); const s = _camV.set(Math.cos(a), 0, -Math.sin(a)); camera.lookAt(p.pos.x - s.x * 1.25, 1.22, p.pos.z - s.z * 1.25); setFov(40); }
const fail = e => { if ($('#err')) return; const d = el('div', '', `The game hit an error: ${e?.message || e}. Reload the page; your progress is saved.`); d.id = 'err'; document.body.append(d); console.error(e); };
const el2 = html => { const d = el('div'); d.innerHTML = html; return d.childNodes; };
addEventListener('unhandledrejection', e => fail(e.reason));

async function boot() {
  G.reduceFlash = localStorage.getItem('fractured-veil-flash') === '1' || matchMedia('(prefers-reduced-motion: reduce)').matches; const go = $('#bNew'), say = t => { go.textContent = t; };
  await Promise.race([Promise.all(['900 40px Satoshi', '700 20px Satoshi', '500 16px Satoshi'].map(f => document.fonts.load(f, '刀A'))), new Promise(r => setTimeout(r, 4000))]).catch(() => {});
  let old = null; try { const j = JSON.parse(localStorage.getItem(SAVE_KEY)); if (j?.v === 1) old = j; } catch { /* unreadable save: start fresh */ }
  say('Loading district…'); await showDistrict('kurosawa'); say('Loading characters…'); await loadProps(); const p = await makePlayer(), [x, z, yaw] = placeOf('spawn', G.D.spawn); p.place(x, z, yaw || 0); await fillNpcs(); syncGate(); say('Drawing cards…'); await PAPER.load(); $('#title').prepend(...el2(PAPER.ring())); prewarm();
  const timer = new THREE.Timer(); timer.connect(document); renderer.setAnimationLoop(() => { timer.update(); if (window.VEIL.hold) return; if (G.mode === 'play') GFX.frame(timer.getDelta()); try { tick(clamp(timer.getDelta(), 0, .05)); drawFrame(); } catch (e) { fail(e); } });
  const start = fn => { AudioSys.start(); show(H.title, false); fn(); }; say('New game'); go.disabled = false; go.classList.toggle('lt', !old); go.onclick = () => start(async () => { const c = await chooseWeapon(); S = freshSave(c.weapon); S.diff = c.diff; refreshStats(true); equipVisual(); save(); CUT.play(); }); H.skip.onclick = () => CUT.skip();
  go.after(btn('Training Mode', () => start(Training.enter)));
  if (old) { const b = $('#bCont'); show(b, true); b.onclick = () => start(async () => { upgradeSave(old); if (old.quest < 3) { const c = await chooseWeapon(old); keepOne(old, c.weapon); old.diff = c.diff; } S = Object.assign(freshSave(), old); save(); refreshStats(true); equipVisual(); if (S.flags.opened) enterDistrict(S.district); else CUT.play(); }); } window.READY = 1;
}
/* console handle for tuning and automated playtests */
window.VEIL = { G, GFX, STORY_ARC_DATA, DISTRICT_DATA, walkable, objective, step, ASSET, INTERIM, loadCharacter, propFiles, refreshPerks, equipVisual, toggleDebug, setMenuOpen, MapUI, get S() { return S; }, CAM, CUT, DLG, UI, FX, tick, render: drawFrame, composer, startAct, castSkill, setMode, hurt, gainItem, award, gainXP, enterDistrict, startBoss, startHunt, advance, addAlly, spawnEnemy, slotsOf, openPanel, closePanel, SKILL_DATA, ENEMY_DATA, WEAPON_DATA, POOL, renderer, camera, scene };
boot().catch(fail);
