// What a foot does to the ball: a driven ground pass led into a runner's path, a lofted ball that
// drops over the press, a shot that rises with power and curls with spin, and the tackles that
// win it back. Accuracy falls under pressure and with tired legs.
import { BALL, KICK, PITCH, RUN } from '../config.js';
import { clamp } from '../core/vector.js';
import { setState } from './player.js';

/** Free the ball from its owner with a velocity, and record the touch. */
export function strike(world, p, vx, vy, vz, spin, kind, power) {
  const ball = world.ball;
  ball.owner = null;
  ball.vx = vx;
  ball.vy = vy;
  ball.vz = vz;
  ball.spin = spin;
  ball.z = Math.max(ball.z, 0.02);
  ball.lastTouch = p;
  ball.noTouch = { id: p.id, time: 0.3 };
  // A struck ball is past anyone within a stride before he can react.
  ball.freeTime = kind === 'pass' || kind === 'loft' || kind === 'shot' ? 0.16 : 0;
  p.cooldown = KICK.cooldown;
  p.kickPose = 0.3;
  world.events.push({ kind: 'kick', strength: Math.hypot(vx, vy, vz), by: p, what: kind, power });
}

/** Aim error in radians from pressure (nearest opponent) and fatigue. */
function aimError(world, p, base) {
  let near = 99;
  for (const o of world.players) if (o.team !== p.team) near = Math.min(near, Math.hypot(o.x - p.x, o.y - p.y));
  const pressure = clamp((4 - near) / 4, 0, 1);
  const tired = 1 - p.stamina;
  return world.rng.gauss() * (base + KICK.errorPressure * pressure + KICK.errorTired * tired);
}

/** A ground pass toward a point, paced to arrive firm, power 0..1 adds pace. */
export function groundPass(world, p, tx, ty, power) {
  const ball = world.ball;
  const dx = tx - ball.x;
  const dy = ty - ball.y;
  const d = Math.max(1, Math.hypot(dx, dy));
  const arrive = 7.5 + power * 6;
  let v = Math.sqrt(arrive * arrive + 2 * BALL.rollFriction * d);
  v = clamp(v, KICK.passMin, KICK.passMin + (KICK.passMax - KICK.passMin) * (0.55 + power * 0.45));
  const a = Math.atan2(dy, dx) + aimError(world, p, KICK.errorBase * 0.6);
  strike(world, p, Math.cos(a) * v, Math.sin(a) * v, 0, 0, 'pass', power);
  world.stats.pass(p);
  // Pass and move: the passer sets off to offer the return.
  if (p.role !== 'GK' && world.rng.chance(0.5)) p.runTimer = 1.4;
}

/** A lofted pass that lands near (tx, ty): hang time grows with distance. */
export function loftedPass(world, p, tx, ty, power) {
  const ball = world.ball;
  const dx = tx - ball.x;
  const dy = ty - ball.y;
  const d = Math.max(4, Math.hypot(dx, dy));
  const hang = clamp(0.7 + d / 26 + power * 0.25, 0.8, 2.4);
  const h = (d * 0.9) / hang;
  const vz = (BALL.gravity * hang) / 2;
  const a = Math.atan2(dy, dx) + aimError(world, p, KICK.errorBase);
  strike(world, p, Math.cos(a) * h, Math.sin(a) * h, vz, 0, 'loft', power);
  world.stats.pass(p);
}

/**
 * A shot at the goal p attacks, aimed at a spot across the mouth (aimY in -1..1 of the goal's
 * half width) with power 0..1: more power flies faster and rises more, and too much clears the bar.
 * curl -1..1 bends it.
 */
export function shoot(world, p, aimY, power, curl) {
  const ball = world.ball;
  const side = world.attackDir(p.team);
  const gx = side * PITCH.halfLength;
  const gy = clamp(aimY, -1, 1) * (PITCH.goalHalfWidth - 0.35);
  const dx = gx - ball.x;
  const dy = gy - ball.y;
  const d = Math.max(2, Math.hypot(dx, dy));
  const speed = KICK.shotMin + (KICK.shotMax - KICK.shotMin) * power;
  const t = d / (speed * 0.93);
  const lift = 0.35 + power * power * 1.7 + (power > 0.88 ? (power - 0.88) * 9 : 0);
  const zAim = lift + aimError(world, p, 0.25) * 2;
  const vz = (zAim + 0.5 * BALL.gravity * t * t) / t;
  const a = Math.atan2(dy, dx) + aimError(world, p, KICK.errorBase) * (0.6 + power * 0.6);
  const h = Math.sqrt(Math.max(1, speed * speed - vz * vz * 0.25));
  strike(world, p, Math.cos(a) * h, Math.sin(a) * h, vz, curl * 1.6, 'shot', power);
  world.stats.shot(p, world);
}

/** A hacked clearance upfield and away from the middle. */
export function clearance(world, p) {
  const side = world.attackDir(p.team);
  const wide = (p.y >= 0 ? 1 : -1) * world.rng.range(0.4, 0.9);
  const a = Math.atan2(wide, side);
  strike(world, p, Math.cos(a) * 22, Math.sin(a) * 22, 9.5, 0, 'clear');
}

/** A standing tackle on the ball carrier: wins it cleanly or leaves the tackler off balance. */
export function standingTackle(world, p) {
  const carrier = world.ball.owner;
  if (!carrier || carrier.team === p.team) return false;
  const d = Math.hypot(carrier.x - p.x, carrier.y - p.y);
  if (d > RUN.tackleRange) return false;
  const chance = 0.42 + (1 - carrier.stamina) * 0.25 + (p.stamina - 0.5) * 0.2 + (carrier.sprint ? 0.12 : 0);
  p.cooldown = 0.5;
  if (world.rng.chance(chance)) {
    loseBall(world, carrier, p, 3.5);
    world.stats.tackle(p);
    return true;
  }
  setState(p, 'stun', RUN.stunTime * 0.5);
  return false;
}

/** Start a sliding tackle along the player's facing. */
export function startSlide(p) {
  setState(p, 'slide', RUN.slideTime);
  p.vx = Math.cos(p.facing) * RUN.slideSpeed;
  p.vy = Math.sin(p.facing) * RUN.slideSpeed;
  p.cooldown = 1;
}

/** Knock the ball off its owner toward the tackler's way, the owner briefly beaten. */
export function loseBall(world, owner, by, pace) {
  const ball = world.ball;
  ball.owner = null;
  const a = Math.atan2(by.vy || by.y - owner.y, by.vx || by.x - owner.x) + world.rng.range(-0.5, 0.5);
  ball.vx = Math.cos(a) * pace + by.vx * 0.3;
  ball.vy = Math.sin(a) * pace + by.vy * 0.3;
  ball.vz = 1.2;
  ball.lastTouch = by;
  ball.noTouch = { id: owner.id, time: 0.45 };
  setState(owner, 'stun', RUN.stunTime * 0.7);
  world.events.push({ kind: 'tackle', by, from: owner });
}
