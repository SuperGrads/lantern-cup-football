// Keyboard and mouse in, football intent out. Keys and buttons are tracked as held and just
// pressed; a kick key charges while held and fires on release with its power (0..1), and the
// mouse gives a point on the grass to pass or shoot at.
import { KICK } from '../config.js';

export function createInput(canvas) {
  const input = { keys: new Set(), pressed: new Set(), mouse: { x: 0, y: 0, moved: 0, left: false, right: false }, clicked: [] };
  window.addEventListener('keydown', (e) => {
    if (!input.keys.has(e.code)) input.pressed.add(e.code);
    input.keys.add(e.code);
    if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault();
  });
  window.addEventListener('keyup', (e) => input.keys.delete(e.code));
  window.addEventListener('blur', () => input.keys.clear());
  const toCanvas = (e) => {
    const r = canvas.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * canvas.width, y: ((e.clientY - r.top) / r.height) * canvas.height };
  };
  canvas.addEventListener('mousemove', (e) => {
    Object.assign(input.mouse, toCanvas(e));
    input.mouse.moved = 3;
  });
  canvas.addEventListener('mousedown', (e) => {
    Object.assign(input.mouse, toCanvas(e));
    if (e.button === 0) input.mouse.left = true;
    if (e.button === 2) input.mouse.right = true;
    input.clicked.push(e.button);
  });
  window.addEventListener('mouseup', (e) => {
    if (e.button === 0) input.mouse.left = false;
    if (e.button === 2) input.mouse.right = false;
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  return input;
}

/** Call once a frame after reading the presses. */
export function endFrame(input) {
  input.pressed.clear();
  input.clicked.length = 0;
}

const down = (input, ...codes) => codes.some((c) => input.keys.has(c));

/**
 * Turn the held keys into this step's intent. charger keeps which kick is charging and for how
 * long; aim is the mouse spot on the grass (or null); hasBall says whether the kick keys kick or tackle.
 */
export function readIntent(input, charger, dt, aim, hasBall) {
  let mx = 0;
  let my = 0;
  if (down(input, 'KeyA', 'ArrowLeft')) mx -= 1;
  if (down(input, 'KeyD', 'ArrowRight')) mx += 1;
  if (down(input, 'KeyW', 'ArrowUp')) my -= 1;
  if (down(input, 'KeyS', 'ArrowDown')) my += 1;
  const held = {
    pass: down(input, 'Space', 'KeyJ'),
    loft: down(input, 'KeyL'),
    shoot: down(input, 'KeyK'),
    mpass: input.mouse.left,
    mshoot: input.mouse.right,
  };
  const intent = { move: { x: mx, y: my }, sprint: down(input, 'ShiftLeft', 'ShiftRight'), pass: null, loft: null, shoot: null, aim, mouseKick: false, tackle: false, slide: false, press: input.pressed.has('KeyE') };
  if (!hasBall) {
    // Without the ball the kick keys defend: J or Space tackles, K slides in.
    charger.kind = null;
    charger.time = 0;
    intent.tackle = input.pressed.has('KeyJ') || input.pressed.has('Space') || input.clicked.includes(0);
    intent.slide = input.pressed.has('KeyK') || input.clicked.includes(2);
    return intent;
  }
  // Start, grow and release a charge.
  if (!charger.kind) {
    for (const kind of ['pass', 'loft', 'shoot', 'mpass', 'mshoot']) {
      if (held[kind]) {
        charger.kind = kind;
        charger.time = 0;
        break;
      }
    }
  } else if (held[charger.kind]) {
    charger.time += dt;
  } else {
    const power = Math.min(1, charger.time / KICK.chargeTime);
    const kind = charger.kind;
    charger.kind = null;
    charger.time = 0;
    if (kind === 'pass') intent.pass = power;
    if (kind === 'loft') intent.loft = power;
    if (kind === 'shoot') intent.shoot = power;
    if (kind === 'mpass') {
      intent.pass = power;
      intent.mouseKick = true;
    }
    if (kind === 'mshoot') {
      intent.shoot = power;
      intent.mouseKick = true;
    }
  }
  return intent;
}

/** The charge shown on the meter, 0..1, and its kind for the label. */
export const chargeOf = (charger) => (charger.kind ? Math.min(1, charger.time / KICK.chargeTime) : 0);
export const chargeLabel = (charger) => ({ pass: 'pass', mpass: 'pass', loft: 'lofted', shoot: 'shot', mshoot: 'shot' })[charger.kind] || null;
