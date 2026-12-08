// Off-the-ball football: the team keeps its 4-3-3 shape and slides it with the ball, pushes up
// when it has possession, drops into a compact block when it does not, and sends its nearest men
// to press the ball (how many and how far depends on the tactic). Forwards time runs in behind.
import { PITCH, TACTICS } from '../config.js';
import { clamp } from '../core/vector.js';
import { predictBall } from '../sim/ball.js';
import { ATTACK_PUSH } from '../sim/teams.js';
import { seek, topSpeed } from '../sim/player.js';

/** Ball position in a team's attacking terms (-1 own goal line, +1 the opponent's). */
export function ballInTerms(world, team) {
  const dir = world.attackDir(team);
  return { ax: (world.ball.x * dir) / PITCH.halfLength, ay: (world.ball.y * dir) / PITCH.halfWidth };
}

/** The shape spot a player should hold now, in world metres. */
export function shapeSpot(world, p) {
  const dir = world.attackDir(p.team);
  const tactic = TACTICS[world.tactics[p.team]];
  const b = ballInTerms(world, p.team);
  const owner = world.ball.owner;
  const attacking = owner ? owner.team === p.team : world.lastPossession === p.team;
  let ax;
  let ay;
  if (attacking) {
    ax = p.homeAx + ATTACK_PUSH[p.role] + b.ax * 0.32;
    ay = p.homeAy * tactic.width * 1.08 + b.ay * 0.18;
    if (p.runTimer > 0) ax = Math.max(ax, b.ax + 0.32);
    ax = Math.min(ax, offsideLine(world, p.team) - 0.01);
  } else {
    ax = p.homeAx * 0.78 + b.ax * 0.42 + tactic.line / PITCH.halfLength - 0.06;
    ay = p.homeAy * 0.72 * tactic.width + b.ay * 0.3;
    if (p.role === 'DF') ax = Math.min(ax, b.ax - 0.04);
  }
  ax = clamp(ax, -0.93, 0.9);
  ay = clamp(ay, -0.94, 0.94);
  return { x: ax * PITCH.halfLength * dir, y: ay * PITCH.halfWidth * dir };
}

/** The deepest opponent outfielder's line in attacking terms: forwards stay level with it. */
export function offsideLine(world, team) {
  const dir = world.attackDir(team);
  let deepest = 0;
  for (const o of world.players) {
    if (o.team === team || o.role === 'GK') continue;
    deepest = Math.max(deepest, (o.x * dir) / PITCH.halfLength);
  }
  return Math.max(deepest, ballInTerms(world, team).ax);
}

/** Where p can first meet the moving ball, by trying times ahead. */
export function interceptPoint(world, p) {
  const speed = topSpeed(p, true, false);
  for (let t = 0; t <= 3; t += 0.1) {
    const at = predictBall(world.ball, t);
    if (Math.hypot(at.x - p.x, at.y - p.y) <= speed * t + 0.6) return { x: at.x, y: at.y, t };
  }
  const at = predictBall(world.ball, 3);
  return { x: at.x, y: at.y, t: 3 };
}

/**
 * Who chases the ball for each team: when loose, each side's quickest to it; when held, the
 * defending side's nearest one or two within the tactic's pressing range.
 */
export function pickChasers(world) {
  const chasers = new Set();
  const ball = world.ball;
  for (const team of [0, 1]) {
    const tactic = TACTICS[world.tactics[team]];
    const mates = world.players.filter((p) => p.team === team && p.role !== 'GK' && p.state !== 'down');
    if (!ball.owner) {
      let best = null;
      let bestT = 99;
      for (const p of mates) {
        const it = interceptPoint(world, p);
        if (it.t < bestT) {
          bestT = it.t;
          best = p;
        }
      }
      if (best) chasers.add(best);
    } else if (ball.owner.team !== team) {
      const sorted = mates
        .map((p) => ({ p, d: Math.hypot(p.x - ball.x, p.y - ball.y) }))
        .sort((a, b) => a.d - b.d);
      const b = ballInTerms(world, team);
      const deep = b.ax < -0.45;
      const count = world.callPress[team] > 0 ? 2 : tactic.pressers;
      for (let i = 0; i < Math.min(count, sorted.length); i++) {
        if (i === 0 || sorted[i].d < tactic.pressRange || deep) chasers.add(sorted[i].p);
      }
    }
  }
  return chasers;
}

/** The wanted velocity of an AI outfielder without the ball. */
export function offBallThink(world, p, chasing) {
  const ball = world.ball;
  if (chasing) {
    if (!ball.owner) {
      const it = interceptPoint(world, p);
      p.sprint = it.t > 0.4;
      return seek(p, it.x, it.y, topSpeed(p, p.sprint, false));
    }
    // Press the carrier, goal side of him.
    const own = -world.attackDir(p.team) * PITCH.halfLength;
    const gx = ball.x + (own - ball.x) * 0.06;
    const gy = ball.y * 0.96;
    const d = Math.hypot(ball.x - p.x, ball.y - p.y);
    p.sprint = d > 4;
    return seek(p, gx, gy, topSpeed(p, p.sprint, false));
  }
  const spot = shapeSpot(world, p);
  const d = Math.hypot(spot.x - p.x, spot.y - p.y);
  p.sprint = d > 9 || p.runTimer > 0;
  return seek(p, spot.x, spot.y, topSpeed(p, p.sprint, false) * (d > 2 ? 1 : 0.6));
}

/** Now and then a forward or winger bursts in behind while his side builds. */
export function triggerRuns(world, team, dt) {
  const owner = world.ball.owner;
  for (const p of world.players) if (p.team === team) p.runTimer = Math.max(0, (p.runTimer || 0) - dt);
  if (!owner || owner.team !== team) return;
  if (!world.rng.chance(0.55 * dt)) return;
  const runners = world.players.filter((p) => p.team === team && (p.role === 'FW' || p.role === 'MF') && p !== owner && !(p.runTimer > 0));
  if (runners.length === 0) return;
  const p = world.rng.pick(runners);
  p.runTimer = world.rng.range(1.6, 2.8);
}
