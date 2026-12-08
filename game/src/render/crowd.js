// The crowd of Lantern Park: a steep stand across the far touchline and terraces behind each goal,
// every supporter a head and shoulders in his club's colours. They sway with the game, rise as
// the ball nears a goal, wave flags, and leap with camera flashes when one goes in.
import { PITCH } from '../config.js';
import { createRandom } from '../core/random.js';
import { project } from './camera.js';
import { CLUBS } from '../sim/teams.js';

const SKIN = ['#f1c9a5', '#d9a07a', '#a86b4a', '#7a4a30', '#e8b894', '#5a3624'];

/** Seat every supporter once: home end left, away end right, mixed along the main stand. */
export function createCrowd() {
  const rng = createRandom(77);
  const fans = [];
  const rows = 15;
  for (let r = 0; r < rows; r++) {
    const y = -PITCH.halfWidth - 6 - r * 1.25;
    const z = 1.4 + r * 0.95;
    for (let x = -PITCH.halfLength - 14; x <= PITCH.halfLength + 14; x += 0.95) {
      // Stairways split the stand into blocks.
      if ((x + 300) % 15 < 1.3 || rng.chance(0.06)) continue;
      const home = x < 0 ? rng.chance(0.82) : rng.chance(0.18);
      const club = CLUBS[home ? 0 : 1];
      fans.push({
        x: x + rng.range(-0.2, 0.2),
        y,
        z,
        team: home ? 0 : 1,
        shirt: rng.pick(club.crowd),
        skin: rng.pick(SKIN),
        phase: rng.range(0, Math.PI * 2),
        flag: rng.chance(0.03),
        scarf: rng.chance(0.25),
      });
    }
  }
  for (const side of [-1, 1]) {
    for (let r = 0; r < 10; r++) {
      const x = side * (PITCH.halfLength + 8 + r * 1.3);
      const z = 1.2 + r * 0.9;
      for (let y = -PITCH.halfWidth - 4; y <= PITCH.halfWidth + 10; y += 1.0) {
        if (rng.chance(0.08)) continue;
        const team = side < 0 ? 0 : 1;
        fans.push({ x, y, z, team, shirt: rng.pick(CLUBS[team].crowd), skin: rng.pick(SKIN), phase: rng.range(0, 6.28), flag: rng.chance(0.04), scarf: rng.chance(0.3) });
      }
    }
  }
  fans.sort((a, b) => a.y - b.y);
  return { fans, cheer: [0, 0], flashes: [], confetti: [] };
}

/** React to the match: a goal makes the scoring side's fans jump; the mood sets the sway. */
export function updateCrowd(crowd, world, dt, rng) {
  for (const ev of world.events) {
    if (ev.kind === 'goal') {
      crowd.cheer[ev.team] = 4;
      throwConfetti(crowd, ev.team, rng);
    }
    if (ev.kind === 'save' || ev.kind === 'frame') crowd.cheer[0] = Math.max(crowd.cheer[0], 0.8), crowd.cheer[1] = Math.max(crowd.cheer[1], 0.8);
  }
  for (const t of [0, 1]) crowd.cheer[t] = Math.max(0, crowd.cheer[t] - dt);
  const flashRate = (crowd.cheer[0] + crowd.cheer[1]) * 6 + world.excitement * 2;
  if (rng.next() < flashRate * dt) crowd.flashes.push({ i: Math.floor(rng.next() * crowd.fans.length), t: 0.12 });
  for (const f of crowd.flashes) f.t -= dt;
  crowd.flashes = crowd.flashes.filter((f) => f.t > 0);
  for (const c of crowd.confetti) {
    c.t -= dt;
    c.x += c.vx * dt;
    c.y += c.vy * dt;
    c.vy = Math.min(c.vy + 60 * dt, 70);
    c.spin += dt * 6;
  }
  crowd.confetti = crowd.confetti.filter((c) => c.t > 0);
}

/** Paper in the scoring club's colours thrown from the stand over the whole picture. */
function throwConfetti(crowd, team, rng) {
  const colors = [...CLUBS[team].crowd, '#ffffff', '#ffd23f'];
  for (let i = 0; i < 420; i++) {
    crowd.confetti.push({ x: rng.next() * 1280, y: rng.range(-300, 420), vx: rng.range(-40, 40), vy: rng.range(15, 55), t: rng.range(2.8, 4.8), spin: rng.range(0, 6), color: rng.pick(colors), size: rng.range(6, 13) });
  }
}

/** The confetti, drawn over the match picture. */
export function drawConfetti(ctx, crowd) {
  for (const c of crowd.confetti) {
    ctx.globalAlpha = Math.min(1, c.t);
    ctx.fillStyle = c.color;
    ctx.fillRect(c.x, c.y, c.size * Math.abs(Math.cos(c.spin)) + 1, c.size * 0.55);
  }
  ctx.globalAlpha = 1;
}

/** Draw the stands' concrete tiers, then every supporter, then the flashes. */
export function drawCrowd(ctx, cam, crowd, world, time) {
  const sky = ctx.createLinearGradient(0, 0, 0, 260);
  sky.addColorStop(0, '#060912');
  sky.addColorStop(1, '#1a2238');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  tier(ctx, cam);
  const mood = world.excitement;
  for (const f of crowd.fans) {
    const cheer = crowd.cheer[f.team];
    const jump = cheer > 0 ? Math.abs(Math.sin(time * 9 + f.phase)) * 0.55 * Math.min(1, cheer) : 0;
    const sway = Math.sin(time * 2.2 + f.phase) * 0.05 + mood * Math.abs(Math.sin(time * 5 + f.phase)) * 0.18;
    const p = project(cam, f.x, f.y, f.z + jump + sway);
    if (!p || p.x < -10 || p.x > ctx.canvas.width + 10) continue;
    const s = p.k;
    ctx.fillStyle = f.shirt;
    ctx.fillRect(p.x - s * 0.28, p.y - s * 0.05, s * 0.56, s * 0.5);
    ctx.fillStyle = f.skin;
    ctx.fillRect(p.x - s * 0.15, p.y - s * 0.34, s * 0.3, s * 0.3);
    if (f.scarf && (cheer > 0 || mood > 0.5)) {
      ctx.fillStyle = CLUBS[f.team].crowd[1];
      ctx.fillRect(p.x - s * 0.45, p.y - s * (0.7 + 0.15 * Math.sin(time * 8 + f.phase)), s * 0.9, s * 0.16);
    }
    if (f.flag) {
      const wave = Math.sin(time * 4 + f.phase);
      ctx.fillStyle = CLUBS[f.team].crowd[0];
      ctx.fillRect(p.x, p.y - s * 1.6, s * (0.9 + wave * 0.15), s * 0.6);
      ctx.fillStyle = CLUBS[f.team].crowd[1];
      ctx.fillRect(p.x, p.y - s * 1.6 + s * 0.2, s * (0.9 + wave * 0.15), s * 0.2);
    }
  }
  for (const fl of crowd.flashes) {
    const f = crowd.fans[fl.i];
    const p = project(cam, f.x, f.y, f.z + 0.4);
    if (!p) continue;
    const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, 10);
    g.addColorStop(0, 'rgba(255,255,255,0.95)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(p.x - 10, p.y - 10, 20, 20);
  }
  standFront(ctx, cam, time);
  floodlights(ctx);
}

const BANNERS = [
  { x: -38, text: 'KITES FLY HIGH', team: 0 },
  { x: -12, text: 'LANTERN PARK', team: -1 },
  { x: 14, text: 'EMBER NEVER FADES', team: 1 },
  { x: 40, text: 'FOXES ON THE PROWL', team: 1 },
  { x: -62, text: 'HARBOR BOYS', team: 0 },
];

/** The low wall in front of the main stand with the supporters' painted banners hung on it. */
function standFront(ctx, cam, time) {
  const y = -PITCH.halfWidth - 5.4;
  const a = project(cam, -PITCH.halfLength - 16, y, 0);
  const b = project(cam, PITCH.halfLength + 16, y, 0);
  const c = project(cam, PITCH.halfLength + 16, y, 1.3);
  const d = project(cam, -PITCH.halfLength - 16, y, 1.3);
  if (a && b && c && d) {
    ctx.fillStyle = '#171b26';
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.lineTo(c.x, c.y);
    ctx.lineTo(d.x, d.y);
    ctx.closePath();
    ctx.fill();
  }
  for (const banner of BANNERS) {
    const l = project(cam, banner.x - 6.5, y - 0.6, 3.4);
    const r = project(cam, banner.x + 6.5, y - 0.6, 1.1);
    if (!l || !r || r.x < 0 || l.x > ctx.canvas.width) continue;
    const club = banner.team >= 0 ? CLUBS[banner.team] : null;
    const sway = Math.sin(time * 1.3 + banner.x) * 1.2;
    ctx.fillStyle = club ? club.crowd[0] : '#ffc93c';
    ctx.fillRect(l.x, l.y + sway, r.x - l.x, r.y - l.y);
    ctx.fillStyle = club ? club.crowd[1] : '#1a0f02';
    ctx.font = `900 ${Math.max(7, (r.y - l.y) * 0.62)}px Impact, Trebuchet MS, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(banner.text, (l.x + r.x) / 2, (l.y + r.y) / 2 + sway + 1);
  }
}

/** The grey concrete under the seats, as one slope per stand. */
function tier(ctx, cam) {
  const L = PITCH.halfLength;
  const W = PITCH.halfWidth;
  const quad = (pts, fill) => {
    ctx.beginPath();
    pts.forEach(([x, y, z], i) => {
      const p = project(cam, x, y, z);
      if (!p) return;
      if (i === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    });
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
  };
  quad([[-L - 16, -W - 5, 0], [L + 16, -W - 5, 0], [L + 16, -W - 25, 16], [-L - 16, -W - 25, 16]], '#2a2f3c');
  quad([[-L - 16, -W - 25, 16], [L + 16, -W - 25, 16], [L + 16, -W - 27, 21], [-L - 16, -W - 27, 21]], '#11151f');
  for (const s of [-1, 1]) {
    quad([[s * (L + 6), -W - 5, 0], [s * (L + 6), W + 12, 0], [s * (L + 22), W + 12, 12], [s * (L + 22), -W - 5, 12]], '#262b37');
  }
}

/** Glare from the floodlight pylons at the top corners. */
function floodlights(ctx) {
  for (const x of [90, ctx.canvas.width - 90]) {
    const g = ctx.createRadialGradient(x, 18, 0, x, 18, 120);
    g.addColorStop(0, 'rgba(255,255,240,0.55)');
    g.addColorStop(0.2, 'rgba(255,250,220,0.18)');
    g.addColorStop(1, 'rgba(255,250,220,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - 120, 0, 240, 140);
    ctx.fillStyle = '#fffbe8';
    for (let i = 0; i < 4; i++) ctx.fillRect(x - 18 + i * 10, 12, 7, 5);
  }
}
