// For each seed: when the cover moment (a home shot rising toward goal) first comes, the ball's
// height and the keeper's state, and every goal with its end, to pick screenshot seeds.
import { createMatch, stepMatch } from '../game/src/sim/match.js';
import { coverMoment } from '../game/src/shots.js';
import { STEP } from '../game/src/config.js';
for (let seed = Number(process.argv[2]); seed <= Number(process.argv[3]); seed++) {
  const w = createMatch({ seed, minutes: 4, humanTeam: -1 });
  let cover = null;
  const goals = [];
  while (w.phase !== 'fulltime') {
    stepMatch(w, STEP, null);
    if (!cover && w.time > 25 && coverMoment(w)) {
      const k = w.players.find((p) => p.role === 'GK' && p.team === 1);
      cover = `${w.time.toFixed(0)}s z${w.ball.z.toFixed(1)} x${w.ball.x.toFixed(0)} keeper ${k.state}`;
    }
    for (const e of w.events) if (e.kind === 'goal') goals.push(`${w.time.toFixed(0)}T${e.team}${w.ball.x > 0 ? 'R' : 'L'}`);
  }
  console.log(`seed ${seed} ${w.score.join('-')} cover ${cover} goals ${goals.join(' ')}`);
}
