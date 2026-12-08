// One match of the Lantern Cup: the world (22 players, the ball, the clock, the score, the
// tactics) and its fixed 1/60 s step, which runs the referee's phases, every player's thinking
// (AI or the human's intent), the ball's flight and every contact in order.
import { MATCH, PITCH } from '../config.js';
import { createRandom } from '../core/random.js';
import { carrierThink } from '../ai/carrier.js';
import { keeperThink } from '../ai/keeper.js';
import { offBallThink, pickChasers, triggerRuns } from '../ai/team-shape.js';
import { createBall, stepBall } from './ball.js';
import { carryBall, looseBallContacts, separatePlayers, slideContacts } from './contacts.js';
import { humanThink } from './human.js';
import { canAct, createPlayer, movePlayer, seek } from './player.js';
import { ruleByline, ruleGoal, ruleTouchline, runClock, setupKickoff } from './referee.js';
import { createStats } from './stats.js';
import { commentate } from './commentary.js';
import { CLUBS, SHAPE } from './teams.js';
import { clearance, groundPass, loftedPass, shoot, standingTackle, startSlide } from './kicks.js';
import { openSide, passOptions, shotChance } from '../ai/carrier.js';

/**
 * A new match. options: seed, minutes (real minutes for 90 game minutes), humanTeam (0 or 1, or
 * -1 for the computer on both sides), tactics ([0..2, 0..2]).
 */
export function createMatch(options = {}) {
  const world = {
    rng: createRandom(options.seed ?? 1),
    minutes: options.minutes ?? MATCH.defaultMinutes,
    clubs: CLUBS,
    ball: createBall(),
    players: [],
    stats: createStats(),
    score: [0, 0],
    half: 1,
    clock: 0,
    phase: 'kickoff',
    phaseTimer: 0,
    restart: null,
    events: [],
    tickerLines: [],
    banner: null,
    tactics: options.tactics ? [...options.tactics] : [1, 1],
    callPress: [0, 0],
    lastPossession: 0,
    humanTeam: options.humanTeam ?? 0,
    controlled: null,
    time: 0,
    excitement: 0,
    attackDir: (team) => (team === 0 ? 1 : -1) * (world.half === 1 ? 1 : -1),
    ticker: (text, color) => {
      world.tickerLines.unshift({ text, color: color || '#ffffff', time: 5 });
      world.tickerLines.length = Math.min(world.tickerLines.length, 4);
    },
  };
  for (let team = 0; team < 2; team++) {
    SHAPE.forEach((shape, index) => world.players.push(createPlayer(team, index, shape, CLUBS[team].squad[index])));
  }
  if (world.humanTeam >= 0) {
    for (const p of world.players) p.human = p.team === world.humanTeam;
  }
  world.kickoffTeam = 0;
  setupKickoff(world, 0);
  world.controlled = world.humanTeam >= 0 ? world.players.find((p) => p.team === world.humanTeam && p.number === 9) : null;
  return world;
}

/** Advance the match one fixed step. intent is the human's controls this step (or null). */
export function stepMatch(world, dt, intent) {
  world.time += dt;
  world.events.length = 0;
  for (const line of world.tickerLines) line.time -= dt;
  world.tickerLines = world.tickerLines.filter((l) => l.time > 0);
  if (world.banner) {
    world.banner.time -= dt;
    if (world.banner.time <= 0) world.banner = null;
  }
  for (const t of [0, 1]) world.callPress[t] = Math.max(0, world.callPress[t] - dt);

  if (world.phase === 'fulltime') {
    for (const p of world.players) movePlayer(p, 0, 0, dt, false);
    return;
  }
  if (world.phase === 'halftime') {
    world.phaseTimer -= dt;
    if (world.phaseTimer <= 0) {
      world.half = 2;
      world.clock = 2700;
      setupKickoff(world, 1 - world.kickoffTeam);
    }
    return;
  }
  if (world.phase === 'goal') {
    world.phaseTimer -= dt;
    celebrate(world, dt);
    stepBall(world.ball, dt);
    if (world.phaseTimer <= 0) setupKickoff(world, world.concededBy);
    return;
  }
  if (world.phase === 'kickoff' || world.phase === 'restart') {
    setPiece(world, dt, intent);
    return;
  }

  openPlay(world, dt, intent);
  runClock(world, dt);
  commentate(world);
}

/** Every player thinks and moves, the ball flies, contacts and the laws are applied. */
function openPlay(world, dt, intent) {
  const ball = world.ball;
  const chasers = pickChasers(world);
  for (const t of [0, 1]) triggerRuns(world, t, dt);
  if (ball.owner) world.stats.teams[ball.owner.team].possession += dt;
  if (world.humanTeam >= 0) autoSwitch(world);

  for (const p of world.players) {
    let want;
    if (p === world.controlled && p.state === 'run') want = humanThink(world, p, intent, dt);
    else if (ball.owner === p && canAct(p)) want = carrierThink(world, p, dt);
    else if (p.role === 'GK') want = keeperThink(world, p, dt);
    else if (!canAct(p)) want = { x: 0, y: 0 };
    else {
      want = offBallThink(world, p, chasers.has(p));
      aiTackle(world, p, dt);
    }
    movePlayer(p, want.x, want.y, dt, ball.owner === p);
    if (p.kickPose > 0) p.kickPose -= dt;
    if (p.headerPose > 0) p.headerPose -= dt;
  }
  separatePlayers(world);
  slideContacts(world);
  if (world.phase !== 'play') return;

  if (ball.owner) carryBall(world);
  else {
    const ev = stepBall(ball, dt);
    if (ev) {
      if (ev.kind === 'goal') return ruleGoal(world, ev.side);
      if (ev.kind === 'byline') return ruleByline(world, ev.side, ev.y);
      if (ev.kind === 'frame') world.events.push({ kind: 'frame', part: ev.part });
    }
    if (Math.abs(ball.y) > PITCH.halfWidth + 0.15 && !ball.inNet) return ruleTouchline(world);
    looseBallContacts(world, dt);
  }
  if (ball.owner === null && ball.lastTouch && Math.hypot(ball.vx, ball.vy) > 1) {
    ball.trail.push({ x: ball.x, y: ball.y, z: ball.z });
    if (ball.trail.length > 14) ball.trail.shift();
  } else if (ball.trail.length) ball.trail.shift();
  measureExcitement(world, dt);
}

/** AI defenders near the carrier try to win it: mostly standing tackles, sometimes a slide. */
function aiTackle(world, p, dt) {
  const owner = world.ball.owner;
  if (!owner || owner.team === p.team || p.cooldown > 0 || p === world.controlled) return;
  const d = Math.hypot(owner.x - p.x, owner.y - p.y);
  if (d < 1.3 && world.rng.chance(2.2 * dt)) {
    standingTackle(world, p);
  } else if (d > 1.6 && d < 3 && world.rng.chance(0.35 * dt)) {
    p.facing = Math.atan2(world.ball.y - p.y, world.ball.x - p.x);
    startSlide(p);
  }
}

/** Hand the human the teammate best placed for the ball whenever play turns. */
function autoSwitch(world) {
  const ball = world.ball;
  const team = world.humanTeam;
  const cur = world.controlled;
  if (ball.owner && ball.owner.team === team && ball.owner.role !== 'GK') {
    world.controlled = ball.owner;
    return;
  }
  let best = null;
  let bestD = 1e9;
  for (const p of world.players) {
    if (p.team !== team || p.role === 'GK' || !canAct(p)) continue;
    const d = Math.hypot(ball.x - p.x, ball.y - p.y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  if (!best) return;
  const curD = cur ? Math.hypot(ball.x - cur.x, ball.y - cur.y) : 1e9;
  if (!cur || cur.role === 'GK' || curD > bestD + 6) world.controlled = best;
}

/** Switch the human to the teammate nearest the ball (the switch key). */
export function switchPlayer(world) {
  const ball = world.ball;
  const team = world.humanTeam;
  let best = null;
  let bestD = 1e9;
  for (const p of world.players) {
    if (p.team !== team || p.role === 'GK' || p === world.controlled) continue;
    const d = Math.hypot(ball.x - p.x, ball.y - p.y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  if (best) world.controlled = best;
}

/** While the ball is dead: the taker walks to it, the rest take shape, then the kick is taken. */
function setPiece(world, dt, intent) {
  const r = world.restart;
  const ball = world.ball;
  world.phaseTimer -= dt;
  for (const p of world.players) {
    let want;
    if (p === r.taker) {
      const bx = r.x - Math.cos(p.facing) * 0.5;
      const by = r.y - Math.sin(p.facing) * 0.5;
      want = seek(p, bx, by, 7);
      if (Math.hypot(bx - p.x, by - p.y) < 1.2) p.facing = takerFacing(world, r);
    } else if (p.role === 'GK') want = keeperThink(world, p, dt);
    else if (r.kind === 'kickoff') want = { x: 0, y: 0 };
    else want = offBallThink(world, p, false);
    movePlayer(p, want.x, want.y, dt, false);
    if (p.team !== r.team && r.kind !== 'throw') keepDistance(p, r);
  }
  separatePlayers(world);
  if (world.phaseTimer > 0) return;
  const taker = r.taker;
  taker.x = r.x - Math.cos(taker.facing) * 0.45;
  taker.y = r.y - Math.sin(taker.facing) * 0.45;
  taker.vx = 0;
  taker.vy = 0;
  const humanTakes = world.humanTeam === r.team && world.humanTeam >= 0;
  if (humanTakes) {
    world.controlled = taker;
    world.hint = r.kind === 'throw' ? 'THROW-IN: SPACE / J or click to throw' : 'YOUR KICK: SPACE / J or left click to pass  ·  K or right click to shoot';
    ball.owner = taker;
    ball.lastTouch = taker;
    humanThink(world, taker, intent, dt, true);
    if (ball.owner === taker) {
      ball.owner = null;
      if (world.phaseTimer < -8) autoTake(world, r);
      return;
    }
    world.phase = 'play';
    world.restart = null;
    world.hint = null;
    return;
  }
  autoTake(world, r);
}

/** The computer takes a set piece: a cross from a corner, a punt from a goal kick, a pass. */
function autoTake(world, r) {
  const ball = world.ball;
  const p = r.taker;
  const dir = world.attackDir(r.team);
  ball.owner = p;
  ball.lastTouch = p;
  world.phase = 'play';
  world.restart = null;
  world.hint = null;
  if (r.kind === 'corner') {
    loftedPass(world, p, dir * (PITCH.halfLength - world.rng.range(6, 12)), world.rng.range(-5, 5), 0.5);
  } else if (r.kind === 'goalkick') {
    loftedPass(world, p, p.x + dir * world.rng.range(35, 48), world.rng.range(-20, 20), 0.6);
  } else if (r.kind === 'kickoff') {
    const mate = world.players.find((m) => m.team === r.team && m.number === 6);
    groundPass(world, p, mate.x, mate.y, 0.3);
  } else if (r.kind === 'freekick' && shotChance(world, p) > 0.35) {
    shoot(world, p, openSide(world, r.team), 0.8, world.rng.range(-0.8, 0.8));
  } else {
    const options = passOptions(world, p).sort((a, b) => b.value - a.value);
    if (options.length) {
      const o = options[0];
      if (o.lofted) loftedPass(world, p, o.tx, o.ty, 0.3);
      else groundPass(world, p, o.tx, o.ty, Math.min(1, o.d / 40));
    } else clearance(world, p);
  }
}

/** Which way the taker faces as he stands over the ball. */
function takerFacing(world, r) {
  const dir = world.attackDir(r.team);
  if (r.kind === 'corner') return Math.atan2(-Math.sign(r.y) * 10, -Math.sign(r.x) * 4);
  if (r.kind === 'throw') return Math.atan2(-Math.sign(r.y) * 6, dir * 6);
  return dir > 0 ? 0 : Math.PI;
}

/** Opponents back off 9.15 m from a free kick, corner or goal kick. */
function keepDistance(p, r) {
  const dx = p.x - r.x;
  const dy = p.y - r.y;
  const d = Math.hypot(dx, dy);
  if (d < PITCH.circleRadius && d > 0.01) {
    p.x = r.x + (dx / d) * PITCH.circleRadius;
    p.y = r.y + (dy / d) * PITCH.circleRadius;
  }
}

/** After a goal the scorers run off together while the others walk back. */
function celebrate(world, dt) {
  const scorer = world.ball.lastTouch;
  for (const p of world.players) {
    let want = { x: 0, y: 0 };
    if (p.state === 'celebrate' && scorer) {
      const cx = scorer.x * 0.995;
      const cy = Math.sign(scorer.y || 1) * (PITCH.halfWidth - 2);
      want = p === scorer ? seek(p, scorer.x * 0.97, cy, 6) : seek(p, cx, cy, 6.5);
    }
    movePlayer(p, want.x, want.y, dt, false);
  }
  separatePlayers(world);
}

/** The crowd's mood: how close the ball is to a goal and how fast it is moving. */
function measureExcitement(world, dt) {
  const ball = world.ball;
  const toGoal = PITCH.halfLength - Math.abs(ball.x);
  const near = Math.max(0, 1 - toGoal / 30) * (1 - Math.min(1, Math.abs(ball.y) / 30));
  const target = near * 0.8 + Math.min(1, Math.hypot(ball.vx, ball.vy) / 30) * 0.3;
  world.excitement += (target - world.excitement) * Math.min(1, dt * 1.5);
}

