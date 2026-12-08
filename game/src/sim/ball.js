// The ball in flight and on the grass: gravity, air drag, curl from spin, bounces that lose pace,
// rolling friction, and the goal frame (posts, crossbar and net). It reports what it crossed each
// step (a goal, the goal line, a post) so the referee can rule on it.
import { BALL, PITCH } from '../config.js';

export function createBall() {
  return { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, spin: 0, spinAngle: 0, owner: null, lastTouch: null, inNet: 0, trail: [] };
}

/** Put the ball dead still at (x, y) on the grass. */
export function placeBall(ball, x, y) {
  Object.assign(ball, { x, y, z: 0, vx: 0, vy: 0, vz: 0, spin: 0, owner: null, inNet: 0 });
  ball.trail.length = 0;
}

export const speedOf = (ball) => Math.hypot(ball.vx, ball.vy, ball.vz);

/**
 * Advance a loose ball by dt. Returns an event or null: { kind: 'goal', side } when the whole ball
 * crossed the line between the posts and under the bar, { kind: 'byline', side, y } when it left
 * over a goal line elsewhere, { kind: 'frame', part } when it struck a post or the bar.
 */
export function stepBall(ball, dt) {
  const prevX = ball.x;
  const speed = Math.hypot(ball.vx, ball.vy, ball.vz);
  const drag = 1 - Math.min(0.5, BALL.airDrag * speed * dt);
  ball.vx *= drag;
  ball.vy *= drag;
  ball.vz *= drag;

  const airborne = ball.z > 0.001 || ball.vz > 0;
  if (airborne) {
    ball.vz -= BALL.gravity * dt;
    if (ball.spin !== 0) {
      // Curl: the spin pushes the ball sideways to its flight, fading as it flies.
      const h = Math.hypot(ball.vx, ball.vy) || 1;
      ball.vx += (-ball.vy / h) * ball.spin * BALL.spinCurve * dt * h * 0.1;
      ball.vy += (ball.vx / h) * ball.spin * BALL.spinCurve * dt * h * 0.1;
      ball.spin *= 1 - 0.6 * dt;
    }
  }
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.z += ball.vz * dt;

  if (ball.z <= 0) {
    ball.z = 0;
    if (ball.vz < -1.4) {
      ball.vz = -ball.vz * BALL.bounce;
      ball.vx *= 0.86;
      ball.vy *= 0.86;
      ball.spin *= 0.5;
    } else {
      ball.vz = 0;
      ball.spin = 0;
      const h = Math.hypot(ball.vx, ball.vy);
      if (h > 0) {
        const slowed = Math.max(0, h - BALL.rollFriction * dt);
        ball.vx *= slowed / h;
        ball.vy *= slowed / h;
      }
    }
  }
  ball.spinAngle += Math.hypot(ball.vx, ball.vy) * dt * 2.4;

  if (ball.inNet) return holdInNet(ball);
  return crossGoalLine(ball, prevX);
}

/** Check the goal line crossings of this step against the frame. */
function crossGoalLine(ball, prevX) {
  const line = PITCH.halfLength;
  for (const side of [1, -1]) {
    const before = prevX * side;
    const after = ball.x * side;
    if (before <= line && after > line) {
      const r = BALL.radius;
      const post = PITCH.goalHalfWidth;
      const ay = Math.abs(ball.y);
      const nearPost = Math.abs(ay - post) < 0.12 + r;
      const nearBar = Math.abs(ball.z - PITCH.goalHeight) < 0.12 + r && ay < post + 0.1;
      if (nearPost && ball.z < PITCH.goalHeight + 0.1) {
        ball.x = side * (line - 0.02);
        ball.vx = -ball.vx * 0.6;
        ball.vy += (ball.y > 0 ? 1 : -1) * (ay < post ? -1.5 : 1.5);
        return { kind: 'frame', part: 'post', side };
      }
      if (nearBar) {
        ball.x = side * (line - 0.02);
        ball.vx = -ball.vx * 0.55;
        ball.vz = Math.abs(ball.vz) * 0.4 + 1;
        return { kind: 'frame', part: 'bar', side };
      }
      if (ay < post && ball.z < PITCH.goalHeight) {
        ball.inNet = side;
        return { kind: 'goal', side };
      }
      return { kind: 'byline', side, y: ball.y };
    }
  }
  return null;
}

/** Inside the goal the net catches the ball: it slows sharply and drops. */
function holdInNet(ball) {
  const side = ball.inNet;
  const back = PITCH.halfLength + PITCH.goalDepth - 0.2;
  if (ball.x * side > back) {
    ball.x = side * back;
    ball.vx = -ball.vx * 0.15;
  }
  const wall = PITCH.goalHalfWidth - 0.15;
  if (Math.abs(ball.y) > wall) {
    ball.y = Math.sign(ball.y) * wall;
    ball.vy = -ball.vy * 0.2;
  }
  if (ball.z > PITCH.goalHeight - 0.2) {
    ball.z = PITCH.goalHeight - 0.2;
    ball.vz = -Math.abs(ball.vz) * 0.2;
  }
  ball.vx *= 0.9;
  ball.vy *= 0.9;
  return null;
}

/** Where a ball rolling or flying now will be in t seconds, ignoring bounces (for interceptions). */
export function predictBall(ball, t) {
  const h = Math.hypot(ball.vx, ball.vy);
  let travel;
  if (ball.z < 0.05 && ball.vz <= 0) {
    const stopT = h / BALL.rollFriction;
    const tt = Math.min(t, stopT);
    travel = h * tt - 0.5 * BALL.rollFriction * tt * tt;
  } else {
    travel = h * t * (1 - Math.min(0.4, BALL.airDrag * h * t * 0.5));
  }
  const ux = h > 0 ? ball.vx / h : 0;
  const uy = h > 0 ? ball.vy / h : 0;
  const z = Math.max(0, ball.z + ball.vz * t - 0.5 * BALL.gravity * t * t);
  return { x: ball.x + ux * travel, y: ball.y + uy * travel, z };
}
