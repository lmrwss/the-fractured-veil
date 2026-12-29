// Persistent waves use simulation timers, independent of the next action.
// clearCombat clears both timers and pooled effects on travel or retry.
{
  const {ribbon,lease,socket,ring,dust}=CombatFX;
  const bone='#ede6d6', slate='#8192ac', ash='#0e0d10', fire='#c93a43';
  // Retimed copies of existing rig poses. Each contact coincides with its
  // release event without changing the source clips or mixer transitions.
  function pose(id,times,adjust) {
    const card=NEW_CARDS[id], src=CLIPS[card.clip];
    const full=src.full.map((frame,i)=>({...frame,t:times[i]}));
    adjust?.(full);
    CLIPS[id]={bones:src.bones,full};
    card.clip=id;
  }
  pose('blackened_oath',[.27,.35,.86]);
  pose('ink_blossom',[.05,.14,.45]);
  pose('rift_draw',[.21,.28,.61],frames=>{
    frames[0].hy=-.18;frames[0].hip=[14,-34,0];frames[0].ch=[16,-25,0];
  });
  pose('absolute_repulse',[.27,.35,.55,.77]);
  pose('pyre_of_ash',[.17,.25,.42,.58],frames=>{
    frames[0].aR=[-164,0,-18];frames[1].aR=[-95,0,-10];
  });
  pose('parting_blow',[.32,.4,.89]);
  pose('spiral_drive',[.06,.16,.22,.74]);
  const windup={blackened_oath:'oathRise', ink_blossom:'inkRise', rift_draw:'drawClick',
    pyre_of_ash:'ashPing', parting_blow:'breathPull', spiral_drive:'turbine'};
  function sphere(p,r,life,c,follow) {
    return lease('pressure',()=>new THREE.Mesh(new THREE.SphereGeometry(1,32,18),
      new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{tint:{value:new THREE.Color()},fade:{value:1}},
        vertexShader:`varying float rim;
        void main(){vec4 v=modelViewMatrix*vec4(position,1.);
        rim=1.-abs(dot(normalize(normalMatrix*normal),normalize(-v.xyz)));
        gl_Position=projectionMatrix*v;}`,
        fragmentShader:`varying float rim; uniform vec3 tint; uniform float fade;
        void main(){ gl_FragColor=vec4(tint*(.8+step(.65,rim)),fade*(.13+.53*step(.54,rim)));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        }`})),life,(m,u,s)=>{
          m.material.uniforms.tint.value.set(c);
          m.material.uniforms.fade.value=follow?1.5:1-u;
          m.scale.setScalar(r*(follow?1:1-(1-u)**3));
          if(follow) follow(m,u,s); else m.position.copy(p);
        });
  }
  function vortex(a,c,life,target) {
    const contact=target?.chest();
    const track=(m,u,e)=>{
      if(!target && a.act!==c) {e.dead=true;return;}
      a.ch.bones.hR.getWorldPosition(m.position);
      if(target) m.position.copy(contact);
      else { m.position.x+=Math.sin(a.yaw)*.24; m.position.z+=Math.cos(a.yaw)*.24; }
      m.rotation.set(1.2,u*16,.45);
    };
    const list=[sphere(null,.48,life,'#32cbe8',track)];
    for(let j=0;j<3;j++) list.push(ribbon('ring',life,'#ecfff9','#32cbe8',(m,u,s,e)=>{
      track(m,u,e);m.rotateX(j*1.04);m.rotateZ(u*8);m.scale.set(.52,1,.43);
    },false,'spin'));
    return list;
  }
  ACTION_OPS.primeCard=(a,o,c)=>{
    if(windup[c.skill]) sfx(windup[c.skill],a.pos);
    if(c.skill==='blackened_oath') for(let j=0;j<2;j++)
      c.fx.push(ribbon('helix',.35/c.speed,ash,'#b8252e',(m,u)=>{
        socket(m,a);m.rotateZ(j*Math.PI+14*u);m.scale.x=m.scale.y=1-.46*u;
      },true));
    if(c.skill==='absolute_repulse'){
      vacuumDuck(c.speed);
      for(let i=0;i<32;i++){
        const d=fwd(i*2.4), r=rand(2,5);
        PARTS.emit(a.pos.x+d.x*r,.07,a.pos.z+d.z*r,-d.x*r*3,1,-d.z*r*3,slate,.13,.34,-2,0);
      }
    }
    if(c.skill==='spiral_drive') {
      const lock=G.lock;
      c.target=lock && !lock.dead && dist2D(lock.pos,a.pos)<=12 ? lock : nearest(a,foesOf(a),12);
      if(c.target) a.yaw=faceTo(a,c.target.pos);
      c.fx.push(...vortex(a,c,.22/c.speed));
    }
  };
  function storm(a,c) {
    const obj=new THREE.Object3D();
    flashLight(a.pos,fire,5,.23,6);
    lease('petals',()=>{
      const g=new THREE.OctahedronGeometry(1);
      const mat=new THREE.ShaderMaterial({side:THREE.DoubleSide,
        uniforms:{grain:{value:inkErosion},age:{value:0}},
        vertexShader:`varying vec2 st;
        void main(){
          st=position.zx*.5+.5;
          gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
        }`,
        fragmentShader:`varying vec2 st; uniform sampler2D grain; uniform float age;
        void main(){
          float n=texture2D(grain,st*.24+vec2(age*.2,0.)).r;
          if(n+.08<smoothstep(.85,1.,age)*1.1) discard;
          float edge=abs(st.y-.5)*2.+abs(st.x-.5)*1.3;
          vec3 band=mix(vec3(.009,.008,.011),vec3(.22,.012,.022),step(.52,edge));
          gl_FragColor=vec4(mix(band,vec3(.72,.042,.06),step(.74,edge)),1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`});
      const m=new THREE.InstancedMesh(g,mat,240);m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);return m;
    },3,(m,u,e)=>{
      if(a.dead){e.dead=true;return;}
      m.material.uniforms.age.value=u;
      m.position.copy(a.pos);
      const envelope=Math.min(1,u*13,(1-u)*12);
      for(let i=0;i<240;i++){
        const sign=i%2?1:-1, t=i*2.4+sign*u*(14+i%5), r=(3.7+3.3*(i%31)/30)*envelope;
        obj.position.set(r*Math.cos(t),1.15+sign*r*.16*Math.cos(t)+.17*Math.sin(i),r*Math.sin(t));
        obj.rotation.set(sign*.22,-t,i*.37);obj.scale.set(.066,.025,.22+.055*(i%4));obj.updateMatrix();
        m.setMatrixAt(i,obj.matrix);
      }
      m.instanceMatrix.needsUpdate=true;
    });
    for(let i=1;i<=12;i++) later(i*.25,()=>{
      if(a.dead)return;
      // Each third wave may use the ordinary chain resolver once, regardless of enemy count.
      if(i%3===0) inkWave('bloom',a.chest(),a.yaw,7,.45,ash,fire,i%2 ? .15 : -.15);
      const wave={...c,chained:i%3!==0,hits:new Set()};
      if(strike(a,{shape:'circle',r:7,m:.36,poise:8,kb:.35,fx:'cut'},wave,a.pos,a.yaw)) sfx('petalTick',a.pos);
    });
  }
  function flame(p,size,life,target) {
    for(let j=0;j<3;j++) ribbon('flame',life,ash,j===2?'#ffa82e':fire,(m,u,s,e)=>{
      if(target?.dead) { e.dead=true;return; }
      m.position.copy(target?target.pos:p);
      m.rotation.y=j*2.1+u*8;
      m.scale.set(size*(j===2?.52:1),size*(1.68+.42*Math.sin(32*u+j)),1);
      s.alpha.value=1-smooth(.88,1,u);
    },false,'pyre');
  }
  function pyre(a,c) {
    const t=aimOf(a,c) || aim(a,14), p=t?t.pos.clone():a.pos.clone().addScaledVector(fwd(a.yaw),6);
    p.y=.02;
    flashLight(p,'#ff5a28',9,.42,6);
    inkWave('pyre',p,a.yaw,3.1,.38,ash,'#ffa82e');
    flame(p,1.75,3.5);
    for(let j=0;j<6;j++) flame(p.clone().addScaledVector(fwd(j*TAU/6),1.7),.85,3.5);
    ribbon('patch',3.5,ash,fire,(m,u,s)=>{m.position.copy(p);m.scale.setScalar(3);s.alpha.value=.68*(1-smooth(.9,1,u));},false,'pyre');
    const burning=new Set();
    function tick(i) {
      if(a.dead)return;
      for(const x of foesOf(a)) {
        const fresh=!burning.has(x);
        if(fresh && dist2D(x.pos,p)>3.35) continue;
        if(hurt(x,a,{act:c,m:fresh?1.55:.31,poise:fresh?23:3,fx:'fire',from:p})){
          if(fresh){burning.add(x); flame(x.pos,.58,3.55-i*.5,x);}
          burst(x.chest(),{n:7,c:[ash,fire,'#ffa82e'],speed:1,up:3,grav:0,life:.63,size:.075});
        }
      }
    }
    tick(0);for(let i=1;i<=7;i++) later(i*.5,()=>tick(i));
  }
  function cleave(a,c,rift) {
    const p=a.pos.clone(), yaw=a.yaw, d=fwd(yaw), length=rift?15:18, rim=rift?'#8f2eff':'#b8252e';
    p.y=.02;
    if(rift) flashLight(p,rim,6,.2,5);
    if(rift) for(let j=0;j<2;j++) ribbon('beam',.31,j===0?'#f6f0ff':ash,j===0?'#f6f0ff':rim,(m,u)=>{
      m.position.copy(p).addScaledVector(d,u*15);m.position.y+=1.6;m.rotation.set(0,yaw,0,'YXZ');
      m.rotateX(Math.PI/2);m.translateZ(-1.6);m.scale.set(j===0?1.05:.75,1,3.2);m.translateY(-j*.025);m.renderOrder=7+j;
    },true,'rift');
    else {
      // All release effects use the same frozen origin and strike frame.
      CombatFX.kick(yaw,.105);
      impactFrame(.055/COMBAT.impactFrame);
      flashLight(p,'#e32840',22,.23,6);
      for(let j=0;j<3;j++) ribbon('beam',.46,ash,rim,(m,u)=>{
        m.position.copy(p);m.position.y=1.18;m.rotation.set(0,yaw,j*Math.PI/3,'YXZ');
        m.scale.set(2.4*(1-.55*u),1,length);
      },true,'oath');
      ribbon('slash',.37,ash,rim,(m,u)=>{
        m.position.copy(p);m.position.y=1.12;m.rotation.set(0,yaw,1.46,'YXZ');
        m.scale.setScalar(2.2+u);
      },true,'oath');
      ribbon('ring',.44,ash,rim,(m,u)=>{
        m.position.copy(p).addScaledVector(d,1.4);
        m.rotation.y=yaw;m.scale.setScalar(4*(1-(1-u)**3));
      },true,'oath');
    }
    ribbon('beam',rift?.91:1.5,ash,rim,(m,u)=>{
      m.position.copy(p);m.rotation.y=yaw;m.scale.set(rift?.32:1.28,1,length*(rift?Math.min(1,u*.91/.31):1));
    },true,rift ? 'rift' : null);
    const hit=(from,to)=>{
      if(a.dead)return;
      for(const x of foesOf(a)){
        const dx=x.pos.x-p.x,dz=x.pos.z-p.z, z=dx*d.x+dz*d.z, side=dx*d.z-dz*d.x;
        if(c.hits.has(x)||z<from-.4||z>to+.4||Math.abs(side)>(rift?1.4:1.8)) continue;
        const guard=x.stance || x.shield>0 || x.act?.def.armor;
        if(hurt(x,a,{act:c,m:rift?2.8:guard?10.5:7,kb:rift?0:9,poise:rift?32:82,stop:rift?.06:.12,fx:'cut',from:p})){
          c.hits.add(x);
          if(rift){x.kb.x-=d.z*side*5;x.kb.z+=d.x*side*5;}
          G.shake=Math.max(G.shake,rift?.26:.74);
        }
      }
      burst(p.clone().addScaledVector(d,to),{n:9,c:[ash,rim],up:3,speed:2,life:.65,grav:-1});
    };
    if(rift) for(let i=1;i<=10;i++) later(.031*i,()=>hit((i-1)*1.5,i*1.5));
    else {hit(0,length);for(let i=1;i<length;i++)burst(p.clone().addScaledVector(d,i),{n:4,c:[ash,rim],up:4,life:.66,speed:2});}
  }
  function repulse(a,c) {
    const p=a.pos.clone();p.y=.02;
    for(const q of G.proj) if(q.foe && dist2D(q.m.position,p)<=10) q.t=0;
    flashLight(p,bone,11,.22,9);
    sphere(p,10,.48,bone);ring(p,10,bone,slate,.51,false,0,'pulse');
    ribbon('ring',1.2,ash,slate,(m,u,s)=>{
      m.position.copy(p);m.scale.setScalar(7.5*smooth(0,.25,u));s.alpha.value*=.68;
    },true,'pulse');
    for(let j=0;j<18;j++) ribbon('crack',1.2,ash,slate,m=>{
      m.position.copy(p);m.rotation.y=j*2.4;m.scale.set(2,1,5+j%6);
    },false,'pulse');
    burst(p,{n:65,c:[bone,slate,'#423e39'],speed:14,up:6,grav:-17,size:.24,life:.87});
    for(const x of foesOf(a)) if(dist2D(x.pos,p)<=10)
      hurt(x,a,{act:c,m:2.4,poise:x.def.tier>=2?110:55,kb:31,from:p,fx:'blunt'});
    G.shake=Math.max(G.shake,.64);
  }
  function part(a,c) {
    const p=a.chest(),yaw=a.yaw,d=fwd(yaw);
    const closing=G.chain.stage===2;
    for(const x of foesOf(a)){
      const dx=x.pos.x-p.x,dz=x.pos.z-p.z,z=dx*d.x+dz*d.z;
      if(z>=0 && z<=20 && Math.abs(dx*d.z-dz*d.x)<1.25+z*.29)
        hurt(x,a,{act:c,m:closing?10:6.5,poise:110,kb:42,fx:'blunt',from:p});
    }
    CombatFX.kick(yaw,.115);
    flashLight(a.pos,bone,14,.18,7);
    impactFrame(.15/COMBAT.impactFrame);G.shake=Math.max(G.shake,.92);
    for(let i=1;i<=10;i++){
      const center=p.clone().addScaledVector(d,i*2);
      ribbon('ring',.65,bone,slate,(m,u,s)=>{
        m.position.copy(center);m.rotation.set(Math.PI/2,yaw,0,'YXZ');
        const t=clamp((u-i*.032)*2);m.scale.setScalar((1+i*.59)*t);s.alpha.value*=1-t*.54;
      },false,'part');
      for(const sign of [-1,1]) burst(center,{n:7,c:[bone,slate],dir:v3(d.z*sign,.08,-d.x*sign),speed:12,life:.52,size:.14});
    }
  }
  function drive(a,c) {
    const x=c.target;
    if(!x || x.dead || dist2D(x.pos,a.pos)>2.7)return;
    flashLight(x.pos,'#32cbe8',6,.26,4);
    inkWave('spin',x.chest(),a.yaw,1.45,.32,'#ecfff9','#32cbe8',Math.PI/2);
    vortex(a,c,.35,x);dust(x.pos,1.35);
    function spin(last) {
      if(a.dead || x.dead || dist2D(x.pos,a.pos)>3.3)return;
      if(!hurt(x,a,{act:c,m:last?1.6:.38,kb:last?9:0,poise:12,fx:'volt'}))return;
      if(!last && !x.dead && !x.boss && !x.act?.def.armor) {
        endAct(x,true);x.st=Math.max(x.st,.1);x.kb.set(0,0,0);
      }
      burst(x.chest(),{n:8,c:['#32cbe8','#ecfff9'],speed:6,life:.24});
      if(last){sfx('spinPop',x.pos);ring(x.pos,2,bone,'#32cbe8',.35,false,0,'spin');}
    }
    spin(false);for(let i=1;i<=7;i++)later(i*.05,()=>spin(i===7));
  }
  const handlers={blackened_oath:(a,c)=>cleave(a,c,false),ink_blossom:storm,rift_draw:(a,c)=>cleave(a,c,true),
    absolute_repulse:repulse,pyre_of_ash:pyre,parting_blow:part,spiral_drive:drive};
  ACTION_OPS.releaseCard=(a,o,c)=>{sfx(c.skill,a.pos);handlers[c.skill](a,c);};
}
