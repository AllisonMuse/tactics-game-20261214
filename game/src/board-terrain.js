// board-terrain.js — the two maps and what each tile does to a plan.
// Terrain is the tactics: forest hides you, hills extend range, and the
// deep water / ember pits are where a shove turns into a kill.

export const COLS = 10;
export const ROWS = 8;

// Legend: . plain  f forest  h hill  ~ deep water  e ember pit  # ruin wall
export const MAPS = [
  {
    name: 'I · The Drowned Causeway',
    goal: 'Defeat the ember warband. The channel is your best weapon.',
    rows: [
      '....~~....',
      '.ff.~~.hh.',
      '.f..~~.h#.',
      '..........', // north bridge — the crossing both sides fight over
      '..#~~~..f.',
      '....~~.ff.',
      '.hh......#', // south bridge
      '....~~..#.',
    ],
    heroes: [['blade', 1, 3], ['archer', 0, 5], ['mage', 1, 6], ['warden', 0, 2]],
    foes: [['brute', 7, 3], ['skirmisher', 8, 5], ['hexer', 9, 2], ['brute', 8, 1], ['skirmisher', 7, 6]],
  },
  {
    name: 'II · The Ember Steps',
    goal: 'The Bulwark cannot be shoved. Everything else can — into the pits.',
    rows: [
      '..hh..ee..',
      '.h....e.f.',
      '....##....',
      '.ff....ff.',
      '....ee....',
      '.#..ee..#.',
      '..h....h..',
      '....ff....',
    ],
    heroes: [['blade', 1, 4], ['archer', 0, 6], ['mage', 1, 7], ['warden', 0, 3]],
    foes: [['bulwark', 7, 3], ['hexer', 9, 1], ['skirmisher', 8, 5], ['brute', 6, 6], ['skirmisher', 9, 6]],
  },
];

const LEGEND = { '.': 'plain', f: 'forest', h: 'hill', '~': 'water', e: 'ember', '#': 'wall' };

export function terrainGrid(map) {
  return map.rows.map((row) => [...row].map((ch) => LEGEND[ch] || 'plain'));
}

export const TERRAIN = {
  plain:  { label: 'Causeway stone', moveCost: 1, cover: 0,  hazard: 0 },
  forest: { label: 'Reed forest',    moveCost: 2, cover: 25, hazard: 0 },
  hill:   { label: 'High step',      moveCost: 2, cover: 10, hazard: 0 },
  water:  { label: 'Deep water',     moveCost: 99, cover: 0, hazard: 6 },
  ember:  { label: 'Ember pit',      moveCost: 99, cover: 0, hazard: 6 },
  wall:   { label: 'Ruin wall',      moveCost: 99, cover: 0, hazard: 0 },
};

export const inBoard = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS;
export const isHazard = (t) => t === 'water' || t === 'ember';
export const isBlocked = (t) => TERRAIN[t].moveCost >= 99;
export const manhattan = (ax, ay, bx, by) => Math.abs(ax - bx) + Math.abs(ay - by);
