// main.js — SHOVEWARD entry point: input, animation sequencing and the
// foe-turn driver. Rules live in turn-engine.js, drawing in renderer.js;
// this file only connects a click to a legal action and plays it back.

import { newBattle, activeUnit, advance, reachableTiles, canAttack, resolveAttack, resolveMend, unitAt, pushLog } from './turn-engine.js';
import { planFoeTurn, foeIntentLabel } from './enemy-ai.js';
import { classOf } from './unit-classes.js';
import { render, tileAtPixel, tileCenter, buttonRects } from './renderer.js';
import { sfx, setMuted, isMuted } from './sound.js';
import { stageShot } from './shot-staging.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);

// Small seeded RNG so a battle can be replayed exactly (?seed=7).
function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const seed = parseInt(params.get('seed') || '7', 10);

let state = newBattle(0, mulberry(seed));
const ui = {
  title: true, hoverTile: null, hoverUnit: null, forecastTarget: null,
  movedFrom: null, mendMode: false, animating: false, mouse: null,
  foeIntent: null, muted: false, staged: false,
};
pushLog(state, state.map.goal);
pushLog(state, 'Every hit SHOVES. Mind the water — both ways.');

const shot = params.get('shot');
if (shot) { stageShot(shot, { state, ui, replace: (s) => { state = s; }, mulberry, seed }); ui.title = false; ui.staged = true; }

// ---------- animation helpers ----------
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function tweenUnit(unit, tx, ty, ms = 320) {
  const sx = unit.drawX, sy = unit.drawY, t0 = performance.now();
  while (performance.now() - t0 < ms) {
    const k = (performance.now() - t0) / ms;
    const e = 1 - Math.pow(1 - k, 2);
    unit.drawX = sx + (tx - sx) * e;
    unit.drawY = sy + (ty - sy) * e;
    await wait(16);
  }
  unit.drawX = tx; unit.drawY = ty;
}
function floater(unit, textStr, color, size = 26) {
  const [x, y] = tileCenter(unit.drawX, unit.drawY);
  state.floaters.push({ x, y: y - 46, text: textStr, color, size, life: 1.6 });
}
function burst(unit, colors, n = 26, spread = 130) {
  const [x, y] = tileCenter(unit.drawX, unit.drawY);
  for (let i = 0; i < n; i++) {
    const ang = Math.random() * 6.29, v = 40 + Math.random() * spread;
    state.fx.push({
      x, y: y + 18, vx: Math.cos(ang) * v, vy: -Math.abs(Math.sin(ang) * v) - 60,
      r: 2.4 + Math.random() * 3.4, life: 0.9 + Math.random() * 0.5,
      color: colors[i % colors.length],
    });
  }
}
function banner(textStr, sub, color = '#ffd97a') {
  state.banner = { text: textStr, sub, color, life: 2.0 };
}

// Play back the events resolveAttack produced, one readable beat at a time.
async function playEvents(attacker, events) {
  for (const ev of events) {
    const t = ev.target;
    if (ev.type === 'miss') {
      sfx.miss();
      floater(t, 'MISS', '#cfe8e2', 28);
      floater(t, ev.why, '#9fc4ba', 16);
      await wait(620);
    } else if (ev.type === 'damage') {
      sfx.hit();
      floater(t, `-${ev.amount}`, ev.source === 'splash' ? '#a8e6ff' : '#ffd97a', 30);
      burst(t, ['#ffd97a', '#ff8a5c', '#ffffff'], 14, 90);
      await wait(380);
    } else if (ev.type === 'shove') {
      sfx.shove();
      t.drawX = ev.from.x; t.drawY = ev.from.y;
      await tweenUnit(t, ev.to.x, ev.to.y, 300);
      if (!ev.hazard) floater(t, 'SHOVED!', '#5eead4', 22);
    } else if (ev.type === 'hazard') {
      if (ev.terrain === 'water') { sfx.splash(); burst(t, ['#a8e6ff', '#5ec8e6', '#ffffff'], 40, 170); }
      else { sfx.ember(); burst(t, ['#ffb37a', '#ff7a3c', '#ffd97a'], 40, 170); }
      banner(ev.terrain === 'water' ? '🌊 SHOVED INTO THE DEEP!' : '🔥 SHOVED INTO THE EMBERS!',
        `${classOf(t).name} takes +${ev.bonus} — positioning is damage.`,
        ev.terrain === 'water' ? '#7ad7ff' : '#ffb37a');
      await wait(780);
    } else if (ev.type === 'slam') {
      sfx.shove();
      floater(t, `💥 SLAM +${ev.bonus}`, '#ffd97a', 24);
      burst(t, ['#ffd97a', '#c9b896'], 18, 100);
      await wait(520);
    } else if (ev.type === 'anchored') {
      floater(t, '⚓ ANCHORED', '#ffb37a', 22);
      await wait(520);
    } else if (ev.type === 'heal') {
      sfx.heal();
      floater(t, `+${ev.amount} HP`, '#7ee787', 28);
      burst(t, ['#7ee787', '#d8ffd8'], 20, 70);
      await wait(560);
    } else if (ev.type === 'death') {
      sfx.death();
      floater(t, '☠ FALLEN', '#ff8a7a', 26);
      burst(t, ['#ff8a5c', '#8a8a8a'], 30, 120);
      await wait(620);
    }
  }
}

async function doAttack(attacker, target) {
  ui.animating = true;
  ui.forecastTarget = null;
  if (classOf(attacker).range[1] > 1) sfx.bow(); else sfx.swing();
  // lunge toward the target and back
  const dx = Math.sign(target.x - attacker.x) * 0.22;
  const dy = Math.sign(target.y - attacker.y) * 0.22;
  await tweenUnit(attacker, attacker.x + dx, attacker.y + dy, 150);
  const events = resolveAttack(state, attacker, target);
  await playEvents(attacker, events);
  await tweenUnit(attacker, attacker.x, attacker.y, 150);
  endTurn(attacker);
  ui.animating = false;
  maybeFoeTurn();
}

function endTurn(unit) {
  unit.acted = true;
  ui.movedFrom = null;
  ui.mendMode = false;
  ui.forecastTarget = null;
  advance(state);
  if (state.phase === 'stageclear') { sfx.win(); banner('🏆 CAUSEWAY TAKEN!', 'The Ember Steps await.', '#ffd97a'); }
  if (state.phase === 'victory') sfx.win();
  if (state.phase === 'defeat') sfx.lose();
  refreshFoeIntent();
}

function refreshFoeIntent() {
  const active = activeUnit(state);
  ui.foeIntent = active && active.side === 'foe' && state.phase === 'play'
    ? foeIntentLabel(state, active) : null;
}

async function maybeFoeTurn() {
  if (ui.staged || ui.title || ui.animating || state.phase !== 'play') return;
  const foe = activeUnit(state);
  if (!foe || foe.side !== 'foe') return;
  ui.animating = true;
  refreshFoeIntent();
  sfx.turn();
  await wait(780); // let the player read the intent warning
  const plan = planFoeTurn(state, foe);
  if (plan.moveTo[0] !== foe.x || plan.moveTo[1] !== foe.y) {
    foe.x = plan.moveTo[0]; foe.y = plan.moveTo[1];
    sfx.move();
    await tweenUnit(foe, foe.x, foe.y, 380);
  }
  ui.animating = false;
  if (plan.target && plan.target.alive && canAttack(state, foe, plan.target)) {
    await doAttack(foe, plan.target);
  } else {
    if (!plan.target) pushLog(state, `${classOf(foe).name} advances.`);
    endTurn(foe);
    maybeFoeTurn();
  }
}

// ---------- input ----------
function canvasPos(ev) {
  const r = canvas.getBoundingClientRect();
  return {
    x: (ev.clientX - r.left) * (1280 / r.width),
    y: (ev.clientY - r.top) * (800 / r.height),
  };
}

canvas.addEventListener('mousemove', (ev) => {
  const p = canvasPos(ev);
  ui.mouse = p;
  ui.hoverTile = tileAtPixel(p.x, p.y);
  ui.hoverUnit = ui.hoverTile ? unitAt(state, ui.hoverTile.x, ui.hoverTile.y) : null;
  const active = activeUnit(state);
  ui.forecastTarget = null;
  if (active && active.side === 'hero' && !ui.animating && !ui.mendMode
      && ui.hoverUnit && canAttack(state, active, ui.hoverUnit)) {
    ui.forecastTarget = ui.hoverUnit;
  }
});

canvas.addEventListener('click', async (ev) => {
  const p = canvasPos(ev);
  for (const b of buttonRects(state, ui)) {
    if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) {
      handleButton(b.id);
      return;
    }
  }
  if (ui.title || ui.animating || state.phase !== 'play') return;
  const tile = tileAtPixel(p.x, p.y);
  if (!tile) return;
  const active = activeUnit(state);
  if (!active || active.side !== 'hero') return;
  const clicked = unitAt(state, tile.x, tile.y);

  if (ui.mendMode) {
    if (clicked && clicked.side === 'hero' && clicked.id !== active.id) {
      ui.animating = true;
      const events = resolveMend(state, active, clicked);
      await playEvents(active, events);
      ui.animating = false;
      endTurn(active);
      maybeFoeTurn();
    }
    return;
  }
  if (clicked && canAttack(state, active, clicked)) {
    await doAttack(active, clicked);
    return;
  }
  if (!ui.movedFrom && !clicked) {
    const reach = reachableTiles(state, active);
    if (reach.has(tile.x + ',' + tile.y) && (tile.x !== active.x || tile.y !== active.y)) {
      ui.movedFrom = { x: active.x, y: active.y };
      active.x = tile.x; active.y = tile.y;
      sfx.move();
      ui.animating = true;
      await tweenUnit(active, tile.x, tile.y, 340);
      ui.animating = false;
      // refresh forecast if the mouse already rests on a foe
      if (ui.hoverUnit && canAttack(state, active, ui.hoverUnit)) ui.forecastTarget = ui.hoverUnit;
    }
  }
});

function handleButton(id) {
  if (id === 'mute') {
    ui.muted = !ui.muted;
    setMuted(ui.muted);
    return;
  }
  if (id === 'start') {
    ui.title = false;
    sfx.turn();
    refreshFoeIntent();
    maybeFoeTurn();
  } else if (id === 'next') {
    const stats = state.stats;
    state = newBattle(1, mulberry(seed + 100));
    state.stats = stats;
    pushLog(state, state.map.goal);
    banner('🔥 THE EMBER STEPS', 'The Bulwark cannot be shoved. Everything else can.', '#ffb37a');
    refreshFoeIntent();
    maybeFoeTurn();
  } else if (id === 'again') {
    state = newBattle(0, mulberry(seed));
    pushLog(state, state.map.goal);
    refreshFoeIntent();
    maybeFoeTurn();
  } else if (id === 'wait') {
    const active = activeUnit(state);
    if (active && active.side === 'hero') {
      pushLog(state, `${classOf(active).name} waits.`);
      endTurn(active);
      maybeFoeTurn();
    }
  } else if (id === 'undo') {
    const active = activeUnit(state);
    if (active && ui.movedFrom) {
      active.x = ui.movedFrom.x; active.y = ui.movedFrom.y;
      active.drawX = active.x; active.drawY = active.y;
      ui.movedFrom = null;
      sfx.select();
    }
  } else if (id === 'mend') {
    ui.mendMode = !ui.mendMode;
    sfx.select();
  }
}

window.addEventListener('keydown', (ev) => {
  if (ev.code === 'Space') { ev.preventDefault(); if (!ui.title) handleButton('wait'); else handleButton('start'); }
  if (ev.key === 'm' || ev.key === 'M') handleButton('mute');
  if (ev.key === 'Escape') { ui.mendMode = false; }
});

// ---------- frame loop ----------
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  for (const u of state.units) if (u.flash > 0) u.flash = Math.max(0, u.flash - dt * 3);
  for (const p of state.fx) {
    p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 340 * dt; p.life -= dt;
  }
  state.fx = state.fx.filter((p) => p.life > 0);
  for (const f of state.floaters) { f.y -= 34 * dt; f.life -= dt; }
  state.floaters = state.floaters.filter((f) => f.life > 0);
  if (state.banner) {
    state.banner.life -= dt;
    if (state.banner.life <= 0) state.banner = null;
  }
  render(ctx, state, ui, now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Test hook: lets the screenshot/play-test script read the battle state.
window.__shoveward = { get state() { return state; }, ui };
