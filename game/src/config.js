// Harbour Wind Cup — shared constants.
// One match, one screen: the pitch coordinates below are the world's own
// (0..PITCH_W, 0..PITCH_H); render.js maps them onto the canvas.

export const VIEW_W = 1280;
export const VIEW_H = 720;
export const BAR_H = 64; // scoreboard strip across the top of the canvas

export const PITCH_W = 1100;
export const PITCH_H = 616;
export const PITCH_X = 90; // where the pitch's left line sits on the canvas
export const PITCH_Y = 84;

export const GOAL_HALF = 46; // goal mouth half-width, in pitch units
export const PLAYER_R = 13;
export const BALL_R = 6;

export const MATCH_SECONDS = 120;
export const STEP = 1 / 120; // fixed simulation step

export const WIND_PERIOD = 20; // the harbour wind veers every 20 seconds
export const CHAIN_BONUS = 0.16; // each pass-chain link adds +16% shot pace

export const SIDE_CORAL = 0;
export const SIDE_EMBER = 1;
export const TEAM_NAMES = ['Coral Mariners', 'Ember Dockers'];
export const TEAM_SHORT = ['COR', 'EMB'];
