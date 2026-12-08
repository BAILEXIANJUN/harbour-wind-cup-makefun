// Screenshot scenes behind ?shot=start|play|goal|end. Every scene is played forward
// by the real simulation (demo autopilot through the same step/kick functions a human
// match uses), so scores, the pass chain, stats and the clock in a screenshot are one
// consistent match state — nothing is staged by hand.
import { MATCH_SECONDS, STEP } from './config.js';
import { EVENT_GOAL_COR, EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

function run(world, seconds) {
  let events = 0;
  const n = Math.round(seconds / STEP);
  for (let i = 0; i < n; i += 1) events |= world.step(STEP, null, true);
  return events;
}

export function stageShot(name, world) {
  world.reset();
  if (name === 'play') {
    run(world, 34); // mid-match: wind has turned once, a chain is usually alive
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'goal') {
    // Play until Coral score (the demo attack is persistent), then hold the banner frame.
    let scored = false;
    for (let s = 0; s < MATCH_SECONDS - 2 && !scored; s += 1) {
      if (run(world, 1) & EVENT_GOAL_COR) scored = true;
    }
    if (!scored) run(world, 6);
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'end') {
    for (let s = 0; s < MATCH_SECONDS + 2; s += 1) {
      if (run(world, 1) & EVENT_OVER) break;
    }
    return { screen: SCREEN_OVER, best: 0 };
  }
  run(world, 2);
  return { screen: SCREEN_TITLE, best: 0 };
}
