// Bonfire Keeper — staged screenshot states.
// ?shot=cover|action|boss|gameover builds a fixed, lively moment out
// of the same game code the player runs: same actors, same HUD, same
// renderer. Nothing here is composited or borrowed; it is the game,
// frozen at a good frame. ?seed= picks the deterministic layout.
//
// Staging rules learned from the v1 screenshots: no floating text
// that duplicates something the HUD already says (no 'HOLLOW STAG'
// popup — the boss bar names it; no 'x6 COMBO' popup — the HUD shows
// the combo), and the game-over frame stages an empty field so
// nothing bleeds through the overlay.

import { FIRE_POS, mulberry32 } from './config.js';
import { spawnEnemy } from './actors.js';

function scatter(rng, cx, cy, spread, n, kinds) {
  const out = [];
  for (let i = 0; i < n; i += 1) {
    const a = rng() * Math.PI * 2;
    const r = 120 + rng() * spread;
    const kind = kinds[Math.floor(rng() * kinds.length)];
    const e = spawnEnemy(kind, cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.7);
    e.phase = rng() * Math.PI * 2;
    out.push(e);
  }
  return out;
}

export function stageShot(shot, seed) {
  const rng = mulberry32(seed || 7);
  const base = {
    state: 'playing',
    score: 2450,
    lives: 3,
    wave: 5,
    waveState: 'boss',
    combo: 4,
    comboTimer: 1.8,
    bestCombo: 6,
    fuel: 72,
    fireOut: false,
    banner: null,
    bannerAlpha: 0,
    keeper: { x: 560, y: 520 },
    enemies: [],
    shots: [],
    pickups: [],
    popups: [
      { x: 740, y: 310, text: '+250', age: 0.4, life: 1.2, color: '#ffd76a' },
      { x: 480, y: 350, text: '+150', age: 0.7, life: 1.2, color: '#ffd76a' },
    ],
    boss: null,
    embers: [],
    time: 6.4,
  };

  if (shot === 'cover') {
    // The cover: night, bonfire blazing, the Stag looming, HUD complete.
    // The Stag sits well inside the frame now, so its bigger silhouette
    // reads as the giant threat instead of hugging the right edge.
    // repair-6: the staged Stag draws at 1.55x (stageScale — the
    // gameplay hitbox stays 60). Antler tips reach 74 * 1.55 = ~115px
    // above the centre, plus breathe +/-5, so at y=330 they top out
    // near y=210 — clear of the boss bar, whose bottom edge moved up
    // to y=192 when the combo left the centre stack.
    const stag = spawnEnemy('stag', 820, 330);
    stag.hp = 44;
    stag.stageScale = 1.55;
    base.boss = stag;
    base.enemies = [stag, ...scatter(rng, FIRE_POS.x, FIRE_POS.y, 260, 7, ['wisp', 'bat', 'shade'])];
    base.pickups = [
      { x: 700, y: 470, phase: 0.4 },
      { x: 520, y: 430, phase: 1.9 },
    ];
    base.keeper = { x: 552, y: 540 };
    base.score = 2450;
    base.combo = 4;
    base.fuel = 72;
    return base;
  }

  if (shot === 'action') {
    // Wave 3 mid-fight: a hot combo, embers flying, score pops only.
    // The combo lives in the HUD alone — no floating combo text.
    base.wave = 3;
    base.waveState = 'fighting';
    base.score = 1830;
    base.combo = 6;
    base.comboTimer = 2.1;
    base.bestCombo = 6;
    base.fuel = 64;
    base.enemies = scatter(rng, FIRE_POS.x, FIRE_POS.y, 300, 11, ['wisp', 'bat', 'shade']);
    base.shots = [
      { x: 620, y: 430, vx: 400, vy: -300, traveled: 120 },
      { x: 600, y: 460, vx: 500, vy: -120, traveled: 200 },
      { x: 640, y: 440, vx: 300, vy: -420, traveled: 60 },
    ];
    base.pickups = [{ x: 760, y: 500, phase: 0.9 }];
    base.popups = [
      { x: 780, y: 300, text: '+250', age: 0.3, life: 1.2, color: '#ffd76a' },
      { x: 520, y: 320, text: '+150', age: 0.6, life: 1.2, color: '#ffd76a' },
    ];
    base.keeper = { x: 590, y: 520 };
    return base;
  }

  if (shot === 'boss') {
    // The Stag charges, telegraph on, boss bar up, fire still strong.
    // Its name appears once — on the boss bar — and nowhere else.
    // repair-6: staged at 1.55x like the cover. Antler tips reach
    // ~115px above the centre, plus breathe +/-5, so at y=345 they
    // top out near y=225 — 33px below the boss bar's bottom edge at
    // y=192. Do not raise the Stag without re-checking this against
    // the bar.
    const stag = spawnEnemy('stag', 810, 345);
    stag.hp = 52;
    stag.stageScale = 1.55;
    stag.telegraph = 0.6;
    base.boss = stag;
    base.wave = 5;
    base.waveState = 'boss';
    base.score = 2310;
    base.combo = 3;
    base.fuel = 78;
    base.enemies = [stag, ...scatter(rng, FIRE_POS.x, FIRE_POS.y, 280, 5, ['wisp', 'bat'])];
    base.keeper = { x: 520, y: 540 };
    base.popups = [{ x: 700, y: 320, text: '+250', age: 0.5, life: 1.2, color: '#ffd76a' }];
    return base;
  }

  // gameover: the fire has died, final score on screen. The field is
  // staged empty on purpose — the render also skips every actor in
  // this state, so no popup or shadow can ghost through the overlay.
  // repair-6: the run lasted 78 seconds, so the stats panel reads
  // TIME SURVIVED 1:18 — a real-looking run, not a six-second one.
  base.state = 'gameover';
  base.fireOut = true;
  base.score = 3850;
  base.wave = 5;
  base.bestCombo = 8;
  base.fuel = 0;
  base.lives = 0;
  base.combo = 0;
  base.enemies = [];
  base.popups = [];
  base.keeper = { x: 560, y: 520 };
  base.time = 78;
  return base;
}

export function shotList() {
  return [
    { name: '01-cover.jpg', query: '?shot=cover&seed=7' },
    { name: '02-action.jpg', query: '?shot=action&seed=7' },
    { name: '03-boss.jpg', query: '?shot=boss&seed=7' },
    { name: '04-gameover.jpg', query: '?shot=gameover&seed=7' },
  ];
}
