// Follows every pass of a headless match: who kicked, where it went, who got it and where.
import { createMatch, stepMatch } from '../game/src/sim/match.js';
import { STEP } from '../game/src/config.js';
const w = createMatch({ seed: Number(process.argv[2] || 1), minutes: 4, humanTeam: -1 });
let pend = null, maxY = 0, n = 0;
const out = [];
for (let i = 0; i < 60 * 120; i++) {
  stepMatch(w, STEP, null);
  maxY = Math.max(maxY, Math.abs(w.ball.y));
  for (const e of w.events) {
    if (e.kind === 'kick') pend = { by: e.by, x: w.ball.x, y: w.ball.y, v: e.strength.toFixed(1), what: e.what, t: i };
    if (e.kind === 'control' && pend) {
      const ok = e.by.team === pend.by.team;
      if (n++ < 40) out.push(`${pend.what} ${pend.by.team}#${pend.by.number} v${pend.v} from ${pend.x.toFixed(0)},${pend.y.toFixed(0)} -> ${e.by.team}#${e.by.number} at ${w.ball.x.toFixed(0)},${w.ball.y.toFixed(0)} after ${((i - pend.t) * STEP).toFixed(2)}s ${ok ? 'OK' : 'LOST'}`);
      pend = null;
    }
  }
}
console.log(out.join('\n')); console.log('maxY', maxY.toFixed(1));
