/* =====================================================================================
   16b. MINIMAP & FULL DISTRICT MAP.
   Static district geometry (bounds, rotated walls, arena ring) is cached to an offscreen
   canvas once per district. Dynamic markers update on a lightweight 18 Hz cadence.
   ===================================================================================== */
const MapUI = (() => {
  const UNLOCK_FLAG = { shirono: 'tree2', ash: 'ashway', kurogane: 'spireway', dream: 'dreamway' };
  const SPOT_STYLE = {
    ramen: { color: '#f0b84c', kind: 'Rest' },
    hunt: { color: '#d48238', kind: 'Bounty' },
    gate: { color: '#9c78ff', kind: 'Gate' },
  };
  const baseCache = new Map();
  let miniTimer = 0;

  const unlocked = id => id === G.district || arcOf(id) <= S.arc || !!S.flags[UNLOCK_FLAG[id]];

  function worldOf(id) {
    if (id === G.district && G.world) return G.world;
    return WORLDS[id] || null;
  }

  function spotAt(id, spot) {
    const w = worldOf(id);
    return w?.marks?.[spot.id] || spot.at;
  }

  function arenaOf(id) {
    const D = DISTRICT_DATA[id], w = worldOf(id), m = w?.marks?.arena;
    return { c: m ? [m[0], m[1]] : D.arena.c, r: D.arena.r };
  }

  function gateIsOpen(id, spot) {
    if (id === G.district) return gateOpen(spot);
    return arcOf(spot.to) < arcOf(id) || S.arc >= arcOf(spot.to) || !!S.flags[spot.needs];
  }

  // Draws rotated wall/building footprints and arena ring in world-coordinate space
  function drawGeometry(ctx, id, toX, toY, scale) {
    const D = DISTRICT_DATA[id], w = worldOf(id), B = w?.bounds || D.bounds;
    const x0 = toX(B[0]), y0 = toY(B[2]), rw = (B[1] - B[0]) * scale, rh = (B[3] - B[2]) * scale;

    // Walkable district footprint
    ctx.fillStyle = '#19151d';
    ctx.fillRect(x0, y0, rw, rh);

    // Subtle 10 m drafting grid inside walkable bounds
    ctx.save();
    ctx.beginPath();
    ctx.rect(x0, y0, rw, rh);
    ctx.clip();
    ctx.strokeStyle = 'rgba(234,223,201,0.06)';
    ctx.lineWidth = 1;
    const step = 10;
    for (let gx = Math.ceil(B[0] / step) * step; gx <= B[1]; gx += step) {
      const sx = toX(gx);
      ctx.beginPath(); ctx.moveTo(sx, y0); ctx.lineTo(sx, y0 + rh); ctx.stroke();
    }
    for (let gz = Math.ceil(B[2] / step) * step; gz <= B[3]; gz += step) {
      const sy = toY(gz);
      ctx.beginPath(); ctx.moveTo(x0, sy); ctx.lineTo(x0 + rw, sy); ctx.stroke();
    }

    // Rotated building / wall footprints from collider boxes
    if (w?.boxes?.length) {
      ctx.fillStyle = '#312b35';
      ctx.strokeStyle = 'rgba(214,200,171,0.22)';
      ctx.lineWidth = 1;
      for (const b of w.boxes) {
        const ux = b.ux * b.hu, uz = b.uz * b.hu;
        const vx = -b.uz * b.hv, vz = b.ux * b.hv;
        ctx.beginPath();
        ctx.moveTo(toX(b.x - ux - vx), toY(b.z - uz - vz));
        ctx.lineTo(toX(b.x + ux - vx), toY(b.z + uz - vz));
        ctx.lineTo(toX(b.x + ux + vx), toY(b.z + uz + vz));
        ctx.lineTo(toX(b.x - ux + vx), toY(b.z - uz + vz));
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    }

    // Combat Plaza / Boss Arena circle
    const ar = arenaOf(id);
    ctx.save();
    ctx.strokeStyle = 'rgba(181,21,43,0.72)';
    ctx.fillStyle = 'rgba(181,21,43,0.08)';
    ctx.lineWidth = Math.max(1.2, scale * .32);
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.arc(toX(ar.c[0]), toY(ar.c[1]), ar.r * scale, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    ctx.restore();

    // District border
    ctx.strokeStyle = 'rgba(214,200,171,0.34)';
    ctx.lineWidth = 1.4;
    ctx.strokeRect(x0, y0, rw, rh);
  }

  function cachedBase(id) {
    const w = worldOf(id), key = `${id}:${w?.boxes?.length || 0}`;
    if (baseCache.has(key)) return baseCache.get(key);
    const D = DISTRICT_DATA[id], B = w?.bounds || D.bounds;
    const pad = 8, spanX = (B[1] - B[0]) + pad * 2, spanZ = (B[3] - B[2]) + pad * 2;
    const pxPerM = 4, cw = Math.ceil(spanX * pxPerM), ch = Math.ceil(spanZ * pxPerM);
    const cv = makeCanvas(cw, ch), ctx = cv.getContext('2d');
    const ox = B[0] - pad, oz = B[2] - pad;
    drawGeometry(ctx, id, x => (x - ox) * pxPerM, z => (z - oz) * pxPerM, pxPerM);
    const entry = { cv, ox, oz, pxPerM };
    baseCache.set(key, entry);
    return entry;
  }

  function diamond(ctx, x, y, r, fill, stroke) {
    ctx.beginPath();
    ctx.moveTo(x, y - r); ctx.lineTo(x + r, y); ctx.lineTo(x, y + r); ctx.lineTo(x - r, y);
    ctx.closePath();
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 1.4; ctx.stroke(); }
  }

  function dot(ctx, x, y, r, fill, stroke) {
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 1.3; ctx.stroke(); }
  }

  function drawPlayerArrow(ctx, x, y, yaw, camYaw, size, showCone) {
    if (showCone) {
      const look = camYaw + Math.PI;
      const a = Math.atan2(Math.cos(look), Math.sin(look));
      ctx.save();
      ctx.fillStyle = 'rgba(234,223,201,0.13)';
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.arc(x, y, size * 4.4, a - .5, a + .5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    const dirA = Math.atan2(Math.cos(yaw), Math.sin(yaw));
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(dirA);
    ctx.beginPath();
    ctx.moveTo(size * 1.35, 0);
    ctx.lineTo(-size * .9, -size * .85);
    ctx.lineTo(-size * .45, 0);
    ctx.lineTo(-size * .9, size * .85);
    ctx.closePath();
    ctx.fillStyle = '#eadfc9';
    ctx.fill();
    ctx.strokeStyle = '#0e0c0f';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.restore();
  }

  // ---- Compact Bottom-Left Minimap ----
  function drawMinimap() {
    const cv = $('#mmCv');
    if (!cv || !G.D || !G.player) return;
    const ctx = cv.getContext('2d'), W = cv.width, Hh = cv.height;
    const cx = W / 2, cy = Hh / 2, p = G.player, viewR = 44, scale = (W / 2) / viewR;

    setTxt($('#mmTitle'), G.training ? 'Training Arena' : G.D.name);
    const o = objective();
    setTxt($('#mmNote'), !G.fight && o.at ? `${Math.round(Math.hypot(o.at[0] - p.pos.x, o.at[1] - p.pos.z))} m` : G.boss ? G.boss.def.name : '');

    ctx.fillStyle = '#0f0d12';
    ctx.fillRect(0, 0, W, Hh);

    // Blit cached static district layer centered on player (North-up)
    const base = cachedBase(G.district);
    const sx = (p.pos.x - base.ox - viewR) * base.pxPerM;
    const sy = (p.pos.z - base.oz - viewR) * base.pxPerM;
    const sw = viewR * 2 * base.pxPerM;
    ctx.drawImage(base.cv, sx, sy, sw, sw, 0, 0, W, Hh);

    const toX = x => cx + (x - p.pos.x) * scale;
    const toY = z => cy + (z - p.pos.z) * scale;
    const pad = 10;

    // District spots (Rest, Bounty, Gates)
    if (!G.training) {
      for (const s of G.D.spots) {
        const [x, z] = spotAt(G.district, s), mx = toX(x), my = toY(z);
        if (mx < -8 || mx > W + 8 || my < -8 || my > Hh + 8) continue;
        if (s.act === 'gate') {
          const open = gateIsOpen(G.district, s);
          diamond(ctx, mx, my, 5.2, open ? '#9c78ff' : '#57505e', '#0e0c0f');
        } else if (s.act === 'ramen') {
          dot(ctx, mx, my, 4.2, '#f0b84c', '#0e0c0f');
        } else {
          diamond(ctx, mx, my, 4.2, '#d48238', '#0e0c0f');
        }
      }
      // Visible NPCs
      for (const n of G.npcs) {
        if (!n.ch.root.visible) continue;
        const mx = toX(n.pos.x), my = toY(n.pos.z);
        if (mx < -6 || mx > W + 6 || my < -6 || my > Hh + 6) continue;
        dot(ctx, mx, my, 3.6, '#7ce9ff', '#0e0c0f');
      }
    }

    // Loot drops
    for (const d of G.drops) {
      const mx = toX(d.g.position.x), my = toY(d.g.position.z);
      if (mx < -6 || mx > W + 6 || my < -6 || my > Hh + 6) continue;
      diamond(ctx, mx, my, 3.8, '#ffe07a', '#0e0c0f');
    }

    // Allies
    for (const a of G.allies) {
      dot(ctx, toX(a.pos.x), toY(a.pos.z), 4.2, '#6fd08a', '#0e0c0f');
    }

    // Live enemies & bosses
    for (const e of G.enemies) {
      if (e.dead) continue;
      const mx = toX(e.pos.x), my = toY(e.pos.z);
      if (e.boss) {
        diamond(ctx, clamp(mx, pad, W - pad), clamp(my, pad, Hh - pad), 6.2, '#f0455a', '#eadfc9');
      } else if (mx >= -6 && mx <= W + 6 && my >= -6 && my <= Hh + 6) {
        dot(ctx, mx, my, 3.5, '#d8293a', '#0e0c0f');
      }
    }

    // Quest objective marker (clamped to rim if off-radar)
    if (!G.fight && o.at) {
      const rx = toX(o.at[0]), ry = toY(o.at[1]);
      const clamped = rx < pad || rx > W - pad || ry < pad || ry > Hh - pad;
      const mx = clamp(rx, pad, W - pad), my = clamp(ry, pad, Hh - pad);
      const pulse = 1 + Math.sin(G.t * 5.5) * .18;
      ctx.save();
      ctx.strokeStyle = 'rgba(240,69,90,0.75)';
      ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(mx, my, 8 * pulse, 0, TAU); ctx.stroke();
      ctx.restore();
      diamond(ctx, mx, my, clamped ? 5.2 : 5.6, '#b5152b', '#eadfc9');
    }

    // Player view cone + facing arrow
    drawPlayerArrow(ctx, cx, cy, p.yaw, CAM.yaw, 6.2, true);
  }

  function tick(dt) {
    if (!G.D || !G.player) return;
    if ((miniTimer -= dt) > 0) return;
    miniTimer = .055; // ~18 Hz
    drawMinimap();
  }

  // ---- Full Interactive Map Panel (`M`) ----
  function locationsOf(id) {
    const D = DISTRICT_DATA[id], list = [];
    const ar = arenaOf(id);
    list.push({ name: 'Combat Arena', sub: STORY_ARC_DATA[arcOf(id)]?.boss || 'Boss arena', at: ar.c, color: '#f0455a', kind: 'arena' });
    for (const s of D.spots) {
      const st = SPOT_STYLE[s.act] || { color: '#b08a45', kind: 'Spot' };
      const open = s.act !== 'gate' || gateIsOpen(id, s);
      list.push({
        name: s.act === 'gate' ? `${DISTRICT_DATA[s.to]?.name || s.to} Gate` : s.label,
        sub: s.act === 'gate' ? (open ? 'Open gate' : 'Locked gate') : st.kind,
        at: spotAt(id, s),
        color: open ? st.color : '#6f6775',
        kind: s.act,
        open,
      });
    }
    if (id === G.district) {
      for (const n of G.npcs) {
        if (!n.ch.root.visible) continue;
        list.push({ name: n.name || n.who, sub: 'NPC', at: [n.pos.x, n.pos.z], color: '#7ce9ff', kind: 'npc' });
      }
    } else {
      for (const n of D.npcs || []) {
        if (n.needs && !S.flags[n.needs]) continue;
        if (n.until && S.flags[n.until]) continue;
        const label = SPEAKERS[n.who || n.id]?.[0] || n.who || n.id;
        list.push({ name: label, sub: 'NPC', at: spotAt(id, n), color: '#7ce9ff', kind: 'npc' });
      }
    }
    return list;
  }

  function panel() {
    const id = UI.mapDist && DISTRICT_DATA[UI.mapDist] ? UI.mapDist : G.district;
    UI.mapDist = id;
    const D = DISTRICT_DATA[id], isHere = id === G.district, open = unlocked(id);
    const canTravel = !isHere && open && !G.training && !G.fight && !G.boss;
    const travelLabel = isHere ? 'Current district' : !open ? 'Locked' : G.training ? 'Disabled in training' : (G.fight || G.boss) ? 'Unavailable in combat' : 'Fast travel here';
    const p = G.player, locs = locationsOf(id);

    return sheet('Map', `<div class="mapview">
      <div class="mapstage slab">
        <div class="maphead">
          <h3>${D.name} <small>${D.kanji} · Lv ${D.band[0]}–${D.band[1]}</small></h3>
          <button class="btn slab ${canTravel ? 'lt' : ''}" data-k="m-go" data-a="mapTravel" data-v="${id}" ${canTravel ? '' : 'disabled'}>${travelLabel}</button>
        </div>
        <canvas id="mapFull"></canvas>
      </div>
      <div class="mapside">
        <div class="mapdists">${ORDER.map(did => {
          const dd = DISTRICT_DATA[did], ok = unlocked(did), here = did === G.district;
          return `<button class="slab ${ok ? '' : 'shut'}" data-k="md-${did}" data-a="mapDist" data-v="${did}" aria-pressed="${did === id}">
            <div><b>${dd.name}</b><small>Lv ${dd.band[0]}–${dd.band[1]}</small></div>
            <em>${here ? 'Here' : ok ? 'Open' : 'Locked'}</em>
          </button>`;
        }).join('')}</div>
        <div class="mapleg">
          <span><i style="background:#eadfc9;clip-path:polygon(0 0,100% 50%,0 100%,28% 50%)"></i>You</span>
          <span><i style="background:#b5152b;transform:rotate(45deg);border:1px solid #eadfc9"></i>Objective</span>
          <span><i style="background:#f0455a;border-radius:50%"></i>Boss / Foe</span>
          <span><i style="background:#7ce9ff;border-radius:50%"></i>NPC</span>
          <span><i style="background:#f0b84c;border-radius:50%"></i>Rest / Bounty</span>
          <span><i style="background:#9c78ff;transform:rotate(45deg)"></i>District Gate</span>
        </div>
        <div class="maplocs scroll" data-scroll="maplocs">
          <h4>Landmarks</h4>
          ${locs.map(l => {
            const d = isHere && p ? `${Math.round(Math.hypot(l.at[0] - p.pos.x, l.at[1] - p.pos.z))} m` : '';
            return `<div class="maploc" style="--c:${l.color}"><div><b>${l.name}</b><small>${l.sub}</small></div><em>${d}</em></div>`;
          }).join('')}
        </div>
      </div>
    </div>`);
  }

  function drawFull() {
    const cv = $('#mapFull');
    if (!cv) return;
    const rect = cv.getBoundingClientRect();
    const dpr = Math.min(devicePixelRatio || 1, 2);
    const W = Math.max(320, Math.round(rect.width * dpr));
    const Hh = Math.max(240, Math.round(rect.height * dpr));
    if (cv.width !== W || cv.height !== Hh) { cv.width = W; cv.height = Hh; }
    const ctx = cv.getContext('2d');
    ctx.save();
    ctx.scale(dpr, dpr);
    const vw = W / dpr, vh = Hh / dpr;

    const id = UI.mapDist || G.district, D = DISTRICT_DATA[id], w = worldOf(id), B = w?.bounds || D.bounds;
    const isHere = id === G.district;

    ctx.fillStyle = '#0f0d12';
    ctx.fillRect(0, 0, vw, vh);

    // Watermark kanji in corner
    ctx.save();
    ctx.font = '900 110px "Yu Gothic","Hiragino Sans","Noto Sans JP",sans-serif';
    ctx.fillStyle = 'rgba(234,223,201,0.035)';
    ctx.textAlign = 'right'; ctx.textBaseline = 'bottom';
    ctx.fillText(D.kanji, vw - 16, vh - 8);
    ctx.restore();

    const pad = 34;
    const spanX = Math.max(10, B[1] - B[0]), spanZ = Math.max(10, B[3] - B[2]);
    const scale = Math.min((vw - pad * 2) / spanX, (vh - pad * 2) / spanZ);
    const ox = (vw - spanX * scale) / 2 - B[0] * scale;
    const oz = (vh - spanZ * scale) / 2 - B[2] * scale;
    const toX = x => ox + x * scale, toY = z => oz + z * scale;

    drawGeometry(ctx, id, toX, toY, scale);

    // North compass indicator
    ctx.save();
    ctx.fillStyle = '#b08a45';
    ctx.font = '900 12px Satoshi,"Segoe UI",sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('N', vw - 22, 22);
    ctx.beginPath();
    ctx.moveTo(vw - 22, 26); ctx.lineTo(vw - 17, 36); ctx.lineTo(vw - 22, 33); ctx.lineTo(vw - 27, 36);
    ctx.closePath(); ctx.fill();
    ctx.restore();

    // Landmarks & labels (with simple vertical anti-overlap nudging)
    const locs = locationsOf(id), placed = [];
    ctx.font = '700 11px Satoshi,"Segoe UI",sans-serif';
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    for (const l of locs) {
      const mx = toX(l.at[0]), my = toY(l.at[1]);
      if (l.kind === 'arena') {
        ctx.save();
        ctx.fillStyle = 'rgba(240,69,90,0.85)';
        ctx.textAlign = 'center';
        ctx.fillText('ARENA', mx, my);
        ctx.restore();
        continue;
      }
      if (l.kind === 'gate' || l.kind === 'hunt') diamond(ctx, mx, my, 5.5, l.color, '#0e0c0f');
      else dot(ctx, mx, my, 4.6, l.color, '#0e0c0f');
      // Crisp text pill nudged away from nearby labels
      const tw = ctx.measureText(l.name).width;
      const px = mx + 8 + tw + 8 > vw - 8 ? mx - tw - 12 : mx + 8;
      let ty = my;
      for (let tries = 0; tries < 5; tries++) {
        if (!placed.some(r => px < r.x1 && px + tw + 6 > r.x0 && Math.abs(ty - r.y) < 15)) break;
        ty += (tries % 2 ? -1 : 1) * 15 * Math.ceil((tries + 1) / 2);
      }
      placed.push({ x0: px - 3, x1: px + tw + 3, y: ty });
      if (Math.abs(ty - my) > 4) {
        ctx.strokeStyle = 'rgba(234,223,201,0.35)'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(mx, my); ctx.lineTo(px - 2, ty); ctx.stroke();
      }
      ctx.fillStyle = 'rgba(14,12,15,0.84)';
      ctx.fillRect(px - 3, ty - 7, tw + 6, 14);
      ctx.fillStyle = '#eadfc9';
      ctx.fillText(l.name, px, ty + .5);
    }

    // Live enemies, bosses, drops, objective & player when viewing current district
    if (isHere && G.player) {
      for (const d of G.drops) diamond(ctx, toX(d.g.position.x), toY(d.g.position.z), 4.5, '#ffe07a', '#0e0c0f');
      for (const a of G.allies) dot(ctx, toX(a.pos.x), toY(a.pos.z), 5, '#6fd08a', '#0e0c0f');
      for (const e of G.enemies) {
        if (e.dead) continue;
        if (e.boss) diamond(ctx, toX(e.pos.x), toY(e.pos.z), 7, '#f0455a', '#eadfc9');
        else dot(ctx, toX(e.pos.x), toY(e.pos.z), 4, '#d8293a', '#0e0c0f');
      }
      const o = objective();
      if (!G.fight && o.at) {
        const oxp = toX(o.at[0]), oyp = toY(o.at[1]);
        ctx.strokeStyle = 'rgba(240,69,90,0.85)'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(oxp, oyp, 11, 0, TAU); ctx.stroke();
        diamond(ctx, oxp, oyp, 6.2, '#b5152b', '#eadfc9');
      }
      drawPlayerArrow(ctx, toX(G.player.pos.x), toY(G.player.pos.z), G.player.yaw, CAM.yaw, 7.5, true);
    }

    ctx.restore();
  }

  addEventListener('resize', () => { if (UI.open === 'M') drawFull(); });
  return { tick, drawMinimap, panel, drawFull, unlocked };
})();
