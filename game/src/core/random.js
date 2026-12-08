// Seeded randomness. Every chance in the match (a pass that drifts, a keeper's reach, the crowd's
// flags) draws from one stream, so the same seed always plays the same match: the screenshots
// replay exactly, and a match can be watched again by its seed.

/** A mulberry32 generator: next() in [0, 1), range(a, b), pick(list) and chance(p). */
export function createRandom(seed) {
  let state = seed >>> 0;
  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    range: (a, b) => a + (b - a) * next(),
    pick: (list) => list[Math.floor(next() * list.length) % list.length],
    chance: (p) => next() < p,
    gauss: () => (next() + next() + next() - 1.5) * 1.15,
  };
}
