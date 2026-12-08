// The match sheet: possession, shots and shots on target, passes and how many found a teammate,
// tackles won, and every goal with its scorer and minute. The full-time screen reads it.
import { PITCH } from '../config.js';

export function createStats() {
  const team = () => ({ possession: 0, shots: 0, onTarget: 0, passes: 0, completed: 0, tackles: 0, saves: 0, corners: 0, fouls: 0 });
  const sheet = {
    teams: [team(), team()],
    goals: [],
    pendingPass: null,
    pass(p) {
      sheet.teams[p.team].passes += 1;
      sheet.pendingPass = p;
    },
    shot(p, world) {
      sheet.teams[p.team].shots += 1;
      const b = world.ball;
      // On target when its line crosses the goal mouth and does not rise over the bar on the way.
      const side = world.attackDir(p.team);
      const t = (side * PITCH.halfLength - b.x) / (b.vx || 1e-6);
      if (t > 0) {
        const y = b.y + b.vy * t;
        const z = b.z + b.vz * t - 4.9 * t * t;
        if (Math.abs(y) < PITCH.goalHalfWidth && z < PITCH.goalHeight + 0.2) sheet.teams[p.team].onTarget += 1;
      }
    },
    tackle(p) {
      sheet.teams[p.team].tackles += 1;
    },
    /** A new owner: completes the last pass when he is the passer's teammate. */
    received(p) {
      if (sheet.pendingPass && sheet.pendingPass !== p && sheet.pendingPass.team === p.team) sheet.teams[p.team].completed += 1;
      sheet.pendingPass = null;
    },
    goal(team, scorer, minute, own) {
      sheet.goals.push({ team, scorer: scorer ? scorer.name : '?', number: scorer ? scorer.number : 0, minute, own });
    },
    possessionShare(team) {
      const a = sheet.teams[0].possession;
      const b = sheet.teams[1].possession;
      return a + b > 0 ? sheet.teams[team].possession / (a + b) : 0.5;
    },
  };
  return sheet;
}
