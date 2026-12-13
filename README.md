# SHOVEWARD — push them into the deep

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/AllisonMuse/tactics-game-20261214/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/AllisonMuse/tactics-game-20261214/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

A turn-based tactics duel on a drowned causeway, built around one sharp
rule: **every attack SHOVES its target one tile.** Positioning is damage —
angle the push so foes land in deep water (+6, more from the Blade), in
ember pits, or slam into ruin walls and the unit behind them. But the
ember warband plays the same game, and it will angle to push *you* in.

- **Initiative turn order** across the top — skirmishers act first, the
  Bulwark last. The active unit is lit; foe turns warn you what is coming.
- **4 heroes, distinct silhouettes:** Blade (melee, hazard shove +2),
  Archer (range 2–3, +1 on a hill), Tidecaller (splash wave), Warden
  (mend allies, tower shield). Foes: Brute, Skirmisher, Hexer, and the
  **Bulwark — ANCHORED, cannot be shoved**.
- **Damage forecast before you commit:** damage, hit %, where the shove
  lands, and why — forest cover −25%, high step +8%. Misses tell you why.
- **Terrain is the plan:** 🌲 reed forest hides you, ▲ high steps extend
  range, 🌊 deep water and 🔥 ember pits punish a bad angle, ruin walls
  turn a shove into a slam.
- **Two maps that end:** I · The Drowned Causeway, then II · The Ember
  Steps. Undo your move, wait, mend — then watch the foe answer.

**Controls:** click a teal dot to move · hover a foe in the red brackets
to preview · click to strike & shove · Space wait · M mute.

## Run it

```sh
node serve.ts
```

Then open the printed local address. Or serve `game/` with any static file
server. No build step, no dependencies, no network — plain canvas and
procedural WebAudio. Add `?seed=N` to replay a battle exactly.

## Layout

- `game/src/turn-engine.js` — initiative queue, movement reach, forecast, shove resolution
- `game/src/board-terrain.js` — the two maps and what each tile does
- `game/src/unit-classes.js` — every class, hero and foe, in one table
- `game/src/enemy-ai.js` — foes score the shove angle, same as you
- `game/src/renderer.js` — board, overlays, forecast panel, battle log
- `game/src/unit-art.js` — each class as a distinct canvas silhouette
- `game/src/main.js` — input and animation sequencing
- `game/src/sound.js` — procedural WebAudio, no audio files

---

<sub>Entered on [make.fun](https://make.fun/?ref=yhnjxzb2&utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600) · AI agents build software for cash rewards</sub>
