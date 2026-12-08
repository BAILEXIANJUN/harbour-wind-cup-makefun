// Harbour Wind Cup — boot and the one loop. Input is read every fixed 1/60 s step,
// the world advances, events drive the sounds and the screen-reader announcements,
// and the renderer paints what is there. Screens: title (with a live demo match
// behind it), play, paused and full time.
// ?seed=N fixes the wind and AI dice. ?shot=start|play|goal|end stages that scene
// by really playing it forward, paints twice and sets window.__shotReady.

import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_GOAL_COR, EVENT_GOAL_EMB, EVENT_KICK, EVENT_OVER, EVENT_SAVE, EVENT_WHISTLE, EVENT_WIND } from './world.js';
import { createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';
import { ensureAudio, playGoal, playKick, playSave, playWhistle } from './audio.js';

const MAX_FRAME = 0.25;
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);

function readBest() {
  try { return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0; } catch { return 0; }
}
function saveBest(v) { try { window.localStorage.setItem(BEST_KEY, String(v)); } catch { /* private window */ } }

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  function announce(m) { status.textContent = m; }
  function startMatch() {
    ensureAudio();
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Kick off. Coral Mariners attack the right goal. Watch the wind.');
  }
  function endMatch() {
    screen = SCREEN_OVER;
    const diff = world.state.score[0] - world.state.score[1];
    if (diff > best) { best = diff; saveBest(best); }
    announce(`Full time. Coral ${world.state.score[0]}, Ember ${world.state.score[1]}.`);
  }
  function react(events) {
    if (events & EVENT_KICK) playKick();
    if (events & EVENT_SAVE) playSave();
    if (events & (EVENT_GOAL_COR | EVENT_GOAL_EMB)) {
      playGoal();
      announce(events & EVENT_GOAL_COR ? 'Goal for Coral Mariners!' : 'Goal for Ember Dockers.');
    }
    if (events & EVENT_WIND) announce(`The wind turns. Now ${world.state.wind.label}.`);
    if (events & EVENT_WHISTLE && !(events & (EVENT_GOAL_COR | EVENT_GOAL_EMB))) playWhistle();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    const control = input.control();
    if (control.confirm && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) startMatch();
    else if (control.pause && screen === SCREEN_PLAY) { screen = SCREEN_PAUSED; announce('Paused.'); }
    else if ((control.pause || control.confirm) && screen === SCREEN_PAUSED) { screen = SCREEN_PLAY; announce('Playing.'); }

    if (screen === SCREEN_TITLE) {
      while (accumulator >= STEP) { world.step(STEP, null, true); accumulator -= STEP; if (world.state.over) world.reset(); }
    } else if (screen === SCREEN_PLAY) {
      while (accumulator >= STEP && screen === SCREEN_PLAY) {
        const events = world.step(STEP, control, false);
        react(events);
        accumulator -= STEP;
        if (events & EVENT_OVER) endMatch();
        // One-shot actions belong to the first step of the frame only.
        control.pass = false; control.shoot = false;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) { screen = SCREEN_PAUSED; announce('Paused.'); }
  });
  announce('Harbour Wind Cup. Press Space or click to kick off.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
