// The two clubs of the Lantern Cup, all invented for this game: their names, kits, squads and the
// 4-3-3 shape they line up in. Shape positions are in attacking terms: ax runs from the club's own
// goal line (-1) to the opponent's (+1), ay from one touchline (-1) to the other (+1).

export const CLUBS = [
  {
    key: 'kites',
    name: 'Harbor Kites',
    short: 'HBK',
    shirt: '#2fa7e8',
    stripe: '#e9f6ff',
    shorts: '#f4f7fb',
    socks: '#1d6fa3',
    number: '#0b2a44',
    keeper: '#d8e548',
    crowd: ['#2fa7e8', '#e9f6ff', '#1d6fa3'],
    squad: ['Vell', 'Okafor', 'Brandt', 'Ishida', 'Moreau', 'Tavares', 'Lund', 'Achebe', 'Ferro', 'Kasprzak', 'Duval'],
  },
  {
    key: 'foxes',
    name: 'Ember Foxes',
    short: 'EMF',
    shirt: '#e2552b',
    stripe: '#ffb347',
    shorts: '#1d2340',
    socks: '#e2552b',
    number: '#fff4e6',
    keeper: '#46d39a',
    crowd: ['#e2552b', '#ffb347', '#1d2340'],
    squad: ['Rask', 'Quigley', 'Mendez', 'Haraldsen', 'Nwosu', 'Petrov', 'Sato', 'Ilunga', 'Carvalho', 'Bjorn', 'Adeyemi'],
  },
];

/** Shirt number, role and home spot (attacking terms) of each of the eleven, keeper first. */
export const SHAPE = [
  { number: 1, role: 'GK', ax: -0.95, ay: 0 },
  { number: 2, role: 'DF', ax: -0.6, ay: 0.64 },
  { number: 4, role: 'DF', ax: -0.68, ay: 0.22 },
  { number: 5, role: 'DF', ax: -0.68, ay: -0.22 },
  { number: 3, role: 'DF', ax: -0.6, ay: -0.64 },
  { number: 6, role: 'MF', ax: -0.42, ay: 0 },
  { number: 8, role: 'MF', ax: -0.25, ay: 0.36 },
  { number: 10, role: 'MF', ax: -0.22, ay: -0.36 },
  { number: 7, role: 'FW', ax: 0.06, ay: 0.62 },
  { number: 9, role: 'FW', ax: 0.12, ay: 0 },
  { number: 11, role: 'FW', ax: 0.06, ay: -0.62 },
];

/** How far forward each role pushes when its side has the ball, in attacking terms. */
export const ATTACK_PUSH = { GK: 0, DF: 0.22, MF: 0.34, FW: 0.42 };
