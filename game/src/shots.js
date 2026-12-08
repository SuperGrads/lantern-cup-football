// The screenshot scenes behind ?shot=: each plays a real match forward with the game's own rules
// and AI from a seed, stops at a chosen kind of moment and draws that frame, so the pictures are
// what the game really shows and the same seed always gives the same picture.
//   match - open play: a shot or attack near goal, the human's player tagged
//   goal  - the moment after a home goal: banner, celebrations, the crowd up (&side=-1|1 picks the end)
//   end   - the full-time report after a whole match
//   title - the title screen over a live match
import { PITCH, STEP } from './config.js';
import { createRandom } from './core/random.js';
import { aimCamera, createCamera, followBall } from './render/camera.js';
import { createCrowd, updateCrowd } from './render/crowd.js';
import { drawScene } from './render/scene.js';
import { createMatch, stepMatch } from './sim/match.js';
import { drawHud } from './ui/hud.js';
import { drawFullTime, drawTitle } from './ui/screens.js';

const LIMIT = 60 * 60 * 6;

/** Play until test(world) holds (after at least `after` seconds), keeping camera and crowd in step. */
function playUntil(world, cam, crowd, test, after) {
  const fx = createRandom(5);
  let goalFlash = 0;
  for (let i = 0; i < LIMIT; i++) {
    stepMatch(world, STEP, null);
    updateCrowd(crowd, world, STEP, fx);
    followBall(cam, world.ball, STEP);
    goalFlash = Math.max(0, goalFlash - STEP);
    if (world.events.some((e) => e.kind === 'goal')) goalFlash = 3;
    if (world.time >= after && test(world)) break;
  }
  return goalFlash;
}

/** Give the frame a human player as in a real match: the home side's man nearest the ball. */
function tagHuman(world) {
  world.humanTeam = 0;
  let best = null;
  let bestD = 1e9;
  for (const p of world.players) {
    if (p.team !== 0 || p.role === 'GK') continue;
    const d = Math.hypot(p.x - world.ball.x, p.y - world.ball.y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  world.controlled = world.ball.owner && world.ball.owner.team === 0 ? world.ball.owner : best;
}

/** Build the named scene and return what draws it. */
export function stageShot(name, seed, side = 0) {
  const cam = createCamera();
  aimCamera(cam, 0);
  const crowd = createCrowd();
  const world = createMatch({ seed, minutes: 4, humanTeam: -1 });
  const view = { goalFlash: 0, netRipple: 0, charge: 0, chargeKind: null, aim: null, passTarget: null };

  if (name === 'goal') {
    view.goalFlash = playUntil(world, cam, crowd, (w) => w.phase === 'goal' && w.phaseTimer < 2.3 && w.ball.lastTouch?.team === 0 && (!side || Math.sign(w.ball.x) === side), 20);
    view.netRipple = 0.6;
    tagHuman(world);
    const scorer = world.ball.lastTouch;
    if (scorer && scorer.team === 0) world.controlled = scorer;
    return { draw: (ctx) => paint(ctx, cam, world, crowd, view) };
  }
  if (name === 'end') {
    playUntil(world, cam, crowd, (w) => w.phase === 'fulltime', 0);
    for (let i = 0; i < 60; i++) stepMatch(world, STEP, null);
    tagHuman(world);
    return {
      draw: (ctx) => {
        paint(ctx, cam, world, crowd, view);
        drawFullTime(ctx, world, 0.3);
      },
    };
  }
  if (name === 'title') {
    playUntil(world, cam, crowd, (w) => w.phase === 'play' && Math.abs(w.ball.x) < 25, 14);
    const menu = { row: 0, team: 0, tactic: 2, minutes: 1 };
    return {
      draw: (ctx) => {
        drawScene(ctx, cam, world, crowd, view);
        drawTitle(ctx, menu, 0.2);
      },
    };
  }
  // match: a shot in flight toward goal, rising, near the box.
  playUntil(world, cam, crowd, coverMoment, 25);
  tagHuman(world);
  if (world.ball.lastTouch) world.controlled = world.ball.lastTouch;
  view.charge = 0;
  return { draw: (ctx) => paint(ctx, cam, world, crowd, view) };
}

/** A home shot in flight: rising, well clear of the shooter, heading for the goal mouth. */
export function coverMoment(w) {
  const b = w.ball;
  const t = b.lastTouch;
  if (w.phase !== 'play' || b.owner || !t || t.team !== 0 || b.z < 0.8) return false;
  if (!w.lastKick || w.lastKick.kind !== 'shot' || w.lastKick.team !== 0) return false;
  const away = Math.hypot(b.x - t.x, b.y - t.y);
  const toGoal = w.attackDir(0) * PITCH.halfLength - b.x;
  return away > 3 && away < 11 && toGoal * Math.sign(b.vx) > 4 && Math.abs(b.y) < 12 && Math.hypot(b.vx, b.vy) > 15;
}

function paint(ctx, cam, world, crowd, view) {
  drawScene(ctx, cam, world, crowd, view);
  drawHud(ctx, world, view);
}
