// unit-classes.js — every class in SHOVEWARD, hero and foe, in one table.
// Silhouette, stats and the one trait that makes the class play differently.
// Every attack in the game SHOVES its target one tile away from the attacker;
// classes differ in how far they reach, how hard they hit, and what resists.

export const CLASSES = {
  // ---- heroes (teal / gold) ----
  blade: {
    name: 'Blade', side: 'hero', hp: 24, move: 4, dmg: 7, range: [1, 1], speed: 6,
    trait: 'Shove +2 when the push lands in hazard',
    blurb: 'Front line. Hits hard, shoves harder.',
    body: '#2e8f86', trim: '#ffd97a', skin: '#f2c79b',
  },
  archer: {
    name: 'Archer', side: 'hero', hp: 16, move: 3, dmg: 6, range: [2, 3], speed: 8,
    trait: '+1 range standing on a hill',
    blurb: 'Shoots over the front line — and still shoves.',
    body: '#3f7d4e', trim: '#ffe9a8', skin: '#e8b088',
  },
  mage: {
    name: 'Tidecaller', side: 'hero', hp: 15, move: 3, dmg: 5, range: [2, 2], speed: 5,
    trait: 'Splash: neighbours of the target take 3',
    blurb: 'A wave, not a bolt. The centre is shoved.',
    body: '#4a5fb5', trim: '#a8e6ff', skin: '#f2c79b',
  },
  warden: {
    name: 'Warden', side: 'hero', hp: 20, move: 3, dmg: 4, range: [1, 1], speed: 4,
    trait: 'Mend: heal an ally for 7 instead of attacking',
    blurb: 'Keeps the line standing. Shoves like a door.',
    body: '#8a6d3b', trim: '#fff3c4', skin: '#c98d5f',
  },
  // ---- foes (ember / rust) ----
  brute: {
    name: 'Brute', side: 'foe', hp: 22, move: 3, dmg: 7, range: [1, 1], speed: 4,
    trait: 'Heavy swing, slow feet',
    blurb: 'Do not stand with your back to the water.',
    body: '#a03d2d', trim: '#ffb37a', skin: '#d99a6c',
  },
  skirmisher: {
    name: 'Skirmisher', side: 'foe', hp: 14, move: 5, dmg: 5, range: [1, 1], speed: 9,
    trait: 'Acts first, runs far',
    blurb: 'Fast enough to choose your bad angle.',
    body: '#b55a30', trim: '#ffd97a', skin: '#e8b088',
  },
  hexer: {
    name: 'Hexer', side: 'foe', hp: 13, move: 3, dmg: 6, range: [2, 3], speed: 7,
    trait: 'Shoves from range, like your archer',
    blurb: 'The push you cannot walk away from.',
    body: '#6e3a7d', trim: '#e6a8ff', skin: '#d9b48f',
  },
  bulwark: {
    name: 'Bulwark', side: 'foe', hp: 24, move: 2, dmg: 6, range: [1, 1], speed: 3,
    trait: 'ANCHORED — cannot be shoved',
    blurb: 'A wall that walks. Burn it down, do not push it.',
    body: '#5d4a3a', trim: '#ff9a5c', skin: '#c98d5f',
  },
};

let nextId = 1;
export function makeUnit(cls, x, y) {
  const c = CLASSES[cls];
  return {
    id: nextId++, cls, side: c.side, x, y,
    hp: c.hp, maxHp: c.hp, alive: true,
    acted: false, flash: 0, bobSeed: Math.random() * 6.28,
    drawX: x, drawY: y, // animated position, in tile units
  };
}

export function classOf(unit) { return CLASSES[unit.cls]; }

// Effective attack range, including the archer-on-a-hill rule.
export function rangeOf(unit, terrainAt) {
  const [lo, hi] = classOf(unit).range;
  const bonus = (unit.cls === 'archer' || unit.cls === 'hexer')
    && terrainAt(unit.x, unit.y) === 'hill' ? 1 : 0;
  return [lo, hi + bonus];
}
