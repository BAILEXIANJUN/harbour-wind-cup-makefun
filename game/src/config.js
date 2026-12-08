// Harbour Wind Cup — every tuning number in one place.
// Logical field is 1280x720; the renderer scales it to the window.
// Concept: "The wind is the twelfth player." The harbour wind turns every 20 seconds;
// it bends passes and shots, so the right play changes with the flags: short passes
// into the wind, long shots with it behind you. A pass chain charges the next shot.

export const FIELD = { width: 1280, height: 720 };
export const STEP = 1 / 60;

/** Pitch rectangle inside the logical field (below the scoreboard bar). */
export const PITCH = { x: 64, y: 104, w: 1152, h: 560 };
export const GOAL = { mouth: 118, depth: 26 };
export const MATCH_SECONDS = 120;
export const WIND_PERIOD = 20;

export const PLAYER_R = 13;
export const BALL_R = 8;

export const SPEED = {
  walk: 148,
  run: 198,
  sprint: 264,
  gk: 176,
  pass: 505,
  shootBase: 570,
  dribble: 24,
};

export const CHAIN = { max: 5, shotBonusPerLink: 0.16 };

export const TEAMS = [
  { id: 'COR', name: 'Coral Mariners', short: 'COR', shirt: '#19b3a6', shorts: '#0d5f58', trim: '#eafffb', attack: 1 },
  { id: 'EMB', name: 'Ember Dockers', short: 'EMB', shirt: '#e86a3c', shorts: '#6e2a14', trim: '#fff3ea', attack: -1 },
];

/** Formation spots as fractions of the pitch (x from own goal line, y across). */
export const FORMATION = [
  { role: 'GK', x: 0.045, y: 0.50, num: 1 },
  { role: 'DF', x: 0.24, y: 0.27, num: 4 },
  { role: 'DF', x: 0.24, y: 0.73, num: 5 },
  { role: 'MF', x: 0.46, y: 0.50, num: 8 },
  { role: 'FW', x: 0.66, y: 0.36, num: 9 },
  { role: 'FW', x: 0.66, y: 0.64, num: 7 },
];

export const PALETTE = {
  backdrop: '#0d1b26',
  bar: '#10222f',
  barLine: '#1f4258',
  grassA: '#2f9159',
  grassB: '#28834f',
  line: '#eaf6ee',
  text: '#eef6f2',
  muted: '#9db8ad',
  gold: '#f2c94c',
  wind: '#7fd4ff',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
export const BEST_KEY = 'harbour-wind-cup.best';
