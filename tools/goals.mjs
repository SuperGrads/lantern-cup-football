// Lists every goal of headless matches: when, which club, which end, who scored.
import { createMatch, stepMatch } from '../game/src/sim/match.js';
import { STEP } from '../game/src/config.js';
for (let seed = Number(process.argv[2]); seed <= Number(process.argv[3]); seed++) {
  const w = createMatch({ seed, minutes: 4, humanTeam: -1 });
  const list = [];
  while (w.phase !== 'fulltime') {
    stepMatch(w, STEP, null);
    for (const e of w.events) if (e.kind === 'goal') list.push(`${w.time.toFixed(0)}s T${e.team} ${w.ball.x > 0 ? 'R' : 'L'} ${w.ball.lastTouch?.name}`);
  }
  console.log(`seed ${seed} ${w.score.join('-')}: ${list.join(' | ')}`);
}
