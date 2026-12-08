// Footballers and the ball as the camera sees them: each player a little figure in his club's kit
// with a number on the back, legs that run, a slide, a dive, arms up to celebrate; the ball
// with its shadow on the grass (so a lofted pass and a rising shot read), its spin and its trail.
import { project } from './camera.js';
import { CLUBS } from '../sim/teams.js';

const SKIN = ['#f0c8a0', '#c98e62', '#8d5a3b', '#e3b18a', '#5e3a26', '#b07a52'];
const HAIR = ['#2b1d14', '#120c08', '#6b4a2a', '#c99a4a', '#3a2a1c'];

function kitOf(p) {
  const club = CLUBS[p.team];
  if (p.role === 'GK') return { shirt: club.keeper, stripe: '#202020', shorts: '#202020', socks: club.keeper, number: '#111' };
  return club;
}

/** Draw one player standing at his feet point. */
export function drawPlayer(ctx, cam, p, world, opts = {}) {
  const base = project(cam, p.x, p.y, 0);
  if (!base) return;
  const k = base.k * 1.2;
  const kit = kitOf(p);
  const skin = SKIN[p.id % SKIN.length];
  const hair = HAIR[(p.id * 7) % HAIR.length];
  const flip = Math.cos(p.facing) < 0 ? -1 : 1;
  const away = Math.sin(p.facing) < -0.3;

  floodlightShadows(ctx, base.x, base.y, k);

  if (opts.ring) {
    ctx.strokeStyle = opts.ring;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(base.x, base.y, k * 0.75, k * 0.26, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.save();
  ctx.translate(base.x, base.y);
  if (p.state === 'dive' && p.dive) {
    // A dive runs along the goal line: lay the keeper along its direction on screen, off the grass.
    const along = project(cam, p.x, p.y + p.dive.dir, 0);
    const angle = along ? Math.atan2(along.y - base.y, along.x - base.x) : 0;
    ctx.translate(0, -k * (p.dive.high ? 0.9 : 0.35));
    ctx.rotate(angle + Math.PI);
    drawLying(ctx, k, kit, skin, hair, p);
    ctx.restore();
    return;
  }
  ctx.scale(flip, 1);
  if (p.state === 'slide' || p.state === 'down') {
    drawLying(ctx, k, kit, skin, hair, p);
    ctx.restore();
    return;
  }
  const speed = Math.hypot(p.vx, p.vy);
  const run = Math.min(1, speed / 6);
  const swing = Math.sin(p.stride * 2.2) * 0.42 * run;
  const kick = p.kickPose > 0 ? 0.9 : 0;
  const hip = -k * 0.95;
  // Legs and socks.
  ctx.lineCap = 'round';
  ctx.lineWidth = k * 0.2;
  for (const [s, shade] of [[1, 0.75], [-1, 1]]) {
    const a = s * swing + (s === 1 ? kick : 0);
    const kx = Math.sin(a) * k * 0.45;
    const fx = Math.sin(a * 1.2) * k * 0.85;
    ctx.strokeStyle = skin;
    ctx.beginPath();
    ctx.moveTo(s * k * 0.08, hip);
    ctx.lineTo(kx * 0.6 + s * k * 0.06, hip + k * 0.45);
    ctx.stroke();
    ctx.strokeStyle = shade < 1 ? shadeColor(kit.socks) : kit.socks;
    ctx.beginPath();
    ctx.moveTo(kx * 0.6 + s * k * 0.06, hip + k * 0.45);
    ctx.lineTo(fx * 0.55, -k * 0.06);
    ctx.stroke();
    ctx.fillStyle = p.team === 0 ? '#f5f5f5' : '#151515';
    ctx.fillRect(fx * 0.55 - k * 0.06, -k * 0.12, k * 0.26, k * 0.12);
  }
  // Shorts.
  ctx.fillStyle = kit.shorts;
  ctx.fillRect(-k * 0.24, hip - k * 0.12, k * 0.48, k * 0.3);
  // Torso with stripe and number.
  const lift = p.state === 'celebrate' ? Math.abs(Math.sin(world.time * 8 + p.id)) * k * 0.25 : 0;
  ctx.translate(0, -lift);
  const top = -k * 1.62;
  ctx.fillStyle = kit.shirt;
  roundRect(ctx, -k * 0.27, top, k * 0.54, k * 0.58, k * 0.1);
  ctx.fillStyle = kit.stripe;
  ctx.fillRect(-k * 0.27, top + k * 0.2, k * 0.54, k * 0.09);
  ctx.fillRect(-k * 0.1, top, k * 0.2, k * 0.05);
  // Light from the left, shade on the right side of the body.
  ctx.fillStyle = 'rgba(0,0,0,0.16)';
  ctx.fillRect(k * 0.06, top + k * 0.04, k * 0.21, k * 0.52);
  ctx.fillStyle = kit.number;
  ctx.font = `bold ${Math.max(6, k * 0.34)}px Verdana, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.save();
  ctx.scale(flip, 1);
  if (away || k > 22) ctx.fillText(String(p.number), 0, top + k * 0.38);
  ctx.restore();
  // Arms.
  ctx.lineWidth = k * 0.15;
  const armUp = p.state === 'celebrate' ? -1 : 0;
  for (const s of [1, -1]) {
    const a = -s * swing * 0.8;
    ctx.strokeStyle = kit.shirt;
    ctx.beginPath();
    ctx.moveTo(s * k * 0.22, top + k * 0.1);
    const ex = s * k * 0.3 + Math.sin(a) * k * 0.25;
    const ey = armUp ? top - k * 0.35 : top + k * 0.45;
    ctx.lineTo(ex, ey);
    ctx.stroke();
    ctx.fillStyle = skin;
    ctx.beginPath();
    ctx.arc(ex, ey, k * 0.07, 0, Math.PI * 2);
    ctx.fill();
  }
  // Head.
  ctx.fillStyle = skin;
  ctx.beginPath();
  ctx.arc(0, top - k * 0.2, k * 0.19, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = hair;
  ctx.beginPath();
  ctx.arc(0, top - k * 0.26, k * 0.19, Math.PI * 1.05, Math.PI * 1.95 + (away ? 1 : 0));
  ctx.fill();
  if (p.card > 0) {
    ctx.fillStyle = '#ffd23f';
    ctx.fillRect(k * 0.25, top - k * 0.55, k * 0.12, k * 0.17);
  }
  ctx.restore();

  if (opts.label) drawLabel(ctx, base.x, base.y - k * 2.15 - lift, opts.label, opts.labelColor, p.stamina);
}

/** Four soft shadows from the floodlight pylons, and a darker one under the feet. */
function floodlightShadows(ctx, x, y, k) {
  ctx.fillStyle = 'rgba(0,0,0,0.13)';
  for (const a of [0.55, 2.6, -0.55, -2.6]) {
    ctx.beginPath();
    ctx.ellipse(x + Math.cos(a) * k * 0.75, y + Math.sin(a) * k * 0.22, k * 0.85, k * 0.11, Math.sin(a) * 0.28, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(x, y, k * 0.38, k * 0.14, 0, 0, Math.PI * 2);
  ctx.fill();
}

/** A player on the grass: sliding in, sprawled, or a keeper at full stretch. */
function drawLying(ctx, k, kit, skin, hair, p) {
  const high = p.state === 'dive' && p.dive && p.dive.high;
  const y0 = high ? -k * 1.0 : -k * 0.3;
  ctx.fillStyle = kit.shirt;
  roundRect(ctx, -k * 0.6, y0 - k * 0.22, k * 0.75, k * 0.38, k * 0.1);
  ctx.fillStyle = kit.shorts;
  ctx.fillRect(k * 0.1, y0 - k * 0.18, k * 0.35, k * 0.3);
  ctx.strokeStyle = kit.socks;
  ctx.lineWidth = k * 0.18;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(k * 0.4, y0);
  ctx.lineTo(k * 1.15, y0 + k * 0.12);
  ctx.moveTo(k * 0.4, y0 - k * 0.05);
  ctx.lineTo(k * 1.05, y0 - k * 0.2);
  ctx.stroke();
  ctx.fillStyle = skin;
  ctx.beginPath();
  ctx.arc(-k * 0.78, y0 - k * 0.04, k * 0.18, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = hair;
  ctx.beginPath();
  ctx.arc(-k * 0.84, y0 - k * 0.08, k * 0.17, Math.PI * 0.6, Math.PI * 1.6);
  ctx.fill();
  if (p.state === 'dive') {
    ctx.strokeStyle = kit.shirt;
    ctx.lineWidth = k * 0.15;
    ctx.beginPath();
    ctx.moveTo(-k * 0.5, y0 - k * 0.1);
    ctx.lineTo(-k * 1.25, y0 - k * 0.35);
    ctx.stroke();
  }
}

/** The name tag and stamina strip over the human's player. */
function drawLabel(ctx, x, y, text, color, stamina) {
  ctx.font = 'bold 13px Trebuchet MS, Verdana, sans-serif';
  const w = Math.max(54, ctx.measureText(text).width + 14);
  ctx.fillStyle = 'rgba(8,12,24,0.82)';
  roundRect(ctx, x - w / 2, y - 26, w, 22, 5);
  ctx.fillStyle = color || '#ffe14d';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y - 17);
  ctx.fillStyle = '#25304a';
  ctx.fillRect(x - w / 2 + 4, y - 8, w - 8, 3);
  ctx.fillStyle = stamina > 0.35 ? '#5fe07a' : '#ff6a4d';
  ctx.fillRect(x - w / 2 + 4, y - 8, (w - 8) * stamina, 3);
  ctx.fillStyle = color || '#ffe14d';
  ctx.beginPath();
  ctx.moveTo(x - 6, y - 4);
  ctx.lineTo(x + 6, y - 4);
  ctx.lineTo(x, y + 3);
  ctx.fill();
}

/** The ball: its shadow on the grass, a trail when struck, and the ball itself at its height. */
export function drawBall(ctx, cam, ball) {
  const ground = project(cam, ball.x, ball.y, 0);
  const at = project(cam, ball.x, ball.y, ball.z + 0.11);
  if (!ground || !at) return;
  const r = Math.max(3.2, at.k * 0.22);
  ctx.fillStyle = `rgba(0,0,0,${Math.max(0.12, 0.38 - ball.z * 0.04)})`;
  ctx.beginPath();
  ctx.ellipse(ground.x, ground.y, r * (1 + ball.z * 0.05), r * 0.45, 0, 0, Math.PI * 2);
  ctx.fill();
  if (ball.trail.length > 2) {
    ctx.lineCap = 'round';
    for (let i = 1; i < ball.trail.length; i++) {
      const a = project(cam, ball.trail[i - 1].x, ball.trail[i - 1].y, ball.trail[i - 1].z + 0.11);
      const b = project(cam, ball.trail[i].x, ball.trail[i].y, ball.trail[i].z + 0.11);
      if (!a || !b) continue;
      ctx.strokeStyle = `rgba(255,255,255,${(i / ball.trail.length) * 0.45})`;
      ctx.lineWidth = r * 1.4 * (i / ball.trail.length);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
  }
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(at.x, at.y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#1b1b1b';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = '#1d1d1d';
  for (let i = 0; i < 3; i++) {
    const a = ball.spinAngle + (i * Math.PI * 2) / 3;
    const ox = Math.cos(a) * r * 0.5;
    const visible = Math.sin(a) > -0.2;
    if (!visible) continue;
    ctx.beginPath();
    ctx.arc(at.x + ox, at.y + Math.sin(a * 0.7) * r * 0.25, r * 0.28, 0, Math.PI * 2);
    ctx.fill();
  }
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
  ctx.fill();
}

function shadeColor(hex) {
  const n = parseInt(hex.slice(1), 16);
  const f = (v) => Math.floor(v * 0.72);
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
}
