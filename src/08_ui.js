/* =====================================================================================
   15. HUD. Built from the data tables; the game state is only read here.
   ===================================================================================== */
const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt !== undefined) e.textContent = txt; return e; };
const setTxt = (e, t) => { if (e._t !== t) { e._t = t; e.textContent = t; } }, setX = (e, k) => { k = Math.round(clamp(k) * 1000) / 1000; if (e._x !== k) { e._x = k; e.style.transform = `scaleX(${k})`; } }, show = (e, on) => e.classList.toggle('hide', !on);
const H = Object.fromEntries(['hud', 'hurt', 'labels', 'dmgs', 'way', 'lock', 'obj', 'modes', 'boss', 'purse', 'prompt', 'slots', 'toast', 'reveal', 'dlg', 'flash', 'panels', 'debug', 'title', 'titlecard', 'cut', 'skip', 'choice', 'pals', 'life', 'minimap', 'menuToggle', 'menuTray'].map(k => [k, $('#' + k)]));
const _sp = v3();
function project(p, out = {}) { _sp.copy(p).applyMatrix4(camera.matrixWorldInverse); out.front = _sp.z < 0; _sp.applyMatrix4(camera.projectionMatrix); out.x = (_sp.x * .5 + .5) * innerWidth; out.y = (-_sp.y * .5 + .5) * innerHeight; return out; }
/* `kind` replaces the previous message of the same kind; repeats replace themselves */
function toast(t, kind = t) { for (const c of [...H.toast.children]) if (c._k === kind) c.remove(); const d = el('div', 'slab', t); d._k = kind; while (H.toast.children.length > 2) H.toast.firstChild.remove(); H.toast.append(d); setTimeout(() => d.remove(), 2800); }

const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`, listOf = a => a.length < 2 ? a[0] || '' : `${a.slice(0, -1).join(', ')} and ${a.at(-1)}`;
const KEYS = [['WASD', 'Move'], ['Click', 'Strike, three hits make a combo'], ['Shift', 'Dodge, hold to sprint'], ['Ctrl', 'Sprint: tap to keep going, or hold'], ['Space', 'Jump'], ['1 to 4', 'Play a skill card'], ['Tab', 'Lock on'], ['E', 'Talk, open, pick up'], ['H', 'Use a healing charm'], ['M', 'Open district map']], ALLY_HELP = { riku: 'breaks guard', akane: 'shields you' };

let REM = 16; const setRem = () => { REM = parseFloat(getComputedStyle(document.documentElement).fontSize); }, rem = n => n * REM; setRem(); addEventListener('resize', setRem);

const POPS = [];
function popText(pos, text, cls = '') { if (POPS.length > 40) POPS.shift().e.remove(); const e = el('div', 'dmg ' + cls, text); H.dmgs.append(e); const txt = cls === 'txt'; if (txt) for (const q of POPS) if (q.txt && q.p.distanceTo(pos) < 1.5) q.t = q.life; POPS.push({ e, p: pos.clone(), t: 0, txt, life: txt ? 1.1 : .8, vx: txt ? 0 : rand(-46, 46), dy: txt ? -46 : rand(-12, 16), big: cls === 'crit' }); }
const _pp = {};
function updatePops(dt) { for (let i = POPS.length - 1; i >= 0; i--) { const q = POPS[i]; q.t += dt; const k = q.t / q.life; if (k >= 1) { q.e.remove(); POPS.splice(i, 1); continue; } project(q.p, _pp); const s = q.t < .1 ? lerp(q.big ? 2.1 : 1.5, 1, q.t / .1) : 1; q.e.style.opacity = _pp.front ? clamp((1 - k) * 2.6) : 0; q.e.style.transform = `translate(${_pp.x + q.vx * k}px,${_pp.y + q.dy - outCubic(k) * (q.txt ? 16 : 52)}px) translate(-50%,-50%) scale(${s})`; } }

let slotUI = [], hudStale = true; const hudDirty = () => { hudStale = true; }, hudDeny = i => slotUI[i]?.e.animate([{ transform: 'translateX(-5px)' }, { transform: 'translateX(5px)' }, { transform: 'none' }], 130);
function buildDock() {
  hudStale = false;
  slotUI = slotsOf().map((id, i) => { const s = SKILL_DATA[id], e = el('div', 'slot' + (s ? '' : ' none')); e.innerHTML = s ? `<kbd>${i + 1}</kbd><span class="bk"></span><span class="im">${PAPER.pic('s:' + id)}<span class="cv"></span><span class="cd"></span></span><span class="c"><span>SP</span><em>${spCost(s)}</em></span>` : `<kbd>${i + 1}</kbd><span class="im">Empty</span><span class="c">&nbsp;</span>`; if (s) { e.style.cssText = PAPER.cutOf('s:' + id); e.title = `${s.name} — ${spCost(s)} SP`; } return { e, cv: e.querySelector('.cv'), n: e.querySelector('.cd'), id, s, was: 0 }; }); H.slots.replaceChildren(...slotUI.map(x => x.e));
}
const LABELS = new Map();
function label(key, pos, name, hp, say) {
  let L = LABELS.get(key); if (!L) { const e = el('div'), n = el('span'), s = el('s'), b = el('i'); s.append(b); e.append(n, s); H.labels.append(e); LABELS.set(key, L = { e, n, s, b }); } L.seen = G.frame; project(pos, _pp); const on = _pp.front && _pp.x > -60 && _pp.x < innerWidth + 60 && _pp.y > -20 && _pp.y < innerHeight; show(L.e, on); if (!on) return;
  setTxt(L.n, say || name); L.e.classList.toggle('say', !!say); show(L.s, hp !== null); if (hp !== null) setX(L.b, hp); L.e.style.transform = `translate(${_pp.x}px,${_pp.y}px) translate(-50%,-100%)`;
}
const bark = (a, t) => { a.say = t; a.sayT = 2.8; };
function updateHUD(dt) {
  const p = G.player; if (!p) return; const on = G.mode === 'play'; H.hud.classList.toggle('off', !on); if (!on) setMenuOpen(false); updatePops(dt); if (!on) return; if (hudStale) buildDock();
  setTxt($('#lv span'), S.lvl); setX($('#hp i'), p.hp / p.max); setX($('#hp b'), p.hp / p.max); setTxt($('#life .n b'), Math.ceil(p.hp)); setTxt($('#life .n span'), `of ${p.max} HP${p.shield > 0 ? `, ${Math.ceil(p.shield)} shield` : ''}`); setTxt($('#life .n em'), `${Math.floor(p.sp)} SP`); H.life.classList.toggle('low', p.hp < p.max * .25); setX($('#sp i'), p.sp / maxSP()); setX($('#xp i'), S.lvl >= COMBAT.maxLevel ? 1 : S.xp / COMBAT.xpNext(S.lvl));
  document.querySelectorAll('#sta u i').forEach((e, i) => setX(e, p.sta - i)); G.hurtT = Math.max(0, (G.hurtT || 0) - dt * 2.2); H.hurt.style.opacity = Math.max(G.hurtT * .8, p.hp < p.max * .25 ? .35 + Math.sin(G.t * 5) * .12 : 0);
  const o = objective(); setTxt($('#obj em'), o.head); setTxt($('#obj p'), o.text); setTxt($('#obj small'), o.note || ''); const A = !G.training && step() ? arc() : null, tk = A ? `${S.arc}.${S.step}` : ''; if (H.obj._k !== tk) { H.obj._k = tk; H.obj.lastElementChild.innerHTML = A ? A.steps.map((_, i) => `<i class="${i < S.step ? 'd' : i === S.step ? 'n' : ''}"></i>`).join('') : ''; }
  // the keys, for as long as they are new
  const fk = G.allies.map(a => a.id).join(); if (H.pals._k !== fk) { H.pals._k = fk; H.pals.innerHTML = G.allies.map(a => `<div class="pal"><div class="face">${PAPER.bust(a.id)}</div><div><b>${a.name || a.def.name}</b>${ALLY_HELP[a.id] || ''}</div></div>`).join(''); } const pk = `${S.yen}|${S.ink}|${S.charms}`; if (H.purse._k !== pk) { H.purse._k = pk; H.purse.innerHTML = `<b>¥${S.yen.toLocaleString('en')}</b><span>${S.ink} Spirit Ink</span><span>${plural(S.charms, 'charm')} <kbd>H</kbd></span>`; }
  const mk = Object.keys(p.modes).join(); if (H.modes._k !== mk) { H.modes._k = mk; H.modes.replaceChildren(...Object.keys(p.modes).map(id => { const d = el('div', '', MODE_DATA[id].name); d.append(el('i')); d.dataset.id = id; return d; })); } for (const d of H.modes.children) setX(d.lastChild, p.modes[d.dataset.id] / MODE_DATA[d.dataset.id].dur);
  for (const u of slotUI) { if (!u.s) continue; const c = p.cds[u.id] || 0; const pr = Math.ceil(c / u.s.cd * 100) / 100; if (u._p !== pr) { u._p = pr; u.cv.style.transform = `scaleY(${Math.min(1, pr)})`; } setTxt(u.n, c > 0 ? (c < 1 ? c.toFixed(1) : String(Math.ceil(c))) : ''); if (u.was > 0 && c <= 0) { u.e.classList.remove('ready'); void u.e.offsetWidth; u.e.classList.add('ready'); } u.was = c; u.e.classList.toggle('poor', p.sp < spCost(u.s) && p.freeT <= 0); }
  const b = G.boss; show(H.boss, !!b); if (b) { setTxt($('#boss h3'), b.def.name); setTxt($('#boss small'), b.def.epithet); setX($('#boss .bar i'), b.hp / b.max); setX($('#boss .bar b'), b.hp / b.max); setX($('#bpoise i'), b.st > 0 ? 0 : b.poise / b.poiseMax); }
  G.frame = (G.frame || 0) + 1; for (const e of G.enemies) if (!e.dead && !e.boss && dist2D(e.pos, p.pos) < 18) label(e, e.head(_sp).add({ x: 0, y: .42, z: 0 }), e === G.lock || dist2D(e.pos, p.pos) < 6 ? `${e.def.name}, Lv ${e.lvl}` : '', e.hp / e.max); for (const a of [...G.allies, ...G.npcs]) { if (a.sayT > 0) a.sayT -= dt; if (a.ch.root.visible && dist2D(a.pos, p.pos) < 13) label(a, v3(a.pos.x, 1.95 * a.ch.h, a.pos.z), a.name || a.def.name, null, a.sayT > 0 ? `“${a.say}”` : ''); } for (const [k, L] of LABELS) if (L.seen !== G.frame) { L.e.remove(); LABELS.delete(k); }
  show(H.lock, !!G.lock); if (G.lock) { project(G.lock.chest(_sp), _pp); show(H.lock, _pp.front); H.lock.style.transform = `translate(${_pp.x}px,${_pp.y}px)`; }
  const w = !G.fight && o.at; show(H.way, !!w); if (w) { const q = project(v3(w[0], 2.85, w[1]), _pp), m = 60; let { x, y } = q; if (!q.front) { x = innerWidth - x; y = innerHeight - m; } H.way.style.transform = `translate(${clamp(x, m, innerWidth - m)}px,${clamp(y, q.x < rem(25) ? rem(16) : 90, innerHeight - rem(q.x < rem(16) || q.x > innerWidth - rem(28) || !q.front ? 14 : 5))}px)`; setTxt(H.way.children[1], Math.round(Math.hypot(w[0] - p.pos.x, w[1] - p.pos.z)) + ' m'); }
  let it = G.training || G.fight ? null : nearestUse();
  // a stray Hollowed down the street never hides the person the quest needs; one in your face does
  if (it && G.combatT > 0 && !(it.quest && !G.enemies.some(e => e.awake && !e.dead && dist2D(e.pos, G.player.pos) < 7))) it = null; G.near = it; show(H.prompt, !!it); if (it) setTxt(H.prompt.children[1], it.label);
  MapUI.tick(dt);
}
/* card-flip reveal; queued so several rewards never overlap */
const revealQ = []; let revealing = false;
function reveal(ref, note) { revealQ.push([ref, note]); if (!revealing) nextReveal(); }
function nextReveal() {
  const r = revealQ.shift(); revealing = !!r; H.reveal.replaceChildren(); if (!r) return; const it = itemOf(r[0]), z = el('div', 'pz' + (revealQ.length ? ' q' : '')); z.innerHTML = `${PAPER.card(r[0], '', '', 'div')}<div class="rb slab"><small>${rarityOf(it)} ${it.k === 's' ? 'skill card' : 'accessory'}</small>${it.d.name}</div>`;
  z.addEventListener('animationend', e => { if (e.target === z) nextReveal(); }); H.reveal.append(z); sfx('card'); toast(r[1]);
}

/* =====================================================================================
   16. PANELS: gear, skill tree, journal, shrine, shop, pause
   ===================================================================================== */
const UI = { open: null, sock: null, card: null, arc: null, part: null, notes: false, shrine: null, mapDist: null };
const btn = (t, fn, off) => { const b = el('button', 'btn slab', t); b.disabled = !!off; b.onclick = () => { sfx('ui'); fn(); }; return b; };
const menuOpen = () => !H.menuTray.classList.contains('hide');
function setMenuOpen(on) { show(H.menuTray, on); H.menuToggle.setAttribute('aria-expanded', String(!!on)); }
function openPanel(id, opt) {
  setMenuOpen(false);
  if (G.training) show(H.debug, false);
  if (UI.open === null && G.mode !== 'play') return;
  G.mode = id === 'pause' ? 'pause' : 'panel'; UI.open = id;
  Object.assign(UI, { sock: null, card: null, arc: null, part: null, notes: false, mapDist: id === 'M' ? G.district : null });
  if (id === 'I' && opt?.focus === 'bag') {
    const slot = ACC_SLOTS.find(s => S.eq.acc[s] || S.accs.some(a => ACCESSORY_DATA[a].slot === s)) || ACC_SLOTS[0];
    UI.sock = slot; UI.card = S.eq.acc[slot] || S.accs.find(a => ACCESSORY_DATA[a].slot === slot) || null;
  }
  G.input = {}; document.exitPointerLock?.(); sfx('ui'); drawPanel();
}
function closePanel() { UI.open = null; H.panels.replaceChildren(); G.mode = 'play'; refreshPerks(); refreshStats(); hudDirty(); save(); grabMouse(); }
/* every panel is a sheet: a function that returns its HTML. data-a names the action in ACT, data-v its value,
   data-k keeps the keyboard focus and data-scroll the scroll position when the sheet is drawn again */
const TABS = { I: 'Gear', K: 'Skill tree', J: 'Journal', M: 'Map' };
const sheet = (title, body) => `<div class="sheet" role="dialog" aria-label="${title}"><header><h2>${title}</h2>${TABS[UI.open] ? `<nav class="tabs">${Object.entries(TABS).map(([k, n]) => `<button class="slab" data-a="tab" data-v="${k}" data-k="tab-${k}" ${k === UI.open ? 'aria-current="true"' : ''}>${n}<kbd>${k}</kbd></button>`).join('')}</nav>` : ''}<button class="x slab" data-a="close" data-k="x">${UI.open === 'pause' ? 'Resume' : 'Close'}<kbd>Esc</kbd></button></header><div class="in">${body}</div></div>`;
const PANELS = { I: gearPanel, K: treePanel, J: journalPanel, M: () => MapUI.panel(), shrine: shrinePanel, shop: shopPanel, pause: pausePanel };
function drawPanel() {
  const P = H.panels, at = {}, key = P.contains(document.activeElement) && document.activeElement.dataset.k; for (const e of P.querySelectorAll('[data-scroll]')) at[e.dataset.scroll] = e.scrollTop; const all = P.querySelector('.in')?.scrollTop || 0;
  P.innerHTML = PANELS[UI.open](); for (const e of P.querySelectorAll('[data-scroll]')) e.scrollTop = at[e.dataset.scroll] || 0; P.querySelector('.in').scrollTop = all; if (!('route' in at)) P.querySelector('.route [aria-pressed=true]')?.scrollIntoView({ block: 'nearest' }); if (key) P.querySelector(`[data-k="${key}"]`)?.focus({ preventScroll: true }); drawThread(); if (UI.open === 'M') MapUI.drawFull();
}
/* the red thread through the faces on the quest slip */
function drawThread() { const s = $('.thread'); if (!s) return; const R = s.parentElement, o = R.getBoundingClientRect(), p = [...R.querySelectorAll('.fa')].map(f => { const r = f.getBoundingClientRect(); return [r.left - o.left + r.width / 2, r.top - o.top + R.scrollTop + r.height / 2]; }); s.style.height = R.scrollHeight + 'px'; s.innerHTML = `<polyline points="${p.map(q => q.map(v => v.toFixed(1)).join()).join(' ')}" fill="none" stroke="#b5152b" stroke-width="3"/>`; }
const socketed = card => slotsOf().includes(card);
const notchText = r => { const n = RARITY[r].rank; return `${r}, ${n ? `${n} notch${n > 1 ? 'es' : ''}` : 'no notches'}`; };
const lvCost = id => Math.round(RARITY[SKILL_DATA[id].rarity].craft * .5 * S.cards[id].lv);
const CHARM = { price: 80, max: 5 };
const tierOpen = t => !!S.flags[t === 3 ? 'crownfell' : 'tree' + t];
const sealed = id => RARITY[SKILL_DATA[id].rarity].rank >= TRANSFORM_MIN_RANK && S.arc < 2;

function gearPanel() {
  const w = curWeapon(), W = WEAPON_DATA[w], sl = slotsOf(), k = UI.sock, acc = typeof k === 'string', c = !acc && SKILL_DATA[UI.card], own = c && S.cards[UI.card], all = usable(), owned = all.filter(id => S.cards[id]);
  const pickAcc = acc && UI.card && ACCESSORY_DATA[UI.card], mine = acc ? S.accs.filter(id => ACCESSORY_DATA[id].slot === k) : [];
  return sheet('Gear', `<div class="gear"><div class="rack"><div class="bench slab"><h3>${W.name}</h3><p>${W.desc}</p><div class="wp">${PAPER.weapon(w)}</div><div class="sk">${sl.map((id, n) => `<button class="so ${k === n ? 'sel' : ''}" data-k="so-${n}" data-a="sock" data-v="${n}" aria-label="Socket ${n + 1}: ${id ? SKILL_DATA[id].name : 'empty'}"><span class="hole ${id ? 'f' : ''}" style="${id ? PAPER.cutOf('s:' + id) : ''}">${id ? PAPER.pic('s:' + id) : n + 1}</span><span>${id ? SKILL_DATA[id].name : 'Empty socket'}</span></button>`).join('')}</div></div>
    <div class="worn">${ACC_SLOTS.map((s, n) => { const id = S.eq.acc[s], some = S.accs.some(a => ACCESSORY_DATA[a].slot === s); return `<button class="${k === s ? 'sel' : ''}" data-k="ac-${n}" data-a="aslot" data-v="${s}" ${some ? '' : 'disabled'}>${PAPER.acc(id)}<span><b>${id ? ACCESSORY_DATA[id].name : s}</b>${id ? s : some ? 'Nothing worn' : 'Nothing yet'}</span></button>`; }).join('')}</div></div>
    <div class="binder slab">${acc ? `<h3>${k} <small>one at a time</small></h3><div class="cards scroll" data-scroll="binder">${mine.map(id => PAPER.card('a:' + id, `${UI.card === id ? 'sel' : ''} ${S.eq.acc[k] === id ? 'eq' : ''}`, `data-k="a-${id}" data-a="card" data-v="${id}" aria-pressed="${UI.card === id}"`)).join('')}</div>
    <div class="note">${pickAcc ? `<div><h4>${pickAcc.name}</h4><p>${pickAcc.desc}</p></div><button class="btn slab" data-k="wear" data-a="wear">${S.eq.acc[k] === UI.card ? 'Take it off' : 'Wear it'}</button>` : `<p>${mine.length ? 'Pick something to wear here.' : 'No accessories in this slot yet. Earn them from quests, the Pawnbroker, or bosses.'}</p>`}</div>`
    : `<h3>${k === null ? plural(owned.length, 'skill card') : `Pick a card for socket ${k + 1}`} <small>${k === null ? `of ${all.length}` : `${plural(owned.length, 'card')} to choose from`}</small></h3><div class="cards scroll" data-scroll="binder">${owned.map(id => PAPER.card('s:' + id, `${UI.card === id ? 'sel' : ''} ${sl.includes(id) ? 'eq' : ''}`, `data-k="c-${id}" data-a="card" data-v="${id}" aria-pressed="${UI.card === id}"`)).join('')}</div>
    <div class="note">${own ? `<div><h4>${c.name}</h4><p>${c.desc} Costs ${spCost(c)} SP, ready again in ${c.cd}s.</p><p>${notchText(c.rarity)}. Level ${own.lv}${own.n > 1 ? `, ${plural(own.n - 1, 'spare')}` : ''}. ${socketed(UI.card) ? 'In a socket.' : 'Not socketed.'}</p></div>${socketed(UI.card) ? '<button class="btn slab" data-k="out" data-a="out">Take it out</button>' : '<button class="btn slab" data-k="put" data-a="put">Socket it</button>'}` : '<p>Cards with a brass edge are in a socket. An Opener, a Breaker, then a Finisher in quick order rings a Resonance Chain.</p>'}</div>`}</div></div>`);
}

function treePanel() {
  const B = Object.entries(SKILL_TREE_DATA), T = [1, 2, 3], opens = { 1: ['First tier', 'opens when Kuroda agrees to teach you'], 2: ['Second tier', 'opens when Kagero falls'], 3: ['Third tier', 'opens when Vespera falls'] };
  const node = (b, i) => { const n = b[i], own = S.tree[n.id], shut = !tierOpen(n.tier), prev = i && !S.tree[b[i - 1].id], can = !own && !shut && !prev && S.sp >= n.cost; return `<button class="nd slab ${own ? 'own' : can ? 'can' : 'shut'}" data-k="n-${n.id}" data-a="learn" data-v="${n.id}" ${can ? '' : 'disabled'}><span class="pic">${PAPER.node(n.id)}</span><b>${n.name}</b><span>${n.desc}</span><em>${own ? 'Learned' : shut ? 'Locked' : prev ? `Learn ${b[i - 1].name} first` : `Costs ${plural(n.cost, 'skill point')}`}</em></button>`; };
  return sheet('Skill tree', `<div class="tree"><div class="stats"><div class="pt"><b>${S.sp}</b>skill ${S.sp === 1 ? 'point' : 'points'} to spend</div>${Object.entries(STAT_DATA).map(([k, v]) => `<div class="st"><b>${S.stat[k]}</b><span>${v.name}<small>${v.desc} each</small></span><button class="slab" data-k="st-${k}" data-a="stat" data-v="${k}" ${S.statPts ? '' : 'disabled'} aria-label="Raise ${v.name}">+</button></div>`).join('')}<p>${S.statPts ? `${plural(S.statPts, 'stat point')} left.` : 'No stat points left.'} You get one each level.</p></div>
    <div class="br">${B.map(([n]) => `<h3>${n}</h3>`).join('')}${T.map(t => (`<div class="drule"><span>${opens[t][0]}${tierOpen(t) ? '' : ' ' + opens[t][1]}</span></div>`) + B.map(([, b]) => node(b.nodes, t - 1)).join('')).join('')}</div></div>`);
}

function journalPanel() {
  const last = STORY_ARC_DATA.length - 1, a = UI.arc ??= Math.min(S.arc, last), A = STORY_ARC_DATA[a], over = a < S.arc, known = over ? A.steps.length : a === S.arc ? S.step + 1 : 0, pick = clamp(UI.part ?? (over ? 0 : S.step), 0, Math.max(0, known - 1)), s = known ? A.steps[pick] : null, who = id => SPEAKERS[id]?.[0] || ENEMY_DATA[id]?.name || id;
  const face = t => t.npc || t.enemy || t.enemies?.[0] || (t.type === 'choice' ? 'architect' : 'akane'), foes = t => t.enemies ? `Against ${listOf([...new Set(t.enemies)].map(id => { const n = t.enemies.filter(x => x === id).length; return n > 1 ? `${n} × ${ENEMY_DATA[id].name}` : ENEMY_DATA[id].name; }))}` : t.type === 'boss' ? ENEMY_DATA[t.enemy].name : t.type === 'warp' ? 'Through the gate' : t.type === 'choice' ? 'The last page' : who(t.npc);
  const said = s && (over || pick < S.step) ? [...(s.lines || []), ...(s.say || []), ...(s.after || [])] : [], left = A.steps.length - known, end = ENDING_DATA[S.flags.ending], label = (x, i) => i < S.arc ? 'Finished' : i === S.arc ? `Part ${S.step + 1} of ${x.steps.length}` : x.levels.replace('Lv', 'Level');
  if (UI.notes) return sheet('Journal', `<div class="nt"><div><button class="btn slab lt" data-k="quest" data-a="notes">Back to the quest</button></div><div class="lore scroll" data-scroll="lore">${LORE_DATA.map(([h, t]) => `<article><h3>${h}</h3><p>${t}</p></article>`).join('')}</div></div>`);
  return sheet('Journal', `<div class="jr"><div class="arcs">${STORY_ARC_DATA.map((x, i) => `<button class="slab ${i > S.arc ? 'shut' : ''}" data-k="arc-${i}" data-a="arc" data-v="${i}" aria-pressed="${i === a}"><b>${i > S.arc ? 'Not reached yet' : x.title}</b><small>${label(x, i)}</small></button>`).join('')}<button class="slab nb" data-k="notes" data-a="notes"><b>Notes</b><small>People and words worth knowing</small></button></div>
    <div class="slip slab paper"><div><h3>${known ? A.quest : 'Not reached yet'}</h3><p class="d">${known ? A.text : `Finish ${a - 1 <= S.arc ? STORY_ARC_DATA[a - 1].title : 'the arc before this one'} to open it.`}</p></div><div class="route scroll" data-scroll="route"><svg class="thread" aria-hidden="true"></svg>${A.steps.slice(0, known).map((t, i) => `<button class="${!over && i === S.step ? 'now' : 'done'} ${t.npc || t.type === 'warp' ? '' : 'f'}" data-k="p-${i}" data-a="part" data-v="${i}" aria-pressed="${i === pick}"><span class="fa">${PAPER.bust(face(t))}</span><span class="tx"><span>${t.text}</span><small>${foes(t)}${t.with ? `, with ${listOf(t.with.map(who))}` : ''}</small></span></button>`).join('')}${left && known ? `<div class="more">${plural(left, 'more part')} on this slip</div>` : ''}</div></div>
    <div class="said scroll" data-scroll="said">${!s ? '' : `${over ? `<div class="rm"><span>${ENEMY_DATA[A.steps.find(q => q.type === 'boss').enemy].name} can be called back.</span><button class="btn slab" data-k="rem" data-a="rematch" data-v="${a}">Rematch</button></div>` : ''}${said.length ? `<h3>What was said</h3><dl>${said.map(([w, t]) => `<div class="${w === 'renji' ? 'me' : ''}"><dt>${who(w)}</dt><dd>${t}</dd></div>`).join('')}</dl>` : over || pick < S.step ? `<h3>${s.text}</h3><dl><dd>${s.type === 'choice' && end ? `You chose to ${end.name.toLowerCase().replace('veil', 'Veil')}. ${end.title}.` : 'Nobody said a word.'}</dd></dl>` : `<h3>${s.text}</h3><dl><dd>This is where you are now. ${s.type === 'talk' ? `${who(s.npc)} is waiting for you.` : s.type === 'warp' ? 'The gate is open.' : s.with ? `${listOf(s.with.map(who))} ${s.with.length > 1 ? 'are' : 'is'} with you.` : 'You start this one alone.'}</dd>${pick ? `<dd>It follows from “${A.steps[pick - 1].text}”.</dd>` : ''}</dl>`}`}</div></div>`);
}

function shopPanel() {
  const t = (id, x, price, own) => { const full = id === 'charm' && S.charms >= CHARM.max; return `<div class="tk ${own ? 'got' : ''}"><div class="a slab">${PAPER.acc(id)}<b>${x.name}</b><span>${x.desc}</span></div><button class="slab" data-k="b-${id}" data-a="buy" data-v="${id}" ${own || full || S.yen < price ? 'disabled' : ''} aria-label="Buy ${x.name} for ${price} yen">${own ? '<b>Yours</b>' : full ? 'Bag full' : `<b>¥${price.toLocaleString('en')}</b>${S.yen < price ? 'Too much' : 'Buy'}`}</button></div>`; };
  return sheet('Pawnbroker', `<div class="shop"><div class="keeper">${PAPER.bust('broker')}<blockquote class="slab">${DIALOGUE_DATA.broker[0].lines[0][1]}</blockquote></div><div class="scroll tix" data-scroll="tix"><div class="pot"><b>¥${S.yen.toLocaleString('en')}</b> in your pocket, ${plural(S.charms, 'healing charm')}</div>${t('charm', { name: 'Healing charm', desc: 'Restores 40% HP. Works mid-fight.' }, CHARM.price)}${Object.entries(ACCESSORY_DATA).filter(([, d]) => d.price).map(([id, d]) => t(id, d, d.price, S.accs.includes(id))).join('')}</div></div>`);
}

function shrinePanel() {
  if (!UI.shrine || !fits(UI.shrine)) UI.shrine = CARD_SET[S.weapon][0]; const id = UI.shrine, c = SKILL_DATA[id], o = S.cards[id], R = RARITY[c.rarity], cost = o && lvCost(id), shut = sealed(id), spare = o ? o.n - 1 : 0;
  return sheet('Moss Shrine', `<div class="shr"><div class="altar">${PAPER.ring()}${PAPER.card('s:' + id, o ? '' : 'miss', '', 'div')}<div><div class="pot"><b>${S.ink}</b> Spirit Ink</div><h3>${c.name}</h3><p>${c.desc}</p><p>${notchText(c.rarity)}. ${o ? `Level ${o.lv} of 5, ${spare ? plural(spare, 'spare') : 'no spares'}. Each level adds 8% damage.` : shut ? 'The shrine cannot reach this memory until Soryu falls.' : 'You do not have this one yet.'}</p><div class="do">${o ? `<button class="btn lt slab" data-k="deep" data-a="deepen" ${o.lv >= 5 || S.ink < cost ? 'disabled' : ''}>${o.lv >= 5 ? 'Fully deepened' : `Deepen for ${cost} ink`}</button><button class="btn slab" data-k="grind" data-a="grind" ${spare ? '' : 'disabled'}>${spare ? `Grind a spare for ${R.ink} ink` : 'No spare to grind'}</button>` : `<button class="btn lt slab" data-k="draw" data-a="draw" ${shut || S.ink < R.craft ? 'disabled' : ''}>${shut || S.ink >= R.craft ? `Draw for ${R.craft} ink` : `Needs ${R.craft} ink to draw`}</button>`}</div></div></div>
    <div class="scroll cards" data-scroll="shr">${usable().map(x => PAPER.card('s:' + x, `${x === id ? 'sel' : ''} ${S.cards[x] ? '' : 'miss'}`, `data-k="h-${x}" data-a="pick" data-v="${x}" aria-pressed="${x === id}" aria-label="${SKILL_DATA[x].name}${S.cards[x] ? '' : ', missing'}"`)).join('')}</div></div>`);
}

function pausePanel() {
  const row = (k, a, v, t, em) => `<button class="slab" data-k="${k}" data-a="${a}" data-v="${v}">${t}${em ? `<em>${em}</em>` : ''}</button>`;
  return sheet('Paused', `<div class="pause"><div class="big">${row('r', 'close', '', 'Resume')}${row('f', 'opt', 'flash', 'Bright flashes', G.reduceFlash ? 'reduced' : 'on')}${row('s', 'opt', 'sound', 'Sound', AudioSys.muted ? 'off' : 'on')}${row('g', 'opt', 'gfx', 'Graphics', { auto: 'automatic', full: 'always full', light: 'light' }[GFX.mode])}${row('d', 'opt', 'diff', 'Difficulty', hardness().name.toLowerCase())}${row('q', 'quit', '', G.training ? 'Exit training' : 'Save and return to title')}</div>
    <div><div class="keys">${[...KEYS, ['N', 'Sound on or off']].map(([k, t]) => `<kbd>${k}</kbd><span>${t}</span>`).join('')}</div><p class="sv">${G.training ? 'Training leaves your story save unchanged.' : 'Progress saves by itself after every fight and reward.'}</p></div></div>`);
}

const ACT = {
  tab: v => openPanel(v), close: () => closePanel(),
  sock(v) { const n = +v; UI.sock = UI.sock === n ? null : n; UI.card = UI.sock === null ? null : slotsOf()[n]; },
  aslot(v) { UI.sock = UI.sock === v ? null : v; UI.card = UI.sock === null ? null : S.eq.acc[v] || null; },
  /* with a socket open, one click puts the card in it */
  card(v) { if (typeof UI.sock !== 'number' || UI.card === v) { UI.card = v; return; } UI.card = v; return ACT.put(); },
  put() { const id = UI.card, sl = slotsOf(); let i = UI.sock; if (typeof i !== 'number') { i = sl.indexOf(null); if (i < 0) { toast('Every socket is taken. Pick one to replace first'); return 'deny'; } } const was = sl.indexOf(id); if (was >= 0) sl[was] = sl[i]; sl[i] = id; UI.sock = null; return 'swap'; },
  out() { const o = slotsOf(); o[o.indexOf(UI.card)] = null; },
  wear() { const s = UI.sock; S.eq.acc[s] = S.eq.acc[s] === UI.card ? null : UI.card; refreshPerks(); return 'swap'; },
  learn(v) { const n = Object.values(SKILL_TREE_DATA).flatMap(b => b.nodes).find(n => n.id === v); if (S.tree[v] || S.sp < n.cost) return 'deny'; S.sp -= n.cost; S.tree[v] = 1; refreshPerks(); return 'level'; },
  stat(v) { S.stat[v]++; S.statPts--; refreshStats(); },
  arc(v) { UI.arc = +v; UI.part = null; }, part(v) { UI.part = +v; }, notes() { UI.notes = !UI.notes; }, rematch(v) { rematch(+v); },
  buy(v) { if (v === 'charm') { S.yen -= CHARM.price; S.charms++; } else { S.yen -= ACCESSORY_DATA[v].price; gainItem('a:' + v); } return 'swap'; },
  pick(v) { UI.shrine = v; }, deepen() { const c = S.cards[UI.shrine]; S.ink -= lvCost(UI.shrine); c.lv++; return 'level'; }, grind() { S.cards[UI.shrine].n--; S.ink += RARITY[SKILL_DATA[UI.shrine].rarity].ink; return 'card'; }, draw() { S.ink -= RARITY[SKILL_DATA[UI.shrine].rarity].craft; gainItem('s:' + UI.shrine); },
  opt(v) { if (v === 'diff') { const L = Object.keys(DIFFICULTY_DATA); S.diff = L[(L.indexOf(S.diff) + 1) % L.length]; for (const e of G.enemies) if (!e.dead) toughen(e); save(); } else if (v === 'flash') { G.reduceFlash = !G.reduceFlash; localStorage.setItem('fractured-veil-flash', G.reduceFlash ? '1' : ''); } else if (v === 'sound') AudioSys.mute(); else GFX.pick({ auto: 'full', full: 'light', light: 'auto' }[GFX.mode]); },
  mapDist(v) { UI.mapDist = v; },
  mapTravel(v) {
    if (G.training || G.fight || G.boss) { toast('Finish the current fight before travelling'); return 'deny'; }
    if (!MapUI.unlocked(v)) { toast('District not unlocked yet'); return 'deny'; }
    closePanel();
    if (v !== G.district) travel(v);
  },
  quit() { save(); location.reload(); },
};
H.panels.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b || b.disabled || !UI.open) return; const s = ACT[b.dataset.a](b.dataset.v); if (['tab', 'close', 'rematch', 'quit', 'mapTravel'].includes(b.dataset.a)) return; sfx(s || 'ui'); if (UI.open) drawPanel(); });
H.menuToggle.addEventListener('click', () => { sfx('ui'); setMenuOpen(!menuOpen()); });
H.menuTray.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.action === 'debug') { setMenuOpen(false); sfx('ui'); toggleDebug(); return; }
  if (b.dataset.open) openPanel(b.dataset.open, { focus: b.dataset.focus });
});
H.minimap.addEventListener('click', () => { if (G.mode === 'play') openPanel('M'); });
