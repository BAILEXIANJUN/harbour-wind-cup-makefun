// Screenshot staging behind ?shot=start|play|goal|end.
// Each scene is a real match played forward by the simulation itself — the
// demo autopilot drives both teams through the same step() a human match
// uses — so the score, the chain, the clock and the stats on a screenshot
// are one consistent moment of one match. Nothing is posed by hand.

import { MATCH_SECONDS, STEP } from './config.js';
import { EVENT_GOAL_COR, EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

// Play the demo match forward, collecting the events that went by.
function play(world, seconds) {
  let seen = 0;
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i++) seen |= world.step(STEP, { demo: true });
  return seen;
}

export function stageShot(name, world) {
  if (name === 'play') {
    // Half a minute in: the wind has veered once, attacks have formed.
    // Step on finely, if needed, until Coral's pass chain is alive, so
    // the frame shows the mechanic the game is about.
    play(world, 34);
    const maxSteps = Math.round(25 / STEP);
    for (let i = 0; i < maxSteps && world.chain < 2 && !world.over; i++) {
      world.step(STEP, { demo: true });
    }
    return { screen: SCREEN_PLAY };
  }
  if (name === 'goal') {
    // Keep playing until Coral score, then hold the frame the banner is on.
    let scored = false;
    for (let s = 0; s < MATCH_SECONDS - 2 && !scored; s++) {
      scored = (play(world, 1) & EVENT_GOAL_COR) !== 0;
    }
    if (!scored) play(world, 6);
    return { screen: SCREEN_PLAY };
  }
  if (name === 'end') {
    for (let s = 0; s < MATCH_SECONDS + 2; s++) {
      if (play(world, 1) & EVENT_OVER) break;
    }
    return { screen: SCREEN_OVER };
  }
  // 'start': the opening moment — teams in formation behind the title
  // card. Kept short on purpose: no shot can have developed yet.
  play(world, 1.2);
  return { screen: SCREEN_TITLE };
}
