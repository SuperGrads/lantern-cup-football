// Plays whole AI-vs-AI matches headless and prints the match sheets, to tune the simulation.
import { createMatch, stepMatch } from '../game/src/sim/match.js';
import { STEP } from '../game/src/config.js';

const seeds = process.argv.slice(2).map(Number);
for (const seed of seeds.length ? seeds : [1, 2, 3]) {
  const w = createMatch({ seed, minutes: 4, humanTeam: -1 });
  const counts = {};
  let steps = 0;
  while (w.phase !== 'fulltime' && steps < 60 * 60 * 20) {
    stepMatch(w, STEP, null);
    for (const e of w.events) counts[e.kind] = (counts[e.kind] || 0) + 1;
    steps++;
  }
  const t = w.stats.teams;
  console.log(`seed ${seed}: ${w.score[0]}-${w.score[1]} in ${(steps * STEP).toFixed(0)} s, poss ${(w.stats.possessionShare(0) * 100).toFixed(0)}%`,
    `shots ${t[0].shots}/${t[1].shots} on ${t[0].onTarget}/${t[1].onTarget} passes ${t[0].completed}/${t[0].passes} ${t[1].completed}/${t[1].passes} tackles ${t[0].tackles}/${t[1].tackles} saves ${t[0].saves}/${t[1].saves} corners ${t[0].corners}/${t[1].corners} fouls ${t[0].fouls}/${t[1].fouls}`);
  console.log('  events', JSON.stringify(counts), 'goals', w.stats.goals.map((g) => `${g.scorer} ${g.minute}'`).join(', '));
}
