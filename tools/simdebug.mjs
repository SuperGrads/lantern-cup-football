// Prints a snapshot of a headless match every few seconds: phase, ball, owner, positions.
import { createMatch, stepMatch } from '../game/src/sim/match.js';
import { STEP } from '../game/src/config.js';
const w = createMatch({ seed: Number(process.argv[2] || 1), minutes: 4, humanTeam: -1 });
const every = Number(process.argv[3] || 3);
let maxX = 0;
for (let i = 0; i < 60 * Number(process.argv[4] || 40); i++) {
  stepMatch(w, STEP, null);
  maxX = Math.max(maxX, Math.abs(w.ball.x));
  if (i % (60 * every) === 0) {
    const b = w.ball, o = b.owner;
    const t0 = w.players.filter(p=>p.team===0).map(p=>`${p.number}:${p.x.toFixed(0)},${p.y.toFixed(0)}`).join(' ');
    console.log(`t=${(i*STEP).toFixed(0)} ${w.phase} clock=${w.clock.toFixed(0)} ball ${b.x.toFixed(1)},${b.y.toFixed(1)},${b.z.toFixed(1)} v=${Math.hypot(b.vx,b.vy).toFixed(1)} owner=${o?o.team+'#'+o.number:'-'} | T0 ${t0}`);
  }
}
console.log('maxX', maxX.toFixed(1));
