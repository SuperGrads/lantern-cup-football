// The human's player: the controls' intent (a direction, sprint, a charged pass, lofted ball or
// shot, a tackle) turned into football. A pass goes to the teammate best lined up with the aim
// (keyboard direction or mouse point) and is led into his run; with nobody there it goes into space.
import { PITCH } from '../config.js';
import { clamp } from '../core/vector.js';
import { openSide } from '../ai/carrier.js';
import { groundPass, loftedPass, shoot, standingTackle, startSlide } from './kicks.js';
import { topSpeed } from './player.js';

/** The teammate a pass in direction (dx, dy) should find, or null. */
export function passTarget(world, p, dx, dy) {
  const l = Math.hypot(dx, dy);
  if (l < 1e-3) return null;
  const ux = dx / l;
  const uy = dy / l;
  let best = null;
  let bestScore = -1e9;
  for (const m of world.players) {
    if (m.team !== p.team || m === p || m.role === 'GK') continue;
    const mx = m.x - p.x;
    const my = m.y - p.y;
    const d = Math.hypot(mx, my);
    if (d < 3 || d > 60) continue;
    const cos = (mx * ux + my * uy) / d;
    if (cos < 0.72) continue;
    const score = cos * 3 - d / 30;
    if (score > bestScore) {
      bestScore = score;
      best = m;
    }
  }
  return best;
}

/** The space a through ball is played into: ahead of the receiver toward goal, further with power. */
export function throughBallSpot(world, p, m, power) {
  const dir = world.attackDir(p.team);
  const ahead = 7 + power * 9;
  return {
    x: clamp(m.x + dir * ahead + m.vx * 0.5, -PITCH.halfLength + 3, PITCH.halfLength - 3),
    y: m.y + m.vy * 0.5 + (0 - m.y) * 0.15,
  };
}

/** Wanted velocity of the human's player this step, and any kick or tackle he makes. */
export function humanThink(world, p, intent, dt, setPiece = false) {
  const ball = world.ball;
  const move = intent ? intent.move : { x: 0, y: 0 };
  const sprint = !!(intent && intent.sprint);
  const owns = ball.owner === p;
  p.sprint = sprint && !setPiece;
  if (!intent) return { x: 0, y: 0 };

  if (owns && p.cooldown <= 0) {
    const aim = intent.aim;
    let dx = move.x;
    let dy = move.y;
    if (aim && intent.mouseKick) {
      dx = aim.x - p.x;
      dy = aim.y - p.y;
    }
    if (Math.hypot(dx, dy) < 1e-3) {
      dx = Math.cos(p.facing);
      dy = Math.sin(p.facing);
    }
    if (intent.pass !== null || intent.loft !== null) {
      const lofted = intent.loft !== null;
      const power = lofted ? intent.loft : intent.pass;
      const m = passTarget(world, p, dx, dy);
      let tx;
      let ty;
      if (aim && intent.mouseKick && !m) {
        tx = aim.x;
        ty = aim.y;
      } else if (m && sprint && !lofted) {
        // Through ball: Shift + pass slides it into the space ahead of the runner, who goes for it.
        const ahead = throughBallSpot(world, p, m, power);
        tx = ahead.x;
        ty = ahead.y;
        m.runTimer = 2.2;
      } else if (m) {
        const d = Math.hypot(m.x - p.x, m.y - p.y);
        const lead = clamp(d / 15, 0.25, 1.3) * (1 + power * 0.6);
        tx = m.x + m.vx * lead;
        ty = m.y + m.vy * lead;
      } else {
        const l = Math.hypot(dx, dy);
        const reach = 12 + power * 22;
        tx = p.x + (dx / l) * reach;
        ty = p.y + (dy / l) * reach;
      }
      ty = clamp(ty, -PITCH.halfWidth + 0.5, PITCH.halfWidth - 0.5);
      if (lofted) loftedPass(world, p, tx, ty, power);
      else groundPass(world, p, tx, ty, power);
      return { x: p.vx, y: p.vy };
    }
    if (intent.shoot !== null && world.restart?.kind !== 'throw') {
      let aimY;
      if (aim && intent.mouseKick) aimY = aim.y / PITCH.goalHalfWidth;
      else if (Math.abs(move.y) > 0.2) aimY = Math.sign(move.y) * 0.8;
      else aimY = openSide(world, p.team);
      shoot(world, p, aimY, intent.shoot, clamp(move.y * -0.3, -0.5, 0.5));
      return { x: p.vx, y: p.vy };
    }
  }
  if (setPiece) return { x: 0, y: 0 };
  if (!owns && p.cooldown <= 0) {
    if (intent.tackle) standingTackle(world, p);
    else if (intent.slide) {
      if (Math.hypot(move.x, move.y) > 0.1) p.facing = Math.atan2(move.y, move.x);
      startSlide(p);
      return { x: p.vx, y: p.vy };
    }
  }
  if (intent.press) world.callPress[p.team] = 2.5;
  const s = topSpeed(p, sprint, owns);
  const l = Math.hypot(move.x, move.y);
  if (l < 0.1) return { x: 0, y: 0 };
  return { x: (move.x / l) * s, y: (move.y / l) * s };
}
