// Bonfire Keeper — the game loop and the rules that bind it together.
// States: title, playing, paused, gameover. Waves spawn from the
// plan, kills feed the combo and drop fuel embers, and the fire slowly
// burns down — lose the fire or all three lives and the night ends.

import { ARENA, COMBO, FIRE, FIRE_POS, FIRE_RADIUS, KEEPER, SHAKE, VIEW_H, VIEW_W, clamp, dist, waveName, wavePlan } from './config.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { drawEmbers, drawFire, drawWorld, makeEmberParticles, updateEmbers } from './world.js';
import { drawEmberShot, drawEnemy, drawKeeper, drawPickup, drawPopup, makeKeeper, spawnEnemy, updateEnemy, updateKeeper } from './actors.js';
import { drawGameOver, drawHud, drawPaused, drawTitle, drawWaveBanner } from './hud.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const input = createInput(canvas);
const audio = createAudio();
const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seed = Number(params.get('seed') || 7);

const game = {
  state: 'title',
  score: 0,
  lives: KEEPER.lives,
  wave: 0,
  waveState: 'title',
  combo: 0,
  comboTimer: 0,
  bestCombo: 0,
  fuel: FIRE.startFuel,
  fireOut: false,
  banner: null,
  bannerAlpha: 0,
  bannerTimer: 0,
  time: 0,
  // Frozen at the moment of death so the game-over stats panel
  // shows the run's real length, not the time spent staring at it.
  finalTime: 0,
  shake: 0,
  spawnQueue: [],
  spawnTimer: 0,
  waveClearTimer: 0,
  keeper: makeKeeper(),
  enemies: [],
  shots: [],
  pickups: [],
  popups: [],
  boss: null,
  embers: makeEmberParticles(),
};

function setStatus(text) {
  if (statusEl) statusEl.textContent = text;
}

// Trauma shake (game-feel): the camera offset is visual only, it
// decays in real time and always returns exactly to rest.
function addShake(amount) {
  game.shake = Math.min(1, game.shake + amount);
}

function startWave(n) {
  game.wave = n;
  const plan = wavePlan(n);
  game.spawnQueue = [];
  for (const [kind, count] of Object.entries(plan)) {
    for (let i = 0; i < count; i += 1) game.spawnQueue.push(kind);
  }
  // Shuffle the queue so the wave never arrives in neat rows.
  for (let i = game.spawnQueue.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [game.spawnQueue[i], game.spawnQueue[j]] = [game.spawnQueue[j], game.spawnQueue[i]];
  }
  game.spawnTimer = 0.4;
  game.waveState = plan.stag ? 'boss' : 'fighting';
  // Every wave announces itself by name — the banner and the WAVE
  // panel agree, so the frame never shows two different names.
  const label = `WAVE ${n} — ${waveName(n)}`;
  const sub = plan.stag ? 'Something huge moves in the trees…' : 'The shadows are coming. Hold the fire.';
  showBanner(label, sub);
  if (plan.stag) {
    audio.stagRoar();
    // The ground shudders as the Stag steps out of the trees.
    addShake(SHAKE.hurt);
  }
  setStatus(`${label}. Score ${game.score}, ${game.lives} lives.`);
}

function showBanner(text, sub) {
  game.banner = { text, sub };
  game.bannerTimer = 2.4;
  game.bannerAlpha = 1;
}

function spawnFromQueue() {
  const kind = game.spawnQueue.shift();
  const side = Math.floor(Math.random() * 4);
  let x;
  let y;
  if (side === 0) {
    x = ARENA.x + Math.random() * ARENA.w;
    y = ARENA.y - 24;
  } else if (side === 1) {
    x = ARENA.x + Math.random() * ARENA.w;
    y = ARENA.y + ARENA.h + 24;
  } else if (side === 2) {
    x = ARENA.x - 24;
    y = ARENA.y + Math.random() * ARENA.h;
  } else {
    x = ARENA.x + ARENA.w + 24;
    y = ARENA.y + Math.random() * ARENA.h;
  }
  const e = spawnEnemy(kind, x, y);
  if (kind === 'stag') game.boss = e;
  game.enemies.push(e);
}

function addScore(base, x, y) {
  const mult = Math.max(1, game.combo);
  const pts = base * mult;
  game.score += pts;
  game.popups.push({ x, y, text: `+${pts}`, age: 0, life: 1.2, color: '#ffd76a' });
}

function registerKill(e) {
  game.combo = Math.min(game.combo + 1, COMBO.maxMult);
  game.comboTimer = COMBO.window;
  game.bestCombo = Math.max(game.bestCombo, game.combo);
  addScore(e.score, e.x, e.y - 20);
  audio.kill();
  addShake(SHAKE.kill);
  // A little under half of kills drop a fuel ember.
  if (Math.random() < 0.45) {
    game.pickups.push({ x: e.x, y: e.y, phase: Math.random() * Math.PI * 2 });
  }
}

function hurtKeeper() {
  if (game.keeper.invuln > 0) return;
  game.lives -= 1;
  game.keeper.invuln = KEEPER.invulnTime;
  game.combo = 0;
  game.comboTimer = 0;
  audio.hurt();
  addShake(SHAKE.hurt);
  game.popups.push({ x: game.keeper.x, y: game.keeper.y - 30, text: 'HIT!', age: 0, life: 1, color: '#ff5a4e' });
  if (game.lives <= 0) endGame(false);
}

function biteFire(e) {
  game.fuel = Math.max(0, game.fuel - e.bite);
  audio.fireBite();
  addShake(SHAKE.bite);
  game.popups.push({ x: FIRE_POS.x, y: FIRE_POS.y - 60, text: `-${e.bite} FIRE`, age: 0, life: 1, color: '#ff5a4e' });
  e.biteCooldown = 1.2;
  e.x += (e.x - FIRE_POS.x) * 0.08;
  e.y += (e.y - FIRE_POS.y) * 0.08;
  if (game.fuel <= 0) endGame(true);
}

function endGame(fireOut) {
  game.state = 'gameover';
  game.fireOut = fireOut;
  game.boss = null;
  game.finalTime = game.time;
  // The game-over screen is a clean slate: no stray popups, shots or
  // pickups may show through the overlay afterwards.
  game.popups = [];
  game.shots = [];
  game.pickups = [];
  audio.gameOver();
  setStatus(`Game over. Final score ${game.score}, reached wave ${game.wave}.`);
}

function resetGame() {
  game.score = 0;
  game.lives = KEEPER.lives;
  game.combo = 0;
  game.comboTimer = 0;
  game.bestCombo = 0;
  game.fuel = FIRE.startFuel;
  game.fireOut = false;
  game.finalTime = 0;
  game.keeper = makeKeeper();
  game.enemies = [];
  game.shots = [];
  game.pickups = [];
  game.popups = [];
  game.boss = null;
  game.shake = 0;
  game.state = 'playing';
  startWave(1);
}

// Gentle separation so shadows never stack into one unreadable pile:
// each overlapping pair is pushed apart by half the overlap.
function separateEnemies() {
  const list = game.enemies;
  for (let i = 0; i < list.length; i += 1) {
    for (let j = i + 1; j < list.length; j += 1) {
      const a = list[i];
      const b = list[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy) || 1;
      const min = (a.radius + b.radius) * 0.7;
      if (d < min && d > 0.01) {
        const push = (min - d) / 2;
        const nx = dx / d;
        const ny = dy / d;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
      }
    }
  }
}

function update(dt) {
  game.time += dt;
  game.shake = Math.max(0, game.shake - SHAKE.decay * dt);
  updateEmbers(game.embers, dt, game.time);

  if (game.banner) {
    game.bannerTimer -= dt;
    game.bannerAlpha = clamp(game.bannerTimer / 0.6, 0, 1);
    if (game.bannerTimer <= 0) game.banner = null;
  }
  for (let i = game.popups.length - 1; i >= 0; i -= 1) {
    const p = game.popups[i];
    p.age += dt;
    if (p.age >= p.life) game.popups.splice(i, 1);
  }

  if (game.state !== 'playing') return;

  // The fire always burns down — standing still is losing.
  game.fuel = Math.max(0, game.fuel - FIRE.drainPerSecond * dt);
  if (game.fuel <= 0) {
    endGame(true);
    return;
  }
  if (game.comboTimer > 0) {
    game.comboTimer -= dt;
    if (game.comboTimer <= 0) game.combo = 0;
  }

  const thrown = updateKeeper(game.keeper, input, dt, audio);
  if (thrown) game.shots.push(thrown);

  if (game.spawnQueue.length > 0) {
    game.spawnTimer -= dt;
    if (game.spawnTimer <= 0) {
      spawnFromQueue();
      game.spawnTimer = 0.5;
    }
  } else if (game.enemies.length === 0 && game.waveState !== 'clear') {
    game.waveState = 'clear';
    game.waveClearTimer = 2.2;
    const bonus = 100 * game.wave;
    game.score += bonus;
    game.fuel = Math.min(FIRE.maxFuel, game.fuel + 12);
    game.popups.push({ x: FIRE_POS.x, y: FIRE_POS.y - 90, text: `WAVE CLEAR +${bonus}`, age: 0, life: 1.6, color: '#7dff9b' });
    audio.waveClear();
    showBanner(`WAVE ${game.wave} CLEAR`, `+${bonus} points · the fire drinks deep`);
  }
  if (game.waveState === 'clear') {
    game.waveClearTimer -= dt;
    if (game.waveClearTimer <= 0) startWave(game.wave + 1);
  }

  // Ember shots fly, and die at range or on a hit.
  for (let i = game.shots.length - 1; i >= 0; i -= 1) {
    const s = game.shots[i];
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.traveled += Math.hypot(s.vx, s.vy) * dt;
    let dead = s.traveled > KEEPER.emberRange;
    if (!dead) {
      for (let j = game.enemies.length - 1; j >= 0; j -= 1) {
        const e = game.enemies[j];
        if (dist(s.x, s.y, e.x, e.y) < e.radius + KEEPER.emberRadius) {
          e.hp -= KEEPER.emberDamage;
          e.flash = 0.12;
          audio.hit();
          dead = true;
          if (e.hp <= 0) {
            if (e.kind === 'stag') {
              game.boss = null;
              addShake(SHAKE.bossDeath);
              game.popups.push({ x: e.x, y: e.y - 50, text: 'THE STAG FALLS!', age: 0, life: 1.8, color: '#e8e4ff' });
            }
            registerKill(e);
            game.enemies.splice(j, 1);
          }
          break;
        }
      }
    }
    if (dead) game.shots.splice(i, 1);
  }

  // Enemies close in; the fire and the Keeper both take bites.
  for (const e of game.enemies) {
    const contact = updateEnemy(e, game.keeper, dt, game.time);
    if (contact === 'at-fire' && e.biteCooldown <= 0) biteFire(e);
    if (contact === 'at-keeper') hurtKeeper();
    // The Stag only winds up a new charge after its breather, never
    // back-to-back: the telegraph stays a fair warning.
    if (e.kind === 'stag' && e.telegraph <= 0 && e.chargeVx === 0 && e.chargeVy === 0 && e.chargeCooldown <= 0 && Math.random() < dt * 0.25) {
      e.telegraph = 0.7;
      audio.stagWarn();
    }
  }
  separateEnemies();

  // Fuel embers: walk over one to feed the fire.
  for (let i = game.pickups.length - 1; i >= 0; i -= 1) {
    const p = game.pickups[i];
    if (dist(p.x, p.y, game.keeper.x, game.keeper.y) < 30) {
      game.fuel = Math.min(FIRE.maxFuel, game.fuel + FIRE.emberFuel);
      game.score += 25;
      audio.pickup();
      game.popups.push({ x: p.x, y: p.y - 18, text: '+FIRE', age: 0, life: 1, color: '#7dff9b' });
      game.pickups.splice(i, 1);
    }
  }
}

function drawStagTelegraph(ctx) {
  const boss = game.boss;
  if (!boss || boss.telegraph <= 0) return;
  const ang = Math.atan2(game.keeper.y - boss.y, game.keeper.x - boss.x);
  ctx.save();
  ctx.globalAlpha = 0.35 + 0.3 * Math.sin(game.time * 16);
  ctx.strokeStyle = '#ff5a4e';
  ctx.lineWidth = 26;
  ctx.lineCap = 'round';
  ctx.setLineDash([18, 14]);
  ctx.beginPath();
  ctx.moveTo(boss.x, boss.y);
  ctx.lineTo(boss.x + Math.cos(ang) * 340, boss.y + Math.sin(ang) * 340);
  ctx.stroke();
  ctx.restore();
}

// Tower-defense legibility: when a shadow closes on the fire, a
// pulsing ring around the stone circle says where the danger is.
function drawFireThreat(ctx) {
  if (game.state !== 'playing') return;
  let threat = false;
  for (const e of game.enemies) {
    if (dist(e.x, e.y, FIRE_POS.x, FIRE_POS.y) < 150) {
      threat = true;
      break;
    }
  }
  if (!threat) return;
  const pulse = 0.3 + 0.25 * Math.sin(game.time * 6);
  ctx.save();
  ctx.globalAlpha = pulse;
  ctx.strokeStyle = '#ff5a4e';
  ctx.lineWidth = 3;
  ctx.setLineDash([14, 10]);
  ctx.beginPath();
  ctx.ellipse(FIRE_POS.x, FIRE_POS.y + 18, FIRE_RADIUS + 26, 108, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function render() {
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  // The shake offset rides on the world layer only — the HUD, the
  // banner and the overlays never move.
  const sh = game.shake * game.shake;
  const ox = sh * SHAKE.maxOffset * Math.sin(game.time * 47);
  const oy = sh * SHAKE.maxOffset * 0.7 * Math.sin(game.time * 39 + 2);
  ctx.save();
  ctx.translate(ox, oy);
  drawWorld(ctx, game.time);
  drawFire(ctx, game.time, game.fuel, FIRE.maxFuel);
  drawEmbers(ctx, game.embers);
  drawStagTelegraph(ctx);
  drawFireThreat(ctx);
  if (game.state !== 'gameover') {
    for (const p of game.pickups) drawPickup(ctx, p, game.time);
    for (const s of game.shots) drawEmberShot(ctx, s);
    for (const e of game.enemies) drawEnemy(ctx, e, game.time);
    drawKeeper(ctx, game.keeper, game.time);
    for (const p of game.popups) drawPopup(ctx, p);
  }
  ctx.restore();
  if (game.state === 'playing' || game.state === 'paused') drawHud(ctx, game);
  if (game.banner && game.state === 'playing') {
    drawWaveBanner(ctx, game.banner.text, game.banner.sub, game.bannerAlpha);
  }
  if (game.state === 'title') drawTitle(ctx);
  if (game.state === 'gameover') drawGameOver(ctx, game);
  if (game.state === 'paused') drawPaused(ctx);
}

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - (frame.last || now)) / 1000 || 0.016);
  frame.last = now;

  if (input.takeMute()) {
    const m = audio.toggleMute();
    setStatus(m ? 'Sound off.' : 'Sound on.');
  }
  if (shotName) {
    render();
    return;
  }
  if (game.state === 'title') {
    updateEmbers(game.embers, dt, game.time);
    game.time += dt;
    if (input.takeStart() || input.takeThrow()) {
      audio.unlock();
      resetGame();
    }
    render();
    return;
  }
  if (game.state === 'gameover') {
    updateEmbers(game.embers, dt, game.time);
    game.time += dt;
    if (input.takeRestart()) resetGame();
    render();
    return;
  }
  if (input.takePause()) {
    game.state = game.state === 'paused' ? 'playing' : 'paused';
    setStatus(game.state === 'paused' ? 'Paused.' : 'Back to the fire.');
  }
  if (game.state === 'paused') {
    render();
    return;
  }
  if (input.takeRestart()) resetGame();
  update(dt);
  render();
}

// A staged screenshot renders one frozen moment; the loop still runs
// so embers drift, but no input or wave logic ever touches the scene.
if (shotName) {
  const staged = stageShot(shotName, seed);
  Object.assign(game, staged);
  game.keeper = { ...makeKeeper(), x: staged.keeper.x, y: staged.keeper.y };
  game.state = staged.state;
  game.time = staged.time;
}

requestAnimationFrame(frame);
