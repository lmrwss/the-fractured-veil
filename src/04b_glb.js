
/* =====================================================================================
   6b. GLB CHARACTERS, WEAPONS AND ACCESSORIES. A file is fetched and parsed once; every copy
   on screen is a SkeletonUtils clone with its own materials and shared geometry and textures.
   Rigs from Mixamo, Rigify, VRoid or Unity Humanoid are recognised by bone name.
   ===================================================================================== */
const boneKey = n => n.toLowerCase().replace(/[^a-z0-9]/g, '').replace(/^mixamorig\d*/, '');
/* humanoid bone -> names it goes by, best first. `sided` rows are filled in for left and right. */
const BONE_ALIASES = (() => {
  const T = { hips: ['hips', 'pelvis', 'jbipchips'], spine: ['spine', 'jbipcspine', 'spine01'], chest: ['spine1', 'chest', 'jbipcchest', 'spine02'], upperChest: ['spine2', 'upperchest', 'jbipcupperchest', 'spine03'], neck: ['neck', 'jbipcneck', 'neck01'], head: ['head', 'defhead', 'jbipchead'] };
  const sided = { Shoulder: ['Sshoulder', 'defshoulders', 'shoulders', 'jbipsshoulder', 'clavicles'], UpperArm: ['Supperarm', 'Sarm', 'defupperarms', 'upperarms', 'jbipsupperarm'], LowerArm: ['Slowerarm', 'Sforearm', 'defforearms', 'forearms', 'lowerarms', 'jbipslowerarm'], Hand: ['Shand', 'defhands', 'hands', 'jbipshand'], UpperLeg: ['Supperleg', 'Supleg', 'defthighs', 'thighs', 'jbipsupperleg'], LowerLeg: ['Slowerleg', 'Sleg', 'defshins', 'shins', 'calfs', 'jbipslowerleg'], Foot: ['Sfoot', 'deffoots', 'foots', 'jbipsfoot'], Toes: ['Stoebase', 'Stoes', 'deftoes', 'toes', 'balls', 'jbipstoebase'] };
  // the marker letter: S becomes left/right, the final or "jbip" s becomes l/r
  const fill = (a, S, s) => a.map(n => n[0] === 'S' ? S + n.slice(1) : n.startsWith('jbips') ? 'jbip' + s + n.slice(5) : n.replace(/s$/, s));
  for (const [S, s] of [['left', 'l'], ['right', 'r']]) {
    for (const k in sided) T[S + k] = fill(sided[k], S, s);
    for (const [f, mx, rg] of [['Thumb', 'thumb', 'thumb'], ['Index', 'index', 'findex'], ['Middle', 'middle', 'fmiddle'], ['Ring', 'ring', 'fring'], ['Little', 'pinky', 'fpinky']]) (f === 'Thumb' ? ['Metacarpal', 'Proximal', 'Distal'] : ['Proximal', 'Intermediate', 'Distal']).forEach((j, i) => { T[S + f + j] = [`${S}hand${mx}${i + 1}`, `def${rg}0${i + 1}${s}`, `${rg}0${i + 1}${s}`, `jbip${s}${f.toLowerCase()}${i + 1}`, `${S}${f.toLowerCase()}${(f === 'Thumb' ? ['proximal', 'intermediate', 'distal'] : ['proximal', 'intermediate', 'distal'])[i]}`]; });
  }
  return T;
})();
/* Rigify numbers the whole spine: `spine` itself is the hips */
const RIGIFY_SPINE = Object.fromEntries(Object.entries({ hips: '', spine: '001', chest: '002', upperChest: '003', neck: '004', head: '006' }).map(([k, n]) => [k, ['defspine' + n, 'spine' + n]]));
const NEEDED_BONES = ['hips', 'spine', 'head', ...['left', 'right'].flatMap(s => ['UpperArm', 'LowerArm', 'Hand', 'UpperLeg', 'LowerLeg', 'Foot'].map(b => s + b))];
/* returns { humanoid bone: node } */
function resolveBones(root) {
  const by = new Map(), out = {}, used = new Set(); root.traverse(o => { if (o.isBone && !by.has(boneKey(o.name))) by.set(boneKey(o.name), o); });
  const rigify = !BONE_ALIASES.hips.some(n => by.has(n)) && (by.has('spine001') || by.has('defspine001')), names = rigify ? { ...BONE_ALIASES, ...RIGIFY_SPINE } : BONE_ALIASES;
  for (const k in names) { const hit = names[k].map(n => by.get(n)).find(b => b && !used.has(b)); if (hit) { used.add(hit); out[k] = hit; } }
  const gone = NEEDED_BONES.filter(b => !out[b]); if (gone.length) throw Error(by.size ? `these bones were not recognised: ${gone.join(', ')}. The file has: ${[...by.values()].slice(0, 24).map(b => b.name).join(', ')}${by.size > 24 ? '…' : ''}` : 'it has no skeleton. Rig it and export with the armature included');
  return out;
}
const isSway = n => /^sway/i.test(n), isFloat = n => /^FX_/i.test(n), isFinger = k => /Thumb|Index|Middle|Ring|Little/.test(k);
const worldQ = o => o.getWorldQuaternion(new THREE.Quaternion());
/* turns a bone so the line to its child points along `dir`, in world space */
function aimBone(bone, child, dir) {
  if (!bone || !child) return; const d = child.getWorldPosition(v3()).sub(bone.getWorldPosition(v3())); if (d.lengthSq() < 1e-10) return;
  const w = worldQ(bone).premultiply(new THREE.Quaternion().setFromUnitVectors(d.normalize(), dir)); bone.quaternion.copy(worldQ(bone.parent).invert().multiply(w)); bone.updateMatrixWorld(true);
}
/* An A-pose of any angle becomes the level T-pose the clips are written against */
function straightenArms(B) { for (const [s, x] of [['left', 1], ['right', -1]]) { const d = v3(x, 0, 0); aimBone(B[s + 'UpperArm'], B[s + 'LowerArm'], d); aimBone(B[s + 'LowerArm'], B[s + 'Hand'], d); aimBone(B[s + 'Hand'], B[s + 'MiddleProximal'], d); } }

/* ---- unified cel shading: three bands with a sharp edge, indigo shadows, crisp rim, stepped highlight ---- */
const CEL = ASSET.SHADING, celInfo = new WeakMap(), SHADOW_TINT = new C3().setStyle(CEL.shadowTint, THREE.LinearSRGBColorSpace);
const CEL_BANDS = `uniform vec3 uShade;
vec3 getGradientIrradiance(vec3 normal,vec3 lightDirection){float d=dot(normal,lightDirection);return mix(mix(uShade,vec3(.74),smoothstep(-.012,.012,d)),vec3(1.),smoothstep(.44,.464,d));}`;
/* one cel material per source material; copies for each character come from celCopy */
function celBase(src, row) {
  if (celInfo.has(src)) return celInfo.get(src).base; const g = row.glow?.find(g => new RegExp(g.match, 'i').test(src.name)), m = new THREE.MeshToonMaterial({ name: src.name, color: src.color, map: src.map || null, normalMap: src.normalMap || null, emissiveMap: src.emissiveMap || null, alphaTest: src.alphaTest, transparent: src.transparent, opacity: src.opacity, side: src.side, vertexColors: src.vertexColors, gradientMap: GRAD });
  if (src.normalScale) m.normalScale.copy(src.normalScale); if (src.emissive) { m.emissive.copy(src.emissive); m.emissiveIntensity = src.emissiveIntensity; } if (src.transparent) m.depthWrite = src.depthWrite;
  if (g) { if (!m.emissiveMap) m.emissive.set(g.hex); m.emissiveIntensity = g.intensity; }
  const info = { base: m, glow: g, rough: src.roughness ?? .8, metal: src.metalness ?? 0, mr: m.map && src.metalnessMap || null, rim: row.rim }; celInfo.set(src, info); celInfo.set(m, info); return m;
}
function celCopy(base, fx) {
  const I = celInfo.get(base), m = base.clone(), u = { uShade: { value: SHADOW_TINT }, uRimC: { value: new C3(I.rim || '#a9b8ff').multiplyScalar(CEL.rimStrength) }, uMR: { value: new THREE.Vector2(I.rough, I.metal) }, tMR: { value: I.mr } }; if (I.mr) m.defines.USE_MR = '';
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uRimC;uniform vec2 uMR;\n#ifdef USE_MR\nuniform sampler2D tMR;\n#endif').replace('#include <gradientmap_pars_fragment>', CEL_BANDS).replace('#include <opaque_fragment>', `{
      vec2 mr=uMR;
      #ifdef USE_MR
      mr*=texture2D(tMR,vMapUv).gb;
      #endif
      vec3 vd=normalize(vViewPosition),lit=outgoingLight-totalEmissiveRadiance;
      #if NUM_DIR_LIGHTS>0
      float sp=pow(saturate(dot(normal,normalize(directionalLights[0].direction+vd))),mix(140.,10.,mr.x));
      lit+=smoothstep(.5,.54,sp)*(1.-mr.x)*mix(vec3(.3),diffuseColor.rgb*1.4+.1,mr.y);
      #endif
      lit+=uRimC*smoothstep(.62,.68,1.-saturate(dot(vd,normal)))*(.3+.7*saturate(normal.y*.6+.5));
      lit*=min(1.,.82/max(max(lit.r,lit.g),max(lit.b,.001)));
      outgoingLight=lit+totalEmissiveRadiance;}
      #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'cel'; hookMaterial(m, { ...fx, uTint: { value: new C3(1, 1, 1) }, uSat: { value: 1 } }); return m;
}
/* converts a parsed file's materials and adds ink outlines; `scale` is the size it will be shown at */
function prepareModel(root, row, scale) {
  const list = []; root.updateMatrixWorld(true); root.traverse(o => { if (o.isMesh) list.push(o); });
  for (const o of list) {
    if (!o.geometry.attributes.normal) o.geometry.computeVertexNormals(); o.castShadow = o.receiveShadow = true; cullable(o); o.material = celBase(Array.isArray(o.material) ? o.material[0] : o.material, row);
    if (o.material.transparent || o.material.alphaTest || /eye|brow|lash|mouth|seam|crystal/i.test(o.material.name)) continue;
    // the outline is pushed out in the mesh's own units, which can be centimetres
    o.geometry.computeBoundingBox(); const own = o.geometry.boundingBox.getSize(v3()).length(), shown = new THREE.Box3().setFromObject(o, true).getSize(v3()).length() * scale || 1, h = o.isSkinnedMesh ? new THREE.SkinnedMesh(o.geometry, o.material) : new THREE.Mesh(o.geometry, o.material);
    if (o.isSkinnedMesh) { h.bindMode = o.bindMode; h.bind(o.skeleton, o.bindMatrix); } h.name = 'OUTLINE'; h.userData.inkW = CEL.outlineWidthM * own / shown; h.position.copy(o.position); h.quaternion.copy(o.quaternion); h.scale.copy(o.scale); cullable(h); o.parent.add(h);
  }
}
/* a copy with its own materials; skinned meshes that shared a skeleton keep sharing one */
function cloneModel(src, fx) {
  const root = SkeletonUtils.clone(src), a = [], b = [], mats = new Map(), skels = new Map(); src.traverse(o => a.push(o)); root.traverse(o => b.push(o));
  b.forEach((o, i) => {
    if (!o.isMesh) return; if (o.isSkinnedMesh) { const k = a[i].skeleton; if (skels.has(k)) o.skeleton = skels.get(k); else skels.set(k, o.skeleton); }
    if (o.userData.inkW) { const key = 'ink' + o.userData.inkW; o.material = cached(mats, key, () => { const m = outlineMat(CEL.outlineHex, o.userData.inkW, fx.uDis); hookInk(m); return m; }); o.castShadow = o.receiveShadow = false; } else o.material = cached(mats, o.material, () => celCopy(a[i].material, fx));
  });
  return { root, mats: [...mats.values()], skels: [...skels.values()] };
}
const hookInk = m => { m.isOutline = true; };
/* sway_* bones swing; FX_spin_* objects turn and FX_float_* objects bob */
function makeSprings(root, center) {
  const mgr = new VRMSpringBoneManager(); root.traverse(o => { if (o.isBone && isSway(o.name)) { const j = new VRMSpringBoneJoint(o, o.children.find(c => c.isBone) || null, { stiffness: .9, gravityPower: .25, dragForce: .45, hitRadius: .02 }); if (center) j.center = center; mgr.addJoint(j); } }); return mgr.joints.size ? mgr : null;
}
const makeFloaters = root => { const l = []; root.traverse(o => { if (/^FX_(spin|float)/i.test(o.name)) l.push({ o, spin: /^FX_spin/i.test(o.name), y: o.position.y, k: 1 / Math.max(1e-6, o.parent.getWorldScale(v3()).y) }); }); return l; };
const stepFloaters = (l, dt) => { for (const f of l) if (f.spin) f.o.rotateZ(dt * .5); else f.o.position.y = f.y + Math.sin(G.t * 1.7) * .012 * f.k; };

/* ---- weapons and accessories ---- */
const propFiles = new Map(), propJobs = new Map();
const propKnown = url => propFiles.has(url), propReady = url => !!propFiles.get(url);
/* loads a WEAPON_DATA or ACCESSORY_DATA row's files, both hands for `dual` */
const loadProp = row => Promise.all([row.file, row.left?.file].filter(Boolean).map(url => cached(propJobs, url, async () => {
  const buf = await fetchAsset(url, 'glTF', INTERIM ? 'the built-in version or nothing' : 'a wireframe box'); let tpl = null;
  if (buf) try {
    const root = (await gltfLoader.parseAsync(buf.slice(0), '')).scene; root.updateMatrixWorld(true); const s = new THREE.Box3().setFromObject(root, true).getSize(v3()), want = row.lengthM || row.sizeM, got = row.lengthM ? s.y : s[{ x: 'x', y: 'z', z: 'y' }[row.sizeAxis]];
    if (Math.abs(got / want - 1) > .25) console.warn(`[Fractured Veil] ${url} is ${got.toFixed(2)} m, but its table row says ${want} m. Run it through tools/prep_for_threejs.py, or change "scale" in data/assets.json.`);
    prepareModel(root, row, 1); tpl = root;
  } catch (e) { console.error(`[Fractured Veil] ${url} could not be used: ${e.message}.`); }
  propFiles.set(url, tpl);
})));
/* everything the running game can put in a hand or on a belt, so drawing a weapon never waits */
const loadProps = () => Promise.all([...new Set([...Object.values(WEAPON_DATA).map(w => w.mesh), ...Object.values(MODEL_DATA).map(m => m.weapon)])].filter(id => ASSET.WEAPON_DATA[id]).map(id => loadProp(ASSET.WEAPON_DATA[id])).concat(Object.values(ACCESSORY_DATA).filter(a => a.asset).map(a => loadProp(ASSET.ACCESSORY_DATA[a.asset]))));
/* Returns a group whose +z runs along a weapon's blade. `mount` is the row, or its `left` half. */
function makeProp(row, mount, fx) {
  const g = new THREE.Group(), fix = new THREE.Group(), src = propFiles.get(mount.file), weapon = !!row.lengthM, [base, tip] = row.trail || [0, .1]; g.add(fix); Object.assign(g.userData, { mount, base, tip, mats: [], skels: [], floaters: [] });
  if (weapon) fix.rotation.x = Math.PI / 2; // files point the tip up (+Y); hands hold it along +z, edge down
  if (src) { const c = cloneModel(src, fx); fix.add(c.root); g.updateMatrixWorld(true); Object.assign(g.userData, { mats: c.mats, skels: c.skels, springs: makeSprings(c.root), floaters: makeFloaters(c.root) }); return g; }
  const s = row.sizeM, L = weapon ? row.lengthM : s, dims = weapon ? [.05, L, .05] : { x: [s, s * .6, s * .6], y: [s * .6, s * .6, s], z: [s * .6, s, s * .6] }[row.sizeAxis], box = new THREE.BoxGeometry(...dims), m = new THREE.LineBasicMaterial({ color: '#7fe3ff' }), l = new THREE.LineSegments(new THREE.EdgesGeometry(box), m);
  box.dispose(); hookMaterial(m, { ...fx, ...partTint() }); if (weapon) l.position.y = L / 2 - row.gripFromBaseM; fix.add(l); g.userData.mats = [m]; g.userData.wire = l.geometry; return g;
}
/* places a mounted prop from its table row: position in metres, rotation in degrees */
function seatProp(g) { const { mount: m, origin } = g.userData; g.position.set(...m.position); if (origin) g.position.add(origin); g.rotation.set(...m.rotation.map(d => d * DEG)); g.scale.setScalar(m.scale); }
function dropProp(g) { g.removeFromParent(); for (const m of g.userData.mats) m.dispose(); for (const s of g.userData.skels || []) s.dispose(); g.userData.wire?.dispose(); }
/* swings banners, tassels and coat hems once the body has its pose */
function stepProps(list, dt, reset) { for (const { userData: u } of list) { if (u.floaters?.length) stepFloaters(u.floaters, dt); if (!u.springs) continue; if (!u.sprung) { u.springs.setInitState(); u.sprung = reset = true; } if (reset) u.springs.reset(); u.springs.update(dt); } }

/* ---- animation clips ----
   A file may bring any of these clips. Whatever it lacks comes from the shared clip file, and after
   that from the built-in poses, so a character can always do every move. */
const CLIP_NAMES = ['Idle', 'IntroAura', 'Walk', 'Run', 'Dash', 'Attack1', 'Attack2', 'Attack3', 'ParryStance', 'SkillCast', 'Hit', 'Death'];
const CLIP_FOR = (() => { const o = { dash: ['Dash'], stagger: ['Hit'], dead: ['Death'], stance: ['ParryStance'], aura: ['IntroAura'], awaken: ['IntroAura', 'SkillCast'] }, put = (l, c) => l.split(' ').forEach(k => { o[k] = c; });
  put('s1 p1 claw s1slow thrust straight counter', ['Attack1']); put('s2 p2 s2slow flick cleaveUp', ['Attack2', 'Attack1']); put('s3 p3 slam heavySlam boss3 pounce wheel', ['Attack3', 'Attack2', 'Attack1']); put('volley stomp floatCast collide flurry voltDash groundCast cast gaze levitate', ['SkillCast']); return o; })();
const FADE = .15, LEG_KEY = /^(hips|(left|right)(UpperLeg|LowerLeg|Foot|Toes))$/;
const clipLabel = n => { const k = n.split('|').pop().replace(/[._]\d+$/, '').toLowerCase(); return CLIP_NAMES.find(c => c.toLowerCase() === k); };
/* rest rotations of every recognised bone, taken in the T-pose */
const restOf = B => Object.fromEntries(Object.entries(B).map(([k, b]) => [k, { P: worldQ(b.parent), R: worldQ(b), pos: b.getWorldPosition(v3()), M: b.parent.matrixWorld.clone() }]));
/* Splits a clip into a legs half and an upper half, so a character can swing while running. Root
   motion is pinned (the game moves the body), and fingers stay with the grip. With `from`, the
   clip was made for another skeleton and is retargeted bone by bone. */
function splitClip(clip, T, from) {
  const src = from || T, keyOf = new Map(Object.entries(src.bones).map(([k, b]) => [b.name, k])), tKey = new Map(Object.entries(T.bones).map(([k, b]) => [b, k])), out = { legs: [], upper: [] }, q = new THREE.Quaternion(), p = v3();
  for (const t of clip.tracks) {
    const { nodeName, propertyName } = THREE.PropertyBinding.parseTrackName(t.name), key = keyOf.get(nodeName); if (isSway(nodeName) || isFloat(nodeName) || (key && isFinger(key)) || (from && !key)) continue;
    const node = key ? T.bones[key] : T.scene.getObjectByName(nodeName); if (!node?.isBone) continue; let up = node; while (up && !tKey.has(up)) up = up.parent; // twist bones go with their limb
    const layer = LEG_KEY.test(tKey.get(up) || '') && (key || !/^hips$/.test(tKey.get(up))) ? 'legs' : 'upper', c = t.clone(); c.name = `${node.name}.${propertyName}`;
    if (propertyName === 'quaternion') { if (from) { const a = from.rest[key], b = T.rest[key], pre = b.P.clone().invert().multiply(a.P), post = a.R.clone().invert().multiply(b.R); for (let i = 0; i < c.values.length; i += 4) q.fromArray(c.values, i).premultiply(pre).multiply(post).toArray(c.values, i); } out[layer].push(c); }
    else if (propertyName === 'position' && key === 'hips') { const a = src.rest.hips, b = T.rest.hips, inv = b.M.clone().invert(), k = b.pos.y / a.pos.y; for (let i = 0; i < c.values.length; i += 3) { p.fromArray(c.values, i).applyMatrix4(a.M); p.set(b.pos.x, b.pos.y + (p.y - a.pos.y) * k, b.pos.z).applyMatrix4(inv).toArray(c.values, i); } out.legs.push(c); }
  }
  const mk = l => new THREE.AnimationClip(`${clip.name}:${l}`, clip.duration, out[l]); return { duration: clip.duration, legs: mk('legs'), upper: mk('upper') };
}
/* parses a rigged file into { scene, bones, rest, clips } with the feet on y = 0, facing +z, in a T-pose */
async function parseRig(buf) {
  const gltf = await gltfLoader.parseAsync(buf.slice(0), ''), inner = new THREE.Group(), scene = new THREE.Group(); inner.add(gltf.scene); scene.add(inner); scene.updateMatrixWorld(true); const bones = resolveBones(scene), at = b => bones[b].getWorldPosition(v3());
  if (at('leftUpperArm').x < at('rightUpperArm').x) { inner.rotation.y = Math.PI; scene.updateMatrixWorld(true); }
  // floating halos and crowns do not count towards the height
  const floats = []; scene.traverse(o => { if (isFloat(o.name)) floats.push([o, o.parent]); }); for (const [o] of floats) o.removeFromParent(); const box = new THREE.Box3().setFromObject(scene, true); for (const [o, p] of floats) p.add(o);
  const hip = at('hips'), low = box.isEmpty() ? Math.min(at('leftFoot').y, at('rightFoot').y) : box.min.y; inner.position.set(-hip.x, -low, -hip.z); scene.updateMatrixWorld(true);
  return { gltf, scene, bones, height: box.isEmpty() ? 0 : box.max.y - low };
}
const sharedClips = () => cached(propJobs, ASSET.SHARED_CLIPS, async () => {
  const buf = await fetchAsset(ASSET.SHARED_CLIPS, 'glTF', '', true); if (!buf) return null;
  try { const s = await parseRig(buf); straightenArms(s.bones); s.scene.updateMatrixWorld(true); s.rest = restOf(s.bones); return s; } catch (e) { console.error(`[Fractured Veil] ${ASSET.SHARED_CLIPS} could not be used: ${e.message}.`); return null; }
});
const rigJobs = new Map();
/* one parsed template per cast row, or null while its file is missing or unusable */
const loadRig = id => cached(rigJobs, id, async () => {
  const row = CAST_ROWS[id], buf = await fetchAsset(row.file, 'glTF', INTERIM ? 'the interim model' : 'a diagnostic capsule'); if (!buf) return null;
  try {
    const T = await parseRig(buf); if (!T.height) throw Error('it has no meshes'); T.scale = row.heightM / T.height; prepareModel(T.scene, row, T.scale);
    straightenArms(T.bones); T.scene.updateMatrixWorld(true); T.rest = restOf(T.bones); T.names = Object.fromEntries(Object.entries(T.bones).map(([k, b]) => [k, b.name])); T.clips = {};
    const add = (list, from) => { for (const c of list) { const n = clipLabel(c.name); if (n && !T.clips[n]) T.clips[n] = splitClip(c, T, from); } }; add(T.gltf.animations); const shared = await sharedClips(); if (shared) add(shared.gltf.animations, shared);
    const lost = T.gltf.animations.filter(c => !clipLabel(c.name)).map(c => c.name); if (lost.length) console.warn(`[Fractured Veil] ${row.file}: ignoring clips with unknown names: ${lost.join(', ')}. Known names: ${CLIP_NAMES.join(', ')}.`);
    return T;
  } catch (e) { console.error(`[Fractured Veil] ${row.file} could not be used: ${e.message}. Showing ${INTERIM ? 'the interim model' : 'a diagnostic capsule'}.`); return null; }
});

const _mixQ = new THREE.Quaternion(), _pw = new THREE.Quaternion();
class GLBCharacter extends Character {
  constructor(T, cfg) { super({ rig: T, meta: { metaVersion: '1' }, expressionManager: null }, cfg); }
  attachVRM(vrm) {
    const T = this.rig = vrm.rig, c = cloneModel(T.scene, this.fx), raw = {}; for (const k in T.names) raw[k] = c.root.getObjectByName(T.names[k]);
    c.root.updateMatrixWorld(true); this.model = vrm.scene = c.root; this.mats = new Set(c.mats); this.skels = c.skels; this.raw = raw; this.scale = T.scale;
    vrm.humanoid = new VRMHumanoid(Object.fromEntries(Object.entries(raw).map(([k, node]) => [k, { node }]))); c.root.add(vrm.humanoid.normalizedHumanBonesRoot);
    for (const k in VRM_BONE) this.bones[k] = vrm.humanoid.getNormalizedBoneNode(VRM_BONE[k]) || undefined;
    this.air = new THREE.Object3D(); vrm.springBoneManager = makeSprings(c.root, this.air); vrm.springBoneManager?.setInitState(); this.floaters = makeFloaters(c.root); this.setPhase(1);
    // file clips: two layers, each a cross-fading set of actions, over the built-in pose
    this.mixer = new THREE.AnimationMixer(c.root); this.playN = 0; this.motion = [0, {}]; const keyOf = new Map(Object.entries(raw).map(([k, b]) => [b.name, k]));
    this.layers = ['legs', 'upper'].map(id => { const names = new Set(Object.values(T.clips).flatMap(k => k[id].tracks.map(t => THREE.PropertyBinding.parseTrackName(t.name).nodeName))); return { id, mix: 0, on: false, key: null, action: null, sets: {}, bones: [...names].map(n => { const o = c.root.getObjectByName(n); return { o, k: keyOf.get(n), rest: o.quaternion.clone(), out: o.quaternion.clone(), pos: n === T.names.hips ? o.position.clone() : null }; }) }; });
    vrm.update = dt => { vrm.humanoid.update(); this.blendClips(dt); vrm.springBoneManager?.update(dt); stepFloaters(this.floaters, dt); };
  }
  play(name, speed) { super.play(name, speed); this.playN++; }
  update(dt, speed = 0, opt = {}) { this.motion = [speed, opt]; super.update(dt, speed, opt); }
  /* which file clip a layer should show; null leaves the layer to the built-in pose */
  wanted(layer) {
    const [speed, opt] = this.motion, moving = speed > .25, C = this.rig.clips;
    if (this.clip && !(layer.id === 'legs' && moving && opt.mobile)) { const n = CLIP_FOR[this.clipName]?.find(c => C[c]); return n ? [n, n + '#' + this.playN, clamp(C[n].duration / this.clip.full.at(-1).t * this.cspeed, .5, 3)] : null; }
    const n = !moving ? 'Idle' : speed < 2.4 ? 'Walk' : 'Run'; return C[n] ? [n, n, n === 'Idle' ? 1 : clamp(speed / (n === 'Run' ? 5.5 : 1.35), .5, 3)] : null;
  }
  setLayer(L) {
    const w = this.wanted(L); if (!w) { L.on = false; L.key = null; return; } const [name, key, rate] = w;
    if (key !== L.key) {
      // a move that repeats needs a second action to fade into
      const set = L.sets[name] ||= { a: [], i: 1 }; set.i ^= 1; const clip = this.rig.clips[name][L.id], next = set.a[set.i] ||= this.mixer.clipAction(set.i ? clip.clone() : clip), prev = L.action; if (set.i && !set.own) set.own = next.getClip();
      next.reset(); const loops = /Idle|Walk|Run/.test(name); next.setLoop(loops ? THREE.LoopRepeat : THREE.LoopOnce, loops ? Infinity : 1); next.clampWhenFinished = true; next.setEffectiveWeight(1).play();
      if (prev && prev !== next) { if (L.mix > 0) { prev.setEffectiveWeight(prev.getEffectiveWeight()); prev.crossFadeTo(next, FADE, false); } else prev.stop(); } L.action = next; L.key = key; L.on = true;
    }
    L.action.setEffectiveTimeScale(rate);
  }
  blendClips(dt) {
    for (const L of this.layers) { if (L.bones.length) this.setLayer(L); L.was = L.mix; L.mix = clamp(L.mix + (L.on ? dt : -dt) / FADE); if (!L.mix && L.action && !L.on) { L.action.stop(); L.action = null; } }
    if (!this.layers.some(L => L.mix > 0)) return;
    // keep the built-in pose, let the mixer write its own, then blend the two
    for (const L of this.layers) for (const b of L.bones) { b.pose = (b.pose || new THREE.Quaternion()).copy(b.k ? b.o.quaternion : b.rest); b.o.quaternion.copy(b.out); if (b.pos) { b.posePos = (b.posePos || v3()).copy(b.o.position); b.o.position.copy(b.pos); } }
    this.mixer.update(dt);
    for (const L of this.layers) { const k = smooth(0, 1, L.mix); for (const b of L.bones) { b.out.copy(b.o.quaternion); b.o.quaternion.copy(b.pose).slerp(b.out, k); if (b.pos) { b.pos.copy(b.o.position); b.o.position.lerpVectors(b.posePos, b.pos, k); } } }
    // hands, sockets and effects read the normalised skeleton, so it follows the blended result
    for (const L of this.layers) if (L.mix > 0) for (const b of L.bones) { if (!b.k) continue; const r = this.rig.rest[b.k], n = this.vrm.humanoid.getNormalizedBoneNode(b.k); n.quaternion.copy(r.P).multiply(b.o.quaternion).multiply(_mixQ.copy(r.R).invert()); if (b.pos) n.position.copy(b.o.position).applyMatrix4(r.M); }
  }
  setPhase(n) { for (const o of new Set(this.meshBases())) { const [m, g] = o; if (g?.phase2) m.emissiveIntensity = n > 1 ? g.phase2 : g.intensity; } }
  meshBases() { const l = []; this.model.traverse(o => { if (o.isMesh && !o.userData.inkW) l.push([o.material, this.cfg.asset.glow?.find(g => new RegExp(g.match, 'i').test(o.material.name))]); }); return l; }
  /* geometry and textures belong to the shared template and stay */
  dispose() { this.root.removeFromParent(); for (const w of [...this.weapons, ...this.worn]) dropProp(w); this.weapons = []; this.worn = []; this.mixer.stopAllAction(); this.mixer.uncacheRoot(this.model); for (const m of this.mats) m.dispose(); for (const s of this.skels) s.dispose(); }
}

let castTurn = 0;
/* the one way to get a character: its .glb, else (interim mode) a sample .vrm, else a diagnostic capsule */
async function loadCharacter(look, opt) {
  const all = castIds(look), rigs = await Promise.all(all.map(loadRig)), have = all.map((id, i) => [id, rigs[i]]).filter(r => r[1]), old = MODEL_DATA[look] || {};
  const [id, T] = have.length ? have[castTurn++ % have.length] : [all[0], null], row = CAST_ROWS[id], cfg = { h: row.heightM / 1.72, heightM: row.heightM, color: old.color || row.palette[0].hex, hunch: old.hunch, weapon: old.weapon, asset: row, ...opt };
  if (cfg.weapon) await loadProp(ASSET.WEAPON_DATA[cfg.weapon]);
  if (T) return new GLBCharacter(T, cfg); if (INTERIM && old.url) return loadVRMCharacter(old.url, { ...old, ...opt }); return new Character(null, cfg);
}

/* ---- offset tuning: sliders for every weapon and accessory row, applied live. Used by F9 and the viewer. ---- */
function offsetTuner(getChar, onReset) {
  const mk = (t, p = {}, ...kids) => { const e = Object.assign(document.createElement(t), p); e.append(...kids); return e; }, W = ASSET.WEAPON_DATA, A = ASSET.ACCESSORY_DATA, box = mk('div', { className: 'tune' }), rows = mk('div'), note = mk('p'), out = mk('textarea', { readOnly: true, rows: 5, ariaLabel: 'Offset values' });
  const sel = mk('select', { ariaLabel: 'Item to adjust' }, mk('option', { value: '', textContent: 'Choose an item' }), mk('optgroup', { label: 'Weapons' }, ...Object.keys(W).map(k => mk('option', { value: 'w:' + k, textContent: W[k].name }))), mk('optgroup', { label: 'Accessories' }, ...Object.keys(A).map(k => mk('option', { value: 'a:' + k, textContent: A[k].name })))), hand = mk('select', { ariaLabel: 'Hand' }, mk('option', { value: 'right', textContent: 'Right hand' }), mk('option', { value: 'left', textContent: 'Left hand' }));
  const cur = () => { const id = sel.value.slice(2), row = (sel.value[0] === 'w' ? W : A)[id]; return row && { id, row, m: row.dual && hand.value === 'left' ? row.left : row }; };
  const json = () => { const c = cur(); if (!c) return ''; const f = m => ({ file: m.file, bone: m.bone, position: m.position, rotation: m.rotation, scale: m.scale }); return JSON.stringify({ [c.id]: { ...f(c.row), ...(c.row.dual ? { dual: true, left: f(c.row.left) } : {}) } }, null, 2).replace(/\[\s+([^\]]*?)\s+\]/g, (_, x) => `[${x.replace(/\s*\n\s*/g, ' ')}]`); };
  const slider = (label, min, max, st, get, set) => { const v = mk('output', { textContent: get() }), i = mk('input', { type: 'range', min, max, step: st, value: get() }); i.oninput = () => { set(+i.value); v.textContent = +i.value; getChar().reseat(); out.value = json(); }; return mk('label', {}, mk('span', { textContent: label }), i, v); };
  const draw = () => {
    const c = cur(); hand.hidden = !c?.row.dual; rows.replaceChildren(); out.value = json(); out.hidden = copy.hidden = back.hidden = !c; note.textContent = c ? `${propReady(c.m.file) ? 'Model loaded.' : 'File missing, showing a box.'} Socket: ${c.m.bone}` : ''; if (!c) return;
    ['X', 'Y', 'Z'].forEach((a, i) => rows.append(slider(`Position ${a}, m`, -.6, .6, .005, () => c.m.position[i], v => { c.m.position[i] = v; }))); ['X', 'Y', 'Z'].forEach((a, i) => rows.append(slider(`Rotation ${a}, °`, -180, 180, 1, () => c.m.rotation[i], v => { c.m.rotation[i] = v; }))); rows.append(slider('Scale', .25, 3, .01, () => c.m.scale, v => { c.m.scale = v; }));
  };
  const copy = mk('button', { className: 'btn', textContent: 'Copy JSON' }), back = mk('button', { className: 'btn', textContent: 'Back to equipped gear' });
  copy.onclick = async () => { try { await navigator.clipboard.writeText(out.value); copy.textContent = 'Copied'; } catch { out.focus(); out.select(); copy.textContent = 'Press Ctrl+C to copy'; } setTimeout(() => { copy.textContent = 'Copy JSON'; }, 1600); }; back.onclick = () => { sel.value = ''; draw(); onReset(); };
  sel.onchange = async () => { const c = cur(); if (!c) { draw(); onReset(); return; } await loadProp(c.row); if (cur()?.id !== c.id) return; if (sel.value[0] === 'w') getChar().setWeapon(c.id); else { getChar().setAccessories([]); getChar().setAccessories([c.id]); } draw(); }; hand.onchange = draw;
  for (const e of [sel, hand, rows]) e.addEventListener('keydown', ev => ev.stopPropagation()); box.append(sel, hand, note, rows, out, copy, back); draw(); return box;
}
