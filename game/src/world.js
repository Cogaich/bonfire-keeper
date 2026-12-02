// Bonfire Keeper — the night forest: sky and moon, the horizon
// treeline, the clearing, ground dressing, and the bonfire with its
// embers, sparks and smoke. Every picture here is procedural canvas;
// nothing is loaded from an image file. Dressing comes from one
// seeded stream, so staged screenshots always show the same clearing.

import { ARENA, FIRE_POS, FIRE_RADIUS, PALETTE, VIEW_H, VIEW_W, mulberry32 } from './config.js';

// The line where sky ends and ground begins. All background pines
// are rooted on this line; nothing in the sky band floats above it.
const HORIZON_Y = 240;

const rng = mulberry32(20261201);
const STARS = [];
for (let i = 0; i < 140; i += 1) {
  STARS.push({
    x: rng() * VIEW_W,
    y: rng() * 300,
    r: 0.6 + rng() * 1.5,
    tw: rng() * Math.PI * 2,
  });
}

// The ring of pines around the arena. Only the front half (y >= 330)
// is ever drawn — those stand on the ground with visible trunks. The
// back half used to be drawn against the sky with its bases floating
// above the horizon; the treeline below replaces that.
const PINES = [];
for (let i = 0; i < 46; i += 1) {
  const angle = (i / 46) * Math.PI * 2 + rng() * 0.12;
  const rad = 330 + rng() * 130;
  PINES.push({
    x: 640 + Math.cos(angle) * rad * 1.35,
    y: 400 + Math.sin(angle) * rad * 0.62,
    h: 74 + rng() * 66,
    w: 30 + rng() * 18,
    dark: rng(),
  });
}

// Ground dressing lives at the frame's edges and corners, never in
// the middle of the fight: it fills dead space without ever covering
// the fire, the Keeper, or a HUD element.
function edgeSpot() {
  for (let tries = 0; tries < 20; tries += 1) {
    const x = 50 + rng() * (VIEW_W - 100);
    const y = 270 + rng() * 420;
    const dFire = Math.hypot(x - FIRE_POS.x, (y - FIRE_POS.y) * 1.4);
    if (dFire > 215) return { x, y };
  }
  return { x: 120, y: 620 };
}

const BUSHES = [];
for (let i = 0; i < 14; i += 1) {
  const s = edgeSpot();
  BUSHES.push({ ...s, r: 16 + rng() * 22 });
}
const STONES = [];
for (let i = 0; i < 10; i += 1) {
  const s = edgeSpot();
  STONES.push({ ...s, rx: 8 + rng() * 12, ry: 5 + rng() * 6 });
}
const SHROOMS = [];
for (let i = 0; i < 8; i += 1) {
  const s = edgeSpot();
  SHROOMS.push({ ...s, r: 4 + rng() * 4, amber: rng() > 0.5 });
}
const SPECKS = [];
for (let i = 0; i < 46; i += 1) {
  SPECKS.push({
    x: 60 + rng() * (VIEW_W - 120),
    y: 260 + rng() * 440,
    r: 1 + rng() * 2.2,
    a: 0.08 + rng() * 0.12,
  });
}
const FLIES = [];
for (let i = 0; i < 12; i += 1) {
  FLIES.push({
    x: 120 + rng() * (VIEW_W - 240),
    y: 300 + rng() * 320,
    ph: rng() * Math.PI * 2,
    sp: 0.4 + rng() * 0.7,
  });
}
// Two fallen logs at the edges — another silhouette to break up the
// flat ground, without adding anything the player has to read.
const LOGS = [];
for (let i = 0; i < 2; i += 1) {
  const s = edgeSpot();
  LOGS.push({ ...s, len: 52 + rng() * 26, ang: (rng() - 0.5) * 0.9 });
}

// --- Horizon treeline (the fix for the floating pines) ---
// Two overlapping rows rooted ON the horizon line, drawn before the
// ground fill so the ground hides every trunk and base. Canopies are
// spaced tighter than they are wide, so the rows read as one
// continuous forest edge with no sky showing through at the roots.
// The moon sits at (1092, 108) r52, its disc ending at y=160: pines
// near it are capped short so no tip ever crosses the moon.
// Centre rule: no pine in the middle may rise into the HUD stack
// (SCORE / hook line / boss bar, y ~14-192 since repair-6 moved the
// combo out of the centre). The VISIBLE tip of a pine is the top of
// its second triangle, p.y - h * 1.05 — the earlier cap assumed
// p.y - h and still let tips through. So the centre cap is computed
// from the true tip, and the zone is |x-640| < 180: a NEAR pine at
// x=500 once escaped the old 130-wide zone with its tip at y=123,
// inside the hook band. Centre tips now stop at y=224, safely below
// the boss bar (label ~149-166, bar 172-192) — the clear valley is
// deeper than the stack needs, which frames the HUD like a valley.
// Derived maxima: FAR row (base 240) h <= 15.2, NEAR row (base 249)
// h <= 23.8 — verify by listing every treeline tip after the fix.
const MOON_X = 1092;
const MOON_GUARD = 95;
const HUD_CLEAR_Y = 224;
function treelineRow(count, step, xOff, baseY, hMin, hMax, capH) {
  const centreMaxH = (baseY - HUD_CLEAR_Y) / 1.05;
  const row = [];
  for (let i = 0; i < count; i += 1) {
    const x = i * step + xOff + (rng() - 0.5) * 18;
    let h = hMin + rng() * (hMax - hMin);
    if (Math.abs(x - MOON_X) < MOON_GUARD && h > capH) h = capH;
    if (Math.abs(x - 640) < 180 && h > centreMaxH) h = centreMaxH;
    row.push({ x, y: baseY, h, w: 34 + rng() * 16, dark: rng() });
  }
  return row;
}
const TREELINE_FAR = treelineRow(30, 44, 6, HORIZON_Y, 52, 84, 58);
const TREELINE_NEAR = treelineRow(26, 52, 32, HORIZON_Y + 9, 88, 128, 62);

function drawSky(ctx, time) {
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  sky.addColorStop(0, PALETTE.skyTop);
  sky.addColorStop(0.55, PALETTE.skyMid);
  sky.addColorStop(1, PALETTE.skyLow);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  for (const s of STARS) {
    // No stars behind the central HUD stack (SCORE / hook / boss bar,
    // x 360-920, y < 232) or behind the right-column stack (WAVE /
    // COMBO panels, x > 1040, y < 150): a bright star once sat at
    // (686, 130), directly under the O in "NOT", and its glow read as
    // a Q tail — the "NQT" defect. The HUD text owns those columns,
    // and the 560px boss bar spans the full width, so the centre
    // guard is as wide as the bar. The right-column panels are
    // translucent, so a twinkling star would show straight through
    // them in live play even though the staged frames look clean.
    if (s.x > 360 && s.x < 920 && s.y < 232) continue;
    if (s.x > 1040 && s.y < 150) continue;
    const a = 0.35 + 0.4 * Math.abs(Math.sin(time * 0.7 + s.tw));
    ctx.globalAlpha = a;
    ctx.fillStyle = '#dfe9ff';
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // The big pale moon, top-right — the frame's cold counterweight.
  const mx = MOON_X;
  const my = 108;
  const glow = ctx.createRadialGradient(mx, my, 20, mx, my, 130);
  glow.addColorStop(0, 'rgba(235, 238, 210, 0.28)');
  glow.addColorStop(1, 'rgba(235, 238, 210, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(mx - 140, my - 140, 280, 280);
  ctx.fillStyle = '#eef0d2';
  ctx.beginPath();
  ctx.arc(mx, my, 52, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(190, 196, 160, 0.5)';
  for (const [cx, cy, cr] of [[mx - 16, my - 8, 9], [mx + 14, my + 14, 6], [mx + 20, my - 18, 5]]) {
    ctx.beginPath();
    ctx.arc(cx, cy, cr, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPine(ctx, p) {
  const shade = p.dark > 0.5 ? '#06130c' : '#0a2013';
  ctx.fillStyle = shade;
  ctx.beginPath();
  ctx.moveTo(p.x - p.w / 2, p.y);
  ctx.lineTo(p.x, p.y - p.h);
  ctx.lineTo(p.x + p.w / 2, p.y);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(p.x - p.w * 0.36, p.y - p.h * 0.42);
  ctx.lineTo(p.x, p.y - p.h * 1.05);
  ctx.lineTo(p.x + p.w * 0.36, p.y - p.h * 0.42);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#04100a';
  ctx.fillRect(p.x - 3, p.y - 4, 6, 12);
}

// A dark strip along the horizon behind the treeline: any hairline
// gap between two canopies reads as forest floor, never as sky.
function drawHorizonBand(ctx) {
  ctx.fillStyle = '#07130d';
  ctx.fillRect(0, HORIZON_Y - 12, VIEW_W, 20);
}

function drawGround(ctx) {
  const g = ctx.createLinearGradient(0, HORIZON_Y, 0, VIEW_H);
  g.addColorStop(0, PALETTE.ground);
  g.addColorStop(1, PALETTE.groundDark);
  ctx.fillStyle = g;
  ctx.fillRect(0, HORIZON_Y, VIEW_W, VIEW_H - HORIZON_Y);
  // The clearing: a warm-worn ring of earth around the fire.
  const ring = ctx.createRadialGradient(FIRE_POS.x, FIRE_POS.y, 40, FIRE_POS.x, FIRE_POS.y, FIRE_RADIUS + 90);
  ring.addColorStop(0, PALETTE.clearing);
  ring.addColorStop(0.75, PALETTE.clearingEdge);
  ring.addColorStop(1, 'rgba(44, 74, 38, 0)');
  ctx.fillStyle = ring;
  ctx.beginPath();
  ctx.ellipse(FIRE_POS.x, FIRE_POS.y + 26, FIRE_RADIUS + 90, 92, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(120, 150, 90, 0.25)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(FIRE_POS.x, FIRE_POS.y + 26, FIRE_RADIUS + 90, 92, 0, 0, Math.PI * 2);
  ctx.stroke();
}

// Quiet dressing: bushes, stones, glow mushrooms and soil speckles.
// Dark and small on purpose — texture, not noise.
function drawDressing(ctx) {
  for (const s of SPECKS) {
    ctx.globalAlpha = s.a;
    ctx.fillStyle = '#cfe8b8';
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const b of BUSHES) {
    ctx.fillStyle = PALETTE.bush;
    ctx.beginPath();
    ctx.arc(b.x - b.r * 0.45, b.y, b.r * 0.62, 0, 0, Math.PI * 2);
    ctx.arc(b.x + b.r * 0.45, b.y, b.r * 0.62, 0, 0, Math.PI * 2);
    ctx.arc(b.x, b.y - b.r * 0.35, b.r * 0.7, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const st of STONES) {
    ctx.fillStyle = PALETTE.stone;
    ctx.beginPath();
    ctx.ellipse(st.x, st.y, st.rx, st.ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(220, 230, 220, 0.12)';
    ctx.beginPath();
    ctx.ellipse(st.x - st.rx * 0.25, st.y - st.ry * 0.3, st.rx * 0.5, st.ry * 0.45, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const m of SHROOMS) {
    const glow = ctx.createRadialGradient(m.x, m.y - 4, 1, m.x, m.y - 4, 16);
    const col = m.amber ? '255, 176, 58' : '125, 240, 200';
    glow.addColorStop(0, `rgba(${col}, 0.4)`);
    glow.addColorStop(1, `rgba(${col}, 0)`);
    ctx.fillStyle = glow;
    ctx.fillRect(m.x - 16, m.y - 20, 32, 32);
    ctx.fillStyle = m.amber ? '#ffb03a' : PALETTE.shroom;
    ctx.beginPath();
    ctx.arc(m.x, m.y - 4, m.r, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#e8e4d2';
    ctx.fillRect(m.x - 1.5, m.y - 4, 3, 6);
  }
  for (const l of LOGS) {
    ctx.save();
    ctx.translate(l.x, l.y);
    ctx.rotate(l.ang);
    ctx.fillStyle = '#241a10';
    ctx.beginPath();
    ctx.roundRect(-l.len / 2, -7, l.len, 14, 7);
    ctx.fill();
    ctx.fillStyle = '#3d2c17';
    ctx.beginPath();
    ctx.roundRect(-l.len / 2, -7, l.len, 6, 3);
    ctx.fill();
    ctx.restore();
  }
}

// Fireflies drift low over the grass — the only moving dressing.
function drawFireflies(ctx, time) {
  for (const f of FLIES) {
    const x = f.x + Math.sin(time * f.sp + f.ph) * 14;
    const y = f.y + Math.cos(time * f.sp * 0.8 + f.ph) * 9;
    const a = 0.25 + 0.35 * Math.abs(Math.sin(time * 1.4 + f.ph));
    ctx.globalAlpha = a;
    ctx.fillStyle = '#ffe9a0';
    ctx.beginPath();
    ctx.arc(x, y, 2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

export function drawWorld(ctx, time) {
  drawSky(ctx, time);
  drawHorizonBand(ctx);
  for (const p of TREELINE_FAR) drawPine(ctx, p);
  for (const p of TREELINE_NEAR) drawPine(ctx, p);
  drawGround(ctx);
  drawDressing(ctx);
  for (const p of PINES) {
    if (p.y >= 330) drawPine(ctx, p);
  }
  drawFireflies(ctx, time);
}

// The bonfire: stone ring, log stack, a flame that flickers with the
// fuel level, and a pool of warm light on the clearing.
// repair-6: the glow is bigger and hotter (radius 380*strength+80,
// core alpha 0.46) — the warm-vs-cold contrast is the frame's whole
// argument, so the fire has to be unmistakably the brightest thing
// in it. Visual only: FIRE_RADIUS and the fuel rules never change.
export function drawFire(ctx, time, fuel, maxFuel) {
  const strength = 0.35 + 0.65 * (fuel / maxFuel);
  const cx = FIRE_POS.x;
  const cy = FIRE_POS.y;
  const light = ctx.createRadialGradient(cx, cy, 10, cx, cy, 380 * strength + 80);
  light.addColorStop(0, `rgba(255, 176, 58, ${0.46 * strength})`);
  light.addColorStop(0.55, `rgba(255, 122, 30, ${0.20 * strength})`);
  light.addColorStop(1, 'rgba(255, 122, 30, 0)');
  ctx.fillStyle = light;
  ctx.fillRect(cx - 480, cy - 480, 960, 960);

  ctx.fillStyle = '#3a3f45';
  for (let i = 0; i < 9; i += 1) {
    const a = (i / 9) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(cx + Math.cos(a) * 46, cy + 18 + Math.sin(a) * 14, 9, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = '#4a2c14';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - 26, cy + 16);
  ctx.lineTo(cx + 24, cy + 4);
  ctx.moveTo(cx + 26, cy + 16);
  ctx.lineTo(cx - 24, cy + 4);
  ctx.stroke();

  const flick = Math.sin(time * 9) * 0.5 + Math.sin(time * 23 + 1.7) * 0.3;
  const h = (58 + flick * 7) * strength + 8;
  const flame = ctx.createLinearGradient(0, cy - h, 0, cy + 18);
  flame.addColorStop(0, PALETTE.fireCore);
  flame.addColorStop(0.5, PALETTE.fireMid);
  flame.addColorStop(1, PALETTE.fireEdge);
  ctx.fillStyle = flame;
  ctx.beginPath();
  ctx.moveTo(cx - 26 * strength, cy + 16);
  ctx.quadraticCurveTo(cx - 30 * strength, cy - h * 0.55, cx + flick * 4, cy - h);
  ctx.quadraticCurveTo(cx + 30 * strength, cy - h * 0.55, cx + 26 * strength, cy + 16);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 215, 106, 0.9)';
  ctx.beginPath();
  ctx.moveTo(cx - 12, cy + 14);
  ctx.quadraticCurveTo(cx - 14, cy - h * 0.4, cx + flick * 2, cy - h * 0.62);
  ctx.quadraticCurveTo(cx + 14, cy - h * 0.4, cx + 12, cy + 14);
  ctx.closePath();
  ctx.fill();
}

// Loose embers that drift up from the fire and fade — pure atmosphere.
export function makeEmberParticles() {
  return [];
}

export function updateEmbers(list, dt, time) {
  if (list.length < 26 && Math.random() < dt * 22) {
    list.push({
      x: FIRE_POS.x + (Math.random() - 0.5) * 60,
      y: FIRE_POS.y - 10,
      vy: -(26 + Math.random() * 40),
      vx: (Math.random() - 0.5) * 18,
      life: 1.6 + Math.random() * 1.2,
      age: 0,
      r: 1.5 + Math.random() * 2,
    });
  }
  for (let i = list.length - 1; i >= 0; i -= 1) {
    const p = list[i];
    p.age += dt;
    p.x += p.vx * dt + Math.sin(time * 3 + p.age * 5) * 8 * dt;
    p.y += p.vy * dt;
    if (p.age >= p.life) list.splice(i, 1);
  }
}

export function drawEmbers(ctx, list) {
  for (const p of list) {
    const a = 1 - p.age / p.life;
    ctx.globalAlpha = a;
    ctx.fillStyle = PALETTE.ember;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

export function arenaBounds() {
  return ARENA;
}
