// Harbour Wind Cup — boot and game loop.
// Modes: ?shot=<name>&seed=<n> stages one screenshot scene and stops;
// otherwise the title screen runs a demo match until ENTER starts the
// human's match (Coral, keyboard), P pauses, R starts over from full time.

import { VIEW_W, VIEW_H, STEP } from './config.js';
import { World, EVENT_GOAL_COR, EVENT_GOAL_EMB, EVENT_OVER, EVENT_SAVE, EVENT_KICK } from './world.js';
import { draw, SCREEN_TITLE, SCREEN_PLAY, SCREEN_OVER } from './render.js';
import { attachInput, consume, readMove } from './input.js';
import { stageShot } from './shots.js';
import { sfx } from './audio.js';

const canvas = document.getElementById('game');
canvas.width = VIEW_W;
canvas.height = VIEW_H;
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(location.search);
const world = new World();

function announce(events, humanPlaying) {
  if (!humanPlaying) return;
  if (events & (EVENT_GOAL_COR | EVENT_GOAL_EMB)) sfx.goal();
  else if (events & EVENT_SAVE) sfx.save();
  else if (events & EVENT_KICK) sfx.kick();
}

const shot = params.get('shot');
if (shot) {
  const seed = Number(params.get('seed') ?? 7) || 7;
  world.reset(seed);
  const { screen } = stageShot(shot, world);
  draw(ctx, world, screen);
  window.__shotReady = true;
} else {
  attachInput(window);
  let mode = 'title'; // 'title' (demo) | 'play' | 'over'
  let paused = false;
  world.reset((Date.now() % 90000) + 11);

  let last = performance.now();
  let acc = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    acc += Math.min(0.1, (now - last) / 1000);
    last = now;

    if (mode === 'title' && consume('Enter')) {
      mode = 'play';
      paused = false;
      world.reset((Date.now() % 90000) + 11);
      sfx.whistle();
    } else if (mode === 'over' && consume('KeyR')) {
      mode = 'title';
      world.reset((Date.now() % 90000) + 11);
    } else if (mode === 'play' && consume('KeyP')) {
      paused = !paused;
    }

    while (acc >= STEP) {
      acc -= STEP;
      if (paused) break;
      if (mode === 'title') {
        world.step(STEP, { demo: true });
        if (world.over) world.reset((Date.now() % 90000) + 11);
      } else if (mode === 'play') {
        const events = world.step(STEP, { input: readMove() });
        announce(events, true);
        if (events & EVENT_OVER) mode = 'over';
      } else {
        break;
      }
    }

    const screen = mode === 'title' ? SCREEN_TITLE : mode === 'over' ? SCREEN_OVER : SCREEN_PLAY;
    draw(ctx, world, screen);
    if (paused) {
      ctx.fillStyle = 'rgba(8,20,28,0.55)';
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
      ctx.fillStyle = '#f4f1e6';
      ctx.font = '700 44px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('PAUSED', VIEW_W / 2, VIEW_H / 2);
    }
  }
  requestAnimationFrame(frame);
}
