// The broadcast camera: high in the main stand behind the near touchline, it pans along the pitch
// after the ball. It projects world points (metres, z up) to the screen with a true perspective,
// so the far touchline is narrower than the near one, and turns a mouse point back into a spot
// on the grass for aiming.
import { PITCH, VIEW } from '../config.js';
import { clamp } from '../core/vector.js';

export function createCamera() {
  const cam = { x: 0, y: 0, z: 0, fy: 0, fz: 0, uy: 0, uz: 0, focal: 1, lookX: 0, lookY: -3, view: VIEW.viewMetres, shake: 0 };
  aimCamera(cam, 0);
  return cam;
}

/** Point the camera at x along the pitch (its height, distance and zoom come from VIEW). */
export function aimCamera(cam, lookX) {
  cam.lookX = lookX;
  cam.x = lookX;
  cam.y = PITCH.halfWidth + VIEW.cameraBack;
  cam.z = VIEW.cameraHeight;
  const dy = cam.lookY - cam.y;
  const dz = 0 - cam.z;
  const d = Math.hypot(dy, dz);
  cam.fy = dy / d;
  cam.fz = dz / d;
  cam.uy = cam.fz;
  cam.uz = -cam.fy;
  cam.focal = (VIEW.width / cam.view) * d;
}

/** Ease the camera after the ball, never showing past the stands at either end. */
export function followBall(cam, ball, dt) {
  const limit = PITCH.halfLength + 9 - cam.view / 2;
  const want = clamp(ball.x + ball.vx * 0.35, -limit, limit);
  const x = cam.lookX + (want - cam.lookX) * Math.min(1, dt * VIEW.followLag);
  aimCamera(cam, x);
  cam.shake = Math.max(0, cam.shake - dt * 2);
}

/** Screen position and pixels-per-metre of world point (x, y, z); null when behind the camera. */
export function project(cam, x, y, z) {
  const rx = x - cam.x;
  const ry = y - cam.y;
  const rz = z - cam.z;
  const depth = ry * cam.fy + rz * cam.fz;
  if (depth < 0.5) return null;
  const up = ry * cam.uy + rz * cam.uz;
  const k = cam.focal / depth;
  return { x: VIEW.width / 2 + rx * k, y: VIEW.height * 0.5 - up * k, k };
}

/** The spot on the grass under screen point (sx, sy), or null above the horizon. */
export function groundAt(cam, sx, sy) {
  const ax = (sx - VIEW.width / 2) / cam.focal;
  const ay = -(sy - VIEW.height * 0.5) / cam.focal;
  // Ray direction = forward + ax * right + ay * up.
  const dx = ax;
  const dy = cam.fy + ay * cam.uy;
  const dz = cam.fz + ay * cam.uz;
  if (dz >= -1e-4) return null;
  const t = -cam.z / dz;
  return { x: cam.x + dx * t, y: cam.y + dy * t };
}
