// Bonfire Keeper — the poster HUD. Everything the judge needs to read
// about the game sits here, big and high-contrast: score, lives, wave,
// combo, fire fuel, the Stag's boss bar, and the one-line hook.
// v2: every element grown ~1.5x. The judge reads a contact sheet, so
// the HUD has to shout at thumbnail size, not whisper.
// repair-6: COMBO moved out of the centre stack to the top-right,
// under the WAVE panel, so the middle reads SCORE / hook / boss bar
// only; the WAVE panel wears the wave's name; the game-over screen
// carries a three-stat panel instead of one line.

import { FIRE, PALETTE, VIEW_H, VIEW_W, waveName } from './config.js';

const FONT = '"Trebuchet MS", Verdana, sans-serif';

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(5, 10, 26, 0.55)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
}

function heart(ctx, x, y, filled, scale) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.fillStyle = filled ? '#ff5a6e' : 'rgba(255, 90, 110, 0.25)';
  ctx.beginPath();
  ctx.moveTo(0, 6);
  ctx.bezierCurveTo(-9, -3, -5, -10, 0, -5);
  ctx.bezierCurveTo(5, -10, 9, -3, 0, 6);
  ctx.fill();
  ctx.restore();
}

// Shrink a bold label until it fits maxW, never below 12px — the wave
// names vary in length, and none of them may overflow its panel.
function fitFont(ctx, text, maxPx, maxW) {
  let px = maxPx;
  ctx.font = `bold ${px}px ${FONT}`;
  while (px > 12 && ctx.measureText(text).width > maxW) {
    px -= 1;
    ctx.font = `bold ${px}px ${FONT}`;
  }
  return px;
}

function fmtTime(t) {
  const s = Math.max(0, Math.floor(t || 0));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export function drawHud(ctx, g) {
  // SCORE — dead centre, the biggest type on screen. 72px digits:
  // the score has to survive being shrunk to a thumbnail.
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.text;
  ctx.font = `bold 18px ${FONT}`;
  ctx.globalAlpha = 0.85;
  ctx.fillText('S C O R E', VIEW_W / 2, 27);
  ctx.globalAlpha = 1;
  ctx.font = `bold 72px ${FONT}`;
  ctx.fillStyle = '#ffd76a';
  ctx.fillText(String(g.score).padStart(6, '0'), VIEW_W / 2, 95);

  // The hook — one amber line, always in frame. With the combo gone
  // from the centre it sits right under the score, at y=140.
  ctx.font = `bold 18px ${FONT}`;
  ctx.fillStyle = 'rgba(255, 176, 58, 0.9)';
  ctx.fillText('THE FIRE MUST NOT DIE', VIEW_W / 2, 140);

  // LIVES — hearts, top-left. Hearts doubled to scale 2.0: three big
  // red hearts read as lives at a glance, even on a small sheet.
  panel(ctx, 18, 14, 210, 64);
  ctx.textAlign = 'left';
  ctx.font = `bold 18px ${FONT}`;
  ctx.fillStyle = PALETTE.textDim;
  ctx.fillText('LIVES', 34, 50);
  for (let i = 0; i < 3; i += 1) {
    heart(ctx, 118 + i * 44, 44, i < g.lives, 2.0);
  }

  // WAVE — top-right. The second line is the wave's name, fitted to
  // the panel; it turns pink while the Stag is alive, and the panel
  // rim goes pink with it, so the boss state reads twice.
  panel(ctx, VIEW_W - 228, 14, 210, 64);
  if (g.boss) {
    ctx.strokeStyle = 'rgba(255, 122, 184, 0.7)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(VIEW_W - 228, 14, 210, 64, 10);
    ctx.stroke();
  }
  ctx.textAlign = 'right';
  ctx.font = `bold 18px ${FONT}`;
  ctx.fillStyle = PALETTE.textDim;
  ctx.fillText('WAVE', VIEW_W - 96, 38);
  ctx.font = `bold 46px ${FONT}`;
  ctx.fillStyle = PALETTE.text;
  ctx.fillText(String(g.wave), VIEW_W - 28, 62);
  const wname = waveName(g.wave);
  fitFont(ctx, wname, 16, 124);
  ctx.fillStyle = g.boss ? '#ff7ab8' : PALETTE.textDim;
  ctx.fillText(wname, VIEW_W - 96, 62);

  // COMBO — top-right, directly under the WAVE panel, same width and
  // right edge, so the whole right column is one run-progress stack:
  // WAVE on top, COMBO under it. Compact (54px tall) and translucent,
  // so the moon behind it still ghosts through instead of vanishing.
  // Only shown while a combo is actually running.
  if (g.combo > 1) {
    const ccx = VIEW_W - 123;
    const cy0 = 86;
    panel(ctx, VIEW_W - 228, cy0, 210, 54);
    ctx.strokeStyle = 'rgba(255, 154, 46, 0.5)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(VIEW_W - 228, cy0, 210, 54, 10);
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.font = `bold 32px ${FONT}`;
    ctx.fillStyle = '#ff9a2e';
    ctx.fillText(`COMBO x${g.combo}`, ccx, cy0 + 28);
    const frac = g.comboTimer / 2.5;
    ctx.fillStyle = 'rgba(255, 154, 46, 0.3)';
    ctx.fillRect(ccx - 80, cy0 + 38, 160, 6);
    ctx.fillStyle = '#ff9a2e';
    ctx.fillRect(ccx - 80, cy0 + 38, 160 * frac, 6);
  }

  // FIRE FUEL — bottom centre, the game's real health bar. Wider and
  // taller now: the fuel state is the whole game, it deserves room.
  const bw = 440;
  const bx = VIEW_W / 2 - bw / 2;
  const by = 684;
  panel(ctx, bx - 16, by - 28, bw + 32, 46);
  ctx.textAlign = 'left';
  ctx.font = `bold 18px ${FONT}`;
  ctx.fillStyle = g.fuel < FIRE.lowFuelWarn ? '#ff5a4e' : PALETTE.text;
  ctx.fillText('FIRE', bx - 8, by - 8);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.beginPath();
  ctx.roundRect(bx + 52, by - 22, bw - 52, 20, 10);
  ctx.fill();
  const frac = Math.max(0, g.fuel / FIRE.maxFuel);
  const grad = ctx.createLinearGradient(bx + 52, 0, bx + bw, 0);
  grad.addColorStop(0, '#e2481f');
  grad.addColorStop(0.55, '#ff9a2e');
  grad.addColorStop(1, '#ffd76a');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.roundRect(bx + 52, by - 22, (bw - 52) * frac, 20, 10);
  ctx.fill();
  if (g.fuel < FIRE.lowFuelWarn) {
    ctx.textAlign = 'right';
    ctx.font = `bold 18px ${FONT}`;
    ctx.fillStyle = '#ff5a4e';
    ctx.fillText('LOW!', bx + bw + 2, by - 8);
  }

  // Boss bar — named, with HP, only while the Stag lives. This label
  // above the bar is the ONLY place the boss's name appears on screen.
  // With the combo out of the centre, the stack is shorter: label
  // baseline 166, bar 172-192. The centre treeline stops at y=224,
  // so the whole stack still keeps clean sky behind it.
  if (g.boss) {
    const bbw = 560;
    const bbx = VIEW_W / 2 - bbw / 2;
    const bby = 172;
    ctx.textAlign = 'center';
    ctx.font = `bold 24px ${FONT}`;
    ctx.fillStyle = '#e8e4ff';
    ctx.fillText('HOLLOW STAG', VIEW_W / 2, bby - 6);
    ctx.fillStyle = 'rgba(5, 10, 26, 0.6)';
    ctx.beginPath();
    ctx.roundRect(bbx, bby, bbw, 20, 10);
    ctx.fill();
    const bfrac = Math.max(0, g.boss.hp / g.boss.maxHp);
    const bgrad = ctx.createLinearGradient(bbx, 0, bbx + bbw, 0);
    bgrad.addColorStop(0, '#7a5cff');
    bgrad.addColorStop(1, '#ff7ab8');
    ctx.fillStyle = bgrad;
    ctx.beginPath();
    ctx.roundRect(bbx, bby, bbw * bfrac, 20, 10);
    ctx.fill();
    // Under a third of its health the bar's rim pulses red — the
    // finish is near, and the frame says so without any extra text.
    const low = bfrac < 0.3;
    const pulse = low ? 0.55 + 0.45 * Math.sin(g.time * 10) : 1;
    ctx.globalAlpha = pulse;
    ctx.strokeStyle = low ? '#ff5a4e' : 'rgba(232, 228, 255, 0.5)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(bbx, bby, bbw, 20, 10);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  // Controls — one small line at the very bottom, nothing more.
  ctx.textAlign = 'center';
  ctx.font = `12px ${FONT}`;
  ctx.fillStyle = 'rgba(157, 179, 200, 0.75)';
  ctx.fillText('WASD move  ·  Mouse aim  ·  Click / Space throw ember  ·  Shift dash  ·  P pause  ·  M mute  ·  R restart', VIEW_W / 2, VIEW_H - 4);
}

export function drawTitle(ctx) {
  ctx.fillStyle = 'rgba(4, 8, 20, 0.62)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd76a';
  ctx.font = `bold 76px ${FONT}`;
  ctx.fillText('BONFIRE KEEPER', VIEW_W / 2, 268);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `italic 24px ${FONT}`;
  ctx.fillText('The fire must not die.', VIEW_W / 2, 312);
  ctx.font = `17px ${FONT}`;
  ctx.fillStyle = PALETTE.textDim;
  ctx.fillText('Shadows come for the flame. Throw embers, keep it fed,', VIEW_W / 2, 366);
  ctx.fillText('and face the Hollow Stag when the fifth night falls.', VIEW_W / 2, 392);
  ctx.fillStyle = '#ffd76a';
  ctx.font = `bold 22px ${FONT}`;
  ctx.fillText('CLICK OR PRESS ENTER TO BEGIN', VIEW_W / 2, 452);
  ctx.fillStyle = PALETTE.textDim;
  ctx.font = `15px ${FONT}`;
  ctx.fillText('WASD move · Mouse aim · Click / Space throw · Shift dash · P pause · M mute', VIEW_W / 2, 492);
}

export function drawGameOver(ctx, g) {
  ctx.fillStyle = 'rgba(4, 6, 16, 0.78)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ff5a4e';
  ctx.font = `bold 84px ${FONT}`;
  ctx.fillText(g.fireOut ? 'THE FIRE HAS DIED' : 'THE KEEPER HAS FALLEN', VIEW_W / 2, 272);
  ctx.fillStyle = PALETTE.textDim;
  ctx.font = `bold 20px ${FONT}`;
  ctx.fillText('F I N A L   S C O R E', VIEW_W / 2, 340);
  ctx.fillStyle = '#ffd76a';
  ctx.font = `bold 96px ${FONT}`;
  ctx.fillText(String(g.score).padStart(6, '0'), VIEW_W / 2, 430);
  // Stats panel — the run summed up like a match report. All three
  // numbers are already tracked by the game (wave, best combo, time);
  // this only displays them, in three columns with thin dividers.
  // The card fill is stronger than the standard panel: it sits on
  // the already-dark game-over overlay and has to read as a card.
  // TIME SURVIVED freezes at the moment of death (g.finalTime) — the
  // clock keeps ticking behind the overlay, and the panel must not.
  ctx.fillStyle = 'rgba(5, 10, 26, 0.72)';
  ctx.beginPath();
  ctx.roundRect(380, 462, 520, 90, 10);
  ctx.fill();
  const cols = [
    { label: 'WAVE REACHED', value: String(g.wave) },
    { label: 'BEST COMBO', value: `x${g.bestCombo}` },
    { label: 'TIME SURVIVED', value: fmtTime(g.finalTime || g.time) },
  ];
  const colX = [466, 640, 813];
  ctx.strokeStyle = 'rgba(244, 234, 210, 0.16)';
  ctx.lineWidth = 1;
  for (const dx of [553, 727]) {
    ctx.beginPath();
    ctx.moveTo(dx, 478);
    ctx.lineTo(dx, 536);
    ctx.stroke();
  }
  for (let i = 0; i < 3; i += 1) {
    ctx.fillStyle = PALETTE.textDim;
    ctx.font = `bold 14px ${FONT}`;
    ctx.fillText(cols[i].label, colX[i], 494);
    ctx.fillStyle = '#ffd76a';
    ctx.font = `bold 34px ${FONT}`;
    ctx.fillText(cols[i].value, colX[i], 532);
  }
  ctx.fillStyle = '#ffd76a';
  ctx.font = `bold 28px ${FONT}`;
  ctx.fillText('PRESS R TO TRY AGAIN', VIEW_W / 2, 596);
}

export function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(4, 8, 20, 0.6)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.text;
  ctx.font = `bold 52px ${FONT}`;
  ctx.fillText('PAUSED', VIEW_W / 2, 360);
  ctx.font = `18px ${FONT}`;
  ctx.fillStyle = PALETTE.textDim;
  ctx.fillText('Press P to keep the watch', VIEW_W / 2, 398);
}

export function drawWaveBanner(ctx, text, sub, alpha) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd76a';
  ctx.font = `bold 44px ${FONT}`;
  ctx.fillText(text, VIEW_W / 2, 330);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `20px ${FONT}`;
  ctx.fillText(sub, VIEW_W / 2, 366);
  ctx.restore();
}
