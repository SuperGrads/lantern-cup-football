// The referee and the laws as this game keeps them: the match clock and its two halves, kick-offs,
// goals and own goals, throw-ins, corners, goal kicks and free kicks after fouls, ends swapped at
// half time and the final whistle.
import { MATCH, PITCH } from '../config.js';
import { clamp } from '../core/vector.js';
import { placeBall } from './ball.js';
import { setState } from './player.js';

/** Game seconds that pass for each real second of play, from the chosen match length. */
export const clockRate = (world) => 5400 / (world.minutes * 60);

/** The clock as the scoreboard shows it, "mm:ss", counting each half from 0' or 45'. */
export function clockText(world) {
  const s = Math.floor(world.clock);
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

export const matchMinute = (world) => Math.min(90, Math.floor(world.clock / 60) + 1);

/** Line both teams up in their own halves, the kicking side's striker on the spot. */
export function setupKickoff(world, team) {
  world.phase = 'kickoff';
  world.phaseTimer = MATCH.restartPause + 0.4;
  placeBall(world.ball, 0, 0);
  world.ball.lastTouch = null;
  for (const p of world.players) {
    const dir = world.attackDir(p.team);
    let ax = Math.min(p.homeAx * 0.92, -0.04);
    let ay = p.homeAy * 0.92;
    if (p.team === team && p.number === 9) {
      ax = -0.005;
      ay = 0.02;
    } else if (p.team === team && p.number === 10) {
      ax = -0.1;
      ay = -0.2;
    } else if (p.team !== team) {
      ax = Math.min(ax, -(PITCH.circleRadius + 0.6) / PITCH.halfLength);
    }
    p.x = ax * PITCH.halfLength * dir;
    p.y = ay * PITCH.halfWidth * dir;
    p.vx = 0;
    p.vy = 0;
    p.facing = dir > 0 ? 0 : Math.PI;
    setState(p, 'run', 0);
    p.mustPass = false;
  }
  const taker = world.players.find((p) => p.team === team && p.number === 9);
  world.restart = { kind: 'kickoff', team, x: 0, y: 0, taker };
}

/** Stop play for a set piece: the ball goes to its spot and the taker walks to it. */
export function setRestart(world, kind, team, x, y) {
  world.phase = 'restart';
  world.phaseTimer = MATCH.restartPause;
  const bx = clamp(x, -PITCH.halfLength, PITCH.halfLength);
  const by = clamp(y, -PITCH.halfWidth, PITCH.halfWidth);
  placeBall(world.ball, bx, by);
  let taker = null;
  if (kind === 'goalkick') taker = world.players.find((p) => p.team === team && p.role === 'GK');
  else {
    let best = 1e9;
    for (const p of world.players) {
      if (p.team !== team || p.role === 'GK') continue;
      const d = Math.hypot(p.x - bx, p.y - by);
      if (d < best) {
        best = d;
        taker = p;
      }
    }
  }
  world.restart = { kind, team, x: bx, y: by, taker };
  world.banner = { text: RESTART_NAMES[kind], sub: world.clubs[team].name, time: 1.6 };
  world.events.push({ kind: 'whistle', short: true });
  if (kind === 'corner') world.stats.teams[team].corners += 1;
}

const RESTART_NAMES = { throw: 'THROW-IN', corner: 'CORNER', goalkick: 'GOAL KICK', freekick: 'FREE KICK' };

/** Rule on a ball that crossed a goal line (from the ball's event). */
export function ruleByline(world, side, y) {
  const last = world.ball.lastTouch;
  const defending = world.players.find((p) => world.attackDir(p.team) === -side).team;
  const attacking = 1 - defending;
  if (last && last.team === defending) {
    setRestart(world, 'corner', attacking, side * (PITCH.halfLength - 0.3), Math.sign(y || 1) * (PITCH.halfWidth - 0.3));
  } else {
    setRestart(world, 'goalkick', defending, side * (PITCH.halfLength - PITCH.sixDepth), Math.sign(y || 1) * 4);
  }
}

/** Rule on a ball over a touchline: a throw to the side that did not touch it last. */
export function ruleTouchline(world) {
  const ball = world.ball;
  const last = ball.lastTouch;
  const team = last ? 1 - last.team : 0;
  setRestart(world, 'throw', team, ball.x, Math.sign(ball.y) * (PITCH.halfWidth - 0.2));
}

/** A goal: the score, the scorer (own goals counted to the other side), the celebration. */
export function ruleGoal(world, side) {
  const scoring = world.players.find((p) => world.attackDir(p.team) === side).team;
  const last = world.ball.lastTouch;
  const own = !!last && last.team !== scoring;
  world.score[scoring] += 1;
  world.stats.goal(scoring, last, matchMinute(world), own);
  world.phase = 'goal';
  world.phaseTimer = MATCH.goalPause;
  world.concededBy = 1 - scoring;
  world.banner = {
    text: 'GOAL!',
    sub: `${last ? `${last.name} ${own ? '(own goal) ' : ''}` : ''}${matchMinute(world)}'`,
    time: MATCH.goalPause,
    team: scoring,
  };
  world.events.push({ kind: 'goal', team: scoring });
  for (const p of world.players) {
    if (p.team === scoring && p.role !== 'GK') setState(p, 'celebrate', MATCH.goalPause);
  }
}

/** A foul: a free kick where it happened, the fouled man down, a booking for a reckless one. */
export function ruleFoul(world, offender, victim, reckless) {
  world.stats.teams[offender.team].fouls += 1;
  setState(victim, 'down', 1.3);
  if (reckless) {
    offender.card += 1;
    world.ticker(`Yellow card: ${offender.name} (${world.clubs[offender.team].short})`, '#ffd23f');
  }
  setRestart(world, 'freekick', victim.team, world.ball.x, world.ball.y);
}

/** Advance the clock while the ball is in play; whistle for half time and full time. */
export function runClock(world, dt) {
  if (world.phase !== 'play') return;
  const before = world.clock;
  world.clock += dt * clockRate(world);
  if (world.half === 1 && before < 2700 && world.clock >= 2700) {
    world.clock = 2700;
    world.phase = 'halftime';
    world.phaseTimer = MATCH.halfTimePause;
    world.banner = { text: 'HALF TIME', sub: `${world.clubs[0].short} ${world.score[0]} - ${world.score[1]} ${world.clubs[1].short}`, time: MATCH.halfTimePause };
    world.events.push({ kind: 'whistle', short: false });
  } else if (world.half === 2 && world.clock >= 5400) {
    world.clock = 5400;
    world.phase = 'fulltime';
    world.phaseTimer = 0;
    world.events.push({ kind: 'whistle', short: false, final: true });
  }
}
