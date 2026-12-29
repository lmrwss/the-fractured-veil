/* =====================================================================================
   8. WORLD. A district is a .glb plus an .hdr. Combat happens on the flat plane y = 0.
   Naming in the .glb:
     COL_*   collision only, hidden            Wall_*  visible, and solid
     MARK_<id>  an empty that moves a spawn, npc or spot (MARK_spawn, MARK_boss, MARK_akane…)
   ===================================================================================== */
const inBounds = (b, x, z, r) => x >= b[0] + r && x <= b[1] - r && z >= b[2] + r && z <= b[3] - r;
/* pushes a circle out of one collider; returns true when they touched */
function pushOut(b, p, r) {
  const dx = p.x - b.x, dz = p.z - b.z; if (dx * dx + dz * dz > (b.rad + r) ** 2) return false;
  const u = dx * b.ux + dz * b.uz, v = dz * b.ux - dx * b.uz, cu = clamp(u, -b.hu, b.hu), cv = clamp(v, -b.hv, b.hv); let nu = u - cu, nv = v - cv, d = Math.hypot(nu, nv), push;
  if (d >= r) return false;
  if (d > 1e-6) { nu /= d; nv /= d; push = r - d; } else { const pu = b.hu - Math.abs(u), pv = b.hv - Math.abs(v); if (pu < pv) { nu = Math.sign(u) || 1; nv = 0; push = pu + r; } else { nu = 0; nv = Math.sign(v) || 1; push = pv + r; } }
  p.x += (nu * b.ux - nv * b.uz) * push; p.z += (nu * b.uz + nv * b.ux) * push; return true;
}
const walkable = (D, x, z, r = .45) => { const w = G.world, p = { x, z }; return inBounds(w.bounds, x, z, r) && !w.boxes.some(b => pushOut(b, p, r)); };
const groundY = () => 0;
function moveActor(a, dx, dz, r = .45) {
  const w = G.world, B = w.bounds, steps = Math.max(1, Math.ceil(Math.hypot(dx, dz) / .3)), p = a.pos;
  for (let i = 0; i < steps; i++) {
    const ox = p.x, oz = p.z; p.x += dx / steps; p.z += dz / steps; let hit = false; for (let k = 0; k < 3; k++) { hit = false; for (const b of w.boxes) if (pushOut(b, p, r)) hit = true; if (!hit) break; }
    if (hit && w.boxes.some(b => pushOut(b, { x: p.x, z: p.z }, r - .02))) { p.x = ox; p.z = oz; } // wedged between two walls
    for (const o of w.solids) { const ex = p.x - o.x, ez = p.z - o.z, d = Math.hypot(ex, ez), m = o.r + r; if (d < m && d > 1e-4) { p.x = o.x + ex / d * m; p.z = o.z + ez / d * m; } }
    p.x = clamp(p.x, B[0] + r, B[1] - r); p.z = clamp(p.z, B[2] + r, B[3] - r);
  }
  const b = a.bound; if (b) { const ex = p.x - b.x, ez = p.z - b.z, d = Math.hypot(ex, ez); if (d > b.r - r) { p.x = b.x + ex / d * (b.r - r); p.z = b.z + ez / d * (b.r - r); } }
}

/* one upright box per mesh, turned with the mesh; anything tilted uses its axis-aligned box */
function colliderOf(mesh, M) {
  const g = mesh.geometry; if (!g.boundingBox) g.computeBoundingBox(); const bb = g.boundingBox.clone().applyMatrix4(M), y0 = bb.min.y, y1 = bb.max.y; if (y1 < .3 || y0 > 1.9) return null; // steps you walk over, signs you walk under
  const s = g.boundingBox.getSize(v3()), c = g.boundingBox.getCenter(v3()).applyMatrix4(M), ax = [0, 1, 2].map(i => { const d = v3().setFromMatrixColumn(M, i), l = d.length() || 1; return { d: d.divideScalar(l), h: s.getComponent(i) * l / 2 }; });
  const up = ax.findIndex(a => Math.abs(a.d.y) > .995), flat = ax.filter((_, i) => i !== up); let o;
  if (up >= 0 && flat.length === 2) { const [a, b] = flat, l = Math.hypot(a.d.x, a.d.z); o = { x: c.x, z: c.z, ux: a.d.x / l, uz: a.d.z / l, hu: a.h, hv: b.h }; }
  else o = { x: (bb.min.x + bb.max.x) / 2, z: (bb.min.z + bb.max.z) / 2, ux: 1, uz: 0, hu: (bb.max.x - bb.min.x) / 2, hv: (bb.max.z - bb.min.z) / 2 };
  o.hu = Math.max(o.hu, .05); o.hv = Math.max(o.hv, .05); o.rad = Math.hypot(o.hu, o.hv); o.y0 = y0; o.y1 = y1; o.name = mesh.name; return o;
}

/* one dark wet floor that mirrors the fighters, for when a .glb is missing. With film: only the
   water, as a see-through sheet to lay over a district's own street (env.wet in ENVIRONMENT_DATA) */
function arenaFloor(bounds, film = 0) {
  const edge = film ? 0 : 160, W = bounds[1] - bounds[0] + edge, H = bounds[3] - bounds[2] + edge, cx = (bounds[0] + bounds[1]) / 2, cz = (bounds[2] + bounds[3]) / 2, g = new THREE.Group();
  const m = new Reflector(new THREE.PlaneGeometry(W, H), { textureWidth: film ? 768 : 1024, textureHeight: film ? 432 : 576, multisample: 0, clipBias: .002, shader: { name: 'ArenaFloor',
    uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, uTime: { value: 0 }, uDim: { value: 1 }, uFog: { value: null }, uFogD: { value: 0 }, uB: { value: new THREE.Vector4() } },
    vertexShader: 'uniform mat4 textureMatrix;varying vec4 vUv;varying vec3 vW;void main(){vUv=textureMatrix*vec4(position,1.);vW=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}',
    fragmentShader: `uniform sampler2D tDiffuse;uniform float uTime,uDim,uFogD;uniform vec3 uFog;uniform vec4 uB;varying vec4 vUv;varying vec3 vW;${NOISE}
      vec2 ripple(vec2 p){vec2 i=floor(p),f=fract(p)-.5;float r=h21(i),t=fract(uTime*1.3+r);f-=(vec2(h21(i+3.),h21(i+7.))-.5)*.5;float d=length(f);return f/max(d,.001)*sin((d-t*.42)*52.)*smoothstep(.06,0.,abs(d-t*.42))*(1.-t);}
      float line(vec2 p,float s,float w){vec2 q=p/s,f=fwidth(q),g=abs(fract(q-.5)-.5)/f;return clamp(w-min(g.x,g.y),0.,1.)*clamp(1.-max(f.x,f.y)*2.5,0.,1.);}
      void main(){vec2 P=vW.xz;vec3 V=cameraPosition-vW;float dist=length(V);float wet=smoothstep(.3,.62,fbm(P*.17+4.));
        vec2 n=(vec2(vn(P*5.),vn(P*5.+31.))-.5)*mix(.03,.006,wet)+(ripple(P*2.1)+ripple(P*3.3+5.))*.012*smoothstep(26.,6.,dist);
        vec2 uv=vUv.xy/vUv.w+n;vec3 r=vec3(0.);for(int i=-2;i<=2;i++)r+=texture2D(tDiffuse,uv+vec2(0.,float(i)*mix(.006,.0016,wet))).rgb;r*=.2;
        float fr=.16+.84*pow(1.-clamp(V.y/dist,0.,1.),4.);
        #ifdef FILM
        float k=exp(-uFogD*uFogD*dist*dist);gl_FragColor=vec4(min(r,vec3(2.))*fr*mix(.22,.85,wet)*k*uDim*FILM,mix(.12,.5,wet)*k);return;
        #endif
        vec3 c=mix(vec3(.021,.024,.034),vec3(.010,.012,.019),wet)+min(r,vec3(3.))*fr*mix(.5,.95,wet);
        c+=vec3(.16,.21,.36)*(line(P,2.,1.)*.14+line(P,10.,1.4)*.3);
        vec2 e=max(uB.xz-P,P-uB.yw);float ed=max(e.x,e.y);c+=vec3(.5,.07,.12)*exp(-abs(ed)*7.)*.9;c*=ed>0.?.45:1.;
        float f=1.-exp(-uFogD*uFogD*dist*dist);gl_FragColor=vec4(mix(c*uDim,uFog,f),1.);}` } });
  Object.assign(m.material.uniforms, { uTime: SH.uTime, uDim: SH.uDim, uFog: { value: scene.fog.color } }); m.material.uniforms.uB.value.set(...bounds); m.onBeforeRender = (f => function (...a) { m.material.uniforms.uFogD.value = scene.fog.density; f.apply(this, a); })(m.onBeforeRender);
  m.getReflectionCamera(camera).layers.set(MIRROR);
  if (film) { m.mirror = m.onBeforeRender; m.onBeforeRender = () => {}; g.userData.mirror = m; Object.assign(m.material, { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }); m.material.defines = { FILM: film.toFixed(2) }; m.renderOrder = -1; g.add(m); g.rotation.x = -Math.PI / 2; g.position.set(cx, .012, cz); return g; }
  const sh = new THREE.Mesh(m.geometry, new THREE.ShadowMaterial({ opacity: .5, depthWrite: false })); sh.receiveShadow = true; sh.position.y = .004; g.add(m, sh); g.rotation.x = -Math.PI / 2; g.position.set(cx, 0, cz); sh.position.set(0, 0, .004); return g;
}

const portalMat = (a, b) => new THREE.ShaderMaterial({ transparent: true, side: THREE.DoubleSide, depthWrite: false, uniforms: { uTime: SH.uTime, uA: { value: new C3(a) }, uB: { value: new C3(b) }, uOn: { value: 1 } }, vertexShader: 'varying vec2 vUv;varying float vNear;void main(){vUv=uv;vec4 m=modelViewMatrix*vec4(position,1.);vNear=smoothstep(1.4,4.6,length(m.xyz));gl_Position=projectionMatrix*m;}', fragmentShader: `varying vec2 vUv;varying float vNear;uniform float uTime,uOn;uniform vec3 uA,uB;${NOISE}void main(){vec2 p=(vUv-.5)*2.;float r=length(p*vec2(1.,.92)),a=atan(p.y,p.x);float s=fbm(vec2(a*1.6+r*4.-uTime*.7,r*3.-uTime*.5));float s2=fbm(vec2(a*3.-r*7.+uTime,r*5.));vec3 c=mix(uB,uA,smoothstep(.35,.7,s));c+=uA*1.6*smoothstep(.62,.7,s2);c+=uA*1.1*smoothstep(.55,.95,r);c*=.62;float al=smoothstep(1.,.93,r+s*.08);gl_FragColor=vec4(mix(vec3(.03,.02,.04)+c*.06,c,uOn),al*vNear*mix(.82,.96,uOn));}` });

/* weather: rain streaks or drifting petals, wrapped around the camera on the GPU */
const weather = (() => {
  const mk = (n, line) => { const p = [], e = []; for (let i = 0; i < n; i++) { const a = [Math.random() * 40, Math.random() * 18, Math.random() * 40]; for (let k = 0; k < (line ? 2 : 1); k++) { p.push(...a); e.push(k); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('e', new THREE.Float32BufferAttribute(e, 1)); return g; };
  const uC = { value: v3() }, uFall = { value: 0 }, common = { uTime: SH.uTime, uC, uFall };
  const rain = new THREE.LineSegments(mk(1500, 1), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: common, vertexShader: 'attribute float e;uniform vec3 uC;uniform float uFall;varying float vA;void main(){vec3 p=position;p.y-=uFall*21.;p.x+=uFall*2.4;p=mod(p-uC+vec3(20.,6.,20.),vec3(40.,18.,40.))+uC-vec3(20.,6.,20.);p.y+=e*.62;p.x-=e*.07;vA=e;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}', fragmentShader: 'varying float vA;void main(){gl_FragColor=vec4(.68,.78,1.,.05+.2*(1.-vA));}' }));
  const petals = new THREE.Points(mk(260, 0), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...common, uV: { value: v3(.7, .8, 90) }, uCol: { value: new C3('#f7b8b8') } }, vertexShader: 'uniform vec3 uC,uV;uniform float uFall;varying float vR;void main(){vec3 p=position;float s=p.x*3.;p.y-=uFall*uV.x*(1.+.6*fract(s));p.x+=uFall*uV.y+sin(uFall*1.3+s)*.7;p.z+=cos(uFall+s)*.6;p=mod(p-uC+vec3(20.,6.,20.),vec3(40.,18.,40.))+uC-vec3(20.,6.,20.);vR=uFall*2.+s;vec4 m=viewMatrix*vec4(p,1.);gl_PointSize=min(uV.z/-m.z,uV.z*.29);gl_Position=projectionMatrix*m;}', fragmentShader: 'uniform vec3 uCol;varying float vR;void main(){vec2 q=gl_PointCoord-.5;float c=cos(vR),s=sin(vR);q=mat2(c,-s,s,c)*q;q.y*=1.+1.2*abs(sin(vR*.7));if(length(q*vec2(1.,1.9))>.4)discard;gl_FragColor=vec4(uCol,.95);}' }));
  /* drifting kinds: fall speed, wind, size, colour */
  const DRIFT = { petals: [.7, .8, 90, '#f7b8b8'], ash: [.35, 2.4, 34, '#b9b6d6'], ink: [-.35, .25, 60, '#0b0b0d'] };
  for (const m of [rain, petals]) { m.frustumCulled = false; scene.add(m); } return { set(k) { rain.visible = k === 'rain'; const d = DRIFT[k]; petals.visible = !!d; if (d) { petals.material.uniforms.uV.value.set(d[0], d[1], d[2]); petals.material.uniforms.uCol.value.set(d[3]); } }, update(dt) { uC.value.copy(camera.position); uFall.value += dt; } };
})();

/* ---- HDRI: sharp equirect for the background, PMREM-filtered copy for lighting ---- */
const pmrem = new THREE.PMREMGenerator(renderer);
async function loadSky(url) {
  const buf = await fetchAsset(url, '#?', 'a plain dark sky'); if (!buf) return null;
  const src = URL.createObjectURL(new Blob([buf])); try { const t = await new HDRLoader().loadAsync(src); t.mapping = THREE.EquirectangularReflectionMapping; return { background: t, environment: pmrem.fromEquirectangular(t).texture }; }
  catch (e) { console.error(`[Fractured Veil] ${url} could not be decoded: ${e.message}. Showing a plain dark sky.`); return null; } finally { URL.revokeObjectURL(src); }
}
const FALLBACK_LOOK = { fog: ['#0b0e18', .017], hemi: ['#8c9ad6', '#2b2234', 1.2], sun: ['#c6d2ff', 1.8, [-14, 26, 12]] };

/* Loads a district's .glb and .hdr and returns its world: { root, bounds, boxes, solids, marks, sky, look, portals } */
async function loadEnvironment(id) {
  const D = DISTRICT_DATA[id], E = D.env, root = new THREE.Group(), w = { id, D, root, bounds: [...D.bounds], boxes: [], solids: [], marks: {}, missing: true };
  const [buf, sky] = await Promise.all([fetchAsset(E.glb, 'glTF', 'the empty training arena'), loadSky(E.hdr)]); w.sky = sky;
  if (buf) try {
    const s = (await gltfLoader.parseAsync(buf.slice(0), '')).scene; s.scale.setScalar(E.scale); s.rotation.y = E.yaw * DEG; s.position.set(...E.offset); s.updateMatrixWorld(true);
    const M = new THREE.Matrix4(), im = new THREE.Matrix4(), isFar = o => { for (; o && o !== s; o = o.parent) if (/^FAR_/i.test(o.name)) return true; return false; }, solidRoot = o => { for (; o && o !== s; o = o.parent) if (/^(COL_|Wall_)/i.test(o.name)) return o; return null; }, hide = [];
    s.traverse(o => {
      if (/^MARK_/i.test(o.name)) { const p = o.getWorldPosition(v3()), f = o.getWorldDirection(v3()); w.marks[o.name.slice(5)] = [p.x, p.z, Math.atan2(f.x, f.z)]; }
      if (o.isLight) o.castShadow = false; if (!o.isMesh) return;
      const far = isFar(o); o.castShadow = !far; o.receiveShadow = true; if (!far) o.layers.enable(MIRROR); for (const m of [o.material].flat()) hookMaterial(m);
      const c = solidRoot(o); if (!c) return; const n = o.isInstancedMesh ? o.count : 1;
      for (let i = 0; i < n; i++) { M.copy(o.matrixWorld); if (o.isInstancedMesh) { o.getMatrixAt(i, im); M.multiply(im); } const b = colliderOf(o, M); if (b) w.boxes.push(b); } if (/^COL_/i.test(c.name)) hide.push(o);
    });
    for (const o of hide) o.visible = false;
    const bb = new THREE.Box3(); s.traverse(o => { if (o.isMesh && o.visible && !isFar(o)) bb.expandByObject(o); }); if (!bb.isEmpty()) w.bounds = [bb.min.x, bb.max.x, bb.min.z, bb.max.z];
    const span = Math.max(w.bounds[1] - w.bounds[0], w.bounds[3] - w.bounds[2]); if (span > 400 || span < 12) console.warn(`[Fractured Veil] ${E.glb}: the model is ${span.toFixed(1)} m across, but the game expects about 60 to 120 m. Set env.scale for "${id}" in DISTRICT_DATA to about ${(E.scale * 90 / span).toPrecision(2)}.`);
    s.traverse(o => { o.matrixAutoUpdate = false; }); root.add(s); w.missing = false; w.model = s; if (E.wet) root.add(w.film = arenaFloor(w.bounds, E.wet));
    const [sx, sz] = w.marks.spawn || D.spawn, trap = w.boxes.filter(b => pushOut(b, { x: sx, z: sz }, .1));
    if (trap.length) { w.boxes = w.boxes.filter(b => !trap.includes(b)); console.warn(`[Fractured Veil] ${E.glb}: ignoring collider ${trap.map(b => b.name).join(', ')} because its box covers the player's spawn point. Split it into separate walls, or move the spawn with an empty named MARK_spawn.`); }
    if (!inBounds(w.bounds, sx, sz, 0)) console.warn(`[Fractured Veil] ${E.glb}: the spawn point (${sx}, ${sz}) is outside the model. Add an empty named MARK_spawn, or adjust env.scale / env.offset in DISTRICT_DATA.`);
    if (!w.boxes.length) console.warn(`[Fractured Veil] ${E.glb}: no COL_ or Wall_ meshes found, so only the outer edge of the model blocks movement.`);
    const under = new THREE.Raycaster(v3(sx, 1, sz), v3(0, -1, 0), 0, 1.6).intersectObject(s, true).some(h => h.object.visible); if (!under) { root.add(arenaFloor(w.bounds)); console.warn(`[Fractured Veil] ${E.glb}: no floor at y = 0 under the spawn point, so the arena floor stays in.`); }
  } catch (e) { console.error(`[Fractured Veil] ${E.glb} could not be used: ${e.message}. Showing the empty training arena.`); w.boxes = []; w.marks = {}; w.missing = true; root.clear(); w.bounds = [...D.bounds]; }
  if (w.missing) root.add(arenaFloor(w.bounds));
  w.look = w.missing && !sky ? FALLBACK_LOOK : D; [bloom.strength, bloom.threshold] = D.bloom || [.4, .85];
  // every gate is an effect, shown while the story lets you through
  w.portals = D.spots.filter(q => q.act === 'gate').map(spot => { const [x, z, yaw] = w.marks[spot.id] || spot.at, m = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 4), portalMat('#e8dcff', '#6a3cff')); m.position.set(x, 2.1, z); m.rotation.y = yaw || 0; m.visible = false; root.add(m); return { spot, m }; });
  // the stone-and-iron frame around the gate to the next district, if its file is there
  const ring = ASSET.ENVIRONMENT_DATA.effect_gate_ring, gate = id === 'kurosawa' && w.portals.find(p => p.spot.id === 'gate')?.m, frame = gate && await fetchAsset(ring.file, 'glTF', 'the gate without a frame', true);
  if (frame) try { const m = (await gltfLoader.parseAsync(frame.slice(0), '')).scene; m.scale.setScalar(ring.scale); m.position.set(gate.position.x, 0, gate.position.z).add(v3(...ring.offset)); m.rotation.y = gate.rotation.y + ring.yaw * DEG; m.traverse(o => { if (!o.isMesh) return; o.castShadow = o.receiveShadow = true; for (const x of [o.material].flat()) hookMaterial(x); }); root.add(m); w.frame = m; } catch (e) { console.error(`[Fractured Veil] ${ring.file} could not be used: ${e.message}.`); }
  root.visible = false; scene.add(root); return w;
}
const WORLDS = {}; const getWorld = id => WORLDS[id] || (WORLDS[id] = loadEnvironment(id));
/* where an npc, spot or spawn is: the .glb's marker if it has one, else the data table */
const placeOf = (id, at) => G.world.marks[id] || at;

let shownWorld = 0;
/* swap the visible district and retune lights, fog, sky and weather */
async function showDistrict(id) {
  const turn = ++shownWorld, w = await getWorld(id); if (turn !== shownWorld) return w; const L = w.look, D = w.D;
  if (G.world) G.world.root.visible = false; w.root.visible = true; G.D = D; G.district = id; G.world = w;
  scene.fog.color.set(L.fog[0]); scene.fog.density = L.fog[1]; scene.environment = w.sky?.environment || null; scene.background = w.sky?.background || scene.fog.color; G.sunOff = v3(...L.sun[2]);
  G.skyWant = null; skyW.blood = skyW.ink = 0; weather.set(w.missing ? 'rain' : D.weather); return w;
}
/* Draws one picture. The street's mirror is drawn before the picture and not in the middle of it, which
   would make three.js set up every material twice. Mirror and shadows take turns, one each per frame. */
let drawTurn = 0;
function drawFrame() {
  for (const o of scene.children) if (o.visible) o.updateMatrixWorld(); camera.updateMatrixWorld(); drawTurn ^= 1; const w = G.world, m = w?.root.visible && w.film?.visible ? w.film.userData.mirror : null, sm = renderer.shadowMap;
  scene.matrixWorldAutoUpdate = false; sm.autoUpdate = false; if (m && drawTurn) m.mirror(renderer, scene, camera); else if (!GFX.level || drawTurn) sm.needsUpdate = true;
  try { composer.render(); } finally { scene.matrixWorldAutoUpdate = sm.autoUpdate = true; }
}
/* the wet street mirrors the player and the two nearest people; everyone else would cost more than they show */
let mirrorT = 0;
function mirrorNearest(dt) {
  const f = G.world.film; if (f) f.visible = GFX.level === 0; if ((mirrorT -= dt) > 0) return; mirrorT = .4; const p = G.player; if (!p) return;
  const all = CUT.on ? Object.values(CUT.cast).filter(c => c.pos) : [...G.enemies, ...G.allies, ...G.npcs, ...G.civs], near = all.filter(a => a.ch !== p.ch && a.ch.root.visible && dist2D(a.pos, p.pos) < 12).sort((a, b) => dist2D(a.pos, p.pos) - dist2D(b.pos, p.pos)).slice(0, 2), on = new Set([p.ch, ...near.map(a => a.ch)]);
  for (const c of new Set([...on, ...all.map(a => a.ch)])) { const want = on.has(c); if (!want && !c.mirrored) continue; c.mirrored = want; c.root.traverse(o => { if (o.isMesh && o.name !== 'OUTLINE') o.layers[want ? 'enable' : 'disable'](MIRROR); }); }
}
function updateWorld(dt, focus) {
  const w = G.world; if (!w) return; mirrorNearest(dt); const L = w.look, E = w.D.env;
  SH.uTime.value += dt; weather.update(dt * (G.mode === 'panel' ? 0 : lerp(1, G.enemyTime, .8)));
  for (const k in skyW) skyW[k] = clamp(skyW[k] + (k === G.skyWant ? 1 : -1) * dt * 1.8); const bl = skyW.blood, ik = skyW.ink; skyMat.uniforms.uM.value.set(bl, ik); skyMesh.visible = bl + ik > 0;
  scene.fog.color.set(L.fog[0]).lerp(col('#3a060e'), bl * .85).lerp(col('#8f8f8f'), ik); skyMat.uniforms.uFog.value.copy(scene.fog.color);
  hemi.intensity = L.hemi[2] * (1 + ik * .1); hemi.color.set(L.hemi[0]).lerp(col('#ff5a5a'), bl * .7).lerp(col('#ffffff'), ik); hemi.groundColor.set(L.hemi[1]); sun.intensity = L.sun[1] * (1 + ik * .1); sun.color.set(L.sun[0]).lerp(col('#ff6a5a'), bl * .7).lerp(col('#ffffff'), ik);
  sun.position.set(Math.round(focus.x) + G.sunOff.x, G.sunOff.y, Math.round(focus.z) + G.sunOff.z); sun.target.position.set(Math.round(focus.x), 0, Math.round(focus.z));
  SH.uDim.value = damp(SH.uDim.value, G.dimT > 0 ? G.dimV : 1, 10, dt); scene.environmentIntensity = E.light * (1 - bl * .6); scene.backgroundIntensity = E.sky * SH.uDim.value;
  for (const l of fxLights) { l.userData.life = Math.max(0, l.userData.life - dt); l.intensity = l.userData.life > 0 ? l.userData.i * l.userData.life / l.userData.max : 0; }
}
