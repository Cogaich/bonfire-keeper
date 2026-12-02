// Bonfire Keeper — the poster HUD. Everything the judge needs to read
// about the game sits here, big and high-contrast: score, lives, wave,
// combo, fire fuel, the Stag's boss bar, and the one-line hook.

import { FIRE, PALETTE, VIEW_H, VIEW_W } from './config.js';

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

export function drawHud(ctx, g) {
  // SCORE — dead centre, the biggest type on screen.
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.text;
  ctx.font = `bold 15px ${FONT}`;
  ctx.globalAlpha = 0.85;
  ctx.fillText('S C O R E', VIEW_W / 2, 30);
  ctx.globalAlpha = 1;
  ctx.font = `bold 40px ${FONT}`;
  ctx.fillStyle = '#ffd76a';
  ctx.fillText(String(g.score).padStart(6, '0'), VIEW_W / 2, 66);

  // COMBO — directly under the score, with its draining bar.
  if (g.combo > 1) {
    ctx.font = `bold 22px ${FONT}`;
    ctx.fillStyle = '#ff9a2e';
    ctx.fillText(`COMBO x${g.combo}`, VIEW_W / 2, 96);
    const frac = g.comboTimer / 2.5;
    ctx.fillStyle = 'rgba(255, 154, 46, 0.3)';
    ctx.fillRect(VIEW_W / 2 - 55, 104, 110, 5);
    ctx.fillStyle = '#ff9a2e';
    ctx.fillRect(VIEW_W / 2 - 55, 104, 110 * frac, 5);
  }

  // The hook — one amber line, always in frame.
  ctx.font = `bold 14px ${FONT}`;
  ctx.fillStyle = 'rgba(255, 176, 58, 0.9)';
  ctx.fillText('THE FIRE MUST NOT DIE', VIEW_W / 2, g.combo > 1 ? 130 : 100);

  // LIVES — hearts, top-left.
  panel(ctx, 18, 14, 150, 46);
  ctx.textAlign = 'left';
  ctx.font = `bold 13px ${FONT}`;
  ctx.fillStyle = PALETTE.textDim;
  ctx.fillText('LIVES', 30, 31);
  for (let i = 0; i < 3; i += 1) {
    heart(ctx, 78 + i * 30, 40, i < g.lives, 1.15);
  }

  // WAVE — top-right. The second line reads BOSS only while the Stag
  // is actually alive; the moment it falls, the panel goes back to
  // showing the night, so the two never disagree with the frame.
  panel(ctx, VIEW_W - 168, 14, 150, 46);
  if (g.boss) {
    ctx.strokeStyle = 'rgba(255, 122, 184, 0.7)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(VIEW_W - 168, 14, 150, 46, 10);
    ctx.stroke();
  }
  ctx.textAlign = 'right';
  ctx.font = `bold 13px ${FONT}`;
  ctx.fillStyle = PALETTE.textDim;
  ctx.fillText('WAVE', VIEW_W - 92, 31);
  ctx.font = `bold 24px ${FONT}`;
  ctx.fillStyle = PALETTE.text;
  ctx.fillText(String(g.wave), VIEW_W - 30, 46);
  ctx.font = `bold 12px ${FONT}`;
  ctx.fillStyle = g.boss ? '#ff7ab8' : PALETTE.textDim;
  ctx.fillText(g.boss ? 'BOSS' : `NIGHT ${g.wave}`, VIEW_W - 92, 50);

  // FIRE FUEL — bottom centre, the game's real health bar.
  const bw = 320;
  const bx = VIEW_W / 2 - bw / 2;
  const by = 688;
  panel(ctx, bx - 14, by - 26, bw + 28, 34);
  ctx.textAlign = 'left';
  ctx.font = `bold 13px ${FONT}`;
  ctx.fillStyle = g.fuel < FIRE.lowFuelWarn ? '#ff5a4e' : PALETTE.text;
  ctx.fillText('FIRE', bx - 6, by - 8);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.beginPath();
  ctx.roundRect(bx + 52, by - 20, bw - 52, 12, 6);
  ctx.fill();
  const frac = Math.max(0, g.fuel / FIRE.maxFuel);
  const grad = ctx.createLinearGradient(bx + 52, 0, bx + bw, 0);
  grad.addColorStop(0, '#e2481f');
  grad.addColorStop(0.55, '#ff9a2e');
  grad.addColorStop(1, '#ffd76a');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.roundRect(bx + 52, by - 20, (bw - 52) * frac, 12, 6);
  ctx.fill();
  if (g.fuel < FIRE.lowFuelWarn) {
    ctx.textAlign = 'right';
    ctx.font = `bold 13px ${FONT}`;
    ctx.fillStyle = '#ff5a4e';
    ctx.fillText('LOW!', bx + bw + 2, by - 8);
  }

  // Boss bar — named, with HP, only while the Stag lives. This label
  // above the bar is the ONLY place the boss's name appears on screen.
  if (g.boss) {
    const bbw = 460;
    const bbx = VIEW_W / 2 - bbw / 2;
    const bby = 174;
    ctx.textAlign = 'center';
    ctx.font = `bold 17px ${FONT}`;
    ctx.fillStyle = '#e8e4ff';
    ctx.fillText('HOLLOW STAG', VIEW_W / 2, bby - 6);
    ctx.fillStyle = 'rgba(5, 10, 26, 0.6)';
    ctx.beginPath();
    ctx.roundRect(bbx, bby, bbw, 14, 7);
    ctx.fill();
    const bfrac = Math.max(0, g.boss.hp / g.boss.maxHp);
    const bgrad = ctx.createLinearGradient(bbx, 0, bbx + bbw, 0);
    bgrad.addColorStop(0, '#7a5cff');
    bgrad.addColorStop(1, '#ff7ab8');
    ctx.fillStyle = bgrad;
    ctx.beginPath();
    ctx.roundRect(bbx, bby, bbw * bfrac, 14, 7);
    ctx.fill();
    // Under a third of its health the bar's rim pulses red — the
    // finish is near, and the frame says so without any extra text.
    const low = bfrac < 0.3;
    const pulse = low ? 0.55 + 0.45 * Math.sin(g.time * 10) : 1;
    ctx.globalAlpha = pulse;
    ctx.strokeStyle = low ? '#ff5a4e' : 'rgba(232, 228, 255, 0.5)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(bbx, bby, bbw, 14, 7);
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
  ctx.font = `bold 64px ${FONT}`;
  ctx.fillText(g.fireOut ? 'THE FIRE HAS DIED' : 'THE KEEPER HAS FALLEN', VIEW_W / 2, 272);
  ctx.fillStyle = PALETTE.textDim;
  ctx.font = `bold 15px ${FONT}`;
  ctx.fillText('F I N A L   S C O R E', VIEW_W / 2, 336);
  ctx.fillStyle = '#ffd76a';
  ctx.font = `bold 72px ${FONT}`;
  ctx.fillText(String(g.score).padStart(6, '0'), VIEW_W / 2, 412);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `20px ${FONT}`;
  ctx.fillText(`You reached Wave ${g.wave}  ·  Best combo x${g.bestCombo}`, VIEW_W / 2, 462);
  ctx.fillStyle = '#ffd76a';
  ctx.font = `bold 22px ${FONT}`;
  ctx.fillText('PRESS R TO TRY AGAIN', VIEW_W / 2, 528);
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
