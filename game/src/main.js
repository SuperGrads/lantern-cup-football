// Lantern Cup Football: boot and the game loop. It sizes the canvas, runs the title (a live
// computer-vs-computer match plays behind the menu), the match at a fixed 1/60 s step with the
// human's controls, the pause card and the full-time report, and wires the camera, crowd and sound.
// ?shot=match|goal|end|title&seed=N stages one screenshot scene instead (see shots.js).
import { MATCH, STEP, VIEW } from './config.js';
import { createRandom } from './core/random.js';
import { aimCamera, createCamera, followBall, groundAt } from './render/camera.js';
import { createCrowd, updateCrowd } from './render/crowd.js';
import { drawScene } from './render/scene.js';
import { createSound } from './audio/sound.js';
import { createMatch, stepMatch, switchPlayer } from './sim/match.js';
import { passTarget } from './sim/human.js';
import { chargeLabel, chargeOf, createInput, endFrame, readIntent } from './ui/controls.js';
import { drawHud } from './ui/hud.js';
import { drawFullTime, drawPause, drawTitle } from './ui/screens.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
canvas.width = VIEW.width;
canvas.height = VIEW.height;
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const params = new URLSearchParams(location.search);
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);

function fit() {
  const s = Math.min(window.innerWidth / VIEW.width, window.innerHeight / VIEW.height);
  canvas.style.width = `${VIEW.width * s}px`;
  canvas.style.height = `${VIEW.height * s}px`;
  canvas.style.left = `${(window.innerWidth - VIEW.width * s) / 2}px`;
  canvas.style.top = `${(window.innerHeight - VIEW.height * s) / 2}px`;
}
window.addEventListener('resize', fit);
fit();

const shot = params.get('shot');
if (shot) {
  const staged = stageShot(shot, Number.isInteger(seedParam) ? seedParam : 1, Number(params.get('side')) || 0);
  staged.draw(ctx);
  document.body.dataset.ready = '1';
} else {
  runGame();
}

function runGame() {
  const input = createInput(canvas);
  const sound = createSound();
  const cam = createCamera();
  const crowd = createCrowd();
  const fx = createRandom(99);
  const menu = { row: 0, team: 0, tactic: 1, minutes: 1 };
  let seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 1e9);
  let mode = 'title';
  let world = createMatch({ seed, minutes: 2, humanTeam: -1 });
  const charger = { kind: null, time: 0 };
  const view = { goalFlash: 0, netRipple: 0, charge: 0, chargeKind: null, aim: null, passTarget: null };
  let acc = 0;
  let last = performance.now();
  let fullTimeHold = 0;

  function kickOff() {
    seed = (seed * 1103515245 + 12345) >>> 0;
    world = createMatch({ seed, minutes: MATCH.minuteChoices[menu.minutes], humanTeam: menu.team, tactics: menu.team === 0 ? [menu.tactic, 1] : [1, menu.tactic] });
    mode = 'match';
    fullTimeHold = 0;
    sound.whistle(false);
    status.textContent = `Kick-off: ${world.clubs[0].name} against ${world.clubs[1].name}.`;
  }

  function titleInput() {
    const p = input.pressed;
    if (p.has('ArrowUp') || p.has('KeyW')) menu.row = (menu.row + 3) % 4;
    if (p.has('ArrowDown') || p.has('KeyS')) menu.row = (menu.row + 1) % 4;
    const step = (p.has('ArrowRight') || p.has('KeyD') ? 1 : 0) - (p.has('ArrowLeft') || p.has('KeyA') ? 1 : 0);
    if (step) {
      if (menu.row === 0 || menu.row === 1) menu.team = 1 - menu.team;
      if (menu.row === 2) menu.tactic = (menu.tactic + step + 3) % 3;
      if (menu.row === 3) menu.minutes = (menu.minutes + step + MATCH.minuteChoices.length) % MATCH.minuteChoices.length;
    }
    if (p.has('Enter') || p.has('NumpadEnter') || input.clicked.length > 0) kickOff();
  }

  function matchInput() {
    const p = input.pressed;
    if (p.has('KeyP')) {
      mode = mode === 'pause' ? 'match' : 'pause';
      return;
    }
    if (p.has('Escape')) {
      mode = 'title';
      world = createMatch({ seed, minutes: 2, humanTeam: -1 });
      return;
    }
    if (mode !== 'match') return;
    if (p.has('KeyQ')) switchPlayer(world);
    for (const [code, t] of [['Digit1', 0], ['Digit2', 1], ['Digit3', 2]]) {
      if (p.has(code)) {
        world.tactics[world.humanTeam] = t;
        world.ticker(`Tactic: ${['Low Block', 'Balanced', 'High Press'][t]}`, '#7cf3ff');
      }
    }
  }

  /** The computer's club changes its press when it is losing late on. */
  function coachAI() {
    if (world.humanTeam < 0) return;
    const ai = 1 - world.humanTeam;
    const behind = world.score[ai] < world.score[world.humanTeam];
    world.tactics[ai] = behind && world.clock > 3600 ? 2 : world.score[ai] > world.score[world.humanTeam] && world.clock > 4200 ? 0 : 1;
  }

  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (input.pressed.size > 0 || input.clicked.length > 0) sound.start();

    if (mode === 'title') titleInput();
    else if (mode === 'match' || mode === 'pause') matchInput();
    else if (mode === 'fulltime') {
      if (input.pressed.has('Enter')) kickOff();
      else if (input.pressed.has('Escape')) {
        mode = 'title';
        world = createMatch({ seed, minutes: 2, humanTeam: -1 });
      }
    }

    const human = world.controlled;
    const aim = input.mouse.moved > 0 && mode === 'match' ? groundAt(cam, input.mouse.x, input.mouse.y) : null;
    if (mode !== 'pause') {
      acc += dt;
      while (acc >= STEP) {
        acc -= STEP;
        const takes = world.restart && world.restart.taker === world.controlled;
        const intent = mode === 'match' ? readIntent(input, charger, STEP, aim, world.ball.owner === world.controlled || takes) : null;
        if (mode === 'match') coachAI();
        stepMatch(world, STEP, intent);
        updateCrowd(crowd, world, STEP, fx);
        sound.react(world);
        for (const ev of world.events) {
          if (ev.kind === 'goal') {
            view.goalFlash = 3;
            view.netRipple = 1;
            cam.shake = 1;
            status.textContent = `Goal for ${world.clubs[ev.team].name}: ${world.score[0]} - ${world.score[1]}.`;
          }
        }
        if (mode === 'title' && world.phase === 'fulltime') world = createMatch({ seed: seed + 1, minutes: 2, humanTeam: -1 });
      }
      followBall(cam, world.ball, dt);
      view.goalFlash = Math.max(0, view.goalFlash - dt);
      view.netRipple = Math.max(0, view.netRipple - dt * 0.8);
    }
    if (mode === 'match' && world.phase === 'fulltime') {
      fullTimeHold += dt;
      if (fullTimeHold > 2) {
        mode = 'fulltime';
        status.textContent = `Full time: ${world.clubs[0].name} ${world.score[0]}, ${world.clubs[1].name} ${world.score[1]}.`;
      }
    }

    view.charge = chargeOf(charger);
    view.chargeKind = chargeLabel(charger);
    view.aim = aim;
    view.passTarget = null;
    if (human && world.ball.owner === human && mode === 'match') {
      const mx = (input.keys.has('KeyD') || input.keys.has('ArrowRight') ? 1 : 0) - (input.keys.has('KeyA') || input.keys.has('ArrowLeft') ? 1 : 0);
      const my = (input.keys.has('KeyS') || input.keys.has('ArrowDown') ? 1 : 0) - (input.keys.has('KeyW') || input.keys.has('ArrowUp') ? 1 : 0);
      const dx = aim && input.mouse.left ? aim.x - human.x : mx || Math.cos(human.facing);
      const dy = aim && input.mouse.left ? aim.y - human.y : my || Math.sin(human.facing);
      view.passTarget = passTarget(world, human, dx, dy);
    }
    input.mouse.moved = Math.max(0, input.mouse.moved - dt);

    const shake = cam.shake > 0 ? Math.sin(now * 0.08) * cam.shake * 4 : 0;
    ctx.save();
    ctx.translate(0, shake);
    drawScene(ctx, cam, world, crowd, view);
    ctx.restore();
    if (mode === 'title') drawTitle(ctx, menu, now / 1000);
    else {
      drawHud(ctx, world, view);
      if (mode === 'pause') drawPause(ctx);
      if (mode === 'fulltime') drawFullTime(ctx, world, now / 1000);
    }
    endFrame(input);
    requestAnimationFrame(frame);
  }
  aimCamera(cam, 0);
  // A read-only peek at the match for automated play-tests.
  window.__debug = () => ({ mode, phase: world.phase, clock: Math.round(world.clock), score: world.score, controlled: world.controlled && world.controlled.name, owner: world.ball.owner && world.ball.owner.name });
  requestAnimationFrame(frame);
}
