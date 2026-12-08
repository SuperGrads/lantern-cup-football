// The pitch of Lantern Park in perspective: mown stripes, the white markings (touchlines, halfway
// line, centre circle, both penalty areas with their arcs and spots, six-yard boxes and corner
// arcs), corner flags, advertising boards and the goals with their nets.
import { PITCH } from '../config.js';
import { project } from './camera.js';

const STRIPES = 18;

let grain = null;

/** A faint speckle of blades laid over the stripes, made once. */
function grassGrain(ctx) {
  if (grain) return grain;
  const tile = document.createElement('canvas');
  tile.width = 96;
  tile.height = 96;
  const t = tile.getContext('2d');
  let s = 1234567;
  const rnd = () => ((s = (s * 1103515245 + 12345) >>> 0) / 4294967296);
  for (let i = 0; i < 900; i++) {
    t.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,40,0,0.08)';
    t.fillRect(Math.floor(rnd() * 96), Math.floor(rnd() * 96), 1 + Math.floor(rnd() * 2), 1);
  }
  grain = ctx.createPattern(tile, 'repeat');
  return grain;
}

/** Fill a quad of ground points (each [x, y]) in perspective. */
function groundQuad(ctx, cam, pts, fill) {
  ctx.beginPath();
  pts.forEach(([x, y], i) => {
    const p = project(cam, x, y, 0);
    if (!p) return;
    if (i === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  });
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

/** Stroke a polyline of world points [x, y, z?]. */
function line3(ctx, cam, pts) {
  ctx.beginPath();
  let started = false;
  for (const [x, y, z = 0] of pts) {
    const p = project(cam, x, y, z);
    if (!p) continue;
    if (!started) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
    started = true;
  }
  ctx.stroke();
}

/** Points along a circle arc on the grass centred at (cx, cy). */
function arc(cx, cy, r, a0, a1, steps = 40) {
  const pts = [];
  for (let i = 0; i <= steps; i++) {
    const a = a0 + ((a1 - a0) * i) / steps;
    pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
  }
  return pts;
}

/** Grass, runoff and every marking. */
export function drawPitch(ctx, cam) {
  const L = PITCH.halfLength;
  const W = PITCH.halfWidth;
  const R = PITCH.runoff + 4;
  groundQuad(ctx, cam, [[-L - R, -W - R], [L + R, -W - R], [L + R, W + R + 30], [-L - R, W + R + 30]], '#2b6e34');
  const band = (2 * L) / STRIPES;
  for (let i = 0; i < STRIPES; i++) {
    const x0 = -L + band * i;
    groundQuad(ctx, cam, [[x0, -W], [x0 + band, -W], [x0 + band, W], [x0, W]], i % 2 ? '#3f9447' : '#47a24f');
  }
  groundQuad(ctx, cam, [[-L, -W], [L, -W], [L, W], [-L, W]], grassGrain(ctx));
  // Worn grass in the goalmouths, where the keepers stand.
  for (const s of [-1, 1]) {
    const gx = s * L;
    groundQuad(ctx, cam, [[gx, -4], [gx - s * 4.5, -3], [gx - s * 4.5, 3], [gx, 4]], 'rgba(150,140,80,0.22)');
  }
  // A soft floodlight sheen across the middle of the grass.
  const mid = project(cam, cam.lookX, 0, 0);
  if (mid) {
    const g = ctx.createRadialGradient(mid.x, mid.y, 20, mid.x, mid.y, 700);
    g.addColorStop(0, 'rgba(255,255,230,0.10)');
    g.addColorStop(1, 'rgba(255,255,230,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  }

  ctx.strokeStyle = 'rgba(250,252,255,0.92)';
  ctx.lineWidth = 2.4;
  ctx.lineJoin = 'round';
  line3(ctx, cam, [[-L, -W], [L, -W], [L, W], [-L, W], [-L, -W]]);
  line3(ctx, cam, [[0, -W], [0, W]]);
  line3(ctx, cam, arc(0, 0, PITCH.circleRadius, 0, Math.PI * 2, 64));
  for (const s of [-1, 1]) {
    const gx = s * L;
    const bx = s * (L - PITCH.boxDepth);
    const sx = s * (L - PITCH.sixDepth);
    line3(ctx, cam, [[gx, -PITCH.boxHalfWidth], [bx, -PITCH.boxHalfWidth], [bx, PITCH.boxHalfWidth], [gx, PITCH.boxHalfWidth]]);
    line3(ctx, cam, [[gx, -PITCH.sixHalfWidth], [sx, -PITCH.sixHalfWidth], [sx, PITCH.sixHalfWidth], [gx, PITCH.sixHalfWidth]]);
    const spot = s * (L - PITCH.spotDistance);
    const half = Math.acos((PITCH.boxDepth - PITCH.spotDistance) / PITCH.circleRadius);
    const facing = s > 0 ? Math.PI : 0;
    line3(ctx, cam, arc(spot, 0, PITCH.circleRadius, facing - half, facing + half, 24));
    dot(ctx, cam, spot, 0);
    for (const c of [-1, 1]) {
      const a0 = Math.atan2(-c, -s);
      line3(ctx, cam, arc(gx, c * W, PITCH.cornerRadius, a0 - Math.PI / 4, a0 + Math.PI / 4, 8));
    }
  }
  dot(ctx, cam, 0, 0);
}

function dot(ctx, cam, x, y) {
  const p = project(cam, x, y, 0);
  if (!p) return;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y, Math.max(2, p.k * 0.22), Math.max(1.2, p.k * 0.12), 0, 0, Math.PI * 2);
  ctx.fill();
}

const BOARD_TEXT = ['LANTERN PARK', 'KITE AIR', 'EMBER ROAST COFFEE', 'LANTERN CUP', 'HARBOR TRAMS', 'FOX & FERN TEA'];

/** The advertising boards along the far touchline (drawn before the players). */
export function drawFarBoards(ctx, cam, time) {
  const y = -PITCH.halfWidth - 3;
  const segment = 15;
  for (let x = -PITCH.halfLength - 6, i = 0; x < PITCH.halfLength + 6; x += segment, i++) {
    const a = project(cam, x, y, 0);
    const b = project(cam, x + segment - 0.4, y, 0);
    const c = project(cam, x + segment - 0.4, y, 1.0);
    const d = project(cam, x, y, 1.0);
    if (!a || !b || !c || !d) continue;
    const lit = (Math.floor(time * 0.5) + i) % 2 === 0;
    ctx.fillStyle = lit ? '#13233d' : '#1f1430';
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.lineTo(c.x, c.y);
    ctx.lineTo(d.x, d.y);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = lit ? '#ffcf5a' : '#7fd8ff';
    ctx.font = `bold ${Math.max(7, (a.y - d.y) * 0.62)}px Trebuchet MS, Verdana, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(BOARD_TEXT[(i + Math.floor(time / 6)) % BOARD_TEXT.length], (a.x + b.x) / 2, (a.y + d.y) / 2 + 1);
  }
}

/** Corner flags: a post and a pennant that flutters. */
export function cornerFlags(cam) {
  const items = [];
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      const x = sx * PITCH.halfLength;
      const y = sy * PITCH.halfWidth;
      items.push({
        depth: y,
        draw(ctx, time) {
          const base = project(cam, x, y, 0);
          const top = project(cam, x, y, 1.6);
          if (!base || !top) return;
          ctx.strokeStyle = '#f2f2f2';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(base.x, base.y);
          ctx.lineTo(top.x, top.y);
          ctx.stroke();
          const wave = Math.sin(time * 6 + x) * 2;
          ctx.fillStyle = sx > 0 ? '#e2552b' : '#2fa7e8';
          ctx.beginPath();
          ctx.moveTo(top.x, top.y);
          ctx.lineTo(top.x + 9 * -sx, top.y + 3 + wave);
          ctx.lineTo(top.x, top.y + 7);
          ctx.fill();
        },
      });
    }
  }
  return items;
}

/**
 * A goal as two depth-sorted pieces: the back net (behind the players) and the frame and front
 * of the net (in front of whoever stands behind the line). side is -1 or +1.
 */
export function goalPieces(cam, side, ripple) {
  const gx = side * PITCH.halfLength;
  const bx = side * (PITCH.halfLength + PITCH.goalDepth);
  const w = PITCH.goalHalfWidth;
  const h = PITCH.goalHeight;
  const net = (ctx) => {
    ctx.strokeStyle = 'rgba(235,240,245,0.42)';
    ctx.lineWidth = 1;
    const bulge = ripple * 0.6;
    for (let i = 0; i <= 12; i++) {
      const y = -w + (2 * w * i) / 12;
      line3(ctx, cam, [[gx, y, h], [bx + side * bulge * Math.cos((y / w) * 1.4), y, h * 0.8], [bx + side * bulge, y, 0]]);
    }
    for (let j = 0; j <= 6; j++) {
      const z = (h * 0.8 * j) / 6;
      line3(ctx, cam, [[bx + side * bulge, -w, z], [bx + side * bulge, w, z]]);
    }
    for (const sy of [-1, 1]) {
      for (let i = 0; i <= 4; i++) {
        const f = i / 4;
        line3(ctx, cam, [[gx + (bx - gx) * f, sy * w, h - h * 0.2 * f], [gx + (bx - gx) * f, sy * w, 0]]);
      }
    }
  };
  const frame = (ctx) => {
    ctx.strokeStyle = '#ffffff';
    const p = project(cam, gx, 0, 0);
    ctx.lineWidth = Math.max(2.5, p ? p.k * 0.12 : 3);
    line3(ctx, cam, [[gx, -w, 0], [gx, -w, h], [gx, w, h], [gx, w, 0]]);
  };
  return [
    { depth: -PITCH.goalHalfWidth - 0.1, draw: net },
    { depth: PITCH.goalHalfWidth + 0.05, draw: frame },
  ];
}
