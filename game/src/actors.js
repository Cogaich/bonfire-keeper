// Bonfire Keeper — the actors: the Keeper, the thrown embers, the
// shadow creatures and the Hollow Stag, plus pickups and score popups.
// Movement, hits and drawing live here; the wave director in main.js
// decides when each one enters the clearing.

import { ARENA, ENEMIES, FIRE_POS, KEEPER, PALETTE, POPUP_MIN_Y, STAG_SCALE, clamp, dist } from './config.js';

export function makeKeeper() {
  return {
    x: FIRE_POS.x,
    y: FIRE_POS.y + 150,
    vx: 0,
    vy: 0,
    facing: -Math.PI / 2,
    lives: KEEPER.lives,
    invuln: 0,
    dashTime: 0,
    dashCooldown: 0,
    throwCooldown: 0,
    dashDx: 0,
    dashDy: 0,
  };
}

export function updateKeeper(k, input, dt, audio) {
  const move = input.move();
  k.throwCooldown = Math.max(0, k.throwCooldown - dt);
  k.dashCooldown = Math.max(0, k.dashCooldown - dt);
  k.invuln = Math.max(0, k.invuln - dt);
  const aim = input.aim();
  k.facing = Math.atan2(aim.y - k.y, aim.x - k.x);

  // A buffered dash survives until it fires, so a press a hair early
  // is never eaten by the cooldown.
  if (input.takeDash() && k.dashCooldown <= 0 && (move.x !== 0 || move.y !== 0)) {
    input.clearDash();
    k.dashTime = KEEPER.dashTime;
    k.dashCooldown = KEEPER.dashCooldown;
    k.dashDx = move.x;
    k.dashDy = move.y;
  }
  if (k.dashTime > 0) {
    k.dashTime -= dt;
    k.x += k.dashDx * KEEPER.dashSpeed * dt;
    k.y += k.dashDy * KEEPER.dashSpeed * dt;
  } else {
    k.x += move.x * KEEPER.speed * dt;
    k.y += move.y * KEEPER.speed * dt;
  }
  k.x = clamp(k.x, ARENA.x + 14, ARENA.x + ARENA.w - 14);
  k.y = clamp(k.y, ARENA.y + 14, ARENA.y + ARENA.h - 14);

  if (input.takeThrow() && k.throwCooldown <= 0) {
    input.clearThrow();
    k.throwCooldown = KEEPER.throwCooldown;
    audio.throwEmber();
    return {
      x: k.x + Math.cos(k.facing) * 20,
      y: k.y + Math.sin(k.facing) * 20,
      vx: Math.cos(k.facing) * KEEPER.emberSpeed,
      vy: Math.sin(k.facing) * KEEPER.emberSpeed,
      traveled: 0,
    };
  }
  return null;
}

export function drawKeeper(ctx, k, time) {
  const blink = k.invuln > 0 && Math.floor(time * 12) % 2 === 0;
  ctx.save();
  if (blink) ctx.globalAlpha = 0.35;
  ctx.translate(k.x, k.y);
  // Torch glow around the Keeper — a wide warm pool that follows him,
  // so the little purple figure reads against the dark ground.
  const glow = ctx.createRadialGradient(0, 0, 4, 0, 0, 88);
  glow.addColorStop(0, 'rgba(255, 176, 58, 0.42)');
  glow.addColorStop(1, 'rgba(255, 176, 58, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(-88, -88, 176, 176);
  // Drawn a little larger than the hitbox: a person, not a speck.
  ctx.scale(KEEPER.drawScale, KEEPER.drawScale);
  // Cloak.
  ctx.fillStyle = PALETTE.keeperCloak;
  ctx.beginPath();
  ctx.moveTo(0, -20);
  ctx.quadraticCurveTo(14, -8, 12, 12);
  ctx.quadraticCurveTo(0, 18, -12, 12);
  ctx.quadraticCurveTo(-14, -8, 0, -20);
  ctx.fill();
  ctx.strokeStyle = PALETTE.keeperTrim;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-12, 10);
  ctx.quadraticCurveTo(0, 16, 12, 10);
  ctx.stroke();
  // Hooded head and face.
  ctx.fillStyle = PALETTE.keeperCloak;
  ctx.beginPath();
  ctx.arc(0, -14, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.keeperSkin;
  ctx.beginPath();
  ctx.arc(0, -13, 5.5, 0, Math.PI * 2);
  ctx.fill();
  // The torch, held toward the aim.
  ctx.rotate(k.facing);
  ctx.strokeStyle = '#5a3a1a';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(8, 4);
  ctx.lineTo(26, 4);
  ctx.stroke();
  const fl = 5 + Math.sin(time * 14) * 1.5;
  ctx.fillStyle = PALETTE.fireMid;
  ctx.beginPath();
  ctx.arc(29, 4, fl, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.fireCore;
  ctx.beginPath();
  ctx.arc(29, 4, fl * 0.55, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function spawnEnemy(kind, x, y) {
  const base = ENEMIES[kind];
  return {
    kind,
    x,
    y,
    hp: base.hp,
    maxHp: base.hp,
    speed: base.speed * (0.9 + Math.random() * 0.2),
    radius: base.radius,
    score: base.score,
    bite: base.bite,
    color: base.color,
    phase: Math.random() * Math.PI * 2,
    biteCooldown: 0,
    flash: 0,
    telegraph: 0,
    chargeCooldown: 0,
    chargeVx: 0,
    chargeVy: 0,
  };
}

export function updateEnemy(e, k, dt, time) {
  e.flash = Math.max(0, e.flash - dt);
  e.biteCooldown = Math.max(0, e.biteCooldown - dt);
  e.chargeCooldown = Math.max(0, e.chargeCooldown - dt);
  const dFire = dist(e.x, e.y, FIRE_POS.x, FIRE_POS.y);
  const dKeeper = dist(e.x, e.y, k.x, k.y);
  let tx = FIRE_POS.x;
  let ty = FIRE_POS.y;
  if (e.kind === 'stag' && e.telegraph > 0) {
    e.telegraph -= dt;
    if (e.telegraph <= 0) {
      e.chargeVx = Math.cos(Math.atan2(k.y - e.y, k.x - e.x)) * 420;
      e.chargeVy = Math.sin(Math.atan2(k.y - e.y, k.x - e.x)) * 420;
    }
    return 'idle';
  }
  if (e.kind === 'stag' && (e.chargeVx !== 0 || e.chargeVy !== 0)) {
    e.x += e.chargeVx * dt;
    e.y += e.chargeVy * dt;
    e.chargeVx *= 0.96;
    e.chargeVy *= 0.96;
    if (Math.hypot(e.chargeVx, e.chargeVy) < 30) {
      e.chargeVx = 0;
      e.chargeVy = 0;
      // A breather after every charge, so the telegraph never chains
      // back-to-back and the player always gets a fair window.
      e.chargeCooldown = 2.2;
    }
    return 'charging';
  }
  // Wisps drift toward the fire; bats weave; shades shamble straight.
  if (dKeeper < 130 && e.kind !== 'shade') {
    tx = k.x;
    ty = k.y;
  }
  const dx = tx - e.x;
  const dy = ty - e.y;
  const len = Math.hypot(dx, dy) || 1;
  const sp = e.speed;
  if (e.kind === 'bat') {
    const wob = Math.sin(time * 5 + e.phase) * 0.7;
    e.x += (dx / len) * sp * dt + (-dy / len) * wob * sp * dt * 0.5;
    e.y += (dy / len) * sp * dt + (dx / len) * wob * sp * dt * 0.5;
  } else {
    e.x += (dx / len) * sp * dt;
    e.y += (dy / len) * sp * dt;
  }
  // Close enough to gnaw the fire's stone ring, or to touch the Keeper.
  if (dFire < 66) return 'at-fire';
  if (dKeeper < e.radius + 15) return 'at-keeper';
  return 'hunting';
}

export function drawEnemy(ctx, e, time) {
  ctx.save();
  ctx.translate(e.x, e.y);
  if (e.kind === 'wisp') {
    const bob = Math.sin(time * 4 + e.phase) * 4;
    ctx.globalAlpha = 0.9;
    ctx.fillStyle = e.color;
    ctx.beginPath();
    ctx.moveTo(0, -14 + bob);
    ctx.quadraticCurveTo(11, -4 + bob, 8, 8 + bob);
    ctx.quadraticCurveTo(0, 13 + bob, -8, 8 + bob);
    ctx.quadraticCurveTo(-11, -4 + bob, 0, -14 + bob);
    ctx.fill();
    ctx.fillStyle = '#0a0618';
    ctx.beginPath();
    ctx.arc(-4, -3 + bob, 2, 0, Math.PI * 2);
    ctx.arc(4, -3 + bob, 2, 0, Math.PI * 2);
    ctx.fill();
  } else if (e.kind === 'bat') {
    const flap = Math.sin(time * 16 + e.phase) * 0.55;
    ctx.fillStyle = e.color;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(-16, -10 - flap * 12, -22, -2 - flap * 8);
    ctx.quadraticCurveTo(-10, 2, 0, 4);
    ctx.quadraticCurveTo(10, 2, 22, -2 - flap * 8);
    ctx.quadraticCurveTo(16, -10 - flap * 12, 0, 0);
    ctx.fill();
    ctx.fillStyle = '#2b0a1e';
    ctx.beginPath();
    ctx.arc(0, 1, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffe9f4';
    ctx.beginPath();
    ctx.arc(-2, 0, 1.4, 0, Math.PI * 2);
    ctx.arc(3, 0, 1.4, 0, Math.PI * 2);
    ctx.fill();
  } else if (e.kind === 'shade') {
    ctx.fillStyle = 'rgba(20, 40, 30, 0.9)';
    ctx.beginPath();
    ctx.ellipse(0, 4, e.radius + 2, e.radius * 0.62, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = e.color;
    ctx.beginPath();
    ctx.arc(-7, -4, 3.4, 0, Math.PI * 2);
    ctx.arc(7, -4, 3.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = e.color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-12, 8);
    ctx.quadraticCurveTo(0, 16, 12, 8);
    ctx.stroke();
  } else {
    // HOLLOW STAG — a giant antlered shadow, the frame's monster.
    // Scaled up from its v1 art so the silhouette dominates the frame.
    // Staged screenshots may push it further with e.stageScale — a
    // drawing-only override set by shots.js. The hitbox (radius 60)
    // and the fight never change, only the picture.
    const s = e.stageScale || STAG_SCALE;
    ctx.save();
    ctx.scale(s, s);
    const breathe = Math.sin(time * 2) * 3;
    ctx.fillStyle = '#120e26';
    ctx.beginPath();
    ctx.ellipse(0, 26 + breathe * 0.4, 46, 26, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1a1436';
    ctx.beginPath();
    ctx.ellipse(0, -6 + breathe, 26, 34, 0, 0, Math.PI * 2);
    ctx.fill();
    // Antlers, tipped with ember gold.
    ctx.strokeStyle = PALETTE.stagAntler;
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    for (const sg of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(sg * 12, -32 + breathe);
      ctx.quadraticCurveTo(sg * 30, -58 + breathe, sg * 44, -52 + breathe);
      ctx.moveTo(sg * 22, -46 + breathe);
      ctx.quadraticCurveTo(sg * 34, -66 + breathe, sg * 30, -74 + breathe);
      ctx.moveTo(sg * 12, -32 + breathe);
      ctx.quadraticCurveTo(sg * 8, -58 + breathe, sg * -2, -66 + breathe);
      ctx.stroke();
    }
    // Hollow eyes: two cold white pits.
    ctx.fillStyle = '#f4f6ff';
    ctx.beginPath();
    ctx.ellipse(-9, -14 + breathe, 4, 6, 0, 0, Math.PI * 2);
    ctx.ellipse(9, -14 + breathe, 4, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0a0618';
    ctx.beginPath();
    ctx.arc(-9, -14 + breathe, 1.8, 0, Math.PI * 2);
    ctx.arc(9, -14 + breathe, 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    // While the Stag telegraphs a charge, its eyes burn ember-red so
    // the warning reads even before the dashed line is noticed.
    if (e.telegraph > 0) {
      ctx.save();
      ctx.scale(s, s);
      const blink = 0.55 + 0.45 * Math.sin(time * 16);
      ctx.globalAlpha = blink;
      ctx.fillStyle = '#ff5a4e';
      ctx.beginPath();
      ctx.ellipse(-9, -14 + breathe, 5.5, 7.5, 0, 0, Math.PI * 2);
      ctx.ellipse(9, -14 + breathe, 5.5, 7.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
  // The hit flash is a white circle over the body — sized to the
  // DRAWN body, so a Stag flashing at 1.3-1.55x gets a flash as big
  // as its picture, not its 60px hitbox.
  if (e.flash > 0) {
    const flashR = e.kind === 'stag' ? (e.stageScale || STAG_SCALE) * e.radius + 2 : e.radius + 2;
    ctx.globalAlpha = 0.6;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, 0, flashR, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function drawEmberShot(ctx, s) {
  ctx.save();
  const glow = ctx.createRadialGradient(s.x, s.y, 1, s.x, s.y, 16);
  glow.addColorStop(0, 'rgba(255, 215, 106, 0.9)');
  glow.addColorStop(1, 'rgba(255, 122, 30, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(s.x - 16, s.y - 16, 32, 32);
  ctx.fillStyle = PALETTE.fireCore;
  ctx.beginPath();
  ctx.arc(s.x, s.y, KEEPER.emberRadius, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawPickup(ctx, p, time) {
  const bob = Math.sin(time * 6 + p.phase) * 3;
  ctx.save();
  ctx.translate(p.x, p.y + bob);
  const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, 22);
  glow.addColorStop(0, 'rgba(255, 176, 58, 0.55)');
  glow.addColorStop(1, 'rgba(255, 176, 58, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(-22, -22, 44, 44);
  ctx.fillStyle = PALETTE.fireMid;
  ctx.beginPath();
  ctx.moveTo(0, -8);
  ctx.quadraticCurveTo(7, 0, 0, 9);
  ctx.quadraticCurveTo(-7, 0, 0, -8);
  ctx.fill();
  ctx.fillStyle = PALETTE.fireCore;
  ctx.beginPath();
  ctx.arc(0, 0, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawPopup(ctx, p) {
  const age = p.age / p.life;
  // Popups rise from the kill and never drift into the sky or the HUD:
  // clamp the drawn position into the ground band of the frame.
  // v2: 30px type with a dark outline, so a +250 reads at thumbnail
  // size even over the fire's bright glow.
  const px = clamp(p.x, 90, 1190);
  const py = Math.max(p.y - age * 34, POPUP_MIN_Y);
  ctx.save();
  ctx.globalAlpha = 1 - age * age;
  ctx.font = 'bold 30px "Trebuchet MS", Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.lineWidth = 4;
  ctx.strokeStyle = 'rgba(4, 8, 20, 0.85)';
  ctx.shadowColor = 'rgba(4, 8, 20, 0.9)';
  ctx.shadowBlur = 6;
  ctx.shadowOffsetY = 2;
  ctx.strokeText(p.text, px, py);
  ctx.fillStyle = p.color || '#ffd76a';
  ctx.fillText(p.text, px, py);
  ctx.restore();
}
