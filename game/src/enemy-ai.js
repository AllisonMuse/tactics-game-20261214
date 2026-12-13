// enemy-ai.js — foes play the same shove game you do. Each foe scores every
// (move, target) pair by expected damage plus what the shove would do to
// the hero, so a brute near the channel WILL angle to push you in.

import { reachableTiles, attackTilesFrom, forecast, unitAt, aliveSide } from './turn-engine.js';
import { classOf, rangeOf } from './unit-classes.js';
import { terrainAt } from './turn-engine.js';
import { manhattan } from './board-terrain.js';

// Returns { moveTo: [x,y], target: unit|null } for the acting foe.
export function planFoeTurn(state, foe) {
  const reach = reachableTiles(state, foe);
  const heroes = aliveSide(state, 'hero');
  let best = null;

  for (const key of reach.keys()) {
    const [x, y] = key.split(',').map(Number);
    const ghost = { ...foe, x, y };
    for (const hero of heroes) {
      const [lo, hi] = rangeOf(ghost, terrainAt(state));
      const d = manhattan(x, y, hero.x, hero.y);
      if (d < lo || d > hi) continue;
      const f = forecast(state, ghost, hero);
      let score = (f.dmg + f.shove.bonus) * (f.hit / 100);
      if (f.shove.kind === 'hazard') score += 6;          // the drowning push
      if (f.shove.kind === 'slam') score += 2.5;
      if (f.dmg + f.shove.bonus >= hero.hp) score += 8;   // finish them
      if (foe.cls === 'mage') score += 1;
      score -= reach.get(key) * 0.05;                     // prefer not to wander
      if (!best || score > best.score) best = { score, moveTo: [x, y], target: hero };
    }
  }
  if (best) return best;

  // No shot this turn: close the distance to the nearest hero, preferring
  // ground that does not leave our back to a hazard.
  let fallback = null;
  for (const key of reach.keys()) {
    const [x, y] = key.split(',').map(Number);
    const nearest = Math.min(...heroes.map((h) => manhattan(x, y, h.x, h.y)));
    const t = state.grid[y][x];
    const coverBonus = t === 'forest' ? 0.6 : t === 'hill' ? 0.3 : 0;
    const score = -nearest + coverBonus - reach.get(key) * 0.02;
    if (!fallback || score > fallback.score) fallback = { score, moveTo: [x, y], target: null };
  }
  return fallback || { moveTo: [foe.x, foe.y], target: null };
}

export function foeIntentLabel(state, foe) {
  const plan = planFoeTurn(state, foe);
  if (!plan.target) return 'advancing';
  const ghost = { ...foe, x: plan.moveTo[0], y: plan.moveTo[1] };
  const f = forecast(state, ghost, plan.target);
  if (f.shove.kind === 'hazard') return `will SHOVE ${classOf(plan.target).name} into the ${f.shove.terrain === 'water' ? 'deep' : 'embers'}!`;
  return `will strike ${classOf(plan.target).name} for ${f.dmg}`;
}

export { unitAt };
