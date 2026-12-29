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

// Only the original sixteen cards use this dispatch. Gameplay events still
// run on the original timeline, including projectile collision and delayed hits.
const CardInk = (() => {
  const {emit}=SkillInk;
  const styles={
    crescent:['cres','#f5fcff','#478eff'], solar:['sun','#fff2a1','#ff5416'],
    severing:['galeCut','#e5ffff','#72cfed'], ninefold:['nine','#fff3a1','#14cf90'],
    snap:['snap','#fffce4','#ffc934'], frost:['ice','#eaffff','#54b7ff'],
    starfall:['star','#fff7b6','#ff8d21'], singularity:['void','#100915','#994aff'],
    piston:['piston','#eaffff','#1db8ea'], volt:['volt','#eaffff','#21dfff'],
    blackflash:['flash','#100710','#ff192e'], overclock:['clock','#ffd3ab','#ff3542'],
    eclipse:['eclipse','#111017','#efdfbb'], requiem:['requiem','#eee4ff','#934fff'],
    kingbolt:['king','#ffe888','#238bff'], lastpage:['page','#f2eade','#bd132d']
  };
  const center=v3(), pos=v3(), dir=v3();
  const markers=Array.from({length:64},()=>new THREE.Object3D());
  function marker() {
    const m=markers.pop();
    if(!m) return null;
    m.serial=(m.serial||0)+1;
    m.ended=false;
    return m;
  }
  function release(m) {
    m.removeFromParent();
    if(m.material) m.material.dispose();
    else if(!m.ended) {m.ended=true;markers.push(m);}
  }
  function ring(id,p,r,life,tilt=0,yaw=0,delay=0) {
    const [key,h,b]=styles[id];
    const s=emit('ring',key,p,yaw,life,r,1,r,h,b,delay);
    s.node.rotateX(tilt);s.grow=.87;
    return s;
  }
  function fan(id,p,n,r,life,shape='bolt',yaw=0) {
    const [key,h,b]=styles[id];
    for(let j=0;j<n;j++){
      const angle=yaw+j*TAU/n, w=shape==='bolt'?.095:.2;
      const s=emit(shape,key,p,angle,life,w,w,r*(.72+.28*Math.cos(j*3.7)),h,b);
      s.node.rotateX(-.18+.48*Math.sin(j*7));s.node.rotateZ(j*2.4);s.grow=.67;
    }
  }
  function cross(id,p,r,life,n=8) {
    const [key,h,b]=styles[id];
    for(let j=0;j<n;j++){
      const s=emit('ray',key,p,j*Math.PI/n,life,.12,1,r*2,h,b);
      s.node.rotateX(Math.sin(j*3.7)*.65);s.node.translateZ(-r);s.node.rotateZ(.48+j*.9);
    }
  }
  function tracked(id,m,life,r) {
    const [key,h,b]=styles[id], cres=id==='crescent', needle=id==='snap';
    const s=emit(cres?'arc':'shard',key,m.position,0,life,r,r,cres?r:needle?.57:1.46,h,b);
    s.track=m;s.serial=m.serial;
    if(!cres) {
      const trail=emit('ray',key,m.position,0,life,needle?.15:.34,1,needle?-1.4:-2.3,h,b);
      trail.track=m;trail.serial=m.serial;
    }
  }
  function trackCustom(key,m,life,r,cres,h,b) {
    const s=emit(cres?'arc':'shard',key,m.position,0,life,r,r,cres?r:.9,h,b);
    s.track=m;s.serial=m.serial;
    if(!cres) {
      const trail=emit('ray',key,m.position,0,life,.2,1,-1.8,h,b);
      trail.track=m;trail.serial=m.serial;
    }
  }
  function heavy(a,id) {
    CombatFX.kick(a.yaw,.09);
    if(!['singularity','lastpage','eclipse','blackflash'].includes(id))
      impactFrame(.05/COMBAT.impactFrame);
  }
  function event(a,o,c,i) {
    const id=c.skill, [key,h,b]=styles[id], y=a.yaw;
    const p=a.chest(center), f=fwd(y,dir);
    if(!c.inkSound) {
      c.inkSound=true;
      impactSamples.play(AudioSys,id,1,c.speed);
      if (id==='singularity' || id==='eclipse' || id==='lastpage' || id==='ninefold' || id==='blackflash') {
        const lead={singularity:.92,eclipse:.4,lastpage:.62,ninefold:.2,blackflash:.19}[id];
        const duck=()=>{ if(a.act===c) vacuumDuck(.34*c.speed/Math.min(.3,lead)); };
        if(lead>.3) later((lead-.3)/c.speed,duck); else duck();
      }
    }
    switch(o.op){
      case 'slash': {
        const solar=id==='solar';
        for(let j=0;j<(solar?3:2);j++){
          const r=o.r-j*.23, s=emit(solar?'ring':'arc',key,p,y,o.life,r,1,r,j?b:h,b,.027*j);
          s.node.rotateZ((o.roll+j*6)*DEG);s.grow=.28;s.alpha=j?.67:1;
        }
        flashLight(a.pos,b,solar?14:5,.26,5);
        return true;
      }
      case 'ring':
        pos.copy(a.pos).addScaledVector(f,o.off||0).setY(.035);
        ring(id,pos,o.r,o.life);
        if(id==='requiem'){heavy(a,id);fan(id,pos,16,o.r,.42,'ray');}
        return true;
      case 'spikes':
        for(let j=0;j<o.n;j++){
          const d=1.2+Math.sqrt(j/o.n)*(o.len-1.2), angle=y+Math.sin(j*2.4)*o.a*DEG*.5;
          const height=o.h*(.34+.66*d/o.len)*(.76+.24*Math.sin(j*5.1));
          pos.set(a.pos.x+Math.sin(angle)*d,height*.36,a.pos.z+Math.cos(angle)*d);
          const spike=emit('shard',key,pos,angle,o.life,.24+j%4*.08,height*.73,.37,h,b,d*.02);
          spike.node.rotateX(.26);spike.grow=.86;
          const chip=emit('shard',key,pos,angle,.66,.085,.29,.08,h,b,d*.02+.11);
          chip.velocity.set(Math.sin(angle)*1.2,1.4+Math.sin(j),Math.cos(angle)*1.2);
          chip.node.rotateZ(j);chip.spin=7;
        }
        flashLight(a.pos,b,12,.36,8);return true;
      case 'portals':
        c.ports=[];
        for(let j=0;j<o.n;j++){
          const k=j/(o.n-1)-.5;
          const origin=v3(a.pos.x+f.x*.6+f.z*k*8,4.1+Math.cos(k*3)*1.1,a.pos.z+f.z*.6-f.x*k*8);
          c.ports.push(origin);
          ring(id,origin,.84,o.life,1.22,y).grow=.35;
          if(id==='requiem') cross(id,origin,.74,.52,4);
          else emit('orb',key,origin,y,o.life,.32,.32,.32,h,b).alpha=.72;
        }
        return true;
      case 'orbs':
        pos.copy(p).addScaledVector(f,1.5);
        for(let j=0;j<12;j++){
          const angle=TAU*j/12;
          const s=emit('shard',key,pos,y,o.dur,.15,.29,.16,h,b);
          s.node.rotateZ(angle);s.node.translateY(2);
          s.velocity.subVectors(pos,s.node.position).multiplyScalar(1/o.dur);
        }
        emit('orb',key,pos,y,o.dur,1,1,1,h,b).grow=.9;
        ring(id,pos,1.38,o.dur,1.4,y);return true;
      case 'nullBeam': {
        pos.copy(p).addScaledVector(f,.9);
        for(let j=0;j<4;j++){
          const s=emit('ray',key,pos,y,o.life,o.r*1.8,1,o.len,h,b);
          s.node.rotateZ(j*Math.PI/4);s.alpha=.9;
        }
        for(let j=0;j<7;j++){
          pos.addScaledVector(f,2.45);
          if(id==='lastpage') cross(id,pos,2.1,.44,3);
          else ring(id,pos,2.35,.58,Math.PI/2,y,j*.043);
        }
        heavy(a,id);flashLight(a.pos,b,24,.38,9);return true;
      }
      case 'fists': {
        const side=(i%2?1:-1)*(.21+.14*Math.sin(i));
        pos.copy(p).addScaledVector(f,.5);pos.x+=side*f.z;pos.z-=side*f.x;pos.y+=.23*Math.sin(i*2);
        const fist=emit('shard',key,pos,y,.16,.19,.19,.62,h,b);
        fist.velocity.copy(f).multiplyScalar(14);
        ring(id,pos,.43,.18,Math.PI/2,y).velocity.copy(f).multiplyScalar(9);
        return true;
      }
      case 'groundVolt':
      case 'ghost': {
        const trail=o.op==='ghost';
        pos.copy(a.pos).addScaledVector(f,-.35);pos.y=trail?1:.13;
        const s=emit(trail?'arc':'bolt',key,pos,y+Math.PI,.28,trail?.58:.08,.1,1.75,h,b);
        s.node.rotateZ(i%2?.65:-.65);s.alpha=trail?.45:.95;return true;
      }
      case 'boltStar':
        pos.copy(p).addScaledVector(f,1.3);
        fan(id,pos,o.n,o.r,o.life);
        ring(id,pos,o.r*.74,o.life,Math.PI/2,y);
        if(id==='blackflash'||id==='kingbolt'){
          cross(id,pos,o.r*.85,o.life,6);heavy(a,id);
        }
        flashLight(pos,b,17,.24,6);return true;
      case 'awakenBurst': {
        const domain=id==='eclipse', blades=id==='ninefold';
        const r=domain?G.D.arena.r:blades?5:4;
        pos.copy(a.pos).setY(.035);
        for(let j=0;j<3;j++)ring(id,pos,r*(1-j*.15),domain?1.8:.72,0,y,j*.08);
        if(domain) {
          heavy(a,id);
          pos.copy(p).addScaledVector(f,6);pos.y=6;
          emit('orb',key,pos,y,2.2,3,3,3,h,b);
          ring(id,pos,3.66,2.2,Math.PI/2,y).grow=.24;
          for(let j=0;j<32;j++){
            const angle=j*TAU/32;
            pos.set(a.pos.x+r*Math.sin(angle),1.4,a.pos.z+r*Math.cos(angle));
            emit('shard',key,pos,angle,1.45,.18,2.8,.12,h,b,j*.013).grow=.9;
          }
        } else if(blades) {
          heavy(a,id);
          for(let j=0;j<9;j++){
            const s=emit('arc',key,p,y+TAU*j/9,.64,1.7,1,3.1,h,b,j*.018);
            s.node.rotateZ((j-4)*.26);s.grow=.76;
          }
        } else {
          fan(id,p,14,4,.47);
          for(let j=0;j<6;j++){
            pos.copy(p).setY(.24+j*.33);
            ring(id,pos,1.08,.62,.12*j,y,j*.03).spin=6;
          }
        }
        flashLight(a.pos,domain?h:b,18,.38,8);return true;
      }
      default:return false;
    }
  }
  return {styles,event,marker,release,cross,ring,tracked,trackCustom};
})();
