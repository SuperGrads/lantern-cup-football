// Bodies meeting the ball and each other: who traps a loose ball (a hard one may bounce off his
// shin), headers from crosses, keepers' hands, the ball kept at a dribbler's feet, sliding
// tackles that win the ball or bring a man down, and players shouldering apart.
import { BALL, PITCH } from '../config.js';
import { attemptSave, inOwnBox } from '../ai/keeper.js';
import { canAct } from './player.js';
import { loseBall, strike } from './kicks.js';
import { ruleFoul } from './referee.js';

/** Keep the ball at the dribbler's feet, a stride ahead, touched forward as he runs. */
export function carryBall(world) {
  const ball = world.ball;
  const p = ball.owner;
  if (!p) return;
  if (p.role === 'GK' && p.holdTimer > 0) {
    ball.x = p.x + Math.cos(p.facing) * 0.3;
    ball.y = p.y + Math.sin(p.facing) * 0.3;
    ball.z = 1.0;
  } else {
    const speed = Math.hypot(p.vx, p.vy);
    const reach = 0.45 + Math.min(0.5, speed * 0.05) * (0.6 + 0.4 * Math.abs(Math.sin(p.stride * 1.6)));
    ball.x = p.x + Math.cos(p.facing) * reach;
    ball.y = p.y + Math.sin(p.facing) * reach;
    ball.z = 0;
  }
  ball.vx = p.vx;
  ball.vy = p.vy;
  ball.vz = 0;
  ball.spinAngle += Math.hypot(p.vx, p.vy) * (1 / 60) * 2.4;
}

/** A loose ball meets whoever is nearest and able: trap, deflection, header or keeper's save. */
export function looseBallContacts(world, dt) {
  const ball = world.ball;
  if (ball.owner || ball.inNet) return;
  if (ball.noTouch) {
    ball.noTouch.time -= dt;
    if (ball.noTouch.time <= 0) ball.noTouch = null;
  }
  // Keepers first: a shot within reach meets their hands.
  for (const k of world.players) {
    if (k.role !== 'GK' || (ball.noTouch && ball.noTouch.id === k.id)) continue;
    if (!inOwnBox(world, k.team, ball.x, ball.y)) continue;
    const shotSpeed = Math.hypot(ball.vx, ball.vy);
    if (shotSpeed > 8 && ball.lastTouch && ball.lastTouch.team !== k.team) {
      if (attemptSave(world, k)) return;
    } else if (Math.hypot(ball.x - k.x, ball.y - k.y) < 1.3 && ball.z < 2.4 && canAct(k)) {
      take(world, k);
      k.holdTimer = 0.9;
      return;
    }
  }
  if (ball.freeTime > 0) {
    ball.freeTime -= dt;
    return;
  }
  let best = null;
  let bestD = 99;
  for (const p of world.players) {
    if (!canAct(p) || p.cooldown > 0 || (ball.noTouch && ball.noTouch.id === p.id)) continue;
    const d = Math.hypot(ball.x - p.x, ball.y - p.y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  if (!best) return;
  if (bestD < BALL.controlRange && ball.z < BALL.controlHeight) {
    const speed = Math.hypot(ball.vx, ball.vy, ball.vz);
    const grip = speed < 17 ? 1 : Math.max(0.2, 1.4 - speed / 24);
    if (world.rng.chance(grip)) take(world, best);
    else deflect(world, best);
  } else if (bestD < 0.8 && ball.z >= BALL.controlHeight && ball.z < BALL.headerHeight + 0.3 && best.role !== 'GK') {
    header(world, best);
  }
}

function take(world, p) {
  const ball = world.ball;
  const was = ball.lastTouch;
  ball.owner = p;
  ball.lastTouch = p;
  ball.saveTried = null;
  ball.noTouch = null;
  p.carry = 0;
  p.think = 0.12;
  world.stats.received(p);
  world.lastPossession = p.team;
  if (!was || was.team !== p.team) world.events.push({ kind: 'turnover', team: p.team });
  world.events.push({ kind: 'control', by: p });
}

function deflect(world, p) {
  const ball = world.ball;
  ball.vx = -ball.vx * 0.3 + world.rng.range(-3, 3);
  ball.vy = -ball.vy * 0.3 + world.rng.range(-3, 3);
  ball.vz = Math.abs(ball.vz) * 0.3 + 1.5;
  ball.lastTouch = p;
  ball.noTouch = { id: p.id, time: 0.35 };
  world.events.push({ kind: 'kick', strength: 6, by: p, what: 'deflect' });
}

/** A header: toward goal in the attacking third, otherwise away from danger. */
function header(world, p) {
  const dir = world.attackDir(p.team);
  const ball = world.ball;
  const gx = dir * PITCH.halfLength;
  const attackingThird = (ball.x * dir) > PITCH.halfLength - 22;
  let a;
  let pace;
  let lift;
  if (attackingThird) {
    a = Math.atan2(world.rng.range(-2.6, 2.6) - ball.y, gx - ball.x);
    pace = 15;
    lift = world.rng.range(-1.5, 1.2);
    world.stats.shot(p, world);
  } else {
    a = Math.atan2(world.rng.range(-12, 12), dir * 20);
    pace = 13;
    lift = 4;
  }
  strike(world, p, Math.cos(a) * pace, Math.sin(a) * pace, lift, 0, 'header');
  p.headerPose = 0.35;
  if (attackingThird) world.events.push({ kind: 'shot', by: p });
}

/** Sliding tackles in motion: the ball first is a clean win, the man first is a foul. */
export function slideContacts(world) {
  const ball = world.ball;
  for (const s of world.players) {
    if (s.state !== 'slide' || s.won) continue;
    const toBall = Math.hypot(ball.x - s.x, ball.y - s.y);
    const owner = ball.owner;
    if (toBall < 1.1 && ball.z < 0.6 && (!owner || owner.team !== s.team)) {
      if (owner) loseBall(world, owner, s, 7);
      else strike(world, s, s.vx * 0.9, s.vy * 0.9, 0.8, 0, 'block');
      world.stats.tackle(s);
      s.won = true;
      continue;
    }
    if (!owner || owner.team === s.team || s.fouled) continue;
    const toMan = Math.hypot(owner.x - s.x, owner.y - s.y);
    if (toMan < 0.85) {
      s.fouled = true;
      const behind = Math.cos(Math.atan2(s.vy, s.vx) - owner.facing) > 0.5;
      if (world.rng.chance(behind ? 0.85 : 0.5)) ruleFoul(world, s, owner, behind && world.rng.chance(0.5));
    }
  }
  for (const s of world.players) {
    if (s.state !== 'slide') {
      s.fouled = false;
      s.won = false;
    }
  }
}

/** Push overlapping players apart so they never stand inside one another. */
export function separatePlayers(world) {
  const list = world.players;
  for (let i = 0; i < list.length; i++) {
    for (let j = i + 1; j < list.length; j++) {
      const a = list[i];
      const b = list[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      if (d < 0.75 && d > 1e-4) {
        const push = (0.75 - d) / 2;
        a.x -= (dx / d) * push;
        a.y -= (dy / d) * push;
        b.x += (dx / d) * push;
        b.y += (dy / d) * push;
      }
    }
  }
}
