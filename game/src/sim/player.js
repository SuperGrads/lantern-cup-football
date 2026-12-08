// A footballer: where he stands, how he runs (jog, sprint, turning), how stamina drains and
// returns, and his short states (sliding in, sprawled after a tackle, diving as a keeper,
// celebrating). Decisions belong to the AI and the human controls; this file only moves him.
import { PITCH, RUN } from '../config.js';
import { clamp } from '../core/vector.js';

export function createPlayer(team, index, shape, name) {
  return {
    id: team * 11 + index,
    team,
    index,
    number: shape.number,
    role: shape.role,
    name,
    homeAx: shape.ax,
    homeAy: shape.ay,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    facing: 0,
    stamina: 1,
    state: 'run',
    timer: 0,
    cooldown: 0,
    stride: 0,
    target: { x: 0, y: 0 },
    sprint: false,
    human: false,
    dive: null,
    card: 0,
  };
}

/** Top speed now, from the effort asked and the stamina left. */
export function topSpeed(p, sprint, withBall) {
  const fresh = RUN.tired + (1 - RUN.tired) * Math.min(1, p.stamina * 1.6);
  const base = withBall ? RUN.dribble : sprint && p.stamina > 0.05 ? RUN.sprint : RUN.jog;
  return base * fresh;
}

/**
 * Steer the player toward a wanted velocity (wx, wy) with limited acceleration, drain or recover
 * stamina, turn him to face where he runs and advance his stride. States other than 'run' move
 * him on their own.
 */
export function movePlayer(p, wx, wy, dt, withBall) {
  p.cooldown = Math.max(0, p.cooldown - dt);
  if (p.state === 'slide') {
    p.timer -= dt;
    p.vx *= 1 - 2.2 * dt;
    p.vy *= 1 - 2.2 * dt;
    if (p.timer <= 0) setState(p, 'stun', RUN.stunTime * 0.6);
  } else if (p.state === 'stun' || p.state === 'dive' || p.state === 'down') {
    p.timer -= dt;
    p.vx *= 1 - 5 * dt;
    p.vy *= 1 - 5 * dt;
    if (p.timer <= 0) setState(p, 'run', 0);
  } else {
    const ax = wx - p.vx;
    const ay = wy - p.vy;
    const need = Math.hypot(ax, ay);
    const step = RUN.accel * dt;
    if (need > step) {
      p.vx += (ax / need) * step;
      p.vy += (ay / need) * step;
    } else {
      p.vx = wx;
      p.vy = wy;
    }
    if (p.state === 'celebrate') p.timer -= dt;
  }

  p.x += p.vx * dt;
  p.y += p.vy * dt;
  const edgeX = PITCH.halfLength + PITCH.runoff - 0.5;
  const edgeY = PITCH.halfWidth + PITCH.runoff - 0.5;
  p.x = clamp(p.x, -edgeX, edgeX);
  p.y = clamp(p.y, -edgeY, edgeY);

  const speed = Math.hypot(p.vx, p.vy);
  if (speed > 0.4 && p.state === 'run') {
    const want = Math.atan2(p.vy, p.vx);
    let turn = want - p.facing;
    while (turn > Math.PI) turn -= Math.PI * 2;
    while (turn < -Math.PI) turn += Math.PI * 2;
    p.facing += clamp(turn, -RUN.turn * dt, RUN.turn * dt);
  }
  p.stride += speed * dt * 1.9;

  const sprinting = p.sprint && speed > RUN.jog * 0.9;
  if (sprinting) p.stamina -= RUN.drainSprint * dt;
  else if (speed > 2) p.stamina -= RUN.drainJog * dt;
  else p.stamina += RUN.recover * dt;
  if (!sprinting && speed <= 2) p.stamina += RUN.recover * 0.5 * dt;
  p.stamina = clamp(p.stamina, 0, 1);
}

export function setState(p, state, time) {
  p.state = state;
  p.timer = time;
}

/** Whether the player can act now (pass, shoot, tackle, take the ball). */
export const canAct = (p) => p.state === 'run' || p.state === 'celebrate';

/** Steering velocity toward (tx, ty), easing off as he arrives. */
export function seek(p, tx, ty, speed) {
  const dx = tx - p.x;
  const dy = ty - p.y;
  const d = Math.hypot(dx, dy);
  if (d < 0.15) return { x: 0, y: 0 };
  const s = Math.min(speed, d * 2.2);
  return { x: (dx / d) * s, y: (dy / d) * s };
}
