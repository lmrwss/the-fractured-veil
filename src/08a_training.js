// A temporary loadout. The story save is never written while this session exists.
const Training = (() => {
  const weapons = ['katana', 'staff', 'wraps'];
  const row = (...items) => { const r = el('div', 'row'); r.append(...items); return r; };
  const label = d => d.boss ? 'Boss - ' + d.name : d.name;

  async function enter() {
    if (G.training) return;
    AudioSys.start();
    G.training = { instant: true, aggressive: false, enemy: 'drifter', slots: {}, pending: 0 };
    G.input = {};
    S = freshSave();
    for (const id of Object.keys(SKILL_DATA)) S.cards[id] = { n: 1, lv: 1 };
    show(H.debug, false);
    await enterDistrict('kurosawa');
    for (const n of [...G.npcs, ...G.civs]) n.ch.root.visible = false;
    for (const gate of G.world.portals || []) gate.m.visible = false;
    H.debug.classList.add('training');
    S.slots = CARD_SET.katana.slice();
    equipVisual();
    reset();
    toggleDebug();
    await spawn('drifter');
  }

  function clearModes(p) {
    p.modes = {};
    tickModes(p, 0);
    G.skyWant = null;
    refreshTrail();
  }

  function reset() {
    const p = G.player, [x, z] = arenaC();
    // Prevent interrupted boss wind-ups from firing their completion damage.
    G.mode = 'load';
    clearCombat();
    G.mode = 'play';
    PARTS.clear();
    clearModes(p);
    Object.assign(p, { cds: {}, inv: 0, combo: 0, comboT: 0, freeT: 0, slow: 0,
      target: null, nextCrit: false, sta: COMBAT.dashCharges, charmCd: 0, dead: false });
    G.training.pending = 0;
    G.input = {};
    G.openingCrit = false;
    G.chain.t = G.impactT = G.shake = G.hurtT = G.linesT = 0;
    for (const light of fxLights) light.intensity = light.userData.life = 0;
    p.place(x, z + 3, Math.PI);
    CAM.yaw = 0; CAM.pitch = .24; CAM.snap = true;
    refreshStats(true);
    hudDirty();
    update();
  }

  async function spawn(id) {
    const state = G.training, run = G.run, i = G.enemies.length + state.pending;
    if (i >= 8) return toast('Eight targets active. Reset to clear them.');
    const [x, z] = arenaC(), offset = [0, -2, 2, -4, 4, -1, 1, 3][i];
    state.pending++;
    try {
      const e = await spawnEnemy(id, x + offset, z - 1 - (i > 4 ? 3 : 0), { quiet: true });
      if (!e || G.run !== run) return;
      e.noDrop = true;
      if (e.boss) G.boss = e;
      G.lock = e;
    } finally {
      if (run === G.run) state.pending--;
    }
  }

  function switchWeapon(w) {
    if (w === S.weapon) return;
    const p = G.player;
    endAct(p, true);
    p.buf = null; p.combo = 0;
    clearModes(p);
    G.training.slots[S.weapon] = S.slots;
    S.weapon = w;
    S.slots = G.training.slots[w] || CARD_SET[w].slice();
    refreshStats(true); equipVisual(); hudDirty(); draw();
  }

  function cast(id) {
    const p = G.player;
    if (G.mode !== 'play') return;
    if (p.cds[id] > 0) return toast('Ready in ' + p.cds[id].toFixed(1) + ' s');
    if (p.st > 0 || p.bound) return toast('Recover before casting');
    if (p.act && p.act.t < p.act.def.free) return toast('Finish the current move first');
    if (id === 'spiral_drive' && !nearest(p, foesOf(p), 12)) return toast('Move within 12 m of a target');
    p.buf = null;
    castSkill(p, 0, undefined, id);
  }

  function update() {
    if (H.debug.classList.contains('hide')) return;
    for (const b of G.training.buttons || []) {
      const id = b.dataset.skill, cd = G.player.cds[id] || 0;
      const seconds = Math.ceil(cd);
      if (seconds === b.seconds) continue;
      b.seconds = seconds;
      b.disabled = seconds > 0;
      b.textContent = SKILL_DATA[id].name + (seconds ? ' (' + seconds + 's)' : '');
    }
  }

  function draw() {
    const state = G.training;
    state.buttons = [];
    const tabs = weapons.map(w => {
      const b = btn(WEAPON_DATA[w].type, () => switchWeapon(w));
      b.classList.toggle('on', S.weapon === w);
      return b;
    });
    const options = el('select');
    options.setAttribute('aria-label', 'Training opponent');
    for (const [id, d] of Object.entries(ENEMY_DATA)) options.add(new Option(label(d), id));
    options.value = state.enemy;
    options.onchange = () => { state.enemy = options.value; options.blur(); };
    const cards = type => {
      const grid = el('div', 'grid');
      for (const [id, s] of Object.entries(SKILL_DATA)) if (s.type === type) {
        const b = btn(s.name, () => cast(id));
        b.title = s.tag + ' / ' + s.cd + ' s - ' + s.desc;
        b.dataset.skill = id;
        state.buttons.push(b);
        grid.append(b);
      }
      return grid;
    };
    H.debug.replaceChildren(
      row(el('h4', '', 'Training'), btn('Exit training', () => location.reload())),
      el('small', '', 'F9 hides this panel. Click a skill to cast.'),
      row(...tabs), cards(WEAPON_DATA[S.weapon].type),
      el('h4', '', 'Universal'), cards('Any'),
      row(btn('Cooldowns ' + (state.instant ? 'off' : 'on'), () => {
        state.instant = !state.instant;
        if (state.instant) G.player.cds = {};
        draw();
      }), btn(state.aggressive ? 'AI aggressive' : 'AI stationary', () => {
        state.aggressive = !state.aggressive;
        if (!state.aggressive) for (const e of G.enemies) { endAct(e, true); e.kb.set(0,0,0); }
        draw();
      })),
      row(options, btn('Spawn', () => spawn(state.enemy))),
      btn('Reset arena', reset));
    update();
  }
  return { enter, draw, update };
})();
