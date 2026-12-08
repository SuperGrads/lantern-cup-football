// Every tuning number of Lantern Cup Football in one place: the pitch in metres, the physics of
// the ball, how fast players run and tire, how long a match lasts and how the screen is laid out.
// World axes: x runs along the pitch (home attacks +x in the first half), y runs across it
// (positive toward the camera), z is height. One unit is one metre, one step is 1/60 s.

export const STEP = 1 / 60;

export const PITCH = {
  length: 105,
  width: 68,
  halfLength: 52.5,
  halfWidth: 34,
  goalHalfWidth: 3.66,
  goalHeight: 2.44,
  goalDepth: 2.2,
  boxDepth: 16.5,
  boxHalfWidth: 20.16,
  sixDepth: 5.5,
  sixHalfWidth: 9.16,
  spotDistance: 11,
  circleRadius: 9.15,
  cornerRadius: 1,
  runoff: 4,
};

export const BALL = {
  radius: 0.11,
  gravity: 9.81,
  airDrag: 0.012,
  rollFriction: 2.2,
  bounce: 0.52,
  grassGrip: 0.7,
  spinCurve: 0.9,
  controlRange: 0.9,
  controlHeight: 1.0,
  headerHeight: 2.1,
};

export const RUN = {
  jog: 5.6,
  sprint: 8.2,
  dribble: 6.3,
  accel: 18,
  turn: 11,
  tired: 0.72,
  drainSprint: 0.055,
  drainJog: 0.006,
  recover: 0.06,
  slideSpeed: 9.5,
  slideTime: 0.55,
  tackleRange: 1.4,
  stunTime: 0.8,
};

export const KICK = {
  passMin: 9,
  passMax: 27,
  loftMin: 13,
  loftMax: 26,
  shotMin: 17,
  shotMax: 33,
  chargeTime: 0.9,
  errorBase: 0.035,
  errorPressure: 0.06,
  errorTired: 0.05,
  cooldown: 0.28,
};

export const MATCH = {
  defaultMinutes: 4,
  minuteChoices: [2, 4, 6, 8],
  goalPause: 3.2,
  restartPause: 1.2,
  halfTimePause: 3,
};

export const VIEW = {
  width: 1280,
  height: 720,
  cameraHeight: 30,
  cameraBack: 52,
  viewMetres: 78,
  followLag: 3.2,
};

export const TACTICS = [
  { key: 'low', label: 'Low Block', line: -9, pressers: 1, pressRange: 16, width: 0.86 },
  { key: 'mid', label: 'Balanced', line: 0, pressers: 1, pressRange: 26, width: 1 },
  { key: 'high', label: 'High Press', line: 9, pressers: 2, pressRange: 40, width: 1.06 },
];
