// The screens around the match: the title with club, tactic and match length choices and the
// controls; the pause card; and the full-time report with the final score, the scorers and the
// match statistics side by side.
import { MATCH, TACTICS, VIEW } from '../config.js';
import { CLUBS } from '../sim/teams.js';

function shade(ctx, alpha) {
  ctx.fillStyle = `rgba(5,8,18,${alpha})`;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
}

function card(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(10,16,34,0.92)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,210,63,0.6)';
  ctx.lineWidth = 2;
  ctx.stroke();
}

/** The game's name in its lantern-gold lettering. */
export function drawLogo(ctx, x, y, size) {
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `italic 900 ${size}px Impact, Trebuchet MS, sans-serif`;
  ctx.lineWidth = size / 9;
  ctx.strokeStyle = '#1a0f02';
  ctx.strokeText('LANTERN CUP', x, y);
  const g = ctx.createLinearGradient(0, y - size / 2, 0, y + size / 2);
  g.addColorStop(0, '#fff3b0');
  g.addColorStop(0.5, '#ffc93c');
  g.addColorStop(1, '#ff8a1f');
  ctx.fillStyle = g;
  ctx.fillText('LANTERN CUP', x, y);
  ctx.font = `bold ${size * 0.27}px Trebuchet MS, Verdana, sans-serif`;
  ctx.fillStyle = '#e9f1ff';
  ctx.fillText('F O O T B A L L', x, y + size * 0.7);
}

/** Title: pick a club, a tactic and the match length, read the controls, kick off. */
export function drawTitle(ctx, menu, time) {
  shade(ctx, 0.55);
  drawLogo(ctx, VIEW.width / 2, 118, 92);
  card(ctx, 250, 215, 780, 300);
  const rows = [
    ['YOUR CLUB', CLUBS[menu.team].name],
    ['OPPONENT', CLUBS[1 - menu.team].name],
    ['TACTIC', TACTICS[menu.tactic].label],
    ['MATCH LENGTH', `${MATCH.minuteChoices[menu.minutes]} min`],
  ];
  ctx.textBaseline = 'middle';
  rows.forEach(([label, value], i) => {
    const y = 255 + i * 46;
    const on = menu.row === i;
    if (on) {
      ctx.fillStyle = 'rgba(255,210,63,0.16)';
      ctx.fillRect(270, y - 19, 740, 38);
    }
    ctx.textAlign = 'left';
    ctx.fillStyle = on ? '#ffd23f' : '#90a3cc';
    ctx.font = 'bold 15px Verdana, sans-serif';
    ctx.fillText(label, 296, y);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 22px Trebuchet MS, Verdana, sans-serif';
    ctx.fillText(i === 1 ? value : `◀  ${value}  ▶`, 760, y);
    if (i < 2) {
      ctx.fillStyle = CLUBS[i === 0 ? menu.team : 1 - menu.team].shirt;
      ctx.fillRect(600, y - 12, 10, 24);
    }
  });
  const blink = Math.sin(time * 5) > -0.3;
  ctx.textAlign = 'center';
  ctx.font = 'bold 22px Trebuchet MS, Verdana, sans-serif';
  ctx.fillStyle = blink ? '#ffd23f' : '#c9a33a';
  ctx.fillText('PRESS ENTER OR CLICK TO KICK OFF', VIEW.width / 2, 482);
  drawControls(ctx, 250, 540);
}

/** The controls, in two columns. */
export function drawControls(ctx, x, y) {
  card(ctx, x, y, 780, 150);
  const left = [
    ['WASD / Arrows', 'run'],
    ['Shift', 'sprint · with pass: through ball'],
    ['Space / J (hold)', 'pass, charged'],
    ['L (hold)', 'lofted ball over the top'],
    ['K (hold)', 'shoot: hold longer, it rises'],
  ];
  const right = [
    ['Left click (hold)', 'pass to the mouse point'],
    ['Right click (hold)', 'shoot at the mouse point'],
    ['J / K without ball', 'tackle / slide'],
    ['Q  ·  E', 'switch player  ·  call a press'],
    ['1 2 3  ·  P', 'tactic  ·  pause'],
  ];
  ctx.textBaseline = 'middle';
  for (const [col, list] of [[0, left], [1, right]]) {
    list.forEach(([key, what], i) => {
      const cx = x + 26 + col * 390;
      const cy = y + 22 + i * 26;
      ctx.textAlign = 'left';
      ctx.fillStyle = '#ffd23f';
      ctx.font = 'bold 13px Verdana, sans-serif';
      ctx.fillText(key, cx, cy);
      ctx.fillStyle = '#e4ebff';
      ctx.font = '13px Verdana, sans-serif';
      ctx.fillText(what, cx + 158, cy);
    });
  }
}

export function drawPause(ctx) {
  shade(ctx, 0.5);
  drawLogo(ctx, VIEW.width / 2, 150, 64);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px Trebuchet MS, Verdana, sans-serif';
  ctx.fillText('PAUSED', VIEW.width / 2, 250);
  ctx.font = '16px Verdana, sans-serif';
  ctx.fillStyle = '#c4d0ee';
  ctx.fillText('P to play on  ·  Esc to quit to the title', VIEW.width / 2, 290);
  drawControls(ctx, 250, 340);
}

/** Full time: the result, who scored and when, and the match statistics. */
export function drawFullTime(ctx, world, time) {
  shade(ctx, 0.62);
  const [a, b] = world.clubs;
  card(ctx, 240, 70, 800, 590);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'italic 900 44px Impact, Trebuchet MS, sans-serif';
  ctx.fillText('FULL TIME', VIEW.width / 2, 116);
  ctx.font = 'bold 30px Trebuchet MS, Verdana, sans-serif';
  ctx.fillStyle = a.shirt;
  ctx.fillRect(300, 150, 12, 56);
  ctx.fillStyle = b.shirt;
  ctx.fillRect(968, 150, 12, 56);
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'left';
  ctx.fillText(a.name, 326, 178);
  ctx.textAlign = 'right';
  ctx.fillText(b.name, 954, 178);
  ctx.textAlign = 'center';
  ctx.font = 'bold 56px Trebuchet MS, Verdana, sans-serif';
  ctx.fillText(`${world.score[0]} - ${world.score[1]}`, VIEW.width / 2, 178);
  const result = world.score[0] === world.score[1] ? 'A DRAW AT LANTERN PARK' : `${world.clubs[world.score[0] > world.score[1] ? 0 : 1].name.toUpperCase()} WIN`;
  ctx.font = 'bold 15px Verdana, sans-serif';
  ctx.fillStyle = '#9fe3b0';
  ctx.fillText(result, VIEW.width / 2, 226);

  ctx.font = '14px Verdana, sans-serif';
  for (const t of [0, 1]) {
    const goals = world.stats.goals.filter((g) => g.team === t);
    goals.slice(0, 5).forEach((g, i) => {
      ctx.textAlign = t === 0 ? 'left' : 'right';
      ctx.fillStyle = '#e4ebff';
      ctx.fillText(`⚽ ${g.scorer}${g.own ? ' (og)' : ''} ${g.minute}'`, t === 0 ? 326 : 954, 256 + i * 22);
    });
  }

  const s = world.stats.teams;
  const pct = (v) => `${Math.round(v * 100)}%`;
  const acc = (t) => (s[t].passes ? s[t].completed / s[t].passes : 0);
  const accShare = () => (acc(0) + acc(1) > 0 ? acc(0) / (acc(0) + acc(1)) : 0.5);
  const passAcc = (t) => (s[t].passes ? pct(s[t].completed / s[t].passes) : '-');
  const rows = [
    ['Possession', pct(world.stats.possessionShare(0)), pct(world.stats.possessionShare(1)), world.stats.possessionShare(0)],
    ['Shots', s[0].shots, s[1].shots],
    ['On target', s[0].onTarget, s[1].onTarget],
    ['Passes', s[0].passes, s[1].passes],
    ['Pass accuracy', passAcc(0), passAcc(1), accShare()],
    ['Tackles won', s[0].tackles, s[1].tackles],
    ['Saves', s[0].saves, s[1].saves],
    ['Corners', s[0].corners, s[1].corners],
    ['Fouls', s[0].fouls, s[1].fouls],
  ];
  rows.forEach(([label, l, r, share], i) => {
    const y = 380 + i * 28;
    const total = Number(l) + Number(r);
    const nl = typeof share === 'number' ? share : total > 0 ? Number(l) / total : 0.5;
    ctx.fillStyle = '#1c2846';
    ctx.fillRect(420, y - 4, 440, 8);
    ctx.fillStyle = a.shirt;
    ctx.fillRect(640 - 220 * (Number.isFinite(nl) ? nl : 0.5), y - 4, 220 * (Number.isFinite(nl) ? nl : 0.5), 8);
    ctx.fillStyle = b.shirt;
    ctx.fillRect(640, y - 4, 220 * (Number.isFinite(nl) ? 1 - nl : 0.5), 8);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#9fb2d8';
    ctx.font = 'bold 11px Verdana, sans-serif';
    ctx.fillText(label.toUpperCase(), 640, y - 13);
    ctx.font = 'bold 17px Trebuchet MS, Verdana, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'right';
    ctx.fillText(String(l), 400, y);
    ctx.textAlign = 'left';
    ctx.fillText(String(r), 880, y);
  });
  ctx.textAlign = 'center';
  ctx.font = 'bold 16px Trebuchet MS, Verdana, sans-serif';
  ctx.fillStyle = Math.sin(time * 4) > 0 ? '#ffd23f' : '#b8952f';
  ctx.fillText('ENTER for a rematch  ·  ESC for the title', VIEW.width / 2, 638);
}
