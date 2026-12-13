// shot-staging.js — ?shot= scenes for the entry screenshots. Each one puts
// the real battle into a real mid-game state (positions, damage, forecast,
// banner) and lets the normal renderer draw it. Nothing is composited.

import { newBattle, pushLog } from './turn-engine.js';
import { tileCenter } from './renderer.js';

function place(state, cls, nth, x, y, hp) {
  const u = state.units.filter((v) => v.cls === cls)[nth];
  u.x = x; u.y = y; u.drawX = x; u.drawY = y;
  if (hp !== undefined) u.hp = hp;
  return u;
}
function setActive(state, unit, actedCls = []) {
  for (const u of state.units) u.acted = actedCls.includes(u.cls);
  unit.acted = false;
  state.activeId = unit.id;
}
function splash(state, unit, colors, n = 42) {
  const [x, y] = tileCenter(unit.x, unit.y);
  for (let i = 0; i < n; i++) {
    const ang = Math.random() * 6.29, v = 30 + Math.random() * 130;
    state.fx.push({
      x: x + (Math.random() - 0.5) * 40, y: y + 16 - Math.random() * 30,
      vx: Math.cos(ang) * v * 0.5, vy: -Math.abs(Math.sin(ang) * v) - 40,
      r: 2.4 + Math.random() * 3.6, life: 3, color: colors[i % colors.length],
    });
  }
}
function floater(state, unit, text, color, size = 30) {
  const [x, y] = tileCenter(unit.x, unit.y);
  state.floaters.push({ x, y: y - 52, text, color, size, life: 5 });
}

export function stageShot(name, { state, ui, replace, mulberry, seed }) {
  if (name === 'cover') {
    // Mid-battle, round 3: the Blade is about to shove a Brute into the
    // channel. Move dots, attack brackets, forecast card, turn strip —
    // the whole game in one frame.
    state.round = 3;
    const blade = place(state, 'blade', 0, 2, 5, 19);
    place(state, 'archer', 0, 1, 6, 16);
    place(state, 'mage', 0, 0, 4, 12);
    place(state, 'warden', 0, 1, 1, 20);
    const brute = place(state, 'brute', 0, 3, 5, 15);
    place(state, 'skirmisher', 0, 6, 5, 9);
    place(state, 'hexer', 0, 7, 2, 13);
    place(state, 'brute', 1, 7, 6, 22);
    place(state, 'skirmisher', 1, 6, 1, 14);
    setActive(state, blade, ['skirmisher', 'archer', 'hexer']);
    ui.forecastTarget = brute;
    ui.hoverTile = { x: 3, y: 5 };
    ui.hoverUnit = brute;
    state.stats = { shoves: 4, drowns: 1, slams: 1, misses: 1, heals: 0 };
    pushLog(state, 'Archer shoves Skirmisher back a tile.');
    pushLog(state, 'Hexer misses Warden — the reed forest hid them (88 > 67).');
    pushLog(state, 'Tidecaller splashes Brute and Skirmisher.');
  } else if (name === 'shove') {
    // The payoff moment: a Brute lands in the deep, banner up, spray flying.
    state.round = 3;
    const blade = place(state, 'blade', 0, 3, 5, 19);
    place(state, 'archer', 0, 1, 6, 16);
    place(state, 'mage', 0, 0, 4, 12);
    place(state, 'warden', 0, 1, 3, 17);
    const brute = place(state, 'brute', 0, 4, 5, 2);
    place(state, 'skirmisher', 0, 6, 5, 9);
    place(state, 'hexer', 0, 7, 2, 13);
    place(state, 'brute', 1, 7, 6, 22);
    place(state, 'skirmisher', 1, 6, 1, 14);
    setActive(state, blade, ['skirmisher', 'archer', 'hexer']);
    brute.flash = 1;
    splash(state, brute, ['#a8e6ff', '#5ec8e6', '#ffffff']);
    floater(state, brute, '-13', '#ffd97a', 34);
    state.banner = { text: '🌊 SHOVED INTO THE DEEP!', sub: 'Brute takes +8 — positioning is damage.', color: '#7ad7ff', life: 5 };
    state.stats = { shoves: 5, drowns: 2, slams: 1, misses: 1, heals: 0 };
    pushLog(state, 'Blade hits Brute for 7.');
    pushLog(state, 'Brute is SHOVED into the deep water (+8)!');
  } else if (name === 'stage2') {
    // The Ember Steps: foe turn, the anchored Bulwark, intent warning up.
    const s2 = newBattle(1, mulberry(seed + 100));
    replace(s2);
    s2.round = 2;
    place(s2, 'blade', 0, 3, 4, 17);
    place(s2, 'archer', 0, 2, 6, 11);
    place(s2, 'mage', 0, 1, 5, 15);
    place(s2, 'warden', 0, 2, 3, 20);
    place(s2, 'bulwark', 0, 6, 3, 24);
    const hexer = place(s2, 'hexer', 0, 7, 1, 13);
    place(s2, 'skirmisher', 0, 7, 5, 14);
    place(s2, 'brute', 0, 6, 6, 15);
    place(s2, 'skirmisher', 1, 8, 4, 8);
    setActive(s2, hexer, ['skirmisher', 'archer']);
    ui.foeIntent = 'will SHOVE Blade into the embers!';
    s2.stats = { shoves: 7, drowns: 3, slams: 2, misses: 2, heals: 1 };
    pushLog(s2, 'Warden mends Archer for 7.');
    pushLog(s2, 'Brute is slammed into the ruin wall (+3).');
    pushLog(s2, 'Bulwark is ANCHORED — the shove does nothing.');
  } else if (name === 'win') {
    const s2 = newBattle(1, mulberry(seed + 100));
    replace(s2);
    s2.round = 6;
    place(s2, 'blade', 0, 5, 3, 9);
    place(s2, 'archer', 0, 3, 5, 11);
    place(s2, 'mage', 0, 4, 6, 15);
    place(s2, 'warden', 0, 4, 2, 14);
    for (const u of s2.units) if (u.side === 'foe') { u.alive = false; u.hp = 0; }
    s2.phase = 'victory';
    s2.activeId = null;
    s2.stats = { shoves: 11, drowns: 5, slams: 3, misses: 2, heals: 2 };
    pushLog(s2, 'Bulwark falls.');
    pushLog(s2, 'The Ember Steps are quiet.');
  }
}
