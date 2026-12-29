// Synth layers go through the game's normal spatial, mute and compressor path.
{
  const air = (a,b,d,v,delay=0,q=1.6) => ['n','bandpass',a,b,d,v,delay,q];
  const hum = (a,b,d,v,delay=0) => ['o','sine',a,b,d,v,delay];
  const metal = (f,d,v) => ['m',f,d,v,0];
  const fizz = (n,gap) => ['r',air(7800,1900,.046,.21),n,gap];
  const bass = hum(133,34,.58,.62);
  const cut = [metal(1380,.21,.11),air(940,6100,.17,.45),hum(440,106,.26,.17)];
  const jab = [hum(215,58,.18,.48),air(620,185,.12,.56),fizz(3,.026)];
  const gale = [air(760,4200,.29,.39),metal(1230,.42,.08),hum(790,1410,.19,.07)];
  Object.assign(SFX_DATA, {
    coil1: cut, coil2: [...cut,hum(180,760,.16,.12)], coil3: [...cut,bass,air(1900,110,.5,.64),fizz(4,.03)],
    surge1: jab, surge2: [...jab,air(2500,320,.15,.34)], surge3: [...jab,bass,fizz(9,.042)],
    gale1: gale, gale2: [...gale,metal(1820,.36,.06)], gale3: [...gale,air(4700,250,.52,.61),bass],
    oathRise: [['rn',90,540,.34,.35],hum(73,210,.4,.22)],
    blackened_oath: [bass,air(2800,145,.94,.82),fizz(12,.061)],
    inkRise: [metal(965,.58,.14),['rn',460,4300,.18,.28]],
    ink_blossom: [air(2300,460,2.95,.38)], petalTick: [metal(2150,.09,.08),air(4800,1200,.1,.15)],
    drawClick: [metal(720,.08,.085)], rift_draw: [metal(1980,.42,.18),hum(380,38,.32,.45),air(7900,740,.29,.46)],
    absolute_repulse: [bass,hum(83,29,1,.46),['r',air(710,180,.16,.32),9,.047]],
    ashPing: [metal(1570,.32,.14)], pyre_of_ash: [air(800,140,1.75,.62),fizz(20,.086)],
    breathPull: [['rn',330,1100,.36,.095]], parting_blow: [air(8400,340,.13,.8),bass,hum(72,32,1.25,.48),air(420,90,1.2,.62)],
    turbine: [['rn',280,2200,.22,.48],hum(310,1570,.26,.12)], spiral_drive: [air(3200,850,.55,.55),hum(640,200,.42,.18)],
    spinPop: [hum(235,54,.24,.52),air(2400,160,.18,.45)]
  });
}
// Automate only unity-gain stages. Rain, mute and music retain their own curves.
function duckStage(bus, depth, attack, hold, end) {
  const g = bus.gain, t = bus.context.currentTime;
  if (g.cancelAndHoldAtTime) g.cancelAndHoldAtTime(t);
  else { g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); }
  g.linearRampToValueAtTime(depth, t + attack);
  g.linearRampToValueAtTime(depth, t + hold);
  g.linearRampToValueAtTime(1, t + end);
}
function vacuumDuck(speed = 1) {
  if (AudioSys.vacuum) duckStage(AudioSys.vacuum, .05, .07/speed, .29/speed, .34/speed);
}

const impactSamples = (() => {
  const cues = {
    coil3: [['coil-edge', .74, 0], ['coil-weight', .83, .045]],
    oathRise: [['oath-draw', .48, 0], ['oath-tension', .42, 0]],
    blackened_oath: [['oath-impact', .92, 0], ['oath-beam', .74, .016]]
  };
  // Layer tuple: sample, gain, delay, playback rate, signed cutoff (+lowpass, -highpass).
  const edge='coil-edge', weight='coil-weight', draw='oath-draw', tension='oath-tension';
  const beam='oath-beam', impact='oath-impact';
  const variants = {
    coil1: [[edge,.52,0,1.32,-1100],[weight,.32,.039,1.45,780]],
    coil2: [[edge,.59,0,1.14,-730],[draw,.24,.01,1.65,-1450]],
    gale1: [[draw,.42,0,1.54,-680],[edge,.28,.04,1.23,4400]],
    gale2: [[edge,.32,0,1.65,-2200],[tension,.28,0,2.1,-175]],
    gale3: [[beam,.45,0,1.62,-510],[weight,.61,.046,.93,500]],
    surge1: [[weight,.64,.035,1.66,820],[edge,.24,0,2,-2600]],
    surge2: [[impact,.42,.04,1.85,1400],[edge,.29,0,1.51,-1700]],
    surge3: [[impact,.8,.042,1.08,1800],[beam,.36,.05,1.87,-1250]],
    ink_blossom: [[beam,.32,0,.66,-420],[edge,.4,0,1.45],[edge,.22,.24,1.81]],
    rift_draw: [[edge,.62,0,1.63,-1250],[tension,.52,0,.77,720]],
    absolute_repulse: [[impact,.85,0,.81],[beam,.48,.02,1.22,950]],
    pyre_of_ash: [[beam,.6,0,.73,1750],[draw,.42,.03,.81,-950]],
    parting_blow: [[edge,.56,0,1.83],[impact,.93,.018,.72],[beam,.45,.04,.82,630]],
    spiral_drive: [[draw,.54,0,1.1,-570],[beam,.37,0,1.85,-900]]
  };
  // Release accents. The normal timeline supplies tails and remains audible
  // on its own until both samples decode. The last field is the fade duration.
  const cards = {
    crescent: [[edge,.36,0,1.29,-930,.25],[draw,.22,.07,1.47,5200,.23]],
    solar: [[beam,.41,.13,1.42,2800,.64],[weight,.52,.65,.84,390,.43]],
    severing: [[draw,.27,.04,1.72,-1200,.19],[edge,.51,.28,1.55,-1600,.26]],
    ninefold: [[tension,.4,0,1.14,900,.34],[impact,.56,.2,1.11,1700,.55],[edge,.31,.22,.86,-1400,.45]],
    snap: [[edge,.24,0,1.83,-2400,.12],[draw,.23,.07,1.51,-1300,.21]],
    frost: [[draw,.38,0,1.64,-2100,.22],[impact,.43,.1,1.42,2100,.48]],
    starfall: [[tension,.34,.01,.86,1300,.38],[edge,.32,.34,1.65,-1250,.23]],
    singularity: [[tension,.43,0,.42,470,.82],[beam,.53,.92,.76,1150,1.14],[impact,.61,.93,.72,500,.83]],
    piston: [[weight,.38,.06,1.92,730,.19],[edge,.16,.1,1.87,-2400,.18]],
    volt: [[draw,.35,0,.89,-1150,.39],[edge,.41,.43,1.74,-2200,.22]],
    blackflash: [[tension,.29,0,1.49,590,.19],[impact,.76,.19,1.1,2100,.56],[edge,.37,.2,1.63,-1900,.23]],
    overclock: [[draw,.35,0,1.14,-680,.3],[beam,.4,.32,1.54,-560,.66]],
    eclipse: [[tension,.45,0,.79,440,.4],[beam,.58,.4,.55,740,1.65],[impact,.49,.41,.7,450,.73]],
    requiem: [[draw,.3,.01,.77,-1180,.43],[beam,.36,.29,1.13,-820,.91],[weight,.62,1.31,.73,430,.64]],
    kingbolt: [[edge,.26,.04,1.74,-1950,.19],[impact,.62,.41,1.31,2600,.59]],
    lastpage: [[draw,.38,.05,1.02,-1050,.34],[beam,.46,.61,.92,1560,.86],[impact,.52,1.24,.81,590,.72]]
  };
  const buffers = new Map();
  return {
    load(audio) {
      for (const name of new Set(Object.values({...cues,...variants}).flat().map(layer => layer[0]))) {
        const path = './assets/sfx/' + name + '.mp3';
        fetch(path).then(r => {
          if (!r.ok) throw Error('HTTP ' + r.status);
          return r.arrayBuffer();
        }).then(bytes => audio.ctx.decodeAudioData(bytes))
          .then(buffer => buffers.set(name, buffer))
          .catch(err => console.warn('Using synthesized fallback for ' + path, err));
      }
    },
    play(audio, id, vol, speed = 0) {
      const layers = speed ? cards[id] : cues[id] || variants[id];
      if (!layers) return false;
      const rise = id === 'oathRise', heavy = id === 'blackened_oath';
      if (speed) {
        if (!audio.ctx || audio.ctx.state !== 'running') return false;
      } else if (variants[id]) {
        if (id === 'parting_blow' || id === 'absolute_repulse' || id === 'surge3' || id === 'gale3')
          duckStage(audio.bed, .48, .015, .08, .3);
      } else duckStage(audio.bed, rise ? .64 : heavy ? .22 : .42, .018, rise ? .26 : .09, heavy ? .51 : .32);
      if (!layers.every(([name]) => buffers.has(name))) return false;
      const t = audio.ctx.currentTime + .002;
      for (const [name, level, delay, rate = 1, cutoff, fade] of layers) {
        const src = audio.ctx.createBufferSource(), gain = audio.ctx.createGain();
        src.buffer = buffers.get(name);
        gain.gain.value = level * vol;
        src.playbackRate.value = rate;
        if (cutoff) {
          const filter = audio.ctx.createBiquadFilter();
          filter.type = cutoff < 0 ? 'highpass' : 'lowpass';
          filter.frequency.value = Math.abs(cutoff);
          src.connect(filter).connect(gain);
        } else src.connect(gain);
        gain.connect(audio.fx);
        const start = t + delay / (speed || 1);
        if (fade) {
          gain.gain.setValueAtTime(level * vol, start + fade * .32);
          gain.gain.exponentialRampToValueAtTime(.0001, start + fade);
        }
        src.start(start);
        if (fade) src.stop(start + fade + .01);
      }
      return true;
    }
  };
})();
