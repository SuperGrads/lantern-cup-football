// The player on the ball, when the computer runs him: he weighs a shot, every pass (how open the
// lane is, how far it moves the ball forward, how much room the receiver has) and carrying it
// into space, then picks the best with a little doubt so no two matches go the same way.
import { PITCH, TACTICS } from '../config.js';
import { clamp, segmentDistance } from '../core/vector.js';
import { clearance, groundPass, loftedPass, shoot } from '../sim/kicks.js';
import { topSpeed } from '../sim/player.js';
import { inOwnBox } from './keeper.js';

/** Distance to the nearest opponent of p's team from (x, y). */
export function nearestOpponent(world, team, x, y) {
  let best = 99;
  for (const o of world.players) if (o.team !== team) best = Math.min(best, Math.hypot(o.x - x, o.y - y));
  return best;
}

/**
 * How safe a pass lane is, in seconds: for every opponent, how much later than the ball he can
 * reach the closest point of its path (a ground pass at `pace` m/s). Below zero he cuts it out.
 */
export function laneOpenness(world, team, from, to, pace = 16) {
  let margin = 9;
  const length = Math.hypot(to.x - from.x, to.y - from.y) || 1;
  for (const o of world.players) {
    if (o.team === team) continue;
    const s = segmentDistance(o, from, to);
    const along = s.t * length;
    const ballTime = along / (pace * (1 - s.t * 0.25));
    const runTime = Math.max(0, s.d - 0.7) / 7 + 0.22;
    margin = Math.min(margin, runTime - ballTime);
  }
  return margin;
}

/** Every pass worth considering from p, each with its target spot, kind and value. */
export function passOptions(world, p) {
  const dir = world.attackDir(p.team);
  const options = [];
  for (const m of world.players) {
    if (m.team !== p.team || m === p || m.state !== 'run') continue;
    const d = Math.hypot(m.x - p.x, m.y - p.y);
    if (d < 5 || d > 52) continue;
    const lead = clamp(d / 16, 0.3, 1.4);
    const tx = m.x + m.vx * lead;
    const ty = clamp(m.y + m.vy * lead, -PITCH.halfWidth + 1, PITCH.halfWidth - 1);
    const open = laneOpenness(world, p.team, p, { x: tx, y: ty }, Math.min(24, 10 + d * 0.35));
    const room = nearestOpponent(world, p.team, tx, ty);
    const progress = ((tx - p.x) * dir) / 10;
    const lofted = open < 0.12 && d > 16 && room > 4;
    if (open < 0.12 && !lofted) continue;
    let value = progress * 0.8 + Math.min(room, 8) * 0.16 + Math.min(open, 1.5) * 0.8 - (d > 35 ? 0.6 : 0) - 0.9;
    if (m.role === 'GK') value -= 1.5;
    if (lofted) value -= 0.5;
    options.push({ m, tx, ty, d, lofted, value });
  }
  return options;
}

/**
 * From wide in the final third, a cross: a lofted ball to the spot between the penalty spot and
 * the six-yard box where most attackers are arriving.
 */
export function crossOption(world, p) {
  const dir = world.attackDir(p.team);
  const deep = p.x * dir;
  if (deep < PITCH.halfLength - 24 || Math.abs(p.y) < 13) return null;
  let runners = 0;
  for (const m of world.players) {
    if (m.team === p.team && m !== p && m.x * dir > PITCH.halfLength - 20 && Math.abs(m.y) < 14) runners++;
  }
  if (runners === 0) return null;
  const tx = dir * (PITCH.halfLength - world.rng.range(6, 11));
  const ty = -Math.sign(p.y) * world.rng.range(0, 4);
  return { m: null, tx, ty, d: Math.hypot(tx - p.x, ty - p.y), lofted: true, value: 1.4 + runners * 0.35 + (deep - (PITCH.halfLength - 24)) * 0.06 };
}

/** A shot's rough chance from here: close and central is good, a crowded line is not. */
export function shotChance(world, p) {
  const dir = world.attackDir(p.team);
  const gx = dir * PITCH.halfLength;
  const d = Math.hypot(gx - p.x, p.y);
  const angle = Math.abs(Math.atan2(PITCH.goalHalfWidth * 2 * Math.abs(gx - p.x), (gx - p.x) ** 2 + p.y * p.y - PITCH.goalHalfWidth ** 2));
  const blockers = laneOpenness(world, p.team, p, { x: gx, y: 0 }, 26);
  return clamp(1.3 - d / 26, 0, 1) * clamp(angle * 2.4, 0, 1) * (blockers < 0 ? 0.6 : 1);
}

/** The aim across the goal mouth (-1..1) toward the side the keeper leaves open. */
export function openSide(world, team) {
  const dir = world.attackDir(team);
  const keeper = world.players.find((k) => k.team !== team && k.role === 'GK');
  const ky = keeper ? keeper.y : 0;
  const side = ky * dir > 0 ? -1 : 1;
  return side * dir * world.rng.range(0.55, 0.9);
}

/** Decide and act for an AI player holding the ball; returns his wanted velocity. */
export function carrierThink(world, p, dt) {
  const ball = world.ball;
  const dir = world.attackDir(p.team);
  if (p.role === 'GK') return keeperDistribute(world, p, dt);

  p.think = (p.think || 0) - dt;
  const pressure = nearestOpponent(world, p.team, p.x, p.y);
  if (p.think <= 0 && p.cooldown <= 0) {
    p.think = world.rng.range(0.18, 0.34);
    if (inOwnBox(world, p.team, p.x, p.y) && pressure < 3) {
      clearance(world, p);
      return { x: p.vx, y: p.vy };
    }
    const chance = shotChance(world, p);
    if (chance > 0.2 + world.rng.next() * 0.3) {
      const gd = Math.hypot(dir * PITCH.halfLength - p.x, p.y);
      shoot(world, p, openSide(world, p.team), clamp(0.5 + gd / 45 + world.rng.range(-0.08, 0.12), 0.45, 0.95), world.rng.range(-0.4, 0.4));
      return { x: p.vx, y: p.vy };
    }
    const options = passOptions(world, p);
    const cross = crossOption(world, p);
    if (cross) options.push(cross);
    const ahead = nearestAhead(world, p);
    const dribbleValue = clamp(ahead / 6, 0, 2.2) + (pressure > 3 ? 0.3 : -0.6) + (TACTICS[world.tactics[p.team]].key === 'high' ? 0.1 : 0);
    let best = null;
    for (const o of options) {
      const v = o.value + world.rng.range(-0.25, 0.25) + (pressure < 2.2 ? 0.45 : 0);
      if (!best || v > best.v) best = { o, v };
    }
    const holdTime = (p.carry = (p.carry || 0) + 0.25);
    if (best && (best.v > dribbleValue || holdTime > 3.2)) {
      p.carry = 0;
      const o = best.o;
      if (o.lofted) loftedPass(world, p, o.tx, o.ty, 0.4);
      else groundPass(world, p, o.tx, o.ty, clamp(o.d / 40, 0, 1));
      return { x: p.vx, y: p.vy };
    }
  }
  return dribbleVelocity(world, p, pressure);
}

/** Free space straight ahead of the carrier toward goal. */
function nearestAhead(world, p) {
  const dir = world.attackDir(p.team);
  let best = 30;
  for (const o of world.players) {
    if (o.team === p.team) continue;
    const fx = (o.x - p.x) * dir;
    if (fx < 0) continue;
    const side = Math.abs(o.y - p.y);
    if (side < fx * 0.8 + 1.5) best = Math.min(best, Math.hypot(fx, side));
  }
  return best;
}

/** Carry the ball toward goal, bending away from the nearest defender in front. */
function dribbleVelocity(world, p, pressure) {
  const dir = world.attackDir(p.team);
  const gx = dir * (PITCH.halfLength - 6);
  let wx = gx - p.x;
  let wy = (0 - p.y) * 0.35;
  for (const o of world.players) {
    if (o.team === p.team) continue;
    const dx = p.x - o.x;
    const dy = p.y - o.y;
    const d = Math.hypot(dx, dy);
    if (d < 6 && d > 0.01) {
      wx += (dx / d) * (6 - d) * 3;
      wy += (dy / d) * (6 - d) * 4;
    }
  }
  const l = Math.hypot(wx, wy) || 1;
  p.sprint = pressure > 2.5 && p.stamina > 0.3;
  const s = topSpeed(p, p.sprint, true);
  return { x: (wx / l) * s, y: (wy / l) * s };
}

/** A keeper with the ball in his hands waits a moment, then throws short or punts long. */
function keeperDistribute(world, k, dt) {
  k.holdTimer = (k.holdTimer ?? 1) - dt;
  if (k.holdTimer > 0) return { x: 0, y: 0 };
  const options = passOptions(world, k).filter((o) => !o.lofted && o.d < 30);
  options.sort((a, b) => b.value - a.value);
  if (options.length > 0 && options[0].value > 0.6 && world.rng.chance(0.65)) {
    groundPass(world, k, options[0].tx, options[0].ty, 0.5);
  } else {
    const dir = world.attackDir(k.team);
    loftedPass(world, k, k.x + dir * world.rng.range(38, 50), world.rng.range(-18, 18), 0.6);
  }
  return { x: 0, y: 0 };
}
