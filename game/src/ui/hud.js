// The broadcast overlay: the scoreboard with both clubs, the score, the match clock and the half;
// the possession bar; the human player's card with stamina and the kick power meter; the radar
// of the whole pitch; the tactic in use; the event ticker and the big banners (GOAL!, CORNER).
import { PITCH, TACTICS, VIEW } from '../config.js';
import { clockText } from '../sim/referee.js';

function panel(ctx, x, y, w, h, r = 8, fill = 'rgba(8,12,26,0.84)') {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
}

/** Scoreboard, top left: club chips, short names, score, clock and half. */
export function drawScoreboard(ctx, world, flash) {
  const [a, b] = world.clubs;
  const x = 22;
  const y = 18;
  panel(ctx, x, y, 372, 46, 9);
  ctx.fillStyle = a.shirt;
  ctx.fillRect(x + 10, y + 10, 8, 26);
  ctx.fillStyle = b.shirt;
  ctx.fillRect(x + 226, y + 10, 8, 26);
  ctx.font = 'bold 22px Trebuchet MS, Verdana, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(a.short, x + 26, y + 24);
  ctx.fillText(b.short, x + 242, y + 24);
  panel(ctx, x + 92, y + 6, 124, 34, 6, flash > 0 && Math.floor(flash * 6) % 2 ? '#ffd23f' : '#f4f6fb');
  ctx.fillStyle = '#0b1224';
  ctx.font = 'bold 26px Trebuchet MS, Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${world.score[0]}  -  ${world.score[1]}`, x + 154, y + 24);
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 20px Consolas, Menlo, monospace';
  ctx.fillText(clockText(world), x + 334, y + 17);
  ctx.fillStyle = '#9fb2d8';
  ctx.font = 'bold 11px Verdana, sans-serif';
  ctx.fillText(world.phase === 'fulltime' ? 'FULL TIME' : world.half === 1 ? '1ST HALF' : '2ND HALF', x + 334, y + 35);
}

/** Possession bar under the scoreboard. */
export function drawPossession(ctx, world) {
  const share = world.stats.possessionShare(0);
  const x = 22;
  const y = 70;
  const w = 372;
  panel(ctx, x, y, w, 20, 6);
  ctx.fillStyle = world.clubs[0].shirt;
  ctx.fillRect(x + 84, y + 7, (w - 128) * share, 6);
  ctx.fillStyle = world.clubs[1].shirt;
  ctx.fillRect(x + 84 + (w - 128) * share, y + 7, (w - 128) * (1 - share), 6);
  ctx.fillStyle = '#dfe7ff';
  ctx.font = 'bold 11px Verdana, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(`${Math.round(share * 100)}% POSS`, x + 8, y + 10);
  ctx.textAlign = 'right';
  ctx.fillText(`${Math.round((1 - share) * 100)}%`, x + w - 10, y + 10);
}

/** The radar: the whole pitch from above, both teams as dots, the ball in white. */
export function drawRadar(ctx, world) {
  const w = 230;
  const h = (w * PITCH.width) / PITCH.length;
  const x = VIEW.width / 2 - w / 2;
  const y = VIEW.height - h - 16;
  panel(ctx, x - 8, y - 8, w + 16, h + 16, 8, 'rgba(8,12,26,0.7)');
  ctx.fillStyle = 'rgba(60,150,70,0.55)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = 'rgba(255,255,255,0.6)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x, y, w, h);
  ctx.beginPath();
  ctx.moveTo(x + w / 2, y);
  ctx.lineTo(x + w / 2, y + h);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x + w / 2, y + h / 2, (PITCH.circleRadius / PITCH.length) * w, 0, Math.PI * 2);
  ctx.stroke();
  const bw = (PITCH.boxDepth / PITCH.length) * w;
  const bh = ((PITCH.boxHalfWidth * 2) / PITCH.width) * h;
  ctx.strokeRect(x, y + h / 2 - bh / 2, bw, bh);
  ctx.strokeRect(x + w - bw, y + h / 2 - bh / 2, bw, bh);
  ctx.fillStyle = '#ffffff';
  const gh = ((PITCH.goalHalfWidth * 2) / PITCH.width) * h;
  ctx.fillRect(x - 3, y + h / 2 - gh / 2, 3, gh);
  ctx.fillRect(x + w, y + h / 2 - gh / 2, 3, gh);
  const map = (px, py) => [x + ((px + PITCH.halfLength) / PITCH.length) * w, y + ((py + PITCH.halfWidth) / PITCH.width) * h];
  for (const p of world.players) {
    const [mx, my] = map(p.x, p.y);
    ctx.fillStyle = p.role === 'GK' ? world.clubs[p.team].keeper : world.clubs[p.team].shirt;
    ctx.beginPath();
    ctx.arc(mx, my, p === world.controlled ? 4.5 : 3.2, 0, Math.PI * 2);
    ctx.fill();
    if (p === world.controlled) {
      ctx.strokeStyle = '#ffe14d';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }
  const [bx, by] = map(world.ball.x, world.ball.y);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(bx, by, 2.6, 0, Math.PI * 2);
  ctx.fill();
}

/** The human player's card: number, name, stamina and the charging power meter. */
export function drawPlayerCard(ctx, world, charge, chargeKind) {
  const p = world.controlled;
  if (!p) return;
  const x = 22;
  const y = VIEW.height - 92;
  panel(ctx, x, y, 270, 74, 9);
  ctx.fillStyle = world.clubs[p.team].shirt;
  ctx.beginPath();
  ctx.roundRect(x + 10, y + 10, 46, 54, 6);
  ctx.fill();
  ctx.fillStyle = world.clubs[p.team].number;
  ctx.font = 'bold 26px Trebuchet MS, Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(p.number), x + 33, y + 38);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 16px Trebuchet MS, Verdana, sans-serif';
  ctx.fillText(p.name.toUpperCase(), x + 66, y + 18);
  ctx.fillStyle = '#8fa3cc';
  ctx.font = 'bold 10px Verdana, sans-serif';
  ctx.fillText('STAMINA', x + 66, y + 37);
  ctx.fillText(chargeKind ? chargeKind.toUpperCase() : 'POWER', x + 66, y + 56);
  bar(ctx, x + 130, y + 32, 128, 9, p.stamina, p.stamina > 0.35 ? '#5fe07a' : '#ff6a4d');
  bar(ctx, x + 130, y + 51, 128, 9, charge, charge > 0.88 ? '#ff5a3c' : '#ffd23f');
}

function bar(ctx, x, y, w, h, v, color) {
  ctx.fillStyle = '#1f2a44';
  ctx.fillRect(x, y, w, h);
  const g = ctx.createLinearGradient(x, 0, x + w, 0);
  g.addColorStop(0, color);
  g.addColorStop(1, '#ffffff');
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w * Math.max(0, Math.min(1, v)), h);
}

/** Top right: both clubs' tactics, and the press call when it is on. */
export function drawTactics(ctx, world) {
  const x = VIEW.width - 252;
  const y = 18;
  panel(ctx, x, y, 230, 46, 9);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 11px Verdana, sans-serif';
  for (const t of [0, 1]) {
    ctx.fillStyle = world.clubs[t].shirt;
    ctx.fillRect(x + 12, y + 10 + t * 18, 6, 10);
    ctx.fillStyle = '#dfe7ff';
    ctx.fillText(`${world.clubs[t].short}  ${TACTICS[world.tactics[t]].label}${world.callPress[t] > 0 ? '  + PRESS!' : ''}`, x + 26, y + 15 + t * 18);
  }
}

/** Recent events, newest on top, fading out. */
export function drawTicker(ctx, world) {
  let y = VIEW.height - 120;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 14px Trebuchet MS, Verdana, sans-serif';
  for (const line of world.tickerLines) {
    const w = ctx.measureText(line.text).width + 22;
    ctx.globalAlpha = Math.min(1, line.time);
    panel(ctx, VIEW.width - 22 - w, y - 13, w, 26, 6);
    ctx.fillStyle = line.color;
    ctx.fillText(line.text, VIEW.width - 33, y);
    ctx.globalAlpha = 1;
    y -= 32;
  }
}

/** A banner across the middle: GOAL!, CORNER, HALF TIME, with its second line. */
export function drawBanner(ctx, world) {
  const b = world.banner;
  if (!b) return;
  const big = b.text === 'GOAL!';
  const y = big ? VIEW.height * 0.36 : 132;
  const h = big ? 120 : 54;
  const color = b.team !== undefined ? world.clubs[b.team].shirt : '#ffd23f';
  ctx.save();
  ctx.globalAlpha = Math.min(1, b.time * 2);
  const g = ctx.createLinearGradient(0, 0, VIEW.width, 0);
  g.addColorStop(0, 'rgba(8,12,26,0)');
  g.addColorStop(0.25, 'rgba(8,12,26,0.85)');
  g.addColorStop(0.75, 'rgba(8,12,26,0.85)');
  g.addColorStop(1, 'rgba(8,12,26,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, y - h / 2, VIEW.width, h);
  ctx.fillStyle = color;
  ctx.fillRect(VIEW.width * 0.25, y - h / 2, VIEW.width * 0.5, 4);
  ctx.fillRect(VIEW.width * 0.25, y + h / 2 - 4, VIEW.width * 0.5, 4);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `italic 900 ${big ? 78 : 30}px Impact, Trebuchet MS, sans-serif`;
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = color;
  ctx.lineWidth = big ? 5 : 2;
  const scale = big ? 1 + Math.max(0, b.time - (3.2 - 0.25)) * 2 : 1;
  ctx.translate(VIEW.width / 2, y - (big ? 14 : 6));
  ctx.scale(scale, scale);
  ctx.strokeText(b.text, 0, 0);
  ctx.fillText(b.text, 0, 0);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  if (b.sub) {
    ctx.font = `bold ${big ? 22 : 14}px Trebuchet MS, Verdana, sans-serif`;
    ctx.fillStyle = '#ffe9b0';
    ctx.fillText(b.sub, VIEW.width / 2, y + (big ? 40 : 16));
  }
  ctx.restore();
}

/** Every piece of the overlay for a match in play. */
export function drawHud(ctx, world, view) {
  drawScoreboard(ctx, world, view.goalFlash || 0);
  drawPossession(ctx, world);
  drawTactics(ctx, world);
  drawRadar(ctx, world);
  const last = world.lastKick && world.lastKick.team === world.humanTeam ? world.lastKick : null;
  const charge = view.charge || (last ? last.power : 0);
  if (world.humanTeam >= 0) drawPlayerCard(ctx, world, charge, view.charge ? view.chargeKind : last && last.kind);
  drawTicker(ctx, world);
  drawBanner(ctx, world);
  if (world.hint && world.humanTeam >= 0) drawHint(ctx, world.hint);
}

/** A line telling the human what to press while his side waits to take a kick. */
function drawHint(ctx, text) {
  ctx.font = 'bold 15px Trebuchet MS, Verdana, sans-serif';
  const w = ctx.measureText(text).width + 30;
  panel(ctx, VIEW.width / 2 - w / 2, 472, w, 32, 8, 'rgba(255,210,63,0.92)');
  ctx.fillStyle = '#1a1204';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, VIEW.width / 2, 489);
}
