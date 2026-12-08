// Harbour Wind Cup — canvas renderer. Paints the scoreboard bar (score, clock,
// wind arrow, Coral's pass-chain meter), the pitch with its two goals, the corner
// flags bending with the wind, both teams, the ball, and the overlay screens
// (title, paused, goal/wind banners, full time with the match stats).

import { BALL_R, CHAIN, FIELD, FONT, GOAL, MATCH_SECONDS, PALETTE, PITCH, PLAYER_R, TEAMS } from './config.js';

export const SCREEN_TITLE = 0;
export const SCREEN_PLAY = 1;
export const SCREEN_PAUSED = 2;
export const SCREEN_OVER = 3;

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function fit() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(window.innerWidth * dpr);
    canvas.height = Math.round(window.innerHeight * dpr);
  }
  window.addEventListener('resize', fit);
  fit();

  function drawBar(state) {
    ctx.fillStyle = PALETTE.bar; ctx.fillRect(0, 0, FIELD.width, 88);
    ctx.fillStyle = PALETTE.barLine; ctx.fillRect(0, 88, FIELD.width, 3);
    ctx.fillStyle = PALETTE.text; ctx.font = `700 25px ${FONT}`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText('HARBOUR WIND CUP', 22, 30);
    ctx.font = `400 14px ${FONT}`; ctx.fillStyle = PALETTE.muted;
    ctx.fillText('The wind is the twelfth player', 22, 62);

    // Score + clock, centre.
    ctx.textAlign = 'center';
    ctx.font = `700 30px ${FONT}`; ctx.fillStyle = PALETTE.text;
    ctx.fillText(`${TEAMS[0].short}  ${state.score[0]} — ${state.score[1]}  ${TEAMS[1].short}`, 520, 32);
    const mm = Math.floor(state.clock / 60), ss = Math.floor(state.clock % 60);
    ctx.font = `600 17px ${FONT}`; ctx.fillStyle = state.clock <= 10 && !state.over ? '#ff7a6b' : PALETTE.gold;
    ctx.fillText(`${mm}:${String(ss).padStart(2, '0')}`, 520, 64);

    // Wind gauge.
    ctx.textAlign = 'left';
    ctx.font = `700 15px ${FONT}`; ctx.fillStyle = PALETTE.wind;
    ctx.fillText('WIND', 760, 26);
    const ax = 836, ay = 26;
    ctx.strokeStyle = PALETTE.wind; ctx.lineWidth = 3; ctx.beginPath();
    if (state.wind.dir !== 0) {
      ctx.moveTo(ax - 16 * state.wind.dir, ay); ctx.lineTo(ax + 16 * state.wind.dir, ay);
      ctx.lineTo(ax + 8 * state.wind.dir, ay - 6); ctx.moveTo(ax + 16 * state.wind.dir, ay); ctx.lineTo(ax + 8 * state.wind.dir, ay + 6);
    } else { ctx.moveTo(ax - 14, ay); ctx.lineTo(ax + 14, ay); }
    ctx.stroke();
    ctx.font = `400 14px ${FONT}`; ctx.fillStyle = PALETTE.text;
    ctx.fillText(`${state.wind.label} · ${Math.round(state.wind.strength)} kn · turns in ${Math.ceil(state.wind.timer)}s`, 760, 52);

    // Coral pass-chain meter.
    ctx.font = `700 15px ${FONT}`; ctx.fillStyle = PALETTE.gold;
    ctx.fillText('PASS CHAIN', 1062, 26);
    for (let i = 0; i < CHAIN.max; i += 1) {
      ctx.fillStyle = i < state.chain ? PALETTE.gold : '#33505f';
      rr(ctx, 1062 + i * 34, 38, 28, 14, 4); ctx.fill();
    }
    ctx.font = `400 13px ${FONT}`; ctx.fillStyle = PALETTE.muted;
    ctx.fillText(state.chain > 0 ? `next COR shot +${Math.round(state.chain * CHAIN.shotBonusPerLink * 100)}% pace` : 'complete passes to charge a shot', 1062, 68);
  }

  function drawPitch(state) {
    // Stripes.
    const stripes = 12;
    for (let i = 0; i < stripes; i += 1) {
      ctx.fillStyle = i % 2 ? PALETTE.grassA : PALETTE.grassB;
      ctx.fillRect(PITCH.x + (PITCH.w / stripes) * i, PITCH.y, PITCH.w / stripes, PITCH.h);
    }
    ctx.strokeStyle = PALETTE.line; ctx.lineWidth = 3;
    ctx.strokeRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
    // Halfway line + centre circle.
    ctx.beginPath(); ctx.moveTo(PITCH.x + PITCH.w / 2, PITCH.y); ctx.lineTo(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h); ctx.stroke();
    ctx.beginPath(); ctx.arc(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h / 2, 62, 0, Math.PI * 2); ctx.stroke();
    // Boxes.
    for (const side of [0, 1]) {
      const bx = side === 0 ? PITCH.x : PITCH.x + PITCH.w - 120;
      ctx.strokeRect(bx, PITCH.y + PITCH.h / 2 - 110, 120, 220);
      const sx = side === 0 ? PITCH.x : PITCH.x + PITCH.w - 48;
      ctx.strokeRect(sx, PITCH.y + PITCH.h / 2 - 58, 48, 116);
      // Goal.
      const gx = side === 0 ? PITCH.x - GOAL.depth : PITCH.x + PITCH.w;
      ctx.fillStyle = '#f4f8f5'; ctx.fillRect(gx, PITCH.y + PITCH.h / 2 - GOAL.mouth / 2, GOAL.depth, GOAL.mouth);
      ctx.strokeStyle = '#c8d4cc'; ctx.lineWidth = 1;
      for (let i = 1; i < 5; i += 1) { ctx.beginPath(); ctx.moveTo(gx, PITCH.y + PITCH.h / 2 - GOAL.mouth / 2 + (GOAL.mouth / 5) * i); ctx.lineTo(gx + GOAL.depth, PITCH.y + PITCH.h / 2 - GOAL.mouth / 2 + (GOAL.mouth / 5) * i); ctx.stroke(); }
    }
    // Corner flags, leaning with the wind.
    for (const [fx, fy] of [[PITCH.x, PITCH.y], [PITCH.x + PITCH.w, PITCH.y], [PITCH.x, PITCH.y + PITCH.h], [PITCH.x + PITCH.w, PITCH.y + PITCH.h]]) {
      ctx.strokeStyle = '#e8e8e8'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(fx, fy); ctx.lineTo(fx, fy - 26); ctx.stroke();
      const lean = state.wind.dir * (4 + state.wind.strength * 0.9);
      ctx.fillStyle = PALETTE.gold;
      ctx.beginPath(); ctx.moveTo(fx, fy - 26); ctx.lineTo(fx + lean + (state.wind.dir >= 0 ? 13 : -13), fy - 21); ctx.lineTo(fx, fy - 15); ctx.closePath(); ctx.fill();
    }
  }

  function drawPlayers(state, screen) {
    for (const p of state.players) {
      const t = TEAMS[p.team];
      // Shadow.
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.beginPath(); ctx.ellipse(p.x, p.y + PLAYER_R * 0.85, PLAYER_R * 0.9, 5, 0, 0, Math.PI * 2); ctx.fill();
      // Body.
      ctx.fillStyle = t.shirt;
      ctx.beginPath(); ctx.arc(p.x, p.y, PLAYER_R, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = t.trim; ctx.lineWidth = 2; ctx.stroke();
      // Head.
      ctx.fillStyle = p.team === 0 ? '#f2c79b' : '#8a5a3b';
      ctx.beginPath(); ctx.arc(p.x, p.y - 2, 5.5, 0, Math.PI * 2); ctx.fill();
      // Number.
      ctx.fillStyle = t.trim; ctx.font = `700 10px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(String(p.num), p.x, p.y + 6);
      // Active marker for the human's current man.
      if (screen === SCREEN_PLAY && state.players[state.activeIdx] === p) {
        ctx.strokeStyle = PALETTE.gold; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.arc(p.x, p.y, PLAYER_R + 5 + Math.sin(performance.now() / 180) * 1.5, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = PALETTE.gold;
        ctx.beginPath(); ctx.moveTo(p.x - 6, p.y - PLAYER_R - 16); ctx.lineTo(p.x + 6, p.y - PLAYER_R - 16); ctx.lineTo(p.x, p.y - PLAYER_R - 9); ctx.closePath(); ctx.fill();
      }
      // Stamina tick under sprinting players.
      if (p.stamina < 0.35) {
        ctx.fillStyle = '#263b47'; ctx.fillRect(p.x - 12, p.y + PLAYER_R + 4, 24, 4);
        ctx.fillStyle = '#ffb35c'; ctx.fillRect(p.x - 12, p.y + PLAYER_R + 4, 24 * p.stamina, 4);
      }
    }
  }

  function drawBall(state) {
    const b = state.ball;
    if (b.power > 0) {
      ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(b.x - b.vx * 0.06, b.y - b.vy * 0.06); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(b.x, b.y, BALL_R, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#22303a';
    ctx.beginPath(); ctx.arc(b.x, b.y, 3, 0, Math.PI * 2); ctx.fill();
  }

  function banner(state) {
    if (!state.banner) return;
    ctx.fillStyle = 'rgba(9,24,34,0.82)';
    rr(ctx, FIELD.width / 2 - 330, 150, 660, 92, 14); ctx.fill();
    ctx.fillStyle = PALETTE.gold; ctx.font = `800 34px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(state.banner.text, FIELD.width / 2, 184);
    if (state.banner.sub) { ctx.fillStyle = PALETTE.text; ctx.font = `400 16px ${FONT}`; ctx.fillText(state.banner.sub, FIELD.width / 2, 218); }
  }

  function overlay(state, screen, best) {
    if (screen === SCREEN_PLAY) { banner(state); return; }
    ctx.fillStyle = 'rgba(8,20,29,0.72)'; ctx.fillRect(0, 88, FIELD.width, FIELD.height - 88);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    if (screen === SCREEN_TITLE) {
      ctx.fillStyle = PALETTE.gold; ctx.font = `800 54px ${FONT}`;
      ctx.fillText('HARBOUR WIND CUP', FIELD.width / 2, 250);
      ctx.fillStyle = PALETTE.text; ctx.font = `400 21px ${FONT}`;
      ctx.fillText('Coral Mariners vs Ember Dockers — one 2-minute match, and the wind plays too.', FIELD.width / 2, 302);
      ctx.font = `400 18px ${FONT}`; ctx.fillStyle = '#cfe3da';
      ctx.fillText('The harbour wind turns every 20 seconds and bends every pass and shot.', FIELD.width / 2, 342);
      ctx.fillText('Into the wind: keep it short. With the wind: shoot early. Chain passes to charge a power shot.', FIELD.width / 2, 372);
      ctx.fillStyle = PALETTE.muted; ctx.font = `400 16px ${FONT}`;
      ctx.fillText('Move WASD / arrows · Sprint Shift · Pass J · Shoot K · Tackle L · Pause P', FIELD.width / 2, 428);
      ctx.fillStyle = PALETTE.gold; ctx.font = `700 22px ${FONT}`;
      ctx.fillText('Press Space or click to kick off', FIELD.width / 2, 478);
      if (best) { ctx.fillStyle = PALETTE.muted; ctx.font = `400 15px ${FONT}`; ctx.fillText(`Best winning margin so far: ${best}`, FIELD.width / 2, 516); }
    } else if (screen === SCREEN_PAUSED) {
      ctx.fillStyle = PALETTE.text; ctx.font = `800 40px ${FONT}`; ctx.fillText('PAUSED', FIELD.width / 2, 330);
      ctx.fillStyle = PALETTE.muted; ctx.font = `400 17px ${FONT}`; ctx.fillText('Press P or Space to play on', FIELD.width / 2, 380);
    } else if (screen === SCREEN_OVER) {
      const diff = state.score[0] - state.score[1];
      ctx.fillStyle = PALETTE.gold; ctx.font = `800 46px ${FONT}`;
      ctx.fillText('FULL TIME', FIELD.width / 2, 218);
      ctx.fillStyle = PALETTE.text; ctx.font = `700 34px ${FONT}`;
      ctx.fillText(`Coral Mariners ${state.score[0]} — ${state.score[1]} Ember Dockers`, FIELD.width / 2, 272);
      ctx.font = `600 21px ${FONT}`; ctx.fillStyle = diff > 0 ? '#7fe3b0' : diff < 0 ? '#ff9d8a' : PALETTE.text;
      ctx.fillText(diff > 0 ? 'The Mariners ride the wind home!' : diff < 0 ? 'The Dockers take the cup this time.' : 'Honours shared in the harbour wind.', FIELD.width / 2, 314);
      const poss = state.stats.possession, total = Math.max(1, poss[0] + poss[1]);
      ctx.font = `400 18px ${FONT}`; ctx.fillStyle = '#cfe3da';
      ctx.fillText(`Shots  COR ${state.stats.shots[0]} — ${state.stats.shots[1]} EMB      Passes  COR ${state.stats.passes[0]} — ${state.stats.passes[1]} EMB`, FIELD.width / 2, 366);
      ctx.fillText(`Saves  COR ${state.stats.saves[0]} — ${state.stats.saves[1]} EMB      Possession  COR ${Math.round((poss[0] / total) * 100)}% — ${Math.round((poss[1] / total) * 100)}% EMB`, FIELD.width / 2, 398);
      ctx.fillStyle = PALETTE.gold; ctx.font = `700 19px ${FONT}`;
      ctx.fillText('Press Space or click to play again', FIELD.width / 2, 462);
    }
  }

  function draw(state, screen, best) {
    const scale = Math.min(canvas.width / FIELD.width, canvas.height / FIELD.height);
    ctx.setTransform(scale, 0, 0, scale, (canvas.width - FIELD.width * scale) / 2, (canvas.height - FIELD.height * scale) / 2);
    ctx.fillStyle = PALETTE.backdrop; ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    drawBar(state);
    drawPitch(state);
    drawPlayers(state, screen);
    drawBall(state);
    overlay(state, screen, best);
  }

  return { draw };
}
