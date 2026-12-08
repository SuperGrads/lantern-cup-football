// The goalkeepers: narrowing the angle on the line between ball and goal, coming off the line for
// loose balls in the box, diving at shots (a catch, a parry, or a goal), and starting play again
// with a throw or a long punt.
import { PITCH, RUN } from '../config.js';
import { clamp } from '../core/vector.js';
import { predictBall } from '../sim/ball.js';
import { seek, setState, topSpeed } from '../sim/player.js';

/** Where the keeper wants to stand: on the ball-goal line, further out as the ball comes closer. */
export function keeperSpot(world, k) {
  const ball = world.ball;
  const own = -world.attackDir(k.team);
  const gx = own * PITCH.halfLength;
  const dx = ball.x - gx;
  const dy = ball.y;
  const d = Math.hypot(dx, dy) || 1;
  const out = clamp(0.8 + (40 - d) * 0.05, 0.8, 4.2) * (d < 20 ? 1 : 0.7);
  return {
    x: gx + (dx / d) * out,
    y: clamp((dy / d) * out * 1.4, -(PITCH.goalHalfWidth - 0.4), PITCH.goalHalfWidth - 0.4),
  };
}

/** True while (x, y) is inside the penalty area the keeper guards. */
export function inOwnBox(world, team, x, y) {
  const own = -world.attackDir(team);
  return x * own > PITCH.halfLength - PITCH.boxDepth && Math.abs(y) < PITCH.boxHalfWidth;
}

/** A shot heading for this keeper's goal: where and when it crosses the line, or null. */
export function incomingShot(world, k) {
  const ball = world.ball;
  if (ball.owner || !ball.lastTouch || ball.lastTouch.team === k.team) return null;
  const own = -world.attackDir(k.team);
  if (ball.vx * own < 6) return null;
  const t = (own * PITCH.halfLength - ball.x) / ball.vx;
  if (t < 0 || t > 1.8) return null;
  const at = predictBall(ball, t);
  if (Math.abs(at.y) > PITCH.goalHalfWidth + 1.5 || at.z > PITCH.goalHeight + 1) return null;
  return { t, y: at.y, z: at.z };
}

/** One step of keeper thinking: returns the wanted velocity. */
export function keeperThink(world, k, dt) {
  const ball = world.ball;
  if (k.state === 'dive') return { x: k.vx, y: k.vy };
  const shot = incomingShot(world, k);
  if (shot && k.state === 'run') {
    const own = -world.attackDir(k.team);
    const lineX = own * (PITCH.halfLength - 0.6);
    const reach = Math.abs(shot.y - k.y);
    if (reach > 0.9 && shot.t < 0.9) {
      // Dive across the goal toward where the ball will cross.
      setState(k, 'dive', 0.85);
      const dir = Math.sign(shot.y - k.y);
      k.vx = (lineX - k.x) * 1.5;
      k.vy = dir * Math.min(7.5, reach / Math.max(0.25, shot.t));
      k.dive = { dir, high: shot.z > 1.2 };
      return { x: k.vx, y: k.vy };
    }
    return seek(k, lineX, shot.y, RUN.sprint);
  }
  // Rush out for a loose ball in the box that he reaches first.
  if (!ball.owner && inOwnBox(world, k.team, ball.x, ball.y)) {
    const mine = Math.hypot(ball.x - k.x, ball.y - k.y);
    let theirs = 99;
    for (const o of world.players) if (o.team !== k.team) theirs = Math.min(theirs, Math.hypot(ball.x - o.x, ball.y - o.y));
    if (mine < theirs + 1.5) {
      const at = predictBall(ball, 0.3);
      k.sprint = true;
      return seek(k, at.x, at.y, topSpeed(k, true, false));
    }
  }
  k.sprint = false;
  const spot = keeperSpot(world, k);
  return seek(k, spot.x, spot.y, RUN.jog);
}

/**
 * The keeper meets a shot within his reach: a save he holds, one he pushes away, or none.
 * Called by the match when a loose shot passes within reach; returns true when he got to it.
 */
export function attemptSave(world, k) {
  const ball = world.ball;
  if (ball.saveTried === k.id) return false;
  const dx = ball.x - k.x;
  const dy = ball.y - k.y;
  const reachXY = k.state === 'dive' ? 2.1 : 1.15;
  const reachZ = k.state === 'dive' ? 2.5 : 2.35;
  if (Math.hypot(dx, dy) > reachXY || ball.z > reachZ) return false;
  ball.saveTried = k.id;
  const speed = Math.hypot(ball.vx, ball.vy, ball.vz);
  const stretch = Math.hypot(dx, dy) / reachXY;
  const chance = clamp(1.08 - stretch * 0.55 - (speed - 14) * 0.022 - (ball.z > 1.9 ? 0.12 : 0), 0.08, 0.97);
  if (!world.rng.chance(chance)) return false;
  world.stats.teams[k.team].saves += 1;
  if (speed < 21 && stretch < 0.75) {
    ball.owner = k;
    ball.vx = 0;
    ball.vy = 0;
    ball.vz = 0;
    k.holdTimer = 1.1;
    world.events.push({ kind: 'save', by: k, caught: true });
  } else {
    const own = -world.attackDir(k.team);
    ball.vx = own * -Math.abs(ball.vx) * 0.3;
    ball.vy = (dy >= 0 ? 1 : -1) * world.rng.range(5, 11);
    ball.vz = world.rng.range(2, 5);
    ball.lastTouch = k;
    ball.noTouch = { id: k.id, time: 0.5 };
    world.events.push({ kind: 'save', by: k, caught: false });
  }
  return true;
}
