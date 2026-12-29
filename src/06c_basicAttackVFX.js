// World-space effect pool. Only socket effects resample the rig after release.
const CombatFX = (() => {
  const pool = new Map(), geos = new Map(), tmp = v3(), end = v3(), axis = v3(0,0,1);
  const violet = '#9b3cff', red = '#e02835', mint = '#24e09f', white = '#ecfff9', ink = '#0f0c14';
  function lease(key, create, life, update) {
    if (!pool.has(key)) pool.set(key, []);
    const free = pool.get(key), m = free.pop() || create();
    m.userData.keep = true;
    m.position.set(0,0,0); m.rotation.set(0,0,0); m.scale.setScalar(1);
    m.renderOrder = m.material.uniforms?.age ? 7 : 0;
    m.frustumCulled = false;
    return FX.add(m,life,(u,e,dt) => update(m,u,e,dt),{end: () => free.push(m)});
  }
  function strip(fn,n=80) {
    const xyz=[], uv=[], idx=[];
    for (let i=0;i<=n;i++) {
      for (let j=0;j<2;j++) { xyz.push(...fn(i/n,j,i)); uv.push(i/n,j); }
      const k=2*i;
      if (i<n) idx.push(k,k+1,k+2,k+2,k+1,k+3);
    }
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(xyz,3));
    g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
    g.setIndex(idx); return g;
  }
  const shapes = {
    slash: () => strip((u,j) => {
      const a=(u-.5)*3.14, r=1-j*.21*Math.sin(Math.PI*u);
      return [Math.sin(a)*r,0,Math.cos(a)*r];
    }),
    wave: () => strip((u,j) => [2*u-1,0,(.52-j*.27)*Math.sin(Math.PI*u)]),
    patch: () => strip((u,j,i) => {
      const r=j*(.94+.05*Math.sin(i*TAU*13/80));
      return [Math.cos(TAU*u)*r,0,Math.sin(TAU*u)*r];
    }),
    ring: () => strip((u,j) => [Math.cos(TAU*u)*(1-j*.07),0,Math.sin(TAU*u)*(1-j*.07)]),
    edge: () => strip((u,j) => [(j-.5)*.065,0,u]),
    fin: () => strip((u,j) => [Math.sin(u*Math.PI)*(.38-j*.21)-.06,0,u*.94-.48]),
    helix: () => strip((u,j) => [Math.cos(13*u)*(.1+j*.055),Math.sin(13*u)*(.1+j*.055),u]),
    coil: () => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({length:65},(_,i)=>{
      const t=i/64, a=(t-.5)*2.65, r=2.55+.22*Math.sin(21*t);
      return v3(r*Math.sin(a),.25*Math.cos(21*t),r*Math.cos(a));
    })),96,.115,8,false),
    bolt: () => {
      const zig=Array.from({length:14},()=>rand(-.15,.15));
      return strip((u,j,i)=>[zig[i]*Math.sin(u*Math.PI)+(j-.5)*.075*(1-u),.045*Math.sin(i*4),u],13);
    },
    beam: () => strip((u,j,i)=>[(j-.5)*(1+.23*Math.sin(i*13)),0,u]),
    flame: () => strip((u,j)=>[(j-.5)*(1-u)+.13*Math.sin(10*u),u,0]),
    crack: () => strip((u,j,i)=>[.08*Math.sin(i*14)+(j-.5)*.045*(1-u),0,u],13)
  };
  function ribbon(kind,life,core,rim,draw,teeth=false,inkStyle=null) {
    if (!geos.has(kind)) geos.set(kind,shapes[kind]());
    return lease(inkStyle ? inkStyle + ':' + kind : kind,()=>{
      const material=new THREE.ShaderMaterial({
        side: THREE.DoubleSide, transparent:true, depthWrite:false,
        uniforms:{core:{value:new THREE.Color()},rim:{value:new THREE.Color()},age:{value:0},alpha:{value:1},teeth:{value:0}},
        vertexShader:`varying vec2 st;
        void main(){st=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
        fragmentShader:`varying vec2 st; uniform vec3 core,rim; uniform float age,alpha,teeth;
        void main(){
          float noise=sin(st.x*89.-age*31.)*.5+sin(st.x*185.+age*43.)*.3;
          float d=abs(st.y*2.-1.);
          float line=sin(st.x*28.+st.y*12.-age*23.+noise);
          vec3 color=mix(core,rim,smoothstep(.32,.63,d+.12*noise));
          if(teeth>.5 && st.y<.115+.12*noise) color=vec3(.004,.003,.007);
          gl_FragColor=vec4(color*(1.04+.19*line),alpha*(1.-smoothstep(.89,1.,d)*.8));
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`
      });
      if (inkStyle) {
        material.uniforms.grain={value:inkErosion};
        material.uniforms.oath={value:inkStyle==='oath' ? 1 : 0};
        material.fragmentShader=inkStrikeFragment;
      }
      material.forceSinglePass=true;
      return new THREE.Mesh(geos.get(kind),material);
    },life,(m,u,e,dt)=>{
      const s=m.material.uniforms;
      s.core.value.set(core); s.rim.value.set(rim); s.teeth.value=+teeth; s.age.value=u;
      s.alpha.value=1-smooth(.48,1,u);
      draw(m,u,s,e,dt);
    });
  }
  function ring(p,r,c,b,life=.35,vertical=false,yaw=0,style=null) {
    const pos=p.clone();
    return ribbon('ring',life,c,b,(m,u)=>{
      m.position.copy(pos); if (!vertical) m.position.y=.025;
      m.rotation.set(vertical?Math.PI/2:0,yaw,0,'YXZ');
      m.scale.setScalar(r*(1-(1-u)**3));
    },false,style);
  }
  function forks(p,yaw,n,r,life,back=false,pull=false,c=red) {
    const pos=p.clone();
    for(let i=0;i<n;i++){
      const a=yaw+(back?Math.PI+rand(-.8,.8):TAU*i/n), tilt=rand(-.46,.22);
      for(let j=0;j<2;j++) ribbon('bolt',life,'#0e090b',c,(m,u,s)=>{
        const l=r*(pull?1-u:.65+.35*smooth(0,.25,u));
        m.position.copy(pos); m.rotation.set(tilt,a,i+u*3,'YXZ');
        if(j) { m.translateZ(.45*l); m.rotateY(.64); }
        m.scale.set(j ? .56 : 1,1,l*(j ? .36 : 1)); s.alpha.value*=.84;
      },false,c===red ? 'surge' : 'cut');
    }
  }
  function socket(m,a,side,arm) {
    if(arm) {
      a.ch.bones['h'+side].getWorldPosition(m.position);
      a.ch.bones['f'+side].getWorldPosition(end);
    } else {
      a.ch.tip(false,m.position); a.ch.tip(true,end);
    }
    tmp.subVectors(end,m.position);
    m.scale.z=tmp.length(); m.quaternion.setFromUnitVectors(axis,tmp.normalize());
  }
  const auras=new Map();
  function aura(a,w,i) {
    const staff=w==='staff', fist=w==='wraps';
    const life=(fist ? 1 : staff ? .6 : .8)+a.act.def.hit;
    const old=auras.get(w);
    if(old && old.every(e=>FX.live.includes(e))) {
      for(const e of old) { e.t=0; e.heavy=i===2; e.life=life; }
      return;
    }
    const list=[];
    function add(kind,c,b,draw) {
      const e=ribbon(kind,life,c,b,(m,u,s,e,dt)=>{
        if(a.dead || (curWeapon()!==w && a.act?.previewWeapon!==w)) { e.dead=true; return; }
        draw(m,u,s,e,dt); s.alpha.value*=.76+.17*Math.sin(22*u);
      });
      e.heavy=i===2; list.push(e);
    }
    if(fist) for(const side of ['L','R']) for(let j=0;j<3;j++)
      add('helix',j?'#d91e2a':'#10090c','#ff3e4a',(m,u)=>{
        socket(m,a,side,true); m.rotateZ(2.1*j-12*u); m.scale.x=m.scale.y=j?.81:.9;
      });
    else if(staff) {
      add('fin',mint,white,(m,u,s,e)=>{
        socket(m,a); m.position.copy(end); m.scale.setScalar(e.heavy && u<.54?1.3:1); s.alpha.value*=smooth(0,.08,u);
      });
      add('ring',mint,white,(m,u,s)=>{
        a.chest(m.position); m.position.y+=.23; m.rotation.set(Math.PI/2,a.yaw,.35,'YXZ');
        m.translateY(-.4); m.rotateY(u*6); m.scale.set(.62,1,.47); s.alpha.value*=.45;
      });
    } else for(let j=0;j<2;j++) add('edge',violet,'#f7f3ff',(m,u,s,e,dt)=>{
      socket(m,a);m.rotateZ(j*Math.PI/2);
      if(!j && dt && Math.random()<dt*23) PARTS.emit(end.x,end.y,end.z,rand(-.4,.4),.7,rand(-.4,.4),'#e07bff',.043,.34,-.5,0);
    });
    auras.set(w,list);
  }
  function swing(a,w,i) {
    const heavy=i===2, staff=w==='staff', p=a.chest(), yaw=a.yaw;
    if(w==='wraps'){
      a.ch.bones[i===1?'hL':'hR'].getWorldPosition(p);
      forks(p,yaw,4,1.4,heavy?.3:.18,true);
      flashLight(p,red,heavy ? 6 : 3,.13,3);
      const d=fwd(yaw);
      for(let j=0;j<3;j++) ribbon('ring',heavy ? .3 : .18,ink,red,(m,u,s)=>{
        const t=clamp(u*1.35-j*.15);
        m.position.copy(p).addScaledVector(d,1.5*t);
        m.rotation.set(Math.PI/2,yaw,0,'YXZ');
        m.scale.setScalar((heavy ? 1.1 : .62)*t);
        s.alpha.value*=.84;
      },false,'surge');
      return;
    }
    const c=staff?mint:'#8f2eff', b=staff?white:heavy?'#ffffff':'#f7f3ff';
    if(staff) {
      const d=fwd(yaw), muzzle=p.clone().addScaledVector(d,.85);
      flashLight(muzzle,mint,heavy ? 6 : 3,.2,4);
      ring(muzzle,heavy ? 1.9 : i===1 ? 1.15 : 1.05,b,c,heavy ? .32 : .22,true,yaw,'gale');
      burst(muzzle,{n:heavy?22:12,c:[c,b],speed:5,size:.075,life:.38,up:1.6,grav:-2});
      if(i===1) {
        const start=a.ch.tip(false,v3()), finish=a.ch.tip(true,v3());
        const along=finish.sub(start), len=along.length();
        const rotation=new THREE.Quaternion().setFromUnitVectors(axis,along.normalize());
        for(let j=0;j<2;j++) ribbon('helix',.28,b,c,(m,u)=>{
          m.position.copy(start);m.quaternion.copy(rotation);m.rotateZ(j*Math.PI+u*13);m.scale.set(1.5,1.5,len);
        },false,'gale');
      } else {
        ribbon('wave',heavy?.28:.2,b,c,(m,u,s)=>{
          m.position.copy(muzzle).addScaledVector(d,u*(heavy?4.5:2.8)); m.rotation.set(0,yaw,heavy?.18:0,'YXZ');
          m.scale.setScalar(heavy?1.45:1.05); s.alpha.value*=.72;
        },false,'gale');
        if(heavy) {
          dust(a.pos,1.8);
          ring(a.pos,2.5,mint,white,.3,false,yaw,'gale');
        }
      }
      return;
    }
    const life=heavy?.34:.22, roll=[32,-43,16][i];
    const style=heavy ? 'coil' : 'cut';
    ribbon('slash',life,b,c,(m,u,s)=>{
      m.position.copy(p); m.rotation.set(0,yaw,roll*DEG,'YXZ');
      m.scale.setScalar((heavy?3:2.65)*(.8+.2*smooth(0,.42,u))); s.alpha.value*=.78;
    },true,style);
    burst(p,{n:heavy?22:12,c:[c,b],speed:4,size:.075,life:.42,up:2,grav:-3});
    if(heavy) {
      for(let j=0;j<2;j++) ribbon('coil',.45,j?b:violet,violet,(m,u,s)=>{
        m.position.copy(p); m.rotation.set(0,yaw,.26,'YXZ'); m.scale.setScalar(j?1:1.065); s.alpha.value*=j?.95:.6;
      },true,'coil');
    } else if(i===1) {
      for(let j=0;j<4;j++) ribbon('flame',.29,violet,'#e495ff',(m,u,s)=>{
        const a=yaw+j*1.3+u*3;
        m.position.set(p.x+Math.sin(a)*1.42,p.y+u*.55,p.z+Math.cos(a)*1.42);
        m.rotation.set(.25,a,.57);m.scale.set(.17,.52,1);s.alpha.value*=.52;
      });
      forks(p,yaw,3,1.55,.19,true,false,violet);
      ribbon('helix',.26,violet,b,(m,u,s)=>{m.position.copy(p);m.rotation.set(0,yaw+Math.PI,10*u,'YXZ');m.scale.z=1.8;s.alpha.value*=.47;});
    }
  }
  function dust(p,r) {
    ring(p,r,'#a59384','#514b50',.41);
    burst(p,{n:26,c:['#ad9e91','#575059'],speed:5,up:2,size:.15,r:r*.44,life:.51});
  }
  function kick(yaw,strength) {
    G.attackKick={x:Math.sin(yaw)*strength,z:Math.cos(yaw)*strength,t:.13};
  }
  function punch(p,yaw,i) {
    if(i===2) kick(yaw,.07);
    const heavy=i===2;
    ring(p,heavy?2:1.2,ink,red,heavy?.3:.18,true,yaw,'surge');
    burst(p,{n:heavy?32:13,c:[red,'#ffbeb1'],speed:7,life:.28,size:.07});
    if(heavy){forks(p,yaw,8,3.5,.3);dust(p,2.1);}
  }
  return {kick,lease,ribbon,ring,forks,socket,dust,aura,swing,punch};
})();
