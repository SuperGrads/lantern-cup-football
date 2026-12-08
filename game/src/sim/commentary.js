// The commentary line: this step's events (a shot and from how far, a save, the woodwork, a
// crunching tackle, a long ball) turned into short lines on the ticker, in the club's colour.
import { PITCH } from '../config.js';

const SAVE_LINES = ['What a save from {k}!', '{k} gets down well!', 'Tipped away by {k}!'];
const CATCH_LINES = ['{k} gathers it safely.', 'Comfortable for {k}.'];

export function commentate(world) {
  for (const ev of world.events) {
    if (ev.kind === 'kick' && ev.what === 'shot') {
      const p = ev.by;
      const metres = Math.round(Math.hypot(world.attackDir(p.team) * PITCH.halfLength - p.x, p.y));
      world.ticker(`${p.name} shoots from ${metres} m!`, world.clubs[p.team].shirt);
      world.lastKick = { power: ev.power ?? 0.7, kind: 'shot', time: 1.6, team: p.team };
    } else if (ev.kind === 'kick' && (ev.what === 'pass' || ev.what === 'loft')) {
      world.lastKick = { power: ev.power ?? 0.4, kind: ev.what === 'loft' ? 'lofted' : 'pass', time: 1.2, team: ev.by.team };
      if (ev.what === 'loft' && ev.strength > 20) world.ticker(`${ev.by.name} goes long`, '#cfd8ee');
    } else if (ev.kind === 'save') {
      const lines = ev.caught ? CATCH_LINES : SAVE_LINES;
      world.ticker(lines[Math.floor(world.time * 7) % lines.length].replace('{k}', ev.by.name), '#9fe3b0');
    } else if (ev.kind === 'frame') {
      world.ticker(ev.part === 'bar' ? 'Off the crossbar!' : 'Off the post!', '#ffd23f');
    } else if (ev.kind === 'tackle' && world.rng.chance(0.35)) {
      world.ticker(`Strong challenge by ${ev.by.name}`, world.clubs[ev.by.team].shirt);
    }
  }
  if (world.lastKick) {
    world.lastKick.time -= 1 / 60;
    if (world.lastKick.time <= 0) world.lastKick = null;
  }
}
