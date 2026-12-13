// turn-engine.js — initiative queue, movement reach, damage forecast and
// the shove resolution. Pure rules: no drawing, no input. The renderer and
// the AI both ask this file what is legal and what an attack would do.

import { COLS, ROWS, MAPS, TERRAIN, terrainGrid, inBoard, isHazard, isBlocked, manhattan } from './board-terrain.js';
import { CLASSES, makeUnit, classOf, rangeOf } from './unit-classes.js';

export function newBattle(stageIndex, rng) {
  const map = MAPS[stageIndex];
  const grid = terrainGrid(map);
  const units = [
    ...map.heroes.map(([cls, x, y]) => makeUnit(cls, x, y)),
    ...map.foes.map(([cls, x, y]) => makeUnit(cls, x, y)),
  ];
  const state = {
    stageIndex, map, grid, units, rng,
    round: 1, queue: [], activeId: null,
    phase: 'play', // play | stageclear | victory | defeat
    log: [], stats: { shoves: 0, drowns: 0, slams: 0, misses: 0, heals: 0 },
    banner: null, fx: [], floaters: [],
  };
  startRound(state);
  return state;
}

export const terrainAt = (state) => (x, y) => state.grid[y][x];
export const unitAt = (state, x, y) => state.units.find((u) => u.alive && u.x === x && u.y === y) || null;
export const activeUnit = (state) => state.units.find((u) => u.id === state.activeId) || null;
export const aliveSide = (state, side) => state.units.filter((u) => u.alive && u.side === side);

export function startRound(state) {
  for (const u of state.units) u.acted = false;
  state.queue = state.units.filter((u) => u.alive)
    .sort((a, b) => classOf(b).speed - classOf(a).speed || a.id - b.id)
    .map((u) => u.id);
  advance(state);
}

// Move the initiative pointer to the next living unit that has not acted.
export function advance(state) {
  if (checkEnd(state)) return;
  let next = state.queue.find((id) => {
    const u = state.units.find((v) => v.id === id);
    return u && u.alive && !u.acted;
  });
  if (next === undefined) {
    state.round += 1;
    pushLog(state, `— Round ${state.round} —`);
    startRound(state);
    return;
  }
  state.activeId = next;
}

export function checkEnd(state) {
  if (state.phase !== 'play') return true;
  if (aliveSide(state, 'foe').length === 0) {
    state.phase = state.stageIndex + 1 < MAPS.length ? 'stageclear' : 'victory';
    state.activeId = null;
    return true;
  }
  if (aliveSide(state, 'hero').length === 0) {
    state.phase = 'defeat';
    state.activeId = null;
    return true;
  }
  return false;
}

export function pushLog(state, text) {
  state.log.push(text);
  if (state.log.length > 40) state.log.shift();
}

// Dijkstra reach: every tile the unit can end its move on, with path cost.
export function reachableTiles(state, unit) {
  const budget = classOf(unit).move;
  const cost = new Map([[unit.x + ',' + unit.y, 0]]);
  const frontier = [[unit.x, unit.y, 0]];
  while (frontier.length) {
    frontier.sort((a, b) => a[2] - b[2]);
    const [x, y, c] = frontier.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (!inBoard(nx, ny)) continue;
      const t = state.grid[ny][nx];
      if (isBlocked(t)) continue;
      const occupant = unitAt(state, nx, ny);
      if (occupant && occupant.side !== unit.side) continue; // cannot pass foes
      const nc = c + TERRAIN[t].moveCost;
      if (nc > budget) continue;
      const key = nx + ',' + ny;
      if (cost.has(key) && cost.get(key) <= nc) continue;
      cost.set(key, nc);
      frontier.push([nx, ny, nc]);
    }
  }
  const out = new Map();
  for (const [key, c] of cost) {
    const [x, y] = key.split(',').map(Number);
    if (!unitAt(state, x, y)) out.set(key, c); // may pass allies, not stop on them
  }
  out.set(unit.x + ',' + unit.y, 0);
  return out;
}

// Tiles this unit could attack from where it stands (for the red overlay).
export function attackTilesFrom(state, unit, x = unit.x, y = unit.y) {
  const [lo, hi] = rangeOf(unit, terrainAt(state));
  const tiles = [];
  for (let ty = 0; ty < ROWS; ty++) for (let tx = 0; tx < COLS; tx++) {
    const d = manhattan(x, y, tx, ty);
    if (d >= lo && d <= hi) tiles.push([tx, ty]);
  }
  return tiles;
}

export function canAttack(state, attacker, target) {
  if (!target || !target.alive || target.side === attacker.side) return false;
  const [lo, hi] = rangeOf(attacker, terrainAt(state));
  const d = manhattan(attacker.x, attacker.y, target.x, target.y);
  return d >= lo && d <= hi;
}

// Where the shove would put the target, and what it would cost them.
// Direction: directly away from the attacker (dominant axis for ranged shots).
export function shoveOutcome(state, attacker, target) {
  if (target.cls === 'bulwark') return { kind: 'anchored', x: target.x, y: target.y, bonus: 0 };
  let dx = Math.sign(target.x - attacker.x);
  let dy = Math.sign(target.y - attacker.y);
  if (dx !== 0 && dy !== 0) { // diagonal shot: push along the longer leg
    if (Math.abs(target.x - attacker.x) >= Math.abs(target.y - attacker.y)) dy = 0; else dx = 0;
  }
  if (dx === 0 && dy === 0) dx = 1;
  const nx = target.x + dx, ny = target.y + dy;
  if (!inBoard(nx, ny)) return { kind: 'slam', x: target.x, y: target.y, bonus: 3, why: 'slammed into the edge' };
  const t = state.grid[ny][nx];
  if (t === 'wall') return { kind: 'slam', x: target.x, y: target.y, bonus: 3, why: 'slammed into the ruin wall' };
  if (unitAt(state, nx, ny)) return { kind: 'slam', x: target.x, y: target.y, bonus: 2, why: 'slammed into the unit behind' };
  if (isHazard(t)) return { kind: 'hazard', x: nx, y: ny, bonus: TERRAIN[t].hazard, terrain: t };
  return { kind: 'push', x: nx, y: ny, bonus: 0 };
}

// The forecast panel's numbers: damage, hit chance and WHY, before you commit.
export function forecast(state, attacker, target) {
  const cover = TERRAIN[state.grid[target.y][target.x]].cover;
  const onHill = state.grid[attacker.y][attacker.x] === 'hill';
  const hit = Math.max(45, Math.min(100, 92 - cover + (onHill ? 8 : 0)));
  const shove = shoveOutcome(state, attacker, target);
  let dmg = classOf(attacker).dmg + (onHill && classOf(attacker).range[1] > 1 ? 1 : 0);
  const reasons = [];
  if (cover) reasons.push(`${TERRAIN[state.grid[target.y][target.x]].label} cover −${cover}% to hit`);
  if (onHill) reasons.push('High step: +8% to hit' + (classOf(attacker).range[1] > 1 ? ', +1 damage' : ''));
  if (attacker.cls === 'mage') reasons.push('Splash: neighbours take 3');
  return { dmg, hit, cover, shove, reasons };
}

// Resolve one attack. Returns an event list the renderer animates.
export function resolveAttack(state, attacker, target) {
  const f = forecast(state, attacker, target);
  const events = [];
  const roll = Math.floor(state.rng() * 100) + 1;
  if (roll > f.hit) {
    state.stats.misses += 1;
    const why = f.cover ? `the ${TERRAIN[state.grid[target.y][target.x]].label.toLowerCase()} hid them` : 'it went wide';
    events.push({ type: 'miss', target, why, roll, hit: f.hit });
    pushLog(state, `${classOf(attacker).name} misses ${classOf(target).name} — ${why} (${roll} > ${f.hit}).`);
    return events;
  }
  hurt(state, target, f.dmg, events, classOf(attacker).name);
  if (attacker.cls === 'mage') {
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const n = unitAt(state, target.x + dx, target.y + dy);
      if (n && n.side !== attacker.side) hurt(state, n, 3, events, 'splash');
    }
  }
  if (target.alive) {
    const s = f.shove;
    if (s.kind === 'anchored') {
      events.push({ type: 'anchored', target });
      pushLog(state, `${classOf(target).name} is ANCHORED — the shove does nothing.`);
    } else if (s.kind === 'slam') {
      state.stats.slams += 1;
      events.push({ type: 'slam', target, bonus: s.bonus, why: s.why });
      hurt(state, target, s.bonus, events, 'slam');
      pushLog(state, `${classOf(target).name} is ${s.why} (+${s.bonus}).`);
    } else {
      state.stats.shoves += 1;
      const from = { x: target.x, y: target.y };
      target.x = s.x; target.y = s.y;
      events.push({ type: 'shove', target, from, to: { x: s.x, y: s.y }, hazard: s.kind === 'hazard' });
      if (s.kind === 'hazard') {
        const bonus = s.bonus + (attacker.cls === 'blade' ? 2 : 0);
        state.stats.drowns += 1;
        events.push({ type: 'hazard', target, bonus, terrain: s.terrain });
        hurt(state, target, bonus, events, s.terrain === 'water' ? 'the deep' : 'the embers');
        pushLog(state, `${classOf(target).name} is SHOVED into ${s.terrain === 'water' ? 'the deep water' : 'the ember pit'} (+${bonus})!`);
      } else {
        pushLog(state, `${classOf(attacker).name} shoves ${classOf(target).name} back a tile.`);
      }
    }
  }
  return events;
}

function hurt(state, unit, amount, events, source) {
  unit.hp -= amount;
  unit.flash = 1;
  events.push({ type: 'damage', target: unit, amount, source });
  if (unit.hp <= 0 && unit.alive) {
    unit.hp = 0; unit.alive = false;
    events.push({ type: 'death', target: unit });
    pushLog(state, `${classOf(unit).name} falls.`);
  }
}

export function resolveMend(state, warden, ally) {
  const healed = Math.min(7, ally.maxHp - ally.hp);
  ally.hp += healed;
  state.stats.heals += 1;
  pushLog(state, `Warden mends ${classOf(ally).name} for ${healed}.`);
  return [{ type: 'heal', target: ally, amount: healed }];
}

export { CLASSES };
