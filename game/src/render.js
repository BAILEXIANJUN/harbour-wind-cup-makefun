// Harbour Wind Cup — canvas rendering.
// Draws the whole scene from the world's state: scoreboard with the wind
// gauge, the pitch with its corner flags flying in the wind, the players,
// the ball, and the title / full-time overlays. Nothing here changes the
// world; it only reads it.

import {
  VIEW_W, VIEW_H, BAR_H, PITCH_X, PITCH_Y, PITCH_W, PITCH_H,
  GOAL_HALF, PLAYER_R, BALL_R, MATCH_SECONDS, TEAM_NAMES, TEAM_SHORT,
  SIDE_CORAL, CHAIN_BONUS,
} from './config.js';

export const SCREEN_TITLE = 0;
export const SCREEN_PLAY = 1;
export const SCREEN_OVER = 2;

const CORAL = '#1abc9c';
const CORAL_DARK = '#0f7a66';
const EMBER = '#e8703a';
const EMBER_DARK = '#9c4520';
const KEEPER = '#f2c230';
const INK = '#0a1a24';
const PAPER = '#f4f1e6';

function px(x) { return PITCH_X + x; }
function py(y) { return PITCH_Y + y; }

function circle(ctx, x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function text(ctx, str, x, y, { size = 20, color = PAPER, align = 'left', bold = true, alpha = 1 } = {}) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.font = `${bold ? '700' : '400'} ${size}px system-ui, 'Segoe UI', sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
  ctx.restore();
}

function clockText(world) {
  const left = Math.max(0, MATCH_SECONDS - world.t);
  const m = Math.floor(left / 60);
  const s = Math.floor(left % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

function drawScoreboard(ctx, world) {
  ctx.fillStyle = INK;
  ctx.fillRect(0, 0, VIEW_W, BAR_H);
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  ctx.fillRect(0, BAR_H - 2, VIEW_W, 2);

  // Score, left.
  ctx.fillStyle = CORAL;
  ctx.fillRect(24, 18, 16, 28);
  text(ctx, `${TEAM_SHORT[0]}  ${world.score[0]}`, 52, BAR_H / 2, { size: 25 });
  text(ctx, '—', 196, BAR_H / 2, { size: 22, alpha: 0.7 });
  ctx.fillStyle = EMBER;
  ctx.fillRect(224, 18, 16, 28);
  text(ctx, `${world.score[1]}  ${TEAM_SHORT[1]}`, 252, BAR_H / 2, { size: 25 });

  // Clock, centre.
  text(ctx, clockText(world), VIEW_W / 2, BAR_H / 2, { size: 30, align: 'center' });

  // Wind gauge, right: the harbour wind is a player in this match, so it
  // gets a place on the scoreboard. Arrow points where the wind blows to.
  const gx = VIEW_W - 210;
  const gy = BAR_H / 2;
  text(ctx, 'HARBOUR WIND', gx - 28, gy, { size: 15, alpha: 0.75, align: 'right' });
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(gx, gy, 19, 0, Math.PI * 2);
  ctx.stroke();
  const a = world.wind.angle;
  const ax = gx + Math.cos(a) * 13;
  const ay = gy + Math.sin(a) * 13;
  ctx.strokeStyle = '#ffd94d';
  ctx.fillStyle = '#ffd94d';
  ctx.beginPath();
  ctx.moveTo(gx - Math.cos(a) * 10, gy - Math.sin(a) * 10);
  ctx.lineTo(ax, ay);
  ctx.stroke();
  circle(ctx, ax, ay, 3.5);
  ctx.restore();
  const knots = Math.round(world.wind.strength / 28);
  text(ctx, `${knots} kn`, gx + 30, gy, { size: 17 });
  const veerIn = Math.max(0, Math.ceil(20 - world.wind.t));
  text(ctx, `veers ${veerIn}s`, gx + 86, gy, { size: 13, alpha: 0.6 });
}

function drawPitch(ctx, world) {
  // Surround: harbour boards.
  ctx.fillStyle = '#12303f';
  ctx.fillRect(0, BAR_H, VIEW_W, VIEW_H - BAR_H);

  // Grass stripes along the pitch's length.
  const bands = 10;
  for (let i = 0; i < bands; i++) {
    ctx.fillStyle = i % 2 ? '#37924a' : '#3fa355';
    ctx.fillRect(PITCH_X + (PITCH_W / bands) * i, PITCH_Y, PITCH_W / bands + 1, PITCH_H);
  }

  // Lines.
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 3;
  ctx.strokeRect(PITCH_X, PITCH_Y, PITCH_W, PITCH_H);
  ctx.beginPath();
  ctx.moveTo(PITCH_X + PITCH_W / 2, PITCH_Y);
  ctx.lineTo(PITCH_X + PITCH_W / 2, PITCH_Y + PITCH_H);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PITCH_X + PITCH_W / 2, PITCH_Y + PITCH_H / 2, 74, 0, Math.PI * 2);
  ctx.stroke();
  // Boxes.
  for (const flip of [0, 1]) {
    const gx = flip ? PITCH_X + PITCH_W : PITCH_X;
    const dir = flip ? -1 : 1;
    ctx.strokeRect(Math.min(gx, gx + dir * 150), PITCH_Y + PITCH_H / 2 - 150, 150, 300);
    ctx.strokeRect(Math.min(gx, gx + dir * 62), PITCH_Y + PITCH_H / 2 - 84, 62, 168);
  }
  // Goals: frames and nets just outside the lines.
  for (const flip of [0, 1]) {
    const gx = flip ? PITCH_X + PITCH_W : PITCH_X;
    const dir = flip ? 1 : -1;
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.fillRect(Math.min(gx, gx + dir * 24), PITCH_Y + PITCH_H / 2 - GOAL_HALF, 24, GOAL_HALF * 2);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    ctx.strokeRect(Math.min(gx, gx + dir * 24), PITCH_Y + PITCH_H / 2 - GOAL_HALF, 24, GOAL_HALF * 2);
  }

  // Corner flags fly with the wind.
  const corners = [
    [PITCH_X, PITCH_Y], [PITCH_X + PITCH_W, PITCH_Y],
    [PITCH_X, PITCH_Y + PITCH_H], [PITCH_X + PITCH_W, PITCH_Y + PITCH_H],
  ];
  const a = world.wind.angle;
  for (const [fx, fy] of corners) {
    ctx.strokeStyle = '#ffd94d';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(fx, fy);
    ctx.lineTo(fx, fy - 20);
    ctx.stroke();
    ctx.fillStyle = '#e8452c';
    ctx.beginPath();
    ctx.moveTo(fx, fy - 20);
    ctx.lineTo(fx + Math.cos(a) * 15, fy - 20 + Math.sin(a) * 15 + 4);
    ctx.lineTo(fx, fy - 11);
    ctx.closePath();
    ctx.fill();
  }
}

function drawChain(ctx, world) {
  if (world.chain < 1 || world.over) return;
  const label = `PASS CHAIN ×${world.chain}  ·  NEXT CORAL SHOT +${Math.round(world.chain * CHAIN_BONUS * 100)}% PACE`;
  ctx.save();
  ctx.font = '700 15px system-ui, sans-serif';
  const w = ctx.measureText(label).width + 30;
  ctx.fillStyle = 'rgba(10,26,36,0.82)';
  ctx.beginPath();
  ctx.roundRect(VIEW_W / 2 - w / 2, BAR_H + 8, w, 28, 14);
  ctx.fill();
  ctx.restore();
  text(ctx, label, VIEW_W / 2, BAR_H + 22, { size: 15, align: 'center', color: '#7fe7d2' });
}

function drawPlayers(ctx, world) {
  for (const p of world.players) {
    const x = px(p.x);
    const y = py(p.y);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(x, y + PLAYER_R - 2, PLAYER_R, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    const isKeeper = p.role === 'GK';
    ctx.fillStyle = isKeeper ? KEEPER : p.side === SIDE_CORAL ? CORAL : EMBER;
    circle(ctx, x, y, PLAYER_R);
    ctx.strokeStyle = isKeeper ? '#8a6d14' : p.side === SIDE_CORAL ? CORAL_DARK : EMBER_DARK;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, y, PLAYER_R - 1.5, 0, Math.PI * 2);
    ctx.stroke();
    // Facing tick.
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + p.faceX * (PLAYER_R + 4), y + p.faceY * (PLAYER_R + 4));
    ctx.stroke();
    // A tired player's ring fades — stamina you can see.
    if (p.stamina < 0.35) {
      ctx.strokeStyle = 'rgba(255,217,77,0.8)';
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.arc(x, y, PLAYER_R + 4, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    if (world.controlled === p) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(x, y, PLAYER_R + 7, 0, Math.PI * 2);
      ctx.stroke();
      const bob = Math.sin(performance.now() / 180) * 3;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(x - 7, y - PLAYER_R - 18 + bob);
      ctx.lineTo(x + 7, y - PLAYER_R - 18 + bob);
      ctx.lineTo(x, y - PLAYER_R - 9 + bob);
      ctx.closePath();
      ctx.fill();
    }
  }
}

function drawBall(ctx, world) {
  const b = world.ball;
  const x = px(b.x);
  const y = py(b.y);
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(x, y + 5, BALL_R + 1, 3.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  circle(ctx, x, y, BALL_R);
  ctx.fillStyle = '#20303a';
  circle(ctx, x - 2, y - 1, 1.8);
  circle(ctx, x + 2.5, y + 2, 1.5);
}

function drawBanner(ctx, world) {
  if (world.bannerT <= 0) return;
  const side = world.bannerSide;
  ctx.fillStyle = 'rgba(10,26,36,0.78)';
  ctx.fillRect(0, VIEW_H / 2 - 62, VIEW_W, 124);
  text(ctx, 'GOAL!', VIEW_W / 2, VIEW_H / 2 - 22, {
    size: 54, align: 'center', color: side === SIDE_CORAL ? '#7fe7d2' : '#ffb59a',
  });
  text(ctx, TEAM_NAMES[side], VIEW_W / 2, VIEW_H / 2 + 34, { size: 24, align: 'center' });
}

function overlay(ctx) {
  ctx.fillStyle = 'rgba(8,20,28,0.62)';
  ctx.fillRect(0, BAR_H, VIEW_W, VIEW_H - BAR_H);
}

function drawTitle(ctx, world) {
  overlay(ctx);
  text(ctx, 'HARBOUR WIND CUP', VIEW_W / 2, 218, { size: 62, align: 'center', color: '#ffd94d' });
  text(ctx, 'The wind is the twelfth player.', VIEW_W / 2, 272, { size: 25, align: 'center' });
  text(ctx, 'Coral Mariners vs Ember Dockers · one 2-minute match · the harbour wind veers every 20 seconds', VIEW_W / 2, 330, { size: 18, align: 'center', bold: false, alpha: 0.9 });
  text(ctx, 'Completed Coral passes build a chain — every link makes the next Coral shot 16% faster.', VIEW_W / 2, 362, { size: 18, align: 'center', bold: false, alpha: 0.9 });
  text(ctx, 'WASD / arrows  move  ·  Shift  sprint  ·  J  pass  ·  K  shoot  ·  L  tackle  ·  P  pause', VIEW_W / 2, 428, { size: 19, align: 'center' });
  text(ctx, 'Press ENTER to play — a demo match is running behind this card', VIEW_W / 2, 486, { size: 21, align: 'center', color: '#7fe7d2' });
}

function drawOver(ctx, world) {
  overlay(ctx);
  text(ctx, 'FULL TIME', VIEW_W / 2, 168, { size: 44, align: 'center', color: '#ffd94d' });
  text(ctx, `${TEAM_SHORT[0]}  ${world.score[0]} — ${world.score[1]}  ${TEAM_SHORT[1]}`, VIEW_W / 2, 224, { size: 36, align: 'center' });
  const s = world.stats;
  const possTotal = Math.max(1, s.poss[0] + s.poss[1]);
  const rows = [
    ['Shots', s.shots[0], s.shots[1]],
    ['Passes completed', s.passes[0], s.passes[1]],
    ['Saves', s.saves[0], s.saves[1]],
    ['Possession', `${Math.round((s.poss[0] / possTotal) * 100)}%`, `${Math.round((s.poss[1] / possTotal) * 100)}%`],
  ];
  let y = 292;
  for (const [label, cor, emb] of rows) {
    text(ctx, String(cor), VIEW_W / 2 - 130, y, { size: 22, align: 'right', color: '#7fe7d2' });
    text(ctx, label, VIEW_W / 2, y, { size: 19, align: 'center', alpha: 0.85 });
    text(ctx, String(emb), VIEW_W / 2 + 130, y, { size: 22, color: '#ffb59a' });
    y += 40;
  }
  text(ctx, 'Every number above was counted by the same simulation that played the match.', VIEW_W / 2, y + 12, { size: 16, align: 'center', bold: false, alpha: 0.8 });
  text(ctx, 'Press R for a new match', VIEW_W / 2, y + 52, { size: 20, align: 'center', color: '#7fe7d2' });
}

export function draw(ctx, world, screen) {
  drawScoreboard(ctx, world);
  drawPitch(ctx, world);
  drawChain(ctx, world);
  drawPlayers(ctx, world);
  drawBall(ctx, world);
  if (screen === SCREEN_PLAY) drawBanner(ctx, world);
  if (screen === SCREEN_TITLE) drawTitle(ctx, world);
  if (screen === SCREEN_OVER) drawOver(ctx, world);
}
