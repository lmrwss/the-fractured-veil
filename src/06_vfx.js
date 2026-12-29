/* =====================================================================================
   9. VFX. Short-lived meshes and one particle buffer. Every material uses premultiplied
   blending: `ink` 0 adds light, `ink` 1 paints over the scene, so light and ink mix freely.
   ===================================================================================== */
const FXG = {
  strip: new THREE.PlaneGeometry(1, 1, 44, 1), flat: new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), quad: new THREE.PlaneGeometry(1, 1), ball: new THREE.IcosahedronGeometry(1, 4),
  spike: new THREE.ConeGeometry(1, 1, 5, 1).translate(0, .5, 0), dart: new THREE.ConeGeometry(1, 1, 6, 1).rotateX(Math.PI / 2), tube: new THREE.LatheGeometry([new THREE.Vector2(1, 0), new THREE.Vector2(1, 1)], 28).rotateX(Math.PI / 2), card: new THREE.PlaneGeometry(.62, .92),
};
const PREMUL = { transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor };
const FX_SHADERS = {
  slash: { vs: 'uniform float uR,uW,uArc,uDir;varying vec2 vU;void main(){float u=position.x+.5,v=position.y+.5;vU=vec2(u,v);float a=(u-.5)*uArc*uDir,th=uW*pow(max(sin(3.14159*u),0.),.7),r=uR-th*(1.-v);gl_Position=projectionMatrix*modelViewMatrix*vec4(sin(a)*r,0.,cos(a)*r,1.);}',
    fs: `uniform float uT,uHold,uFlame,uInk,uTime;uniform vec3 uC1,uC2;varying vec2 vU;${NOISE}
      void main(){float u=vU.x,v=vU.y,hd=min(uT*2.2,1.)*1.25,e=hd-u,al=mix(smoothstep(0.,.05,e)*smoothstep(1.15,.1,e+uT*.75),1.,uHold);
       float n=fbm(vec2(u*7.-uTime*3.*uHold-uT*3.,v*3.));al*=smoothstep(uT*.75*(1.-uHold),uT*.75*(1.-uHold)+.22,n+v*.55);if(uFlame>.5)al*=smoothstep(.2,.45,fbm(vec2(u*11.-uTime*4.,v*2.-uTime*2.5))+v*.45);
       float hot=smoothstep(.5,.86,v+n*.18);vec3 c=mix(uC2*1.5,uC1*2.1,hot);al=clamp(al,0.,1.)*smoothstep(0.,.22,v);gl_FragColor=vec4(c*al,al*mix(uInk,uInk*.6+.15,hot));}`,
    u: { uT: 0, uR: 3, uW: .5, uArc: 3, uDir: 1, uHold: 0, uFlame: 0, uInk: 0, uC1: '#ffffff', uC2: '#4f9dff' } },
  ground: { vs: 'varying vec2 vP;void main(){vP=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fs: `uniform float uT,uM,uTime,uAsp;uniform vec3 uC;varying vec2 vP;${NOISE}
      void main(){vec2 p=vP;float r=length(p),a=atan(p.y,p.x),al=0.;vec3 c=uC*1.7;float ink=0.;
       if(uM<.5){float R=1.-pow(1.-uT,3.);float n=vn(vec2(a*6.,uT*4.))*.12;al=smoothstep(R-.24*(1.-uT)-.03,R,r+n)*smoothstep(R+.03,R,r)*(1.-uT);}
       else if(uM<1.5){float f=smoothstep(uT,uT-.03,r);al=(.16+.26*f)*step(r,1.)+smoothstep(.93,.96,r)*step(r,1.)*.95;c=uC*1.25;ink=.35;}
       else if(uM<2.5){float z=(p.y+1.)*.5;float e=max(abs(p.x),abs(p.y));float f=smoothstep(uT,uT-.03,z);al=.16+.26*f+max(smoothstep(.9,.95,abs(p.x)),step(.985,abs(p.y)))*.8;al*=step(e,1.);c=uC*1.25;ink=.35;}
       else if(uM<3.5){float b=smoothstep(.02,0.,abs(r-.95))+smoothstep(.014,0.,abs(r-.72))+smoothstep(.012,0.,abs(r-.36));float k=cos(a*3.+uTime);float g=smoothstep(.025,0.,abs(r*max(abs(cos(a+uTime*.6)),abs(cos(a+2.0944+uTime*.6)))-.6))*step(r,.95);float t=step(.5,fract(a*7.64+uTime*.3))*smoothstep(.05,.03,abs(r-.83));al=(b+g+t*.7)*smoothstep(0.,.12,uT)*smoothstep(1.,.75,uT);}
       else{float n=fbm(p*3.2+4.);float f=fbm(p*2.+vec2(uTime*.25,-uTime*.2));al=smoothstep(1.,.62,r+n*.4)*smoothstep(0.,.08,uT)*smoothstep(1.,.85,uT);c=mix(vec3(.012,0.,.01),uC*1.7,smoothstep(.5,.72,f));ink=1.;}
       al=clamp(al,0.,1.);gl_FragColor=vec4(c*al,al*ink);}`,
    u: { uT: 0, uM: 0, uAsp: 1, uC: '#ffffff' } },
  bolt: { vs: 'attribute float k;varying vec2 vU;void main(){vU=vec2(uv.x,k);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fs: 'uniform float uT,uInk,uTime;uniform vec3 uC1,uC2;varying vec2 vU;void main(){float d=abs(vU.x-.5)*2.,al=(1.-uT)*step(vU.y,uT*9.+.25);al*=.65+.35*step(.4,fract(uTime*31.+vU.y*3.));float core=1.-smoothstep(.34,.42,d);vec3 c=mix(uC2*2.2,uC1*2.2,core);float a=al*mix(1.-smoothstep(.42,1.,d),1.,core);gl_FragColor=vec4(c*a,a*mix(0.,1.,uInk*core));}',
    u: { uT: 0, uInk: 0, uC1: '#ffffff', uC2: '#38d8ff' } },
  orb: { vs: 'varying vec3 vN,vV,vL;void main(){vL=position;vec4 m=modelViewMatrix*vec4(position,1.);vN=normalMatrix*normal;vV=-m.xyz;gl_Position=projectionMatrix*m;}',
    fs: `uniform float uA,uInk,uTime,uHole;uniform vec3 uC1,uC2;varying vec3 vN,vV,vL;${NOISE}void main(){float f=1.-abs(dot(normalize(vN),normalize(vV)));float n=fbm(vL.xy*2.6+vec2(uTime*.7,vL.z*2.-uTime));vec3 c=mix(uC2*1.3,uC1*2.2,smoothstep(.25,.95,f+n*.35));float a=mix(.16+.84*smoothstep(.35,.95,f+n*.2),1.,uHole);c=mix(c,mix(vec3(.004,0.,.004),c,smoothstep(.45,.8,f+n*.12)),uHole);gl_FragColor=vec4(c*a*uA,a*uA*max(uInk,uHole));}`,
    u: { uA: 1, uInk: 0, uHole: 0, uC1: '#ffffff', uC2: '#6a3cff' } },
  beam: { vs: 'varying vec2 vU;varying vec3 vN,vV;void main(){vU=uv;vec4 m=modelViewMatrix*vec4(position,1.);vN=normalMatrix*normal;vV=-m.xyz;gl_Position=projectionMatrix*m;}',
    fs: `uniform float uT,uTime,uInk;uniform vec3 uC1,uC2;varying vec2 vU;varying vec3 vN,vV;${NOISE}void main(){float f=abs(dot(normalize(vN),normalize(vV)));float n=fbm(vec2(vU.x*9.,vU.y*7.-uTime*9.));float al=smoothstep(0.,.1,uT)*smoothstep(1.,.7,uT)*smoothstep(1.02,.93,vU.y+n*.08);vec3 c=mix(uC2*1.4,uC1*2.,smoothstep(.45,.9,f*.7+n*.5));al*=smoothstep(.05,.4,f+n*.35);gl_FragColor=vec4(c*al,al*uInk);}`,
    u: { uT: 0, uInk: .6, uC1: '#b98cff', uC2: '#3a0c9c' } },
  glow: { vs: 'varying vec2 vU;uniform vec2 uS;void main(){vU=uv-.5;vec4 m=modelViewMatrix*vec4(0.,0.,0.,1.);m.xy+=position.xy*uS;gl_Position=projectionMatrix*m;}',
    fs: 'uniform float uA,uStar,uInk;uniform vec3 uC;varying vec2 vU;void main(){float r=length(vU)*2.,g=pow(max(1.-r,0.),2.2);float s=max(0.,1.-abs(vU.x)*abs(vU.y)*900.)*max(0.,1.-r)*uStar;float a=clamp(mix(g,s,step(.01,uStar)*.8),0.,1.)*uA;gl_FragColor=vec4(uC*2.*a,a*uInk);}',
    u: { uA: 1, uStar: 0, uInk: 0, uC: '#ffffff', uS: [1, 1] } },
  pillar: { vs: 'varying vec2 vU;void main(){vU=uv;vec4 b=modelMatrix*vec4(0.,0.,0.,1.);vec3 r=normalize(vec3(viewMatrix[0][0],0.,viewMatrix[2][0]));vec3 p=b.xyz+r*position.x*length(modelMatrix[0].xyz)+vec3(0.,(position.y+.5)*length(modelMatrix[1].xyz),0.);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}',
    fs: 'uniform float uA,uTime;uniform vec3 uC;varying vec2 vU;void main(){float x=abs(vU.x-.5)*2.,a=pow(1.-x,2.)*pow(1.-vU.y,1.6)*uA*(.85+.15*sin(uTime*5.));gl_FragColor=vec4(uC*1.4*a,0.);}', u: { uA: 1, uC: '#ffffff' } },
  ghost: { vs: '#include <common>\n#include <skinning_pars_vertex>\nvarying vec3 vN,vV;void main(){\n#include <beginnormal_vertex>\n#include <skinbase_vertex>\n#include <skinnormal_vertex>\n#include <begin_vertex>\n#include <skinning_vertex>\nvec4 m=modelViewMatrix*vec4(transformed,1.);vN=normalMatrix*objectNormal;vV=-m.xyz;gl_Position=projectionMatrix*m;}',
    fs: 'uniform float uT;uniform vec3 uC;uniform float uInk;varying vec3 vN,vV;void main(){float f=1.-abs(dot(normalize(vN),normalize(vV)));float a=(1.-uT)*(.12+.6*f*f);gl_FragColor=vec4(uC*1.5*a,a*uInk);}', u: { uT: 0, uInk: 0, uC: '#8fc7ff' } },
};
function fxMat(kind, over = {}) {
  const d = FX_SHADERS[kind], u = { uTime: SH.uTime }; for (const k in d.u) { const v = over[k] ?? d.u[k]; u[k] = { value: typeof v === 'string' ? new C3(v) : Array.isArray(v) ? new THREE.Vector2(...v) : v }; }
  return new THREE.ShaderMaterial({ ...PREMUL, uniforms: u, vertexShader: d.vs, fragmentShader: d.fs });
}
const FX = {
  live: [],
  add(obj, life, upd, opt = {}) { scene.add(obj); const e = { obj, t: 0, life, upd, foe: opt.foe, end: opt.end, dead: false }; this.live.push(e); upd?.(0, e, 0); return e; },
  mesh(geo, kind, u, order = 5) { const m = new THREE.Mesh(geo, fxMat(kind, u)); m.frustumCulled = false; m.renderOrder = order; return m; },
  drop(e) { e.obj.removeFromParent(); e.obj.traverse(o => { if (o.userData.own) o.geometry.dispose(); if (o.userData.skel) o.userData.skel.dispose(); if (o.material && !o.userData.keep) o.material.dispose(); }); e.end?.(); },
  update(dt) { for (let i = this.live.length - 1; i >= 0; i--) { const e = this.live[i], d = dt * (e.foe ? G.enemyTime : 1); e.t += d; if (e.dead || e.t >= e.life) { this.live.splice(i, 1); this.drop(e); } else e.upd?.(e.t / e.life, e, d); } SkillInk.update(dt); },
  clear() { for (const e of this.live) this.drop(e); this.live.length = 0; SkillInk.clear(); },
};
const setT = (m, k) => { m.material.uniforms.uT.value = k; };

/* ---- particles: one draw call. kind 0 spark, 1 smoke, 2 ink ---- */
const PARTS = (() => {
  const N = 2600, P = new Float32Array(N * 3), C = new Float32Array(N * 4), Z = new Float32Array(N * 2), V = new Float32Array(N * 3), L = new Float32Array(N * 5); let head = 0, dirty = false;
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('c', new THREE.BufferAttribute(C, 4).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('z', new THREE.BufferAttribute(Z, 2).setUsage(THREE.DynamicDrawUsage));
  const uH = { value: 700 }, m = new THREE.ShaderMaterial({ ...PREMUL, uniforms: { uH, uTime: SH.uTime }, vertexShader: 'attribute vec4 c;attribute vec2 z;uniform float uH;varying vec4 vC;varying float vK,vS;void main(){vC=c;vK=z.y;vS=fract(position.x*7.3+position.z*3.1);vec4 m=modelViewMatrix*vec4(position,1.);gl_PointSize=c.a<=0.?0.:clamp(z.x*uH*projectionMatrix[1][1]/max(-m.z,.2),1.,420.);gl_Position=c.a<=0.?vec4(2.,2.,2.,1.):projectionMatrix*m;}',
    fragmentShader: `varying vec4 vC;varying float vK,vS;uniform float uTime;${NOISE}void main(){vec2 q=gl_PointCoord-.5;float r=length(q)*2.;if(r>1.)discard;float a;float ink=0.;vec3 c=vC.rgb;if(vK<.5){a=smoothstep(1.,.25,r);c*=2.2;}else if(vK<1.5){a=smoothstep(1.,.1,r+fbm(q*4.+vS*9.)*.7-.2)*.42;ink=.7;}else{a=smoothstep(.95,.82,r+vn(q*7.+vS*20.)*.45);ink=1.;}a*=vC.a;gl_FragColor=vec4(c*a,a*ink);}` });
  const pts = new THREE.Points(g, m); pts.frustumCulled = false; pts.renderOrder = 6; scene.add(pts);
  return {
    clear() { L.fill(0); C.fill(0); Z.fill(0); dirty = true; },
    emit(x, y, z, vx, vy, vz, c, size, life, grav, kind) { const i = head = (head + 1) % N, q = i * 3; P[q] = x; P[q + 1] = y; P[q + 2] = z; V[q] = vx; V[q + 1] = vy; V[q + 2] = vz; const k = col(c); C[i * 4] = k.r; C[i * 4 + 1] = k.g; C[i * 4 + 2] = k.b; C[i * 4 + 3] = 1; Z[i * 2] = size; Z[i * 2 + 1] = kind; L[i * 5] = life; L[i * 5 + 1] = life; L[i * 5 + 2] = grav; L[i * 5 + 3] = size; L[i * 5 + 4] = kind; },
    update(dt) {
      uH.value = renderer.domElement.height * .5; let any = false; for (let i = 0; i < N; i++) { const l = i * 5; if (L[l] <= 0) continue; any = true; L[l] -= dt; const q = i * 3, k = Math.max(0, L[l] / L[l + 1]), sm = L[l + 4] === 1, dr = Math.exp(-dt * (sm ? 2.2 : 1.6)); V[q] *= dr; V[q + 2] *= dr; V[q + 1] = V[q + 1] * dr + L[l + 2] * dt; P[q] += V[q] * dt; P[q + 1] += V[q + 1] * dt; P[q + 2] += V[q + 2] * dt; if (P[q + 1] < .03 && V[q + 1] < 0) { P[q + 1] = .03; V[q + 1] *= -.3; } C[i * 4 + 3] = sm ? Math.sin(Math.min(1, (1 - k) * 4) * 1.57) * k : Math.min(1, k * 2); Z[i * 2] = sm ? L[l + 3] * (1.5 - k * .8) : L[l + 3] * (.35 + .65 * k); }
      if (any || dirty) for (const n of ['position', 'c', 'z']) g.attributes[n].needsUpdate = true; dirty = any;
    },
  };
})();
const PKIND = { smoke: 1, ink: 2 };
/* pos: centre. dir + spread aim it; without dir it is a dome */
function burst(pos, { n = 12, c = ['#ffffff'], speed = 5, size = .1, life = .6, up = 1.5, grav = -7, kind, ink, dir, spread = .6, r = .1 } = {}) {
  const k = PKIND[kind] ?? 0;
  for (let i = 0; i < n; i++) { const a = rand(TAU), e = rand(-.4, 1), s = speed * rand(.35, 1), h = Math.sqrt(1 - e * e * .8); let vx = Math.cos(a) * h * s, vy = e * s * .6 + rand(up), vz = Math.sin(a) * h * s; if (dir) { vx = (dir.x + rand(-spread, spread)) * s; vy = (dir.y + rand(-spread, spread)) * s + rand(up); vz = (dir.z + rand(-spread, spread)) * s; } const cc = pick(c); PARTS.emit(pos.x + rand(-r, r), pos.y + rand(-r, r), pos.z + rand(-r, r), vx, vy, vz, cc, size * rand(.6, 1.35), life * rand(.55, 1), grav, k || (ink && i % 2 ? 2 : 0)); }
}
function slashFx(pos, yaw, o) {
  const m = FX.mesh(FXG.strip, 'slash', { uR: o.r || 2.8, uW: (o.w || .42) * 1.7, uArc: (o.arc || 170) * DEG, uDir: o.dir || 1, uC1: o.c1, uC2: o.c2, uFlame: o.flame ? 1 : 0, uInk: o.ink ? .85 : .12 });
  m.position.copy(pos); m.rotation.set(0, yaw, (o.roll || 0) * DEG, 'YXZ'); FX.add(m, (o.life || .28) * 1.15, k => setT(m, k), { foe: o.foe }); return m;
}
const ringFx = (pos, r, c, life = .45, foe) => { const m = FX.mesh(FXG.flat, 'ground', { uM: 0, uC: c }, 3); m.position.set(pos.x, .05, pos.z); m.scale.setScalar(r * 1.15); return FX.add(m, life, k => setT(m, k), { foe }); };
const wardFx = (pos, r, c, life, foe) => { const m = FX.mesh(FXG.flat, 'ground', { uM: 3, uC: c }, 3); m.position.set(pos.x, (pos.y || 0) + .045, pos.z); m.scale.setScalar(r); return FX.add(m, life, k => setT(m, k), { foe }); };
const poolFx = (pos, r, c, life, foe) => { const m = FX.mesh(FXG.flat, 'ground', { uM: 4, uC: c }, 2); m.position.set(pos.x, .035, pos.z); m.rotation.y = rand(TAU); m.scale.setScalar(r * 1.2); return FX.add(m, life, k => setT(m, k), { foe }); };
/* danger marking: fills up until the hit lands */
function teleFx(mark, o, foe, c) { const m = FX.mesh(FXG.flat, 'ground', { uM: o.shape === 'line' ? 2 : 1, uC: c }, 3); if (o.shape === 'line') { const d = fwd(mark.yaw); m.position.set(mark.x + d.x * o.len / 2, .04, mark.z + d.z * o.len / 2); m.rotation.y = mark.yaw; m.scale.set(o.w / 2 + .1, 1, o.len / 2); } else { m.position.set(mark.x, .04, mark.z); m.scale.setScalar(o.r); } return FX.add(m, o.dur, k => setT(m, k), { foe }); }
function starFx(pos, size, c, life = .16, ink = 0) { const m = FX.mesh(FXG.quad, 'glow', { uC: c, uStar: 1, uS: [size, size], uInk: ink }, 7); m.position.copy(pos); return FX.add(m, life, k => { m.material.uniforms.uA.value = 1 - k; m.material.uniforms.uS.value.setScalar(size * (.6 + k * .7)); }); }
/* jagged ribbon that faces the camera when it is born */
function boltFx(a, b, { w = .12, c1 = '#ffffff', c2 = '#38d8ff', life = .25, ink = 0, jag = .16, n = 9 } = {}) {
  const p = [], uv = [], k = [], ix = [], d = v3().subVectors(b, a), L = d.length(), view = v3().subVectors(camera.position, a), side = v3().crossVectors(d, view).normalize(), up = v3().crossVectors(side, d).normalize(), q = v3();
  for (let i = 0; i <= n; i++) { const t = i / n, j = i && i < n ? jag * L : 0; q.lerpVectors(a, b, t).addScaledVector(side, rand(-j, j)).addScaledVector(up, rand(-j, j) * .5); const h = w * (1 - t * .85) * rand(.7, 1.3); for (const s of [-1, 1]) { p.push(q.x + side.x * h * s, Math.max(.03, q.y + side.y * h * s), q.z + side.z * h * s); uv.push(s * .5 + .5, t); k.push(t); } if (i) { const o = i * 2; ix.push(o - 2, o - 1, o, o, o - 1, o + 1); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('k', new THREE.Float32BufferAttribute(k, 1)); g.setIndex(ix);
  const m = FX.mesh(g, 'bolt', { uC1: c1, uC2: c2, uInk: ink }, 7); m.userData.own = true; return FX.add(m, life, x => setT(m, x));
}
const boltStarFx = (pos, o) => { for (let i = 0; i < o.n; i++) { const a = i / o.n * TAU + rand(.4), e = rand(-.3, .8), r = o.r * rand(.6, 1); boltFx(pos, v3(pos.x + Math.cos(a) * r, Math.max(.05, pos.y + e * r * .7), pos.z + Math.sin(a) * r), { w: .13 * (o.wide || 1), c1: o.c1, c2: o.c2, life: o.life, ink: o.ink || 0 }); } flashLight(pos, o.ink ? o.c2 : o.c1, 40, .3); };
/* crystals pushed out of the ground */
const SPIKE_LOOK = { ice: ['#bfeaff', '#2f7fb8', '#ffffff'], obsidian: ['#2a1838', '#6a2cff', '#c9a6ff'], blood: ['#2a0810', '#d8102c', '#ff8a90'] };
const spikeMats = {}; const spikeMat = k => spikeMats[k] || (spikeMats[k] = new THREE.MeshStandardMaterial({ color: SPIKE_LOOK[k][0], emissive: SPIKE_LOOK[k][1], emissiveIntensity: k === 'ice' ? .55 : .9, roughness: .22, metalness: .1, flatShading: true }));
function spikesFx(list, kind, life, foe) {
  const m = new THREE.InstancedMesh(FXG.spike, spikeMat(kind), list.length), M = new THREE.Matrix4(), q = new THREE.Quaternion(), s = v3(); m.frustumCulled = false; m.castShadow = true; m.userData.keep = true;
  const poses = list.map(o => ({ ...o, q: new THREE.Quaternion().setFromEuler(new THREE.Euler(rand(-.3, .3) + (o.lean || 0) * Math.cos(o.yaw || 0), rand(TAU), rand(-.3, .3) - (o.lean || 0) * Math.sin(o.yaw || 0))) }));
  FX.add(m, life, (k, e) => { poses.forEach((o, i) => { const t = e.t - (o.delay || 0), up = t < 0 ? 0 : outBack(clamp(t / .13)), dn = 1 - smooth(.72, 1, k); const h = Math.max(.001, up * dn) * o.h; q.copy(o.q); M.compose(v3(o.x, -.05, o.z), q, s.set(o.w * (.5 + .5 * dn), h, o.w * (.5 + .5 * dn))); m.setMatrixAt(i, M); }); m.instanceMatrix.needsUpdate = true; }, { foe, end: () => m.dispose() });
  for (const o of list) if (Math.random() < .5) burst(v3(o.x, .2, o.z), { n: 2, c: [SPIKE_LOOK[kind][2], SPIKE_LOOK[kind][1]], speed: 3, up: 3, size: .08, life: .6 });
}
/* freezes the character's current pose as a fading silhouette */
let ghostN = 0;
function ghostFx(ch, c, life = .35, { ink = 0, offset } = {}) {
  if (ghostN >= 10) return null; const g = new THREE.Group(), skels = new Map(); ch.root.updateMatrixWorld(true);
  const mat = fxMat('ghost', { uC: c, uInk: ink });
  ch.root.traverseVisible(o => {
    if (!o.isMesh || [o.material].flat().every(m => m.side === THREE.BackSide || m.isOutline)) return; let m;
    if (o.isSkinnedMesh) { let sk = skels.get(o.skeleton); if (!sk) { o.skeleton.update(); sk = new THREE.Skeleton(o.skeleton.bones, o.skeleton.boneInverses); sk.boneMatrices.set(o.skeleton.boneMatrices.subarray(0, sk.boneMatrices.length)); sk.update = () => {}; skels.set(o.skeleton, sk); } m = new THREE.SkinnedMesh(o.geometry, mat); m.bindMode = 'detached'; m.bind(sk, o.bindMatrix); m.bindMatrixInverse.copy(o.bindMatrixInverse); }
    else m = new THREE.Mesh(o.geometry, mat);
    m.matrixAutoUpdate = false; m.matrix.copy(o.matrixWorld); m.frustumCulled = false; m.renderOrder = 4; g.add(m);
  });
  if (!g.children.length) return null; if (offset) g.position.copy(offset); ghostN++; return FX.add(g, life, k => { mat.uniforms.uT.value = k; }, { end: () => { ghostN--; for (const s of skels.values()) s.dispose(); } });
}
/* ribbon that follows the weapon from grip to tip */
class Trail {
  constructor() { this.n = 16; this.p = new Float32Array(this.n * 6); const g = new THREE.BufferGeometry(), uv = [], ix = []; for (let i = 0; i < this.n; i++) { const t = i / (this.n - 1); uv.push(0, t, 1, t); if (i) { const o = i * 2; ix.push(o - 2, o - 1, o, o, o - 1, o + 1); } } g.setAttribute('position', new THREE.BufferAttribute(this.p, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix);
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...PREMUL, uniforms: { uA: { value: 0 }, uC1: { value: new C3() }, uC2: { value: new C3() } }, vertexShader: 'varying vec2 vU;void main(){vU=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform float uA;uniform vec3 uC1,uC2;varying vec2 vU;void main(){float a=pow(1.-vU.y,1.5)*smoothstep(.1,1.,vU.x)*uA;gl_FragColor=vec4(mix(uC2*1.3,uC1*1.9,smoothstep(.7,1.,vU.x))*a,a*.1);}' })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 5; this.on = 0; this.fresh = true; scene.add(this.mesh); }
  update(ch, active, cols, dt) {
    this.on = damp(this.on, active && ch.weapons.length ? 1 : 0, active ? 40 : 16, dt); this.mesh.visible = this.on > .02; if (!this.mesh.visible) { this.fresh = true; return; } if (dt <= 0) return;
    const a = ch.tip(0, _t1), b = ch.tip(1, _t2), p = this.p; if (this.fresh) { for (let i = 0; i < this.n; i++) { a.toArray(p, i * 6); b.toArray(p, i * 6 + 3); } this.fresh = false; } else { p.copyWithin(6, 0, p.length - 6); a.toArray(p, 0); b.toArray(p, 3); }
    this.mesh.geometry.attributes.position.needsUpdate = true; const u = this.mesh.material.uniforms; u.uA.value = this.on * .8; u.uC1.value.copy(col(cols[0])); u.uC2.value.copy(col(cols[1]));
  }
  dispose() { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}
const _t1 = v3(), _t2 = v3();
const HIT_FX = {
  cut: { c: ['#ffffff', '#9fd0ff'], star: '#ffffff', sfx: 'cut' }, fire: { c: ['#ffcf6a', '#ff5a1f'], star: '#ffb46a', sfx: 'hit' }, ice: { c: ['#ffffff', '#8fdcff'], star: '#bfeaff', sfx: 'cut' }, volt: { c: ['#ffffff', '#38d8ff'], star: '#9af0ff', sfx: 'hit' },
  null: { c: ['#c9a6ff', '#5a1cff'], star: '#b98cff', sfx: 'hit' }, blunt: { c: ['#ffffff', '#8ff0ff'], star: '#d6fdff', sfx: 'hit' }, black: { c: ['#ff1230', '#ff7a86'], star: '#ff3048', sfx: 'crit' }, claw: { c: ['#ff8a9a', '#d8203a'], star: '#ff9aa6', sfx: 'hit' },
};
function hitFx(pos, kind, dir, crit, blood, skill) {
  const h = HIT_FX[kind] || HIT_FX.cut; if (CardInk.styles[skill]) CardInk.cross(skill,pos,crit ? .91 : .58,.15,3); else starFx(pos, crit ? 2.6 : 1.5, crit ? '#ffd75e' : h.star, crit ? .2 : .13);
  burst(pos, { n: crit ? 18 : 9, c: h.c, speed: crit ? 11 : 8, size: .075, life: .4, dir, spread: .7, up: 2, grav: -9 }); if (blood) burst(pos, { n: 5, c: blood, speed: 5, size: .15, life: .55, dir, spread: .8, up: 2, grav: -12, kind: 'ink' });
}

/* ---- card faces, drawn once per card and reused by HUD, panels, drops and reveals ---- */
const itemOf = id => { const [k, n] = id.split(':'); return { k, id: n, d: { w: WEAPON_DATA, s: SKILL_DATA, a: ACCESSORY_DATA }[k][n] }; };
const rarityOf = it => it.k === 'a' ? (it.d.slot === 'Boss Relic' ? 'Legendary' : 'Epic') : it.d.rarity;
const artCache = new Map();
/* a paper card as a canvas, for the cards lying in the world: picture, name, tag, notches for rarity */
function cardArt(ref) {
  if (artCache.has(ref)) return artCache.get(ref);
  const it = itemOf(ref), w = 460, h = 680, cv = makeCanvas(w, h), x = cv.getContext('2d'), n = RARITY[rarityOf(it)].rank, dark = it.d.type === 'Any', bmp = PAPER.bitmaps.get(ref);
  x.fillStyle = dark ? '#1b181c' : '#eadfc9'; x.fillRect(0, 0, w, h); x.fillStyle = '#0e0c0f'; x.fillRect(32, 44, w - 64, 416); if (bmp) x.drawImage(bmp, 18, 0, 364, 382, 32, 44, w - 64, 416);
  x.fillStyle = dark ? '#eadfc9' : '#0e0c0f'; x.textBaseline = 'alphabetic'; const words = it.d.name.split(' '); let s = 58, L; do { x.font = `900 ${s -= 2}px Satoshi,"Segoe UI",sans-serif`; L = ['']; for (const q of words) { const t = (L.at(-1) + ' ' + q).trim(); if (L.at(-1) && x.measureText(t).width > w - 64) L.push(q); else L[L.length - 1] = t; } } while ((L.length > 2 || L.some(t => x.measureText(t).width > w - 64)) && s > 24);
  L.forEach((t, i) => x.fillText(t, 32, 520 + i * s)); x.font = '700 32px Satoshi,"Segoe UI",sans-serif'; x.fillStyle = dark ? '#d6c8ab' : '#5a4d3e'; x.fillText(it.d.tag || it.d.slot || it.d.type, 32, 646); x.fillStyle = '#b5152b'; for (let i = 0; i < n; i++) { const X = 32 + i * 46; x.beginPath(); x.moveTo(X, 0); x.lineTo(X + 28, 0); x.lineTo(X + 14, 30); x.fill(); }
  artCache.set(ref, cv); return cv;
}
const cardTex = new Map(); const cardTexture = ref => cached(cardTex, ref, () => { const t = new THREE.CanvasTexture(cardArt(ref)); t.colorSpace = THREE.SRGBColorSpace; return t; });

/* Draws one of everything once, so the first cast in a fight never waits for a shader.
   The samples stay referenced: three.js frees a program when its last material goes. */
const KEEPERS = new THREE.Group();
function prewarm() {
  if (!KEEPERS.children.length) { for (const k in FX_SHADERS) { const geo = k === 'bolt' ? (() => { const g = FXG.quad.clone(); g.setAttribute('k', new THREE.Float32BufferAttribute([0, 0, 1, 1], 1)); return g; })() : FXG.quad; KEEPERS.add(new THREE.Mesh(geo, fxMat(k))); } for (const k in SPIKE_LOOK) KEEPERS.add(new THREE.InstancedMesh(FXG.spike, spikeMat(k), 1)); KEEPERS.add(new THREE.Mesh(FXG.quad, portalMat('#ffffff', '#ffb52e'))); KEEPERS.children.forEach(m => { m.frustumCulled = false; m.scale.setScalar(.001); }); scene.add(KEEPERS); }
  KEEPERS.visible = true; KEEPERS.position.copy(camera.position); drawFrame(); KEEPERS.visible = false;
}

// Shared grain texture for pooled ink strikes and skill bursts.
const inkErosion = (() => {
  const data = new Uint8Array(128 * 128);
  let seed = 73;
  for (let i = 0; i < data.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    data[i] = seed >>> 24;
  }
  const map = new THREE.DataTexture(data, 128, 128, THREE.RedFormat);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.minFilter = map.magFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  return map;
})();
const inkStrikeFragment = `
  varying vec2 st;
  uniform sampler2D grain;
  uniform vec3 core, rim;
  uniform float age, alpha, oath;
  void main() {
    vec2 p = st * vec2(0.64, 0.095) - vec2(age * 0.11, 0.);
    float n = texture2D(grain,p).r * .68 + texture2D(grain,p*3.5).r * .32;
    float edge = abs(2.*st.y-1.) + (n-.5)*.36;
    float cut = smoothstep(.36,1.,age) * 1.45 + .34*edge;
    float coverage = smoothstep(cut,cut+.08,n+.29);
    if (edge>1. || coverage<.015) discard;
    vec3 border = mix(vec3(.005,.004,.008),vec3(1.,.47,.32),oath);
    vec3 band = mix(core,rim,step(.39,edge));
    band = mix(band,border,step(.81,edge));
    gl_FragColor = vec4(band,coverage*alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

// Snapshot the release point once. Subsequent waves can follow a moving area
// without rotating or dragging any previously released wave.
function inkWave(style, origin, yaw, radius, life, core, rim, tilt=0) {
  const center=origin.clone();
  return CombatFX.ribbon('ring',life,core,rim,(m,u,s)=>{
    m.position.copy(center);
    m.rotation.set(tilt,yaw,0,'YXZ');
    m.scale.setScalar(radius*(.14+.86*(1-(1-u)**3)));
    s.alpha.value*=.82;
  },false,style);
}

// One fixed instance batch per silhouette. A slot owns its world transform,
// velocity and shader parameters for its full lifetime, including delayed starts.
const SkillInk = (() => {
  function strip(fn, n=48) {
    const xyz=[], uv=[], indices=[];
    for(let i=0;i<=n;i++) {
      for(let j=0;j<2;j++) { xyz.push(...fn(i/n,j,i)); uv.push(i/n,j); }
      const k=i*2;
      if(i<n) indices.push(k,k+1,k+2,k+2,k+1,k+3);
    }
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(xyz,3));
    g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
    g.setIndex(indices);
    return g;
  }
  const material=new THREE.ShaderMaterial({
    side:THREE.DoubleSide,transparent:true,depthWrite:false,
    uniforms:{grain:{value:inkErosion}},
    vertexShader:`attribute vec3 hot, rim; attribute vec2 phase;
      varying vec3 a,b; varying vec2 st,life;
      void main(){
        a=hot;b=rim;st=uv;life=phase;
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
      }`,
    fragmentShader:`uniform sampler2D grain;
      varying vec3 a,b; varying vec2 st,life;
      void main(){
        vec2 q=st*vec2(.83,.13)-vec2(life.x*.22,0.);
        float n=.68*texture2D(grain,q).r+.32*texture2D(grain,q*3.7).r;
        float d=abs(st.y*2.-1.)+(n-.5)*.29;
        float erode=smoothstep(.46,1.,life.x)*1.38+.27*d;
        float alpha=smoothstep(erode,erode+.085,n+.29)*life.y;
        if(alpha<.025 || d>1.) discard;
        vec3 band=mix(a,b,step(.36,d));
        band=mix(band,vec3(.007,.004,.012),step(.83,d));
        gl_FragColor=vec4(band,alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  material.forceSinglePass=true;
  const batches=[], colors=new Map();
  function batch(key,geo,capacity) {
    const mesh=new THREE.InstancedMesh(geo,material,capacity);
    mesh.count=0;mesh.visible=false;mesh.frustumCulled=false;mesh.renderOrder=7;
    mesh.name='SkillInk/'+key;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    const attr=(name,n)=>{
      const data=new THREE.InstancedBufferAttribute(new Float32Array(capacity*n),n);
      data.setUsage(THREE.DynamicDrawUsage); geo.setAttribute(name,data);return data;
    };
    const slots=Array.from({length:capacity},()=>({
      node:new THREE.Object3D(),velocity:v3(),size:v3(),active:false
    }));
    batches.push({key,mesh,slots,hot:attr('hot',3),rim:attr('rim',3),phase:attr('phase',2)});
    scene.add(mesh);
  }
  batch('ring',strip((t,j)=>[Math.cos(TAU*t)*(1-.12*j),0,Math.sin(TAU*t)*(1-.12*j)]),96);
  batch('arc',strip((t,j)=>{
    const a=(t-.5)*3.6,r=1-.23*j*Math.sin(Math.PI*t);
    return [Math.sin(a)*r,0,Math.cos(a)*r];
  }),96);
  batch('shard',new THREE.OctahedronGeometry(1),192);
  batch('ray',strip((t,j)=>[(j-.5)*(.04+.96*Math.sin(Math.PI*t)),0,t],20),160);
  batch('bolt',strip((t,j,i)=>[(j-.5)*(1-.7*t)+Math.sin(i*47)*1.6*Math.sin(t*Math.PI),.3*Math.sin(i*13),t],16),128);
  batch('orb',new THREE.SphereGeometry(1,24,14),16);
  const byName=Object.fromEntries(batches.map(b=>[b.key,b]));
  function color(hex) {
    if(!colors.has(hex)) colors.set(hex,new THREE.Color(hex));
    return colors.get(hex);
  }
  function emit(shape,key,p,yaw,life,x,y,z,hot,rim,delay=0) {
    const slots=byName[shape].slots;
    let s=slots[0];
    for(let i=0;i<slots.length;i++){
      if(!slots[i].active){s=slots[i];break;}
      if(slots[i].life!==Infinity && (s.life===Infinity || slots[i].t>s.t))s=slots[i];
    }
    s.active=true;s.key=key;s.life=life;s.t=-delay;s.alpha=1;
    s.hot=color(hot);s.rim=color(rim);s.grow=0;s.spin=0;s.track=null;
    s.velocity.set(0,0,0);s.size.set(x,y,z);
    s.node.position.copy(p);s.node.rotation.set(0,yaw,0,'YXZ');
    return s;
  }
  function update(dt) {
    for(const b of batches){
      let n=0;
      for(let i=0;i<b.slots.length;i++){
        const s=b.slots[i];if(!s.active)continue;
        s.t+=dt;
        if(s.t>=s.life || s.track?.ended || (s.track && s.serial!==s.track.serial)){s.active=false;s.track=null;continue;}
        if(s.t<0)continue;
        const u=s.t/s.life, m=s.node;
        if(s.track){
          m.position.copy(s.track.position);
          m.quaternion.copy(s.track.quaternion);
        } else {
          m.position.addScaledVector(s.velocity,Math.min(s.t,dt));
          if(s.spin)m.rotateY(s.spin*dt);
        }
        m.scale.copy(s.size).multiplyScalar(1+s.grow*(smooth(0,.67,u)-1));
        m.updateMatrix();b.mesh.setMatrixAt(n,m.matrix);
        b.hot.setXYZ(n,s.hot.r,s.hot.g,s.hot.b); b.rim.setXYZ(n,s.rim.r,s.rim.g,s.rim.b);
        b.phase.setXY(n++,u,s.alpha);
      }
      b.mesh.count=n;b.mesh.visible=n>0;
      if(n) b.mesh.instanceMatrix.needsUpdate=b.hot.needsUpdate=b.rim.needsUpdate=b.phase.needsUpdate=true;
    }
  }
  function clear(){
    for(const b of batches){
      for(const s of b.slots){s.active=false;s.track=null;}
      b.mesh.visible=false;b.mesh.count=0;
    }
  }
  return {emit,update,clear};
})();
