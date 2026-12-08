// Scores seeds for the screenshot scenes: the full-time result and how many goals, and whether
// the match and goal scenes find their moment.
import { createMatch, stepMatch } from '../game/src/sim/match.js';
import { STEP } from '../game/src/config.js';
const from = Number(process.argv[2] || 1), to = Number(process.argv[3] || 30);
for (let seed = from; seed <= to; seed++) {
  const w = createMatch({ seed, minutes: 4, humanTeam: -1 });
  let firstGoal = null, shotMoment = null;
  while (w.phase !== 'fulltime') {
    stepMatch(w, STEP, null);
    const b = w.ball;
    if (firstGoal === null && w.phase === 'goal' && w.time > 20) firstGoal = w.time.toFixed(0);
    if (shotMoment === null && w.time > 25 && w.phase === 'play' && !b.owner && b.lastTouch && b.z > 0.6 && Math.abs(b.x) > 36 && Math.abs(b.y) < 14 && Math.hypot(b.vx, b.vy) > 14) shotMoment = w.time.toFixed(0) + 's by team ' + b.lastTouch.team;
  }
  const t = w.stats.teams;
  console.log(`seed ${seed}: ${w.score[0]}-${w.score[1]} goal@${firstGoal} shot@${shotMoment} shots ${t[0].shots}/${t[1].shots} saves ${t[0].saves}/${t[1].saves} corners ${t[0].corners}/${t[1].corners}`);
}
