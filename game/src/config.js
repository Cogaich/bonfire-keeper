// Bonfire Keeper — every tunable number in one place.
// The loop, the renderer and the staging code all read from here,
// so a balance tweak never means hunting through the game.

export const VIEW_W = 1280;
export const VIEW_H = 720;

export const FIRE_POS = { x: 640, y: 392 };
export const FIRE_RADIUS = 118;
export const ARENA = { x: 96, y: 96, w: 1088, h: 528 };

// Score popups never sink into the sky or the HUD strip.
export const POPUP_MIN_Y = 262;

export const PALETTE = {
  skyTop: '#070d24',
  skyMid: '#0c1a38',
  skyLow: '#123049',
  ground: '#0d2417',
  groundDark: '#081a10',
  clearing: '#1d3320',
  clearingEdge: '#2c4a26',
  bush: '#0e2a18',
  stone: '#2a3230',
  shroom: '#7df0c8',
  fireCore: '#ffd76a',
  fireMid: '#ff9a2e',
  fireEdge: '#e2481f',
  ember: '#ffb03a',
  keeperCloak: '#7a5cff',
  keeperTrim: '#ffd76a',
  keeperSkin: '#f2c89b',
  wisp: '#b9a7ff',
  bat: '#ff7ab8',
  shade: '#8ef0d2',
  stag: '#e8e4ff',
  stagAntler: '#ffb03a',
  text: '#f4ead2',
  textDim: '#9db3c8',
  danger: '#ff5a4e',
  good: '#7dff9b',
};

export const KEEPER = {
  radius: 15,
  // The Keeper is drawn a little larger than his hitbox (drawScale)
  // so he reads as a person next to the fire, not a speck in the dark.
  drawScale: 1.18,
  speed: 265,
  dashSpeed: 720,
  dashTime: 0.16,
  dashCooldown: 1.1,
  throwCooldown: 0.24,
  emberSpeed: 620,
  emberRadius: 6,
  emberDamage: 1,
  emberRange: 460,
  invulnTime: 1.4,
  lives: 3,
};

export const FIRE = {
  maxFuel: 100,
  startFuel: 82,
  drainPerSecond: 0.5,
  emberFuel: 7,
  wispBite: 4,
  batBite: 6,
  shadeBite: 11,
  stagBite: 22,
  lowFuelWarn: 30,
};

export const COMBO = { window: 2.5, maxMult: 8 };

// Trauma-based shake (game-feel): small on a kill, big on a boss kill
// or a hit on the Keeper. The camera offset is visual only — the
// simulation never moves with it.
export const SHAKE = {
  kill: 0.28,
  bite: 0.2,
  hurt: 0.5,
  bossDeath: 0.85,
  decay: 1.5,
  maxOffset: 9,
};

export const ENEMIES = {
  wisp: { hp: 1, speed: 96, radius: 13, score: 100, bite: FIRE.wispBite, color: PALETTE.wisp },
  bat: { hp: 2, speed: 148, radius: 14, score: 150, bite: FIRE.batBite, color: PALETTE.bat },
  shade: { hp: 4, speed: 58, radius: 21, score: 250, bite: FIRE.shadeBite, color: PALETTE.shade },
  stag: { hp: 70, speed: 74, radius: 60, score: 2500, bite: FIRE.stagBite, color: PALETTE.stag },
};

// The Stag is drawn 1.3x the size its v1 art used, so its silhouette
// reads as a giant threat even at thumbnail size.
export const STAG_SCALE = 1.3;

// How many of each shadow each wave throws at the fire. Wave 5 is the
// Hollow Stag; waves after it keep coming, harder, forever.
export const WAVES = [
  { wisp: 6, bat: 0, shade: 0 },
  { wisp: 8, bat: 4, shade: 0 },
  { wisp: 10, bat: 6, shade: 2 },
  { wisp: 12, bat: 8, shade: 4 },
  { wisp: 6, bat: 4, shade: 2, stag: 1 },
  { wisp: 14, bat: 10, shade: 6 },
  { wisp: 16, bat: 12, shade: 8, stag: 1 },
];

export function wavePlan(n) {
  if (n <= WAVES.length) return WAVES[n - 1];
  const extra = n - WAVES.length;
  return {
    wisp: 14 + extra * 2,
    bat: 10 + extra * 2,
    shade: 6 + extra,
    stag: n % 3 === 0 ? 1 : 0,
  };
}

// Wave names — every night of the forest has a name, and the WAVE
// panel wears it (poster grammar, like the ranked entries' "SPIRITS 1
// · THE ASHEN MAW"). Display only: no mechanic reads these.
export const WAVE_NAMES = [
  'FIRST EMBERS',
  'WHISPERING PINES',
  'EMBER BATS',
  'THE ASHEN MAW',
  'HOLLOW STAG',
  'DEEPER DARK',
  'EMBER SWARM',
  'HOLLOW NIGHT',
];

export function waveName(n) {
  if (n <= WAVE_NAMES.length) return WAVE_NAMES[n - 1];
  // Past the named list the dark keeps cycling — except a Stag wave
  // is always THE HOLLOW STAG, however late it comes.
  if (n % 3 === 0) return 'HOLLOW STAG';
  return ['DEEPER DARK', 'EMBER SWARM', 'HOLLOW NIGHT'][(n + 1) % 3];
}

// Small deterministic generator so staged screenshots render the same
// clearing every time they are taken.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}
