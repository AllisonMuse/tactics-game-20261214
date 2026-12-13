// renderer.js — draws the whole 1280x800 stage: turn-order strip on top,
// the board with move/attack overlays and the shove arrow, and the right
// panel with the active unit, the damage forecast and the battle log.
// Overlays are translucent rims and dots, never a wash that hides the board.

import { COLS, ROWS, TERRAIN } from './board-terrain.js';
import { classOf, rangeOf } from './unit-classes.js';
import { activeUnit, aliveSide, forecast, reachableTiles, attackTilesFrom, canAttack, terrainAt } from './turn-engine.js';
import { drawUnit, drawPortrait } from './unit-art.js';

export const TILE = 74;
export const BX = 26, BY = 112;                 // board origin
export const PANEL_X = 788, PANEL_W = 466;
export const tileCenter = (x, y) => [BX + x * TILE + TILE / 2, BY + y * TILE + TILE / 2];
export function tileAtPixel(px, py) {
  const x = Math.floor((px - BX) / TILE), y = Math.floor((py - BY) / TILE);
  return x >= 0 && y >= 0 && x < COLS && y < ROWS ? { x, y } : null;
}

const FONT = 'Georgia, "Times New Roman", serif';
const INK = '#eaf6f2', DIM = '#9fc4ba', GOLD = '#ffd97a', TEAL = '#5eead4', EMBER = '#ff8a5c';

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function text(ctx, str, x, y, size, color = INK, align = 'left', weight = '') {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px ${FONT}`.trim();
  ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}
function wrap(ctx, str, x, y, maxW, size, color, lh = size * 1.25) {
  ctx.font = `${size}px ${FONT}`;
  const words = str.split(' ');
  let line = '', yy = y;
  for (const w of words) {
    if (ctx.measureText(line + ' ' + w).width > maxW && line) {
      text(ctx, line, x, yy, size, color); yy += lh; line = w;
    } else line = line ? line + ' ' + w : w;
  }
  if (line) { text(ctx, line, x, yy, size, color); yy += lh; }
  return yy;
}

// Buttons the input layer hit-tests; drawn here so they always match.
export function buttonRects(state, ui) {
  const btns = [];
  const active = activeUnit(state);
  if (ui.title) btns.push({ id: 'start', x: 440, y: 560, w: 400, h: 64, label: '▶  TAKE THE CAUSEWAY' });
  else if (state.phase === 'stageclear') btns.push({ id: 'next', x: 440, y: 520, w: 400, h: 60, label: '▶  CLIMB TO THE EMBER STEPS' });
  else if (state.phase === 'victory' || state.phase === 'defeat') btns.push({ id: 'again', x: 440, y: 560, w: 400, h: 60, label: '↻  PLAY AGAIN' });
  else if (active && active.side === 'hero' && !ui.animating) {
    btns.push({ id: 'wait', x: PANEL_X + 18, y: 648, w: 200, h: 48, label: '⏭ WAIT  (Space)' });
    if (ui.movedFrom) btns.push({ id: 'undo', x: PANEL_X + 232, y: 648, w: 200, h: 48, label: '↩ UNDO MOVE' });
    if (active.cls === 'warden') btns.push({ id: 'mend', x: PANEL_X + 232, y: 592, w: 200, h: 44, label: ui.mendMode ? '✚ MENDING…' : '✚ MEND ALLY' });
  }
  btns.push({ id: 'mute', x: 1218, y: 14, w: 48, h: 36, label: ui.muted ? '🔇' : '🔊' });
  return btns;
}

export function render(ctx, state, ui, time) {
  // backdrop
  const bg = ctx.createLinearGradient(0, 0, 0, 800);
  bg.addColorStop(0, '#0d2b33'); bg.addColorStop(0.6, '#0a2129'); bg.addColorStop(1, '#06161c');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, 1280, 800);
  drawTurnStrip(ctx, state, ui, time);
  drawBoard(ctx, state, ui, time);
  drawPanel(ctx, state, ui, time);
  drawFloaters(ctx, state, time);
  if (state.banner) drawBanner(ctx, state.banner, time);
  if (ui.title) drawTitle(ctx, state, time);
  else if (state.phase !== 'play') drawEndCard(ctx, state, time);
  for (const b of buttonRects(state, ui)) drawButton(ctx, b, ui);
}

function drawTurnStrip(ctx, state, ui, time) {
  text(ctx, 'SHOVEWARD', 26, 34, 30, GOLD, 'left', 'bold');
  text(ctx, 'push them into the deep', 28, 62, 15, DIM, 'left', 'italic');
  text(ctx, state.map.name, 26, 88, 16, INK, 'left', 'bold');
  text(ctx, `Round ${state.round}`, 250, 88, 16, DIM);

  // initiative queue: who acts, in order, active one enlarged and lit
  const order = state.queue.map((id) => state.units.find((u) => u.id === id)).filter((u) => u && u.alive);
  text(ctx, 'TURN ORDER →', 400, 26, 13, DIM, 'left', 'bold');
  let x = 402;
  for (const u of order) {
    const isActive = u.id === state.activeId;
    const r = isActive ? 27 : 20;
    ctx.save();
    if (u.acted) ctx.globalAlpha = 0.32;
    if (isActive) {
      ctx.fillStyle = 'rgba(255,217,122,.22)';
      ctx.beginPath(); ctx.arc(x + r, 62, r + 7 + Math.sin(time * 4) * 1.6, 0, 6.29); ctx.fill();
    }
    drawPortrait(ctx, u, x + r, 62, r, time);
    // mini hp bar under portrait
    ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.fillRect(x + 2, 62 + r + 4, r * 2 - 4, 5);
    ctx.fillStyle = u.hp / u.maxHp > 0.35 ? '#7ee787' : '#ff7a5c';
    ctx.fillRect(x + 2, 62 + r + 4, (r * 2 - 4) * (u.hp / u.maxHp), 5);
    ctx.restore();
    x += r * 2 + 10;
    if (x > 1180) break;
  }
  const foes = aliveSide(state, 'foe').length, heroes = aliveSide(state, 'hero').length;
  text(ctx, `⚔ ${heroes} heroes · ${foes} foes left`, 1254, 88, 15, DIM, 'right');
}

function drawBoard(ctx, state, ui, time) {
  // board frame
  ctx.fillStyle = '#0a1e26';
  rr(ctx, BX - 8, BY - 8, COLS * TILE + 16, ROWS * TILE + 16, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(94,234,212,.35)'; ctx.lineWidth = 2; ctx.stroke();

  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    drawTile(ctx, state.grid[y][x], x, y, time);
  }

  const active = activeUnit(state);
  const heroTurn = active && active.side === 'hero' && state.phase === 'play' && !ui.title;

  if (heroTurn && !ui.animating) {
    // attack range: red corner brackets (never a wash over the art)
    for (const [tx, ty] of attackTilesFrom(state, active)) {
      const px = BX + tx * TILE, py = BY + ty * TILE;
      ctx.strokeStyle = 'rgba(255,110,80,.75)'; ctx.lineWidth = 3; ctx.lineCap = 'round';
      const L = 15, m = 4;
      for (const [cx, cy, sx, sy] of [[px + m, py + m, 1, 1], [px + TILE - m, py + m, -1, 1], [px + m, py + TILE - m, 1, -1], [px + TILE - m, py + TILE - m, -1, -1]]) {
        ctx.beginPath();
        ctx.moveTo(cx + sx * L, cy); ctx.lineTo(cx, cy); ctx.lineTo(cx, cy + sy * L);
        ctx.stroke();
      }
    }
    // move reach: teal dots + rim on hover
    if (!ui.movedFrom) {
      for (const key of reachableTiles(state, active).keys()) {
        const [tx, ty] = key.split(',').map(Number);
        if (tx === active.x && ty === active.y) continue;
        const [cx, cy] = tileCenter(tx, ty);
        ctx.fillStyle = 'rgba(94,234,212,.85)';
        ctx.beginPath(); ctx.arc(cx, cy, 7, 0, 6.29); ctx.fill();
        ctx.strokeStyle = 'rgba(6,40,40,.8)'; ctx.lineWidth = 2; ctx.stroke();
      }
    }
    // mend targets glow green
    if (ui.mendMode) {
      for (const ally of aliveSide(state, 'hero')) {
        if (ally.id === active.id) continue;
        const [cx, cy] = tileCenter(ally.x, ally.y);
        ctx.strokeStyle = '#7ee787'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(cx, cy, TILE * 0.44 + Math.sin(time * 5) * 2, 0, 6.29); ctx.stroke();
      }
    }
  }

  // hover tile rim
  if (ui.hoverTile && !ui.title) {
    const px = BX + ui.hoverTile.x * TILE, py = BY + ui.hoverTile.y * TILE;
    ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 2.5;
    rr(ctx, px + 2, py + 2, TILE - 4, TILE - 4, 8); ctx.stroke();
  }

  // shove arrow preview: from hovered foe to where the push would put them
  if (heroTurn && ui.forecastTarget && !ui.animating) {
    const t = ui.forecastTarget;
    const f = forecast(state, active, t);
    const [tx, ty] = tileCenter(t.x, t.y);
    ctx.strokeStyle = GOLD; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(tx, ty, TILE * 0.46, 0, 6.29); ctx.stroke();
    if (f.shove.kind === 'push' || f.shove.kind === 'hazard') {
      const [dx, dy] = tileCenter(f.shove.x, f.shove.y);
      ctx.strokeStyle = f.shove.kind === 'hazard' ? '#ff5c5c' : GOLD;
      ctx.fillStyle = ctx.strokeStyle; ctx.lineWidth = 6; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(dx, dy); ctx.stroke();
      const ang = Math.atan2(dy - ty, dx - tx);
      ctx.beginPath();
      ctx.moveTo(dx + Math.cos(ang) * 6, dy + Math.sin(ang) * 6);
      ctx.lineTo(dx + Math.cos(ang + 2.6) * 20, dy + Math.sin(ang + 2.6) * 20);
      ctx.lineTo(dx + Math.cos(ang - 2.6) * 20, dy + Math.sin(ang - 2.6) * 20);
      ctx.closePath(); ctx.fill();
      if (f.shove.kind === 'hazard') {
        // drawn after the units so heads and swords never clip it
        ui.shoveLabel = {
          text: f.shove.terrain === 'water' ? '🌊 INTO THE DEEP!' : '🔥 INTO THE EMBERS!',
          x: dx, y: dy - TILE * 0.92,
        };
      }
    } else if (f.shove.kind === 'slam') {
      text(ctx, '💥 SLAM!', tx, ty - TILE * 0.72, 19, GOLD, 'center', 'bold');
    } else if (f.shove.kind === 'anchored') {
      text(ctx, '⚓ ANCHORED', tx, ty - TILE * 0.72, 18, '#ffb37a', 'center', 'bold');
    }
  }

  // units, back row first so fronts overlap correctly
  const sorted = [...state.units].filter((u) => u.alive).sort((a, b) => a.drawY - b.drawY);
  for (const u of sorted) {
    const [cx, cy] = tileCenter(u.drawX, u.drawY);
    if (u.id === state.activeId && state.phase === 'play') {
      ctx.fillStyle = 'rgba(255,217,122,.18)';
      ctx.beginPath(); ctx.ellipse(cx, cy + 30, 40, 15, 0, 0, 6.29); ctx.fill();
      text(ctx, '▼', cx, cy - TILE * 0.78 + Math.sin(time * 4) * 3, 20, GOLD, 'center', 'bold');
    }
    drawUnit(ctx, u, cx, cy - 4, TILE * 0.92, time);
    drawHpBar(ctx, u, cx, cy + TILE * 0.4);
    if (u.acted && u.id !== state.activeId) {
      ctx.fillStyle = 'rgba(6,22,28,.45)';
      ctx.beginPath(); ctx.arc(cx, cy, TILE * 0.42, 0, 6.29); ctx.fill();
    }
  }

  if (ui.shoveLabel) {
    const { text: label, x, y } = ui.shoveLabel;
    ctx.font = `bold 19px ${FONT}`;
    const lw = ctx.measureText(label).width + 24;
    ctx.fillStyle = 'rgba(6,22,28,.9)';
    rr(ctx, x - lw / 2, y - 16, lw, 32, 9); ctx.fill();
    ctx.strokeStyle = '#ff8a7a'; ctx.lineWidth = 1.8; ctx.stroke();
    text(ctx, label, x, y + 1, 19, '#ff9a8a', 'center', 'bold');
    ui.shoveLabel = null;
  }

  // particles (splashes, embers, heal sparkles)
  for (const p of state.fx) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.29); ctx.fill();
    ctx.restore();
  }

  text(ctx, 'Click a teal dot to move · hover a foe in red brackets to preview · click to strike & SHOVE',
    BX + COLS * TILE / 2, BY + ROWS * TILE + 34, 15.5, DIM, 'center', 'italic');
}

function drawHpBar(ctx, u, cx, cy) {
  const w = 52, h = 8;
  ctx.fillStyle = 'rgba(0,0,0,.65)';
  rr(ctx, cx - w / 2 - 1, cy - 1, w + 2, h + 2, 4); ctx.fill();
  const frac = u.hp / u.maxHp;
  ctx.fillStyle = frac > 0.5 ? '#7ee787' : frac > 0.28 ? '#ffd97a' : '#ff7a5c';
  if (frac > 0) { rr(ctx, cx - w / 2, cy, w * frac, h, 3); ctx.fill(); }
  text(ctx, `${u.hp}`, cx, cy + h / 2 + 0.5, 11, '#fff', 'center', 'bold');
}

function drawTile(ctx, t, x, y, time) {
  const px = BX + x * TILE, py = BY + y * TILE;
  const checker = (x + y) % 2 === 0;
  ctx.save();
  rr(ctx, px + 1.5, py + 1.5, TILE - 3, TILE - 3, 9);
  ctx.clip();
  if (t === 'water') {
    const g = ctx.createLinearGradient(px, py, px, py + TILE);
    g.addColorStop(0, '#14586e'); g.addColorStop(1, '#0a3448');
    ctx.fillStyle = g; ctx.fillRect(px, py, TILE, TILE);
    ctx.strokeStyle = 'rgba(150,225,255,.55)'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      const wy = py + 16 + i * 22 + Math.sin(time * 1.6 + x * 1.3 + i * 2) * 2.4;
      ctx.beginPath();
      for (let s = 0; s <= 4; s++) {
        const wx = px + 8 + s * 15;
        const yy = wy + Math.sin(time * 2 + s * 1.7 + x) * 2.6;
        s === 0 ? ctx.moveTo(wx, yy) : ctx.lineTo(wx, yy);
      }
      ctx.stroke();
    }
    text(ctx, '🌊', px + TILE / 2, py + TILE - 13, 15, 'rgba(255,255,255,.8)', 'center');
  } else if (t === 'ember') {
    const g = ctx.createRadialGradient(px + TILE / 2, py + TILE / 2, 6, px + TILE / 2, py + TILE / 2, TILE * 0.72);
    g.addColorStop(0, '#ff9a3c'); g.addColorStop(0.55, '#c94f1e'); g.addColorStop(1, '#571f10');
    ctx.fillStyle = g; ctx.fillRect(px, py, TILE, TILE);
    ctx.fillStyle = 'rgba(255,220,150,.9)';
    for (let i = 0; i < 5; i++) {
      const ex = px + 12 + ((x * 37 + y * 17 + i * 23) % 50);
      const ey = py + TILE - 8 - ((time * 26 + i * 19 + x * 11) % 56);
      ctx.beginPath(); ctx.arc(ex, ey, 2.2, 0, 6.29); ctx.fill();
    }
    text(ctx, '🔥', px + TILE / 2, py + TILE - 13, 15, 'rgba(255,255,255,.85)', 'center');
  } else if (t === 'wall') {
    ctx.fillStyle = '#4a4238'; ctx.fillRect(px, py, TILE, TILE);
    ctx.fillStyle = '#5d5346';
    ctx.fillRect(px + 4, py + 8, TILE - 8, 20);
    ctx.fillRect(px + 4, py + 34, TILE - 8, 20);
    ctx.strokeStyle = 'rgba(0,0,0,.5)'; ctx.lineWidth = 2;
    ctx.strokeRect(px + 4, py + 8, TILE - 8, 20);
    ctx.strokeRect(px + 4, py + 34, TILE - 8, 20);
    ctx.beginPath(); ctx.moveTo(px + TILE / 2, py + 8); ctx.lineTo(px + TILE / 2, py + 28); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(px + TILE * 0.3, py + 34); ctx.lineTo(px + TILE * 0.3, py + 54); ctx.stroke();
  } else if (t === 'hill') {
    ctx.fillStyle = checker ? '#8a7a4d' : '#7d6e45'; ctx.fillRect(px, py, TILE, TILE);
    ctx.fillStyle = 'rgba(255,240,190,.28)';
    ctx.beginPath();
    ctx.moveTo(px + 8, py + TILE - 12); ctx.lineTo(px + TILE / 2, py + 16); ctx.lineTo(px + TILE - 8, py + TILE - 12);
    ctx.closePath(); ctx.fill();
    text(ctx, '▲', px + TILE / 2, py + TILE - 14, 14, 'rgba(60,48,20,.75)', 'center', 'bold');
  } else if (t === 'forest') {
    ctx.fillStyle = checker ? '#2c5d43' : '#27543c'; ctx.fillRect(px, py, TILE, TILE);
    for (const [ox, oy, s] of [[20, 30, 17], [50, 22, 14], [36, 50, 19]]) {
      ctx.fillStyle = '#173d2a';
      ctx.beginPath();
      ctx.moveTo(px + ox, py + oy - s); ctx.lineTo(px + ox + s * 0.75, py + oy + s * 0.7); ctx.lineTo(px + ox - s * 0.75, py + oy + s * 0.7);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#2e7d54';
      ctx.beginPath();
      ctx.moveTo(px + ox, py + oy - s * 0.82); ctx.lineTo(px + ox + s * 0.55, py + oy + s * 0.45); ctx.lineTo(px + ox - s * 0.55, py + oy + s * 0.45);
      ctx.closePath(); ctx.fill();
    }
  } else {
    ctx.fillStyle = checker ? '#b8a888' : '#ab9c7c'; ctx.fillRect(px, py, TILE, TILE);
    ctx.strokeStyle = 'rgba(90,76,50,.35)'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(px + 6, py + TILE - 6); ctx.lineTo(px + TILE - 6, py + 6); ctx.stroke();
  }
  ctx.restore();
  ctx.strokeStyle = 'rgba(10,30,36,.55)'; ctx.lineWidth = 1.4;
  rr(ctx, px + 1.5, py + 1.5, TILE - 3, TILE - 3, 9); ctx.stroke();
}

function drawPanel(ctx, state, ui, time) {
  const x = PANEL_X, w = PANEL_W;
  ctx.fillStyle = 'rgba(10,32,40,.88)';
  rr(ctx, x, BY - 8, w, ROWS * TILE + 16, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(94,234,212,.3)'; ctx.lineWidth = 2; ctx.stroke();
  const ix = x + 20, iw = w - 40;
  let y = BY + 22;

  const active = activeUnit(state);
  if (active && state.phase === 'play') {
    const c = classOf(active);
    drawPortrait(ctx, active, ix + 30, y + 22, 30, time);
    const sideLabel = active.side === 'hero' ? 'YOUR TURN' : 'FOE TURN';
    text(ctx, sideLabel, ix + 74, y + 6, 14, active.side === 'hero' ? TEAL : EMBER, 'left', 'bold');
    text(ctx, c.name, ix + 74, y + 32, 28, INK, 'left', 'bold');
    const [lo, hi] = rangeOf(active, terrainAt(state));
    text(ctx, `HP ${active.hp}/${active.maxHp}   Move ${c.move}   DMG ${c.dmg}   Range ${lo === hi ? lo : lo + '–' + hi}`,
      ix + 74, y + 58, 16, GOLD, 'left', 'bold');
    y += 84;
    y = wrap(ctx, `✦ ${c.trait}`, ix, y, iw, 16, TEAL) + 2;
    y = wrap(ctx, c.blurb, ix, y, iw, 15, DIM) + 8;
    if (active.side === 'foe' && ui.foeIntent) {
      ctx.fillStyle = 'rgba(255,110,80,.14)';
      rr(ctx, ix - 6, y - 14, iw + 12, 40, 9); ctx.fill();
      text(ctx, `⚠ ${c.name} ${ui.foeIntent}`, ix, y + 6, 16.5, '#ffb59a', 'left', 'bold');
      y += 40;
    }
  } else {
    text(ctx, state.map.goal, ix, y + 10, 16, DIM);
    y += 40;
  }

  // forecast card — the numbers before you commit, and why
  if (ui.forecastTarget && active && active.side === 'hero' && !ui.animating) {
    const t = ui.forecastTarget, f = forecast(state, active, t), tc = classOf(t);
    ctx.fillStyle = 'rgba(255,217,122,.1)';
    rr(ctx, ix - 6, y - 12, iw + 12, 150, 10); ctx.fill();
    ctx.strokeStyle = 'rgba(255,217,122,.55)'; ctx.lineWidth = 1.8; ctx.stroke();
    drawPortrait(ctx, t, ix + 24, y + 22, 24, time);
    text(ctx, `STRIKE ${tc.name}?`, ix + 58, y + 10, 19, GOLD, 'left', 'bold');
    text(ctx, `HP ${t.hp}/${t.maxHp} · on ${TERRAIN[state.grid[t.y][t.x]].label}`, ix + 58, y + 36, 15, DIM);
    const shoveTxt = f.shove.kind === 'hazard'
      ? `+ SHOVE into ${f.shove.terrain === 'water' ? 'deep water' : 'ember pit'} (+${f.shove.bonus}${active.cls === 'blade' ? '+2' : ''})`
      : f.shove.kind === 'slam' ? `+ SLAM ${f.shove.why.replace('slammed ', '')} (+${f.shove.bonus})`
      : f.shove.kind === 'anchored' ? '⚓ Anchored — no shove' : '+ shove back 1 tile';
    text(ctx, `${f.dmg} damage · ${f.hit}% to hit`, ix, y + 72, 21, INK, 'left', 'bold');
    text(ctx, shoveTxt, ix, y + 98, 17, f.shove.kind === 'hazard' ? '#ff8a7a' : TEAL, 'left', 'bold');
    let ry = y + 122;
    const reasonLines = f.reasons.length ? f.reasons
      : ['Every hit shoves 1 tile — angle it into hazard'];
    for (const r of reasonLines) { text(ctx, `· ${r}`, ix, ry, 14.5, DIM); ry += 19; }
    y += 162;
  } else if (ui.hoverUnit && ui.hoverUnit.id !== (active && active.id)) {
    const u = ui.hoverUnit, c = classOf(u);
    text(ctx, `${c.name} — HP ${u.hp}/${u.maxHp} · DMG ${c.dmg} · Move ${c.move}`, ix, y + 4, 16.5, INK, 'left', 'bold');
    y = wrap(ctx, `✦ ${c.trait} · standing on ${TERRAIN[state.grid[u.y][u.x]].label}`, ix, y + 28, iw, 14.5, DIM) + 8;
  } else if (active && active.side === 'hero' && state.phase === 'play') {
    const hint = ui.mendMode ? '✚ Click a wounded ally to mend them (+7 HP).'
      : ui.movedFrom ? 'Now strike a foe in the red brackets — or WAIT.'
      : 'Move on the teal dots, then strike. Every hit SHOVES.';
    y = wrap(ctx, hint, ix, y + 4, iw, 16.5, INK) + 6;
    y = wrap(ctx, '🌊 Deep water & 🔥 ember pits: +6 when a shove lands there. 🌲 Forest: −25% to be hit. ▲ Hill: +range & accuracy.', ix, y, iw, 14.5, DIM) + 8;
  }

  // battle log
  const logTop = 452;
  ctx.strokeStyle = 'rgba(94,234,212,.25)'; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.moveTo(ix, logTop - 16); ctx.lineTo(ix + iw, logTop - 16); ctx.stroke();
  text(ctx, 'BATTLE LOG', ix, logTop, 13, DIM, 'left', 'bold');
  const lines = state.log.slice(-6);
  lines.forEach((line, i) => {
    const alpha = 0.45 + 0.55 * ((i + 1) / lines.length);
    ctx.save(); ctx.globalAlpha = alpha;
    wrap(ctx, line, ix, logTop + 24 + i * 21, iw, 14.5, i === lines.length - 1 ? INK : DIM);
    ctx.restore();
  });

  const s = state.stats;
  text(ctx, `Shoves ${s.shoves} · Drowns/burns ${s.drowns} · Slams ${s.slams} · Misses ${s.misses}`,
    ix, 726, 14.5, DIM);
}

function drawFloaters(ctx, state, time) {
  for (const f of state.floaters) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, f.life));
    ctx.font = `bold ${f.size}px ${FONT}`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(4,18,22,.85)';
    ctx.strokeText(f.text, f.x, f.y);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
    ctx.restore();
  }
}

function drawBanner(ctx, banner, time) {
  const a = Math.max(0, Math.min(1, banner.life));
  ctx.save(); ctx.globalAlpha = a;
  ctx.fillStyle = 'rgba(6,22,28,.85)';
  rr(ctx, 190, 124, 640, 88, 16); ctx.fill();
  ctx.strokeStyle = banner.color; ctx.lineWidth = 2.5; ctx.stroke();
  text(ctx, banner.text, 510, 158, 33, banner.color, 'center', 'bold');
  if (banner.sub) text(ctx, banner.sub, 510, 192, 17, INK, 'center', 'italic');
  ctx.restore();
}

function drawButton(ctx, b, ui) {
  const hover = ui.mouse && ui.mouse.x >= b.x && ui.mouse.x <= b.x + b.w && ui.mouse.y >= b.y && ui.mouse.y <= b.y + b.h;
  ctx.fillStyle = hover ? '#1d5c55' : '#123f3c';
  rr(ctx, b.x, b.y, b.w, b.h, 12); ctx.fill();
  ctx.strokeStyle = hover ? GOLD : TEAL; ctx.lineWidth = 2.2; ctx.stroke();
  text(ctx, b.label, b.x + b.w / 2, b.y + b.h / 2 + 1, b.h > 54 ? 22 : 17, INK, 'center', 'bold');
}

function drawTitle(ctx, state, time) {
  ctx.fillStyle = 'rgba(4,16,20,.55)'; ctx.fillRect(0, 0, 1280, 800);
  ctx.fillStyle = 'rgba(8,30,38,.94)';
  rr(ctx, 290, 96, 700, 440, 20); ctx.fill();
  ctx.strokeStyle = 'rgba(255,217,122,.6)'; ctx.lineWidth = 2.4; ctx.stroke();
  text(ctx, '🌊', 640, 150, 44, INK, 'center');
  text(ctx, 'SHOVEWARD', 640, 208, 64, GOLD, 'center', 'bold');
  text(ctx, 'push them into the deep', 640, 252, 22, TEAL, 'center', 'italic');
  const lines = [
    'A turn-based tactics duel on a drowned causeway.',
    'Every attack SHOVES its target one tile. Angle the push',
    'so foes land in deep water, ember pits — or slam into walls.',
    '',
    '⚔ 4 heroes · initiative turn order · damage forecasts',
    '🌲 forest cover · ▲ high steps · ⚓ one foe cannot be shoved',
  ];
  lines.forEach((l, i) => text(ctx, l, 640, 302 + i * 30, 18.5, i === 4 || i === 5 ? DIM : INK, 'center'));
}

function drawEndCard(ctx, state, time) {
  ctx.fillStyle = 'rgba(4,16,20,.55)'; ctx.fillRect(0, 0, 1280, 800);
  ctx.fillStyle = 'rgba(8,30,38,.95)';
  rr(ctx, 320, 170, 640, 330, 20); ctx.fill();
  ctx.strokeStyle = 'rgba(255,217,122,.6)'; ctx.lineWidth = 2.4; ctx.stroke();
  const s = state.stats;
  if (state.phase === 'stageclear') {
    text(ctx, '🏆 CAUSEWAY TAKEN!', 640, 240, 42, GOLD, 'center', 'bold');
    text(ctx, `Round ${state.round} · ${s.shoves} shoves · ${s.drowns} sent into the deep`, 640, 296, 19, INK, 'center');
    text(ctx, 'Above you, the Ember Steps — and a Bulwark that cannot be shoved.', 640, 336, 17.5, DIM, 'center', 'italic');
    text(ctx, 'Your heroes climb, fully mended.', 640, 368, 17.5, DIM, 'center', 'italic');
  } else if (state.phase === 'victory') {
    text(ctx, '👑 THE DEEP IS YOURS!', 640, 240, 44, GOLD, 'center', 'bold');
    text(ctx, `Both maps cleared · ${s.shoves} shoves · ${s.drowns} drowns/burns · ${s.slams} slams`, 640, 300, 19, INK, 'center');
    text(ctx, `${aliveSide(state, 'hero').length} heroes still standing. The causeway holds.`, 640, 340, 18, DIM, 'center', 'italic');
  } else {
    text(ctx, '🌑 THE DEEP TAKES YOU', 640, 240, 42, EMBER, 'center', 'bold');
    text(ctx, `Fell on ${state.map.name} in round ${state.round}.`, 640, 300, 19, INK, 'center');
    text(ctx, 'Mind your back: never stand in line with the water.', 640, 340, 18, DIM, 'center', 'italic');
  }
}
