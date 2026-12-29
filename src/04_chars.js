/* =====================================================================================
   6. CHARACTERS. Bodies are .glb files (see 6b), or sample .vrm files in interim mode. The combat clips are bone-angle data, retargeted
   onto a normalised humanoid, so every model performs every move.
   ===================================================================================== */
const AX = v3(1, 0, 0), AY = v3(0, 1, 0), AZ = v3(0, 0, 1);

/* lofts tubes along a path; only the held weapons use it */
class MeshBuilder {
  constructor() { this.p = []; this.c = []; this.g = []; this.ix = []; }
  v(x, y, z, c, w, g = 0) { this.p.push(x, y, z); const k = c.isColor ? c : col(c); this.c.push(k.r, k.g, k.b); this.g.push(g); return this.p.length / 3 - 1; }
  /* loft an elliptical section along a path */
  tube(pts, { r, c = '#fff', w = 'hips', g = 0, seg = 10, ref = AX, mod, cap = true, blend = false }) {
    pts = pts.map(p => p.isVector3 ? p : v3(...p)); const N = pts.length, t = v3(), s = v3(), n = v3(), q = v3();
    const wOf = i => typeof w === 'function' ? w(pts[i], i) : w;
    const cOf = i => Array.isArray(c) ? c[Math.min(i, c.length - 1)] : c, gOf = i => Array.isArray(g) ? g[Math.min(i, g.length - 1)] : g;
    const frame = i => { t.copy(pts[Math.min(i + 1, N - 1)]).sub(pts[Math.max(i - 1, 0)]).normalize(); s.copy(ref).addScaledVector(t, -ref.dot(t)); if (s.lengthSq() < 1e-6) s.set(0, 0, 1).addScaledVector(t, -t.z); s.normalize(); n.crossVectors(s, t); };
    const ring = (i, cc) => { frame(i); const rr = r[Math.min(i, r.length - 1)], rx = rr[0] ?? rr, rz = rr[1] ?? rx, st = this.p.length / 3, ww = wOf(i); for (let j = 0; j < seg; j++) { const a = j / seg * TAU; q.copy(pts[i]).addScaledVector(s, Math.cos(a) * rx).addScaledVector(n, Math.sin(a) * rz); if (mod) mod(q, i, a); this.v(q.x, q.y, q.z, cc, ww, gOf(i)); } return st; };
    const fan = (i, top) => { frame(i); const m = pts[i].clone(); if (mod) mod(m, i, -1); const k = this.v(m.x, m.y, m.z, cOf(top ? Math.max(0, i - 1) : i), wOf(i), gOf(i)), st = top ? prev : first; for (let j = 0; j < seg; j++) { const a = st + j, b = st + (j + 1) % seg; top ? this.ix.push(k, b, a) : this.ix.push(k, a, b); } };
    let prev = ring(0, cOf(0)); const first = prev;
    for (let i = 1; i < N; i++) { const pc = blend ? cOf(i) : cOf(i - 1), cur = ring(i, pc); for (let j = 0; j < seg; j++) { const k = (j + 1) % seg; this.ix.push(prev + j, cur + j, prev + k, cur + j, cur + k, prev + k); } prev = !blend && i < N - 1 && cOf(i) !== cOf(i - 1) ? ring(i, cOf(i)) : cur; }
    if (cap) { fan(0, false); fan(N - 1, true); } return this;
  }
  geo() {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('glow', new THREE.Float32BufferAttribute(this.g, 1));
    g.setIndex(this.ix); g.computeVertexNormals(); return g;
  }
}
const geoCache = new Map();
const cached = (m, k, f) => { if (!m.has(k)) m.set(k, f()); return m.get(k); };

/* ---- weapons: local +z runs along the blade, origin at the grip ---- */
const WEAPON_MESH = {
  blade(b, { len, w, c, edge, guard, wrap, wrap2, curve = .06, glow = 0, grip = .2 }) {
    const pts = [], r = []; for (let i = 0; i <= 12; i++) { const t = i / 12; pts.push(v3(0, -curve * Math.sin(t * 1.9) + curve * t * t * 1.7, .06 + t * len)); r.push([.0065, t < .9 ? w : w * (1 - (t - .9) * 9.4)]); }
    b.tube(pts, { r, c, g: glow, seg: 8, ref: AX, w: 'hips' }); b.tube(pts.map((p, i) => v3(0, p.y - r[i][1] * .55, p.z)), { r: r.map(q => [.0045, q[1] * .55]), c: edge, g: Math.max(glow, .15), seg: 6, ref: AX, w: 'hips' });
    b.tube([[0, 0, .038], [0, 0, .056]], { r: [[.05, .042]], c: guard, seg: 14, w: 'hips' }); const h = []; const hc = []; for (let i = 0; i <= 10; i++) { h.push([0, 0, -grip + i * (grip + .038) / 10]); hc.push(i % 2 ? wrap : wrap2); } b.tube(h, { r: [[.0145, .019]], c: hc, seg: 8, w: 'hips' });
    return { base: .1, tip: len + .06 };
  },
  katana: b => WEAPON_MESH.blade(b, { len: .84, w: .019, c: '#8f9db3', edge: '#f4faff', guard: '#b08a3a', wrap: '#1c1c26', wrap2: '#c2263a' }),
  saber: b => WEAPON_MESH.blade(b, { len: .86, w: .017, c: '#d9d2c0', edge: '#ffffff', guard: '#c79a3a', wrap: '#ffffff', wrap2: '#c79a3a', curve: .04 }),
  nodachi: b => WEAPON_MESH.blade(b, { len: 1.35, w: .03, c: '#1d1218', edge: '#ff2a44', guard: '#e6dfd8', wrap: '#0f0a0e', wrap2: '#d8203a', curve: .1, glow: .04, grip: .32 }),
  staff(b) { b.tube([[0, 0, -.72], [0, 0, -.68], [0, 0, -.2], [0, 0, -.18], [0, 0, .2], [0, 0, .22], [0, 0, .72], [0, 0, .8]], { r: [.013, .019, .017, .021, .021, .017, .019, .024], c: ['#c79a3a', '#4a3a34', '#c2263a', '#c2263a', '#c2263a', '#4a3a34', '#c79a3a'], seg: 8, w: 'hips' }); const p = []; for (let i = 0; i <= 18; i++) { const a = i / 18 * TAU - 1.57; p.push(v3(Math.cos(a) * .1, 0, .92 + Math.sin(a) * .12)); } b.tube(p, { r: [.012], c: '#d8ab4a', seg: 6, ref: AY, cap: false, w: 'hips' }); b.tube([[0, 0, .84], [0, 0, .92], [0, 0, 1.0]], { r: [.002, .036, .002], c: '#ffd76a', g: 1, seg: 6, w: 'hips' }); for (const s of [-1, 1]) { const q = []; for (let i = 0; i <= 10; i++) { const a = i / 10 * TAU; q.push(v3(s * .1 + Math.cos(a) * .032, Math.sin(a) * .032, .9)); } b.tube(q, { r: [.005], c: '#f0d28a', seg: 5, ref: AZ, cap: false, w: 'hips' }); } return { base: .3, tip: 1.05 }; },
  spear(b) { b.tube([[0, 0, -.95], [0, 0, -.9], [0, 0, 1.05], [0, 0, 1.12]], { r: [.012, .019, .019, .028], c: ['#c9ccd2', '#26324a', '#c9ccd2'], seg: 8, w: 'hips' }); b.tube([[0, 0, 1.1], [0, 0, 1.2], [0, 0, 1.55]], { r: [[.01, .02], [.01, .055], [.002, .002]], c: ['#8fb4e6', '#e8f2ff'], seg: 8, w: 'hips' }); const rows = [], n = 7; for (let i = 0; i <= n; i++) rows.push([0, -.05 - i * .07, .92 - i * .012]); b.tube(rows, { r: rows.map((_, i) => [.006, .17 - (i === n ? .12 : 0)]), c: ['#2f5fa8', '#f0f0f2', '#f0f0f2', '#f0f0f2', '#2f5fa8', '#f0f0f2', '#f0f0f2'], seg: 8, w: 'hips' }); return { base: .9, tip: 1.6 }; },
  kanabo(b) { b.tube([[0, 0, -.22], [0, 0, -.19], [0, 0, .16], [0, 0, .24], [0, 0, .95], [0, 0, 1.02]], { r: [.026, .02, .02, .036, .062, .05], c: ['#6a5030', '#3a2020', '#6a5030', '#2b2830', '#6a5030'], seg: 8, w: 'hips' }); for (let i = 0; i < 24; i++) { const a = (i % 6) / 6 * TAU + (Math.floor(i / 6) % 2) * .5, z = .36 + Math.floor(i / 6) * .16, r = .043 + (z - .24) * .03; b.tube([[Math.cos(a) * r, Math.sin(a) * r, z], [Math.cos(a) * (r + .035), Math.sin(a) * (r + .035), z]], { r: [.015, .002], c: '#a39a90', seg: 5, w: 'hips' }); } return { base: .3, tip: 1.05 }; },
  gauntlets(b) { for (const [y0, r, c] of [[.23, .05, '#3a3d48'], [.17, .052, '#c2263a'], [.15, .05, '#3a3d48'], [.09, .05, '#8d95a6'], [.03, .046, '#c2263a'], [.01, .044, '#3a3d48']]) b.tube([[0, y0, 0], [0, y0 + .045, 0]], { r: [[r, r * 1.05]], c, seg: 12, w: 'hips' }); b.tube([[0, -.005, .002], [0, -.045, .004], [0, -.085, .004]], { r: [[.029, .043], [.031, .049], [.025, .045]], c: '#8d95a6', seg: 10, w: 'hips' }); for (let i = 0; i < 4; i++) b.tube([[0, -.082, (i - 1.5) * .021 + .004], [0, -.107, (i - 1.5) * .021 + .004]], { r: [.013, .008], c: '#7ce9ff', g: .8, seg: 6, w: 'hips' }); return { base: .02, tip: .16 }; },
};
function makeWeapon(id) {
  const e = cached(geoCache, 'w:' + id, () => { const b = new MeshBuilder(), m = WEAPON_MESH[id](b); return { geo: b.geo(false), ...m }; });
  const g = new THREE.Group(), m = new THREE.Mesh(e.geo, toonMat({ glow: true, rim: .7 })), o = new THREE.Mesh(e.geo, outlineMat('#07060a', .006)); m.castShadow = true; g.add(m, o); g.userData = { base: e.base, tip: e.tip, mats: [m.material, o.material] }; return g;
}

/* =====================================================================================
   7. ANIMATION. Clips are keyframe data in degrees; the rig blends everything with
   damped slerps, so any clip can interrupt any other without popping.
   Arms rest along -Y. Arm x<0 swings forward, y sweeps, z lifts sideways.
   ===================================================================================== */
const GUARD_LEGS = { tL: [-32, 8, 4], sL: [36, 0, 0], oL: [-4, 0, 0], tR: [14, -10, -6], sR: [14, 0, 0], oR: [-24, 0, 0], hy: -.063 };
const CLIPS = {
  idleStand: { loop: 1, keys: [[0, { aL: [3, 0, 7], fL: [-14, 0, 0], aR: [3, 0, -7], fR: [-14, 0, 0], tL: [-1, 6, 2], tR: [1, -6, -2] }]] },
  idleSword: { loop: 1, keys: [[0, { hip: [0, -24, 0], ch: [6, -8, 0], hd: [-4, 28, 0], aR: [16, 0, -20], fR: [-22, 0, 0], hR: [38, 0, 0], aL: [-8, 0, 14], fL: [-34, 0, 0], ...GUARD_LEGS }]] },
  idleStaff: { loop: 1, keys: [[0, { hip: [0, -30, 0], ch: [4, -6, 0], hd: [-2, 34, 0], aR: [-34, 10, -16], fR: [-52, 0, 0], hR: [8, 0, 14], aL: [-10, -10, 16], fL: [-46, 0, 0], ...GUARD_LEGS }]] },
  idleFist: { loop: 1, keys: [[0, { hip: [0, -34, 0], sp: [8, 0, 0], ch: [6, -6, 0], hd: [-12, 38, 0], aL: [-58, -8, 6], fL: [-82, 0, 0], aR: [-22, 14, -8], fR: [-112, 0, 0], ...GUARD_LEGS, hy: -.07 }]] },
  idleArms: { loop: 1, keys: [[0, { hip: [0, 0, 3], ch: [-3, 0, -2], hd: [0, 0, 4], aL: [-24, -62, 10], fL: [-98, 0, 0], aR: [-32, 58, -10], fR: [-104, 0, 0], tL: [-2, 10, 0], tR: [2, -4, -4] }]] },
  idleHip: { loop: 1, keys: [[0, { hip: [0, 0, -4], ch: [-4, 0, 5], hd: [-4, 0, -4], aL: [22, -70, 34], fL: [-88, 0, 0], aR: [4, 0, -9], fR: [-20, 0, 0], tL: [-6, 14, 6], tR: [3, -6, -1] }]] },
  pounceIdle: { loop: 1, keys: [[0, { sp: [26, 0, 0], ch: [22, 0, 6], hd: [-34, 0, 8], aL: [-24, 0, 18], fL: [-46, 0, 0], aR: [-14, 0, -22], fR: [-56, 0, 0], tL: [-34, 0, 6], sL: [52, 0, 0], tR: [-8, 0, -6], sR: [44, 0, 0], hy: -.13 }]] },
  s1: { keys: [[.1, { hip: [0, -20, 0], ch: [4, -44, 0], hd: [0, 50, 0], aR: [-6, -46, -84], fR: [-46, 0, 0], hR: [58, 0, 0], aL: [-34, 0, 18], fL: [-60, 0, 0], tL: [-32, 0, 0], sL: [30, 0, 0], tR: [22, 0, -4], sR: [20, 0, 0], hy: -.06 }], [.2, { hip: [0, 24, 0], ch: [10, 42, 0], hd: [0, -52, 0], aR: [-4, 112, -80], fR: [-6, 0, 0], hR: [84, 0, 0], aL: [28, 0, 34] }, 'o'], [.46, { ch: [8, 30, 0], aR: [0, 96, -62], fR: [-30, 0, 0] }]] },
  s2: { keys: [[.08, { hip: [0, 22, 0], ch: [6, 40, 0], hd: [0, -48, 0], aR: [-10, 122, -76], fR: [-52, 0, 0], hR: [60, 0, 0], aL: [20, 0, 26], tL: [-30, 0, 0], sL: [30, 0, 0], tR: [22, 0, -4], sR: [18, 0, 0], hy: -.06 }], [.19, { hip: [0, -22, 0], ch: [6, -44, 0], hd: [0, 50, 0], aR: [-6, -34, -88], fR: [-4, 0, 0], hR: [84, 0, 0], aL: [-30, 0, 26], fL: [-54, 0, 0] }, 'o'], [.46, { ch: [6, -34, 0], aR: [0, -26, -66], fR: [-26, 0, 0] }]] },
  s3: { keys: [[.13, { hip: [-8, -14, 0], ch: [-20, -16, 0], hd: [14, 24, 0], aR: [-206, 0, -10], fR: [-42, 0, 0], hR: [58, 0, 0], aL: [-176, 0, 14], fL: [-54, 0, 0], tL: [-52, 0, 0], sL: [62, 0, 0], tR: [16, 0, 0], sR: [30, 0, 0], hy: .1 }], [.25, { hip: [16, 10, 0], ch: [40, 10, 0], hd: [-34, -10, 0], aR: [-38, 8, 4], fR: [-4, 0, 0], hR: [78, 0, 0], aL: [-34, 0, 4], tL: [-56, 0, 0], sL: [60, 0, 0], tR: [32, 0, 0], sR: [26, 0, 0], hy: -.2 }, 'o'], [.64, { ch: [26, 6, 0], hy: -.13 }]] },
  slam: { keys: [[.18, { hip: [-6, 0, 0], ch: [-16, 0, 0], hd: [10, 0, 0], aR: [-166, 0, -14], fR: [-34, 0, 0], hR: [30, 0, 0], aL: [-150, 0, 14], fL: [-50, 0, 0], tL: [-20, 0, 0], sL: [40, 0, 0], tR: [-10, 0, 0], sR: [44, 0, 0], hy: .16 }], [.3, { hip: [10, 0, 0], ch: [32, 0, 0], hd: [-24, 0, 0], aR: [-52, 0, -8], fR: [-18, 0, 0], hR: [92, 0, 0], aL: [-48, 0, 10], fL: [-40, 0, 0], tL: [-66, 0, 8], sL: [78, 0, 0], tR: [-36, 0, -8], sR: [78, 0, 0], hy: -.27 }, 'o'], [.72, { hy: -.18 }]] },
  p1: { keys: [[.05, { hip: [0, 10, 0], ch: [8, 20, 0], aL: [-40, -8, 10], fL: [-110, 0, 0] }], [.11, { hip: [0, -26, 0], ch: [10, -38, 0], hd: [-6, 58, 0], aL: [-88, 14, 0], fL: [-2, 0, 0], aR: [-20, 14, -10], fR: [-116, 0, 0], tL: [-40, 0, 0], sL: [36, 0, 0], tR: [26, 0, 0], sR: [18, 0, 0], hy: -.08 }, 'o'], [.32, { fL: [-30, 0, 0] }]] },
  p2: { keys: [[.05, { ch: [8, -30, 0], aR: [-20, 10, -12], fR: [-116, 0, 0] }], [.12, { hip: [0, 24, 0], ch: [12, 44, 0], hd: [-8, -58, 0], aR: [-88, -16, 0], fR: [-2, 0, 0], aL: [-44, -8, 8], fL: [-112, 0, 0], tL: [-40, 0, 0], sL: [40, 0, 0], tR: [32, 0, 0], sR: [12, 0, 0], hy: -.09 }, 'o'], [.34, { fR: [-30, 0, 0] }]] },
  p3: { keys: [[.1, { hip: [6, -30, 0], sp: [14, 0, 0], ch: [14, -34, 0], hd: [-16, 48, 0], aR: [28, 0, -14], fR: [-92, 0, 0], tL: [-54, 0, 0], sL: [74, 0, 0], tR: [-12, 0, 0], sR: [66, 0, 0], hy: -.22 }], [.21, { hip: [-6, 30, 0], sp: [-6, 0, 0], ch: [-14, 44, 0], hd: [6, -44, 0], aR: [-146, -10, 0], fR: [-44, 0, 0], aL: [18, 0, 22], fL: [-70, 0, 0], tL: [-10, 0, 0], sL: [14, 0, 0], tR: [20, 0, 0], sR: [8, 0, 0], hy: .06 }, 'o'], [.56, { hy: -.02 }]] },
  cleaveUp: { keys: [[.1, { hip: [6, -28, 0], ch: [22, -46, 0], hd: [-16, 60, 0], aR: [18, -30, -50], fR: [-40, 0, 0], hR: [60, 0, 0], aL: [-20, 0, 20], tL: [-50, 0, 0], sL: [56, 0, 0], tR: [20, 0, 0], sR: [40, 0, 0], hy: -.18 }], [.2, { hip: [-4, 34, 0], ch: [-12, 48, 0], hd: [8, -60, 0], aR: [-54, 116, -70], fR: [-4, 0, 0], hR: [84, 0, 0], aL: [34, 0, 44], tL: [-34, 0, 0], sL: [22, 0, 0], tR: [32, 0, 0], sR: [8, 0, 0], hy: 0 }, 'o'], [.6, { ch: [-4, 36, 0] }]] },
  wheel: { keys: [[.1, { ch: [-18, 0, 0], aR: [-190, 0, -6], fR: [-20, 0, 0], hR: [70, 0, 0], aL: [-180, 0, 10], fL: [-40, 0, 0], tL: [-70, 0, 0], sL: [90, 0, 0], tR: [-40, 0, 0], sR: [90, 0, 0] }], [.62, { hip: [360, 0, 0], ch: [26, 0, 0], aR: [-70, 0, 0], hR: [80, 0, 0], aL: [-66, 0, 6] }, 'l'], [.7, { hip: [370, 0, 0], ch: [34, 0, 0], hd: [-30, 0, 0], aR: [-36, 0, 0], tL: [-62, 0, 6], sL: [80, 0, 0], tR: [10, 0, -6], sR: [66, 0, 0], hy: -.24 }, 'o'], [.95, { hip: [364, 0, 0], hy: -.1 }]] },
  flick: { keys: [[.08, { hip: [0, -10, 0], ch: [0, -14, 0], hd: [0, 20, 0], aR: [-60, 30, -30], fR: [-60, 0, 0], hR: [30, 0, 0] }], [.15, { ch: [0, 8, 0], hd: [0, -6, 0], aR: [-72, 0, -46], fR: [-6, 0, 0], hR: [86, 0, 0], aL: [6, 0, 9], fL: [-20, 0, 0] }, 'o'], [.62, { aR: [-40, 0, -34], hd: [-6, 6, 0] }]] },
  awaken: { keys: [[.26, { sp: [22, 0, 0], ch: [22, 0, 0], hd: [18, 0, 0], aL: [-36, -40, 10], fL: [-100, 0, 0], aR: [-36, 40, -10], fR: [-100, 0, 0], tL: [-34, 8, 6], sL: [50, 0, 0], tR: [-20, -8, -6], sR: [50, 0, 0], hy: -.16 }], [.38, { sp: [-14, 0, 0], ch: [-20, 0, 0], hd: [-24, 0, 0], aL: [18, 0, 46], fL: [-26, 0, 0], aR: [18, 0, -46], fR: [-26, 0, 0], hR: [40, 0, 0], tL: [-14, 12, 10], sL: [22, 0, 0], tR: [-10, -12, -10], sR: [22, 0, 0], hy: -.06 }, 'o'], [.95, { hd: [-14, 0, 0] }]] },
  volley: { keys: [[.08, { ch: [0, -24, 0], hd: [0, 24, 0], aL: [-92, 6, 4], fL: [-4, 0, 0], aR: [-40, 0, -14], fR: [-70, 0, 0] }], [.2, { ch: [0, 24, 0], hd: [0, -24, 0], aL: [-50, 0, 10], fL: [-70, 0, 0], aR: [-92, -6, -4], fR: [-4, 0, 0], hR: [60, 0, 0] }, 'o'], [.32, { ch: [0, -24, 0], hd: [0, 24, 0], aL: [-92, 6, 4], fL: [-4, 0, 0], aR: [-40, 0, -14], fR: [-70, 0, 0] }, 'o'], [.44, { ch: [0, 24, 0], hd: [0, -24, 0], aL: [-50, 0, 10], fL: [-70, 0, 0], aR: [-92, -6, -4], fR: [-4, 0, 0] }, 'o'], [.58, { ch: [0, -14, 0], hd: [0, 14, 0], aL: [-92, 6, 4], fL: [-4, 0, 0], aR: [-46, 0, -14] }, 'o'], [.75, {}]] },
  stomp: { keys: [[.16, { ch: [-12, 0, 0], hd: [4, 0, 0], tR: [-96, 0, 0], sR: [84, 0, 0], tL: [4, 0, 0], sL: [8, 0, 0], aL: [-30, 0, 40], fL: [-40, 0, 0], aR: [-60, 0, -40], fR: [-40, 0, 0], hy: .05 }], [.27, { hip: [8, 0, 0], ch: [28, 0, 0], hd: [-26, 0, 0], tR: [-58, 0, -6], sR: [56, 0, 0], tL: [26, 0, 6], sL: [44, 0, 0], aL: [-66, 0, 24], fL: [-10, 0, 0], aR: [30, 0, -40], fR: [-24, 0, 0], hR: [60, 0, 0], hy: -.24 }, 'o'], [.85, { hy: -.18 }]] },
  floatCast: { keys: [[.2, { sp: [-6, 0, 0], ch: [-10, 0, 0], hd: [6, 0, 0], aL: [-40, 0, 70], fL: [-30, 0, 0], aR: [-40, 0, -70], fR: [-30, 0, 0], hR: [20, 0, 0], tL: [-24, 0, 4], sL: [46, 0, 0], oL: [30, 0, 0], tR: [6, 0, -4], sR: [26, 0, 0], oR: [36, 0, 0] }], [.36, { ch: [6, -10, 0], aL: [-94, 10, 10], fL: [-6, 0, 0] }, 'o'], [1.35, { ch: [8, -10, 0] }], [1.5, { aL: [-20, 0, 12], tL: [-20, 0, 0], sL: [40, 0, 0], hy: -.08 }]] },
  collide: { keys: [[.2, { ch: [0, 0, 0], aL: [-60, 0, 78], fL: [-20, 0, 0], aR: [-60, 0, -78], fR: [-20, 0, 0], tL: [-20, 0, 6], sL: [26, 0, 0], tR: [16, 0, -6], sR: [22, 0, 0], hy: -.05 }], [.84, { ch: [10, 0, 0], aL: [-88, -24, 8], fL: [-24, 0, 0], aR: [-88, 24, -8], fR: [-24, 0, 0] }], [.95, { hip: [6, -14, 0], ch: [12, -28, 0], hd: [-8, 42, 0], aL: [-92, 24, 4], fL: [0, 0, 0], hL: [-70, 0, 0], aR: [16, 0, -26], fR: [-40, 0, 0], tL: [-46, 0, 0], sL: [44, 0, 0], tR: [34, 0, 0], sR: [10, 0, 0], hy: -.14 }, 'o'], [2.0, { ch: [6, -28, 0], hy: -.12 }], [2.15, {}]] },
  flurry: { keys: Array.from({ length: 15 }, (_, i) => [.04 + i * .062, i % 2 ? { hip: [4, 14, 0], ch: [14, 34, 0], hd: [-14, -44, 0], aR: [-90 + (i % 3) * 9, -12, 0], fR: [-2, 0, 0], aL: [-40, -8, 10], fL: [-112, 0, 0], tL: [-46, 0, 0], sL: [44, 0, 0], tR: [30, 0, 0], sR: [14, 0, 0], hy: -.11 } : { hip: [4, -14, 0], ch: [14, -34, 0], hd: [-14, 44, 0], aL: [-90 + (i % 3) * 9, 12, 0], fL: [-2, 0, 0], aR: [-40, 8, -10], fR: [-112, 0, 0] }, 'o']) },
  voltDash: { keys: [[.09, { sp: [30, 0, 0], ch: [22, -30, 0], hd: [-40, 24, 0], aR: [52, 0, -20], fR: [-16, 0, 0], aL: [-50, 0, 10], fL: [-60, 0, 0], tL: [-88, 0, 0], sL: [84, 0, 0], tR: [36, 0, 0], sR: [30, 0, 0], hy: -.27 }], [.4, { tL: [-80, 0, 0] }], [.47, { sp: [10, 0, 0], ch: [12, 40, 0], hd: [-14, -46, 0], aR: [-92, -10, 0], fR: [0, 0, 0], hR: [-74, 0, 0], aL: [30, 0, 24], tL: [-58, 0, 0], sL: [56, 0, 0], tR: [40, 0, 0], sR: [10, 0, 0], hy: -.18 }, 'o'], [.85, { hy: -.13 }]] },
  straight: { keys: [[.13, { hip: [4, -34, 0], ch: [10, -42, 0], hd: [-10, 66, 0], aR: [34, 0, -20], fR: [-120, 0, 0], aL: [-80, 0, 6], fL: [-20, 0, 0], tL: [-40, 0, 0], sL: [60, 0, 0], tR: [6, 0, 0], sR: [54, 0, 0], hy: -.17 }], [.24, { hip: [8, 30, 0], ch: [14, 48, 0], hd: [-14, -70, 0], aR: [-90, -20, 0], fR: [0, 0, 0], aL: [24, 0, 16], fL: [-110, 0, 0], tL: [-62, 0, 0], sL: [58, 0, 0], tR: [44, 0, 0], sR: [6, 0, 0], hy: -.2 }, 'o'], [.72, { hy: -.15 }]] },
  // enemy + shared
  claw: { keys: [[.4, { sp: [4, -20, 0], ch: [-6, -34, 0], hd: [0, 40, 0], aR: [-150, 0, -40], fR: [-60, 0, 0], aL: [-10, 0, 20], fL: [-50, 0, 0], hy: 0 }], [.52, { sp: [26, 14, 0], ch: [30, 34, 0], hd: [-34, -30, 0], aR: [-40, 30, 10], fR: [-10, 0, 0], tL: [-40, 0, 0], sL: [50, 0, 0], hy: -.14 }, 'o'], [1.15, { hy: -.1 }]] },
  groundCast: { keys: [[.5, { sp: [-6, 0, 0], ch: [-14, 0, 0], hd: [-10, 0, 0], aR: [-170, 0, -20], fR: [-20, 0, 0], aL: [-170, 0, 20], fL: [-20, 0, 0], hy: 0 }], [.68, { sp: [40, 0, 0], ch: [30, 0, 0], hd: [-40, 0, 0], aR: [-60, 0, -10], fR: [0, 0, 0], aL: [-60, 0, 10], fL: [0, 0, 0], tL: [-70, 0, 0], sL: [100, 0, 0], tR: [-50, 0, 0], sR: [110, 0, 0], hy: -.36 }, 'o'], [1.5, { hy: -.3 }]] },
  pounce: { keys: [[.45, { sp: [36, 0, 0], ch: [20, 0, 0], hd: [-40, 0, 0], aL: [40, 0, 30], fL: [-40, 0, 0], aR: [40, 0, -30], fR: [-40, 0, 0], tL: [-70, 0, 0], sL: [100, 0, 0], tR: [-30, 0, 0], sR: [96, 0, 0], hy: -.3 }], [.62, { sp: [50, 0, 0], ch: [10, 0, 0], hd: [-50, 0, 0], aL: [-150, 0, 20], fL: [-10, 0, 0], aR: [-150, 0, -20], fR: [-10, 0, 0], tL: [20, 0, 0], sL: [20, 0, 0], tR: [36, 0, 0], sR: [20, 0, 0], hy: -.1 }, 'o'], [1.35, { sp: [30, 0, 0], hy: -.2 }]] },
  heavySlam: { keys: [[.55, { hip: [-6, 0, 0], ch: [-24, -10, 0], hd: [10, 10, 0], aR: [-200, 0, -8], fR: [-50, 0, 0], hR: [50, 0, 0], aL: [-186, 0, 10], fL: [-60, 0, 0], tL: [-30, 0, 0], sL: [30, 0, 0], tR: [14, 0, 0], sR: [20, 0, 0], hy: .02 }], [.78, { hip: [14, 0, 0], ch: [44, 0, 0], hd: [-34, 0, 0], aR: [-44, 0, 4], fR: [0, 0, 0], hR: [82, 0, 0], aL: [-40, 0, 0], fL: [-10, 0, 0], tL: [-70, 0, 0], sL: [76, 0, 0], tR: [30, 0, 0], sR: [40, 0, 0], hy: -.26 }, 'o'], [1.6, { hy: -.18 }]] },
  s1slow: { keys: [[.44, { hip: [0, -26, 0], ch: [4, -50, 0], hd: [0, 66, 0], aR: [-6, -54, -84], fR: [-46, 0, 0], hR: [58, 0, 0], aL: [-34, 0, 18], fL: [-60, 0, 0], tL: [-32, 0, 0], sL: [30, 0, 0], tR: [22, 0, -4], sR: [20, 0, 0], hy: -.08 }], [.62, { hip: [0, 30, 0], ch: [10, 48, 0], hd: [0, -60, 0], aR: [-4, 116, -80], fR: [-6, 0, 0], hR: [84, 0, 0], aL: [28, 0, 34] }, 'o'], [1.25, {}]] },
  s2slow: { keys: [[.34, { hip: [0, 26, 0], ch: [8, 44, 0], hd: [0, -56, 0], aR: [-10, 128, -70], fR: [-60, 0, 0], hR: [60, 0, 0], aL: [-30, -40, 10], fL: [-70, 0, 0], tL: [-34, 0, 0], sL: [44, 0, 0], tR: [22, 0, 0], sR: [36, 0, 0], hy: -.13 }], [.5, { hip: [0, -26, 0], ch: [6, -48, 0], hd: [0, 60, 0], aR: [-6, -36, -88], fR: [-4, 0, 0], hR: [84, 0, 0], aL: [-10, 0, 26] }, 'o'], [1.05, {}]] },
  boss3: { keys: [[.36, { hip: [0, -28, 0], ch: [4, -50, 0], hd: [0, 66, 0], aR: [-6, -54, -84], fR: [-46, 0, 0], hR: [58, 0, 0], aL: [-34, 0, 18], tL: [-34, 0, 0], sL: [34, 0, 0], tR: [22, 0, -4], sR: [24, 0, 0], hy: -.09 }], [.55, { hip: [0, 30, 0], ch: [10, 48, 0], hd: [0, -60, 0], aR: [-10, 122, -80], fR: [-10, 0, 0], hR: [84, 0, 0], aL: [28, 0, 34] }, 'o'], [.84, { ch: [6, 54, 0], fR: [-50, 0, 0] }], [1.0, { hip: [0, -28, 0], ch: [6, -48, 0], hd: [0, 62, 0], aR: [-20, -36, -88], fR: [-4, 0, 0], aL: [-10, 0, 30] }, 'o'], [1.75, {}]] },
  thrust: { keys: [[.44, { hip: [4, -46, 0], ch: [8, -40, 0], hd: [-6, 74, 0], aR: [38, 0, -26], fR: [-96, 0, 0], hR: [58, 0, 0], aL: [-70, 0, 6], fL: [-20, 0, 0], tL: [-40, 0, 0], sL: [50, 0, 0], tR: [20, 0, 0], sR: [44, 0, 0], hy: -.15 }], [.58, { hip: [8, 26, 0], ch: [14, 40, 0], hd: [-12, -56, 0], aR: [-88, -10, 0], fR: [-2, 0, 0], hR: [88, 0, 0], aL: [26, 0, 20], tL: [-66, 0, 0], sL: [60, 0, 0], tR: [44, 0, 0], sR: [8, 0, 0], hy: -.2 }, 'o'], [1.3, { hy: -.14 }]] },
  cast: { keys: [[.35, { ch: [-6, -16, 0], hd: [0, 12, 0], aL: [-120, 0, 22], fL: [-60, 0, 0], aR: [10, 0, -18], hy: -.02 }], [.5, { ch: [8, -24, 0], hd: [-4, 24, 0], aL: [-92, 14, 4], fL: [-4, 0, 0], hL: [-60, 0, 0], tL: [-30, 0, 0], sL: [30, 0, 0], tR: [20, 0, 0], sR: [20, 0, 0], hy: -.07 }, 'o'], [1.2, {}], [1.5, { aL: [-10, 0, 10] }]] },
  gaze: { keys: [[.7, { sp: [10, 0, 0], ch: [12, 0, 0], hd: [16, 0, 0], aL: [10, 0, 24], aR: [10, 0, -24], hy: -.04 }], [.96, { sp: [-6, 0, 0], ch: [-12, 0, 0], hd: [-18, 0, 0], aL: [10, 0, 44], aR: [10, 0, -44], hy: 0 }, 'o'], [1.6, {}]] },
  stance: { keys: [[.12, { hip: [0, -46, 0], ch: [8, -20, 0], hd: [-6, 64, 0], aR: [-30, 60, -14], fR: [-84, 0, 0], hR: [90, 0, 0], aL: [-24, -50, 12], fL: [-86, 0, 0], tL: [-44, 0, 0], sL: [56, 0, 0], tR: [18, 0, 0], sR: [48, 0, 0], hy: -.17 }, 'o'], [1.9, {}]] },
  levitate: { keys: [[.5, { sp: [-8, 0, 0], ch: [-14, 0, 0], hd: [10, 0, 0], aR: [-184, 0, -22], fR: [-8, 0, 0], hR: [60, 0, 0], aL: [-184, 0, 22], fL: [-8, 0, 0], tL: [-18, 0, 4], sL: [40, 0, 0], oL: [34, 0, 0], tR: [8, 0, -4], sR: [24, 0, 0], oR: [40, 0, 0] }], [2.75, {}], [2.95, { ch: [40, 0, 0], hd: [-16, 0, 0], aR: [-50, 0, -10], aL: [-50, 0, 10], tL: [-40, 0, 0], sL: [70, 0, 0] }, 'o'], [4.3, {}]] },
  counter: { keys: [[.02, { ch: [-16, 0, 0], aR: [-196, 0, -8], fR: [-30, 0, 0], hR: [60, 0, 0] }], [.34, { ch: [-20, -10, 0] }], [.44, { hip: [12, 0, 0], ch: [42, 0, 0], hd: [-30, 0, 0], aR: [-40, 0, 4], fR: [0, 0, 0], hR: [80, 0, 0], tL: [-64, 0, 0], sL: [64, 0, 0], tR: [34, 0, 0], sR: [30, 0, 0], hy: -.22 }, 'o'], [1, {}]] },
  stagger: { keys: [[.07, { sp: [-20, 0, 0], ch: [-26, 14, 0], hd: [-22, 0, 0], aL: [-40, 0, 50], fL: [-40, 0, 0], aR: [-34, 0, -50], fR: [-44, 0, 0], tL: [-30, 0, 0], sL: [36, 0, 0], tR: [14, 0, 0], sR: [30, 0, 0], hy: -.08 }, 'o'], [.5, { sp: [6, 0, 0], ch: [8, 0, 0], hd: [10, 0, 0], hy: -.12 }]] },
  dead: { keys: [[.3, { sp: [30, 0, 0], ch: [30, 0, 0], hd: [30, 0, 0], tL: [-50, 0, 0], sL: [110, 0, 0], tR: [-20, 0, 0], sR: [100, 0, 0], hy: -.42 }], [1.4, { sp: [50, 0, 0], ch: [40, 0, 0], hy: -.52 }]] },
  jump: { keys: [[.1, { sp: [8, 0, 0], ch: [6, 0, 0], hd: [-8, 0, 0], aL: [-46, 0, 26], fL: [-50, 0, 0], aR: [-30, 0, -34], fR: [-46, 0, 0], tL: [-74, 0, 4], sL: [88, 0, 0], oL: [24, 0, 0], tR: [-14, 0, -3], sR: [46, 0, 0], oR: [30, 0, 0] }, 'o'], [.5, { sp: [12, 0, 0], ch: [8, 0, 0], hd: [-6, 0, 0], aL: [-24, 0, 44], fL: [-34, 0, 0], aR: [-16, 0, -46], fR: [-34, 0, 0], tL: [-40, 0, 4], sL: [44, 0, 0], oL: [14, 0, 0], tR: [-20, 0, -3], sR: [34, 0, 0], oR: [16, 0, 0] }]] },
  dash: { keys: [[.04, { sp: [24, 0, 0], ch: [18, 0, 0], hd: [-30, 0, 0], aL: [50, 0, 18], fL: [-20, 0, 0], aR: [56, 0, -18], fR: [-16, 0, 0], tL: [-66, 0, 0], sL: [60, 0, 0], tR: [40, 0, 0], sR: [40, 0, 0], hy: -.2 }, 'o'], [.3, {}]] },
  aura: { keys: [[.8, { sp: [6, 0, 0], ch: [8, 0, 0], hd: [20, 0, 0], aL: [6, 0, 14], aR: [6, 0, -14] }], [1.5, { sp: [-6, 0, 0], ch: [-14, 0, 0], hd: [-12, 0, 0], aL: [14, 0, 40], fL: [-20, 0, 0], aR: [-20, -20, -56], fR: [-6, 0, 0], hR: [70, 0, 0] }, 'o'], [4, {}]] },
  grab: { keys: [[.5, { sp: [40, 0, 0], ch: [34, 0, 0], hd: [-10, 0, 0], aR: [-60, 0, 0], fR: [-10, 0, 0], tL: [-80, 0, 0], sL: [110, 0, 0], tR: [-30, 0, 0], sR: [110, 0, 0], hy: -.4 }], [1.4, { hy: -.4 }], [1.9, { sp: [0, 0, 0], ch: [0, 0, 0], hd: [0, 0, 0], tL: [0, 0, 0], sL: [0, 0, 0], tR: [0, 0, 0], sR: [0, 0, 0], aR: [-70, 0, 0], fR: [-60, 0, 0], hy: 0 }]] },
};
for (const c of Object.values(CLIPS)) { const all = new Set(); c.keys.forEach(k => Object.keys(k[1]).forEach(b => b !== 'hy' && all.add(b))); c.bones = [...all]; let prev = {}; c.full = c.keys.map(([t, p, e]) => { const o = { t, e, hy: p.hy ?? prev.hy ?? 0 }; for (const b of c.bones) o[b] = p[b] || prev[b] || [0, 0, 0]; return prev = o; }); }
function sampleClip(c, t, out) {
  const K = c.full; let i = 0; while (i < K.length - 1 && K[i + 1].t <= t) i++;
  const a = K[i], b = t < K[0].t ? a : K[Math.min(i + 1, K.length - 1)], q = b.t > a.t ? clamp((t - a.t) / (b.t - a.t)) : 1, e = b.e === 'o' ? outCubic(q) : b.e === 'l' ? q : q * q * (3 - 2 * q);
  for (const k of c.bones) { const A = a[k], B = b[k]; out[k] = [lerp(A[0], B[0], e), lerp(A[1], B[1], e), lerp(A[2], B[2], e)]; } out.hy = lerp(a.hy, b.hy, e); return out;
}
const LEG = new Set(['tL', 'sL', 'oL', 'tR', 'sR', 'oR']), _e = new THREE.Euler(), _q = new THREE.Quaternion(), _p = v3(), _p2 = v3();

/* clip key -> VRM humanoid bone */
const VRM_BONE = { hip: 'hips', sp: 'spine', ch: 'chest', nk: 'neck', hd: 'head', aL: 'leftUpperArm', fL: 'leftLowerArm', hL: 'leftHand', aR: 'rightUpperArm', fR: 'rightLowerArm', hR: 'rightHand', tL: 'leftUpperLeg', sL: 'leftLowerLeg', oL: 'leftFoot', tR: 'rightUpperLeg', sR: 'rightLowerLeg', oR: 'rightFoot' };
/* the skeleton the clips were authored on, in T-pose: [bone, parent, offset] */
const CLIP_RIG = [['hip', null, 0, .95, 0], ['sp', 'hip', 0, .11, 0], ['ch', 'sp', 0, .16, 0], ['nk', 'ch', 0, .25, 0], ['hd', 'nk', 0, .08, 0], ['aL', 'ch', .178, .205, 0], ['fL', 'aL', .275, 0, 0], ['hL', 'fL', .25, 0, 0], ['aR', 'ch', -.178, .205, 0], ['fR', 'aR', -.275, 0, 0], ['hR', 'fR', -.25, 0, 0], ['tL', 'hip', .092, -.02, 0], ['sL', 'tL', 0, -.43, 0], ['oL', 'sL', 0, -.41, 0], ['tR', 'hip', -.092, -.02, 0], ['sR', 'tR', 0, -.43, 0], ['oR', 'sR', 0, -.41, 0]];
const CLIP_LEGS = ['L', 'R'].map(s => ['t', 's', 'o'].map(k => v3(...CLIP_RIG.find(b => b[0] === k + s).slice(2))));
/* clips have the arms hanging at rest, VRM has them level: A maps one onto the other */
const ARM = { L: new THREE.Quaternion().setFromAxisAngle(AZ, -Math.PI / 2), R: new THREE.Quaternion().setFromAxisAngle(AZ, Math.PI / 2) };
const ARM_INV = { L: ARM.L.clone().invert(), R: ARM.R.clone().invert() }, HALF_TURN = new THREE.Quaternion(0, 1, 0, 0);
const ankleY = (leg, hip, t, s) => _p2.copy(leg[2]).applyQuaternion(s).add(leg[1]).applyQuaternion(t).add(leg[0]).applyQuaternion(hip).y;

/* VRoid material names say which part they cover; MODEL_DATA `tint` grades those parts */
const MAT_PARTS = [['eye', /EyeIris|EyeHighlight/i], ['hair', /hair/i], ['cloth', /cloth/i], ['skin', /skin/i], ['face', /_face/i]];
function partTint(name = '', tint) { const [c, sat, gain] = tint?.[MAT_PARTS.find(p => p[1].test(name))?.[0]] || ['#fff', 1, 1]; return { uTint: { value: new C3(c).multiplyScalar(gain) }, uSat: { value: sat } }; }

/* socket name -> clip key, then VRM humanoid bones to try first */
const SOCKET_BONE = { rightHand: ['hR', 'rightHand'], leftHand: ['hL', 'leftHand'], leftForearm: ['fL', 'leftLowerArm'], rightForearm: ['fR', 'rightLowerArm'], spine2: ['ch', 'upperChest', 'chest', 'spine'], chest: ['ch', 'chest', 'spine'], head: ['hd', 'head'], neck: ['nk', 'neck', 'head'], hips: ['hip', 'hips'] };

class Character {
  constructor(vrm, cfg) {
    this.cfg = cfg; this.vrm = vrm; this.isPlaceholder = !vrm; this.h = cfg.h || 1; this.root = new THREE.Group(); this.bones = {}; this.q = {}; this.weapons = [];
    this.flip = vrm?.meta?.metaVersion === '0'; // VRM 0.x models face -z
    this.dis = { value: 0 }; this.flash = 0; this.fx = { uFlash: { value: 0 }, uFlashC: { value: new C3(1.05, 1.05, 1.05) }, uDis: this.dis, uDisC: { value: new C3('#a060ff') } };
    if (vrm) this.attachVRM(vrm); else this.attachCapsule(cfg);
    this.root.add(this.model); this.model.scale.setScalar(this.scale);
    for (const k in VRM_BONE) this.q[k] = new THREE.Quaternion();
    const B = this.bones, turn = o => { const v = o.clone(); if (this.flip) { v.x *= -1; v.z *= -1; } return v; };
    this.hipRest = B.hip.position.clone(); this.legs = ['L', 'R'].map(s => ['t', 's', 'o'].map(k => turn(B[k + s].position))); this.ankleRest = this.legs.map(l => this.hipRest.y + l[0].y + l[1].y + l[2].y);
    this.phase = rand(TAU); this.clip = null; this.clipName = null; this.ct = 0; this.cspeed = 1; this.pose = {}; this.idle = cfg.idle || 'idleStand'; this.runStyle = cfg.run || 'pump'; this.blinkT = rand(1, 4); this.lastPos = v3(NaN);
    this.sockets = {}; this.worn = []; this.wornIds = ''; this.grip(false); if (cfg.weapon) this.setWeapon(cfg.weapon);
    this.update(1, 0); vrm?.springBoneManager?.reset();
    // after that first update only materials with moving textures need another one
    if (vrm?.materials) vrm.materials = vrm.materials.filter(m => m.uvAnimationScrollXSpeedFactor || m.uvAnimationScrollYSpeedFactor || m.uvAnimationRotationSpeedFactor);
  }
  attachVRM(vrm) {
    this.model = vrm.scene; VRMUtils.rotateVRM0(vrm); this.mats = new Set();
    for (const k in VRM_BONE) this.bones[k] = vrm.humanoid.getNormalizedBoneNode(VRM_BONE[k]);
    joinPieces(vrm.scene); vrm.scene.traverse(o => { if (!o.isMesh) return; o.castShadow = !o.morphTargetInfluences?.length; o.receiveShadow = false; cullable(o); for (const m of [o.material].flat()) { hookMaterial(m, { ...this.fx, ...partTint(m.name, this.cfg.tint) }); this.mats.add(m); } });
    // springs feel only part of the run speed, or a 6 m/s sprint holds long hair out flat
    this.air = new THREE.Object3D(); for (const j of vrm.springBoneManager?.joints || []) if (!j.center) j.center = this.air;
    vrm.humanoid.getRawBoneNode('head').scale.setScalar(this.cfg.head ?? .83); this.lids = this.cfg.lids || 0; vrm.expressionManager?.setValue('angry', (this.cfg.brow || 0) * .5);
    vrm.scene.updateMatrixWorld(true); this.scale = 1.5 * this.h / this.bones.hd.getWorldPosition(_p).y; // head bone height decides the size, so hair and ears never do
  }
  /* Diagnostic stand-in until the model file exists: a see-through capsule at the character's exact
     height. Its invisible joints still carry the weapon through every clip. */
  attachCapsule(cfg) {
    this.model = new THREE.Group(); this.scale = this.h; for (const [n, p, x, y, z] of CLIP_RIG) { const o = new THREE.Object3D(); o.position.set(x, y, z); (p ? this.bones[p] : this.model).add(o); this.bones[n] = o; }
    const H = (cfg.heightM || this.h * 1.72) / this.scale, m = new THREE.MeshToonMaterial({ color: cfg.color || '#8a8f9c', transparent: true, opacity: .34, depthWrite: false }), c = new THREE.Mesh(new THREE.CapsuleGeometry(.24, H - .48, 8, 24), m);
    hookMaterial(m, { ...this.fx, ...partTint() }); this.mats = new Set([m]); c.position.y = H / 2 - .95; this.bones.hip.add(c); this.capsule = c;
  }
  finger(side, name) { return this.vrm?.humanoid.getNormalizedBoneNode(side + name) || null; }
  /* curls the fingers: closed around a hilt, or relaxed */
  grip(closed) {
    if (!this.vrm) return;
    for (const [side, s] of [['left', -1], ['right', 1]]) {
      const shut = closed === true || closed === side, set = (n, y, z) => { const b = this.finger(side, n); if (b) { b.quaternion.setFromEuler(_e.set(0, y * DEG, z * DEG)); if (this.flip) { b.quaternion.x *= -1; b.quaternion.z *= -1; } } };
      ['Index', 'Middle', 'Ring', 'Little'].forEach((f, i) => { const a = shut ? [72, 88, 52] : [14 + i * 5, 20 + i * 4, 12]; ['Proximal', 'Intermediate', 'Distal'].forEach((j, k) => set(f + j, 0, s * a[k])); });
      set('ThumbMetacarpal', -s * (shut ? 22 : 6), s * (shut ? 24 : 6)); set('ThumbProximal', -s * (shut ? 26 : 8), 0); set('ThumbDistal', -s * (shut ? 38 : 10), 0);
    }
  }
  /* A socket is a frame in metres on a bone, the same on every rig. Arm sockets use the axes of an arm
     hanging at the side: +z forward out of the fist, -y along the fingers. The others use the body's axes. */
  socket(name) {
    if (this.sockets[name]) return this.sockets[name]; const [key, ...tries] = SOCKET_BONE[name] || SOCKET_BONE.hips, s = new THREE.Object3D(), side = { rightHand: 'R', leftHand: 'L', leftForearm: 'L', rightForearm: 'R' }[name];
    const bone = this.vrm ? tries.map(n => this.vrm.humanoid.getNormalizedBoneNode(n)).find(Boolean) || this.bones[key] : this.bones[key];
    if (side) s.quaternion.copy(ARM_INV[side]); if (this.flip) s.quaternion.premultiply(HALF_TURN); s.scale.setScalar(1 / this.scale); s.name = 'socket_' + name; bone.add(s); return this.sockets[name] = s;
  }
  /* the middle of the closed fist, in the hand socket's frame */
  palm(side) { const L = (this.finger(side, 'MiddleProximal')?.position.length() || .085 * this.h / this.scale) * this.scale; return _p.set((side === 'right' ? .03 : -.03) * this.h, -L * .92, 0); }
  /* world position of a socket plus an offset in metres: where a VFX_ANCHOR row points */
  anchor(name, out, offset = [0, 0, 0]) { return this.socket(name).localToWorld(out.set(...offset)); }
  /* Takes a WEAPON_DATA id or an asset id. Rows marked `dual` fill both hands at once. */
  setWeapon(id) {
    for (const w of this.weapons) dropProp(w); this.weapons = []; id = WEAPON_DATA[id]?.mesh || id; const row = ASSET.WEAPON_DATA[id]; this.want = id; if (!row) { this.grip(false); return; }
    if (!propKnown(row.file)) { loadProp(row).then(() => { if (this.want === id) this.setWeapon(id); }); return; }
    for (const [mount, side] of row.dual ? [[row, 'right'], [row.left, 'left']] : [[row, 'right']]) {
      const old = INTERIM && INTERIM_MESH[id] && !propReady(mount.file) && makeWeapon(INTERIM_MESH[id]), w = old || makeProp(row, mount, this.fx);
      if (old) { if (!row.dual) w.position.copy(this.palm(side)); w.scale.setScalar(this.h); for (const m of w.userData.mats) if (m.userData.u.uDis) m.userData.u.uDis = this.dis; }
      else { w.userData.origin = this.palm(side).clone(); seatProp(w); }
      this.socket(mount.bone).add(w); this.weapons.push(w);
    }
    this.grip(row.dual ? true : 'right');
  }
  /* worn accessories, by asset id */
  setAccessories(ids) {
    const key = ids.join(); if (key === this.wornIds) return; this.wornIds = key;
    for (const id of ids) if (!propKnown(ASSET.ACCESSORY_DATA[id].file)) { this.wornIds = ''; loadProp(ASSET.ACCESSORY_DATA[id]).then(() => this.setAccessories(ids)); return; }
    for (const w of this.worn) dropProp(w); this.worn = [];
    for (const id of ids) { const row = ASSET.ACCESSORY_DATA[id]; if (INTERIM && !propReady(row.file)) continue; const w = makeProp(row, row, this.fx); if (/Hand$/.test(row.bone)) w.userData.origin = v3(); seatProp(w); this.socket(row.bone).add(w); this.worn.push(w); }
  }
  /* applies edited offsets from the tables without rebuilding anything */
  reseat() { for (const w of [...this.weapons, ...this.worn]) if (w.userData.mount) seatProp(w); }
  /* boss phase: models with a phase-two glow in their table row brighten */
  setPhase() {}
  tip(which, out) { const w = this.weapons[0]; if (!w) return this.bones.hR.getWorldPosition(out); return w.localToWorld(out.set(0, 0, which ? w.userData.tip : w.userData.base)); }
  play(name, speed = 1) { this.clip = CLIPS[name] || null; this.clipName = name; this.ct = 0; this.cspeed = speed; }
  stop() { this.clip = null; this.clipName = null; }
  update(dt, speed = 0, opt = {}) {
    const P = {}, moving = speed > .25; this.phase += dt * (speed < 2.4 ? 3.2 + speed * 2.2 : 5.4 + speed * .98) * (moving ? 1 : 0); const t = G.t + this.root.id;
    sampleClip(CLIPS[this.idle], 0, P); const br = Math.sin(t * 1.9) * 1.6; P.ch = [...(P.ch || [0, 0, 0])]; P.ch[0] += br; for (const a of ['aL', 'aR']) { P[a] = [...(P[a] || [0, 0, 0])]; P[a][2] += (a === 'aL' ? 1 : -1) * br * .7; }
    if (moving) {
      const s = Math.sin(this.phase), c = Math.cos(this.phase), run = smooth(1.8, 4.2, speed), A = lerp(26, 52, run);
      P.hip = [lerp(1, 10, run), s * lerp(5, 9, run), 0]; P.sp = [lerp(1, 9, run), -s * 6, 0]; P.ch = [lerp(1, 7, run), -s * lerp(5, 12, run), 0]; P.hd = [lerp(0, -18, run), s * 4, 0];
      P.tL = [-A * s - lerp(3, 12, run), 0, 1]; P.sL = [lerp(8, 18, run) + Math.max(0, c) * lerp(44, 82, run), 0, 0]; P.oL = [s < 0 ? 18 * run : -6, 0, 0]; P.tR = [A * s - lerp(3, 12, run), 0, -1]; P.sR = [lerp(8, 18, run) + Math.max(0, -c) * lerp(44, 82, run), 0, 0]; P.oR = [s > 0 ? 18 * run : -6, 0, 0];
      const an = lerp(20, 44, run), ab = lerp(-14, -78, run); P.aL = [an * s, 0, 8]; P.fL = [ab, 0, 0]; P.aR = [-an * s, 0, -8]; P.fR = [ab, 0, 0]; if (this.runStyle === 'trail' && run > .4) { P.aR = [38 - s * 6, 0, -24]; P.fR = [-14, 0, 0]; P.hR = [62, 0, 0]; } P.hy = lerp(-.012, -.05, run) + Math.abs(c) * lerp(.02, .06, run);
      if (this.cfg.hunch) { P.sp[0] += 20; P.ch[0] += 16; P.hd[0] -= 30; }
    }
    let rate = 15;
    if (this.clip) { this.ct += dt * this.cspeed; const c = sampleClip(this.clip, this.ct, this.pose = {}); for (const b in c) { if (b === 'hy') { if (!(moving && opt.mobile)) P.hy = c.hy; continue; } if (moving && opt.mobile && LEG.has(b)) continue; P[b] = c[b]; } rate = 34; }
    const f = 1 - Math.exp(-rate * dt), Q = this.q;
    for (const k in Q) { const p = P[k]; if (p) _e.set(p[0] * DEG, p[1] * DEG, p[2] * DEG); else _e.set(0, 0, 0); _q.setFromEuler(_e); if (k === 'hip' && Math.abs(p?.[0] || 0) > 60) Q[k].copy(_q); else Q[k].slerp(_q, f); }
    this.hy = lerp(this.hy ?? 0, P.hy || 0, f); this.pushPose();
    // a jump in position is a teleport: settle hair and cloth instead of whipping them across the map
    const jumped = !(this.lastPos.distanceToSquared(this.root.position) <= 6); if (!jumped && this.air) { this.air.position.addScaledVector(_p.subVectors(this.root.position, this.lastPos), .65); this.air.updateMatrixWorld(); } this.lastPos.copy(this.root.position);
    this.flash = Math.max(0, this.flash - dt * 9); this.fx.uFlash.value = Math.min(1, this.flash);
    if (!this.vrm) { stepProps([...this.weapons, ...this.worn], Math.min(dt, .05), jumped); return; }
    this.blinkT -= dt; if (this.blinkT < -.13) this.blinkT = rand(1.6, 5); this.vrm.expressionManager?.setValue('blink', this.blinkT < 0 ? 1 : this.lids);
    if (jumped) { this.root.updateWorldMatrix(true, true); this.vrm.springBoneManager?.reset(); }
    this.vrm.update(Math.min(dt, .05)); stepProps([...this.weapons, ...this.worn], Math.min(dt, .05), jumped); // copies the pose to the mesh, then steps vrm.springBoneManager (hair, scarves, skirts), blink and outlines
  }
  pushPose() {
    const B = this.bones, Q = this.q;
    for (const k in Q) {
      const b = B[k]; if (!b) continue; const o = b.quaternion.copy(Q[k]), S = k[1];
      if (k === 'sp' && !B.ch) o.multiply(Q.ch);
      if (k === 'aL' || k === 'aR') o.multiply(ARM[S]); else if (k === 'fL' || k === 'fR' || k === 'hL' || k === 'hR') o.premultiply(ARM_INV[S]).multiply(ARM[S]);
      if (this.flip) { o.x *= -1; o.z *= -1; }
    }
    // keep the feet where the clip has them, whatever this model's leg proportions are
    const k = this.hipRest.y / .95; let want = 9, got = 9;
    for (const [i, s] of ['L', 'R'].entries()) { want = Math.min(want, .95 + this.hy + ankleY(CLIP_LEGS[i], Q.hip, Q['t' + s], Q['s' + s]) - .09); got = Math.min(got, this.hipRest.y + ankleY(this.legs[i], Q.hip, Q['t' + s], Q['s' + s]) - this.ankleRest[i]); }
    B.hip.position.set(this.hipRest.x, this.hipRest.y + Math.max(0, want) * k - got, this.hipRest.z);
  }
  dispose() { this.root.removeFromParent(); for (const w of [...this.weapons, ...this.worn]) dropProp(w); this.weapons = []; this.worn = []; if (this.vrm) VRMUtils.deepDispose(this.vrm.scene); else { this.capsule.geometry.dispose(); this.capsule.material.dispose(); } }
}

/* Interim mode only: loads a sample .vrm. The file is fetched once and parsed per instance. */
/* sample characters come with their hair in a hundred or more pieces. Pieces that share a material,
   a skeleton and a parent become one mesh: same picture, a fraction of the draw calls */
function joinPieces(root) {
  const sets = new Map(); root.updateMatrixWorld(true);
  root.traverse(o => { if (!o.isSkinnedMesh || o.morphTargetInfluences?.length || o.children.length) return; const m = [o.material].flat(), k = [m[0].uuid, m.length, o.skeleton.uuid, o.parent.uuid, o.matrix.elements.map(x => x.toFixed(5)), o.bindMatrix.elements.map(x => x.toFixed(5)), Object.keys(o.geometry.attributes).sort()].join('|'); if (!sets.has(k)) sets.set(k, []); sets.get(k).push(o); });
  for (const list of sets.values()) {
    if (list.length < 2) continue; const o = list[0], parts = list.map(x => { const g = x.geometry.clone(); g.clearGroups(); g.morphAttributes = {}; return g; }), g = mergeGeometries(parts); if (!g) continue;
    if (Array.isArray(o.material)) o.material.forEach((_, i) => g.addGroup(0, Infinity, i)); o.geometry = g; for (const x of list.slice(1)) x.removeFromParent();
  }
}
async function loadVRMCharacter(url, cfg = {}) {
  const buf = await fetchAsset(url, 'glTF', 'a placeholder capsule');
  if (buf) try {
    const gltf = await gltfLoader.parseAsync(buf.slice(0), ''), vrm = gltf.userData.vrm; if (!vrm) throw Error('it is a glTF file without VRM humanoid data');
    VRMUtils.removeUnnecessaryVertices(gltf.scene); VRMUtils.combineSkeletons(gltf.scene); return new Character(vrm, cfg);
  } catch (e) { console.error(`[Fractured Veil] ${url} could not be used: ${e.message}. Showing a placeholder capsule.`); }
  return new Character(null, cfg);
}

/* dialogue portraits are rendered from the same models, the first time somebody is about to speak */
const PORTRAITS = {};
async function makePortraits(want = Object.keys(SPEAKERS)) {
  const ids = [...new Set(want)].filter(id => SPEAKERS[id] && !PORTRAITS[id]); if (!ids.length) return; const cast = await Promise.all(ids.map(id => loadCharacter(SPEAKERS[id][2] || id)));
  const s = new THREE.Scene(); s.background = new C3(); const l = new THREE.DirectionalLight('#fff', 2.2); l.position.set(-1.5, 2, 4); s.add(l, new THREE.HemisphereLight('#cfd6ff', '#4a3040', 1.2)); const cam = new THREE.PerspectiveCamera(24, 176 / 214, .1, 10), cv = makeCanvas(352, 428), x = cv.getContext('2d'), size = renderer.getSize(new THREE.Vector2()), pr = renderer.getPixelRatio(); renderer.setPixelRatio(1); renderer.setSize(352, 428, false);
  ids.forEach((id, i) => { const r = cast[i]; s.background.set(SPEAKERS[id][1]).multiplyScalar(.22); r.root.rotation.y = .42; for (let k = 0; k < 20; k++) r.update(.05, 0); s.add(r.root); r.root.updateMatrixWorld(true); const h = r.bones.hd.getWorldPosition(v3()).y + .09; cam.position.set(0, h + .03, 1.5); cam.lookAt(0, h - .02, 0); renderer.setRenderTarget(null); renderer.render(s, cam); x.drawImage(renderer.domElement, 0, 0, 352, 428); PORTRAITS[id] = cv.toDataURL('image/webp', .92); r.dispose(); });
  renderer.setPixelRatio(pr); renderer.setSize(size.x, size.y);
}
