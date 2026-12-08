// One frame of the match picture, back to front: the stands and crowd, the grass and its lines,
// the far boards, then goals, flags, players and the ball sorted by depth, and the aiming marks
// (the mouse spot on the grass and the teammate a pass would find).
import { project } from './camera.js';
import { drawConfetti, drawCrowd } from './crowd.js';
import { cornerFlags, drawFarBoards, drawPitch, goalPieces } from './pitch.js';
import { drawBall, drawPlayer } from './players.js';

export function drawScene(ctx, cam, world, crowd, view) {
  const time = world.time;
  drawCrowd(ctx, cam, crowd, world, time);
  drawPitch(ctx, cam);
  drawFarBoards(ctx, cam, time);

  const items = [];
  const ripple = view.netRipple || 0;
  for (const side of [-1, 1]) items.push(...goalPieces(cam, side, world.ball.inNet === side ? ripple : 0));
  items.push(...cornerFlags(cam));
  for (const p of world.players) {
    const human = p === world.controlled;
    const label = human ? `${p.number} ${p.name}` : view.labelAll ? String(p.number) : null;
    items.push({
      depth: p.y,
      draw: (c) => drawPlayer(c, cam, p, world, {
        ring: human ? '#ffe14d' : view.passTarget === p ? '#7cf3ff' : null,
        label,
      }),
    });
  }
  items.push({ depth: world.ball.y + 0.05, draw: (c) => drawBall(c, cam, world.ball) });
  items.sort((a, b) => a.depth - b.depth);
  for (const it of items) it.draw(ctx, time);

  if (view.aim) drawAim(ctx, cam, view.aim, view.charge);
  drawConfetti(ctx, crowd);
}

/** The mouse aim: a ring on the grass, filling as a kick is charged. */
function drawAim(ctx, cam, aim, charge) {
  const p = project(cam, aim.x, aim.y, 0);
  if (!p) return;
  const r = p.k * 0.9;
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(p.x, p.y, r, r * 0.35, 0, 0, Math.PI * 2);
  ctx.stroke();
  if (charge > 0) {
    ctx.strokeStyle = '#ffd23f';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, r * 1.3, r * 0.45, 0, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * charge);
    ctx.stroke();
  }
}
