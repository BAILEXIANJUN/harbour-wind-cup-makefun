// Harbour Wind Cup — the match simulation.
// Two 6-a-side teams on one pitch. The human steers the Coral Mariners' active
// player (the carrier, or the man nearest the ball); everyone else is AI.
// The harbour wind turns every WIND_PERIOD seconds and bends the ball in flight:
// passes and shots curve, so playing into the wind wants short passes and playing
// with it wants long shots. Coral's completed passes build a chain (0..CHAIN.max);
// the next Coral shot is faster by CHAIN.shotBonusPerLink per link, and losing the
// ball breaks the chain. Stats (shots, passes, possession) are counted in the same
// functions that move the ball, so the full-time screen always matches the match.

import { BALL_R, CHAIN, FORMATION, GOAL, MATCH_SECONDS, PITCH, PLAYER_R, SPEED, TEAMS, WIND_PERIOD } from './config.js';

export const EVENT_GOAL_COR = 1;
export const EVENT_GOAL_EMB = 2;
export const EVENT_OVER = 4;
export const EVENT_KICK = 8;
export const EVENT_WHISTLE = 16;
export const EVENT_WIND = 32;
export const EVENT_SAVE = 64;

const IDLE = { mx: 0, my: 0, sprint: false, pass: false, shoot: false, tackle: false };

function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
function dist(ax, ay, bx, by) { return Math.hypot(ax - bx, ay - by); }

export function createWorld(random) {
  const state = {
    time: 0, clock: MATCH_SECONDS, over: false,
    score: [0, 0],
    ball: { x: 0, y: 0, vx: 0, vy: 0, owner: null, lastTouch: 0, power: 0 },
    players: [],
    wind: { dir: 1, strength: 8, timer: WIND_PERIOD, label: '' },
    chain: 0,
    banner: null, // { text, sub, until }
    kickoffPause: 0,
    stats: {
      shots: [0, 0], passes: [0, 0], possession: [0, 0], saves: [0, 0],
    },
    activeIdx: 4, // index into Coral players (the MF starts active)
  };

  function spotFor(teamIdx, spot) {
    const t = TEAMS[teamIdx];
    const x = t.attack === 1 ? PITCH.x + spot.x * PITCH.w : PITCH.x + PITCH.w - spot.x * PITCH.w;
    return { x, y: PITCH.y + spot.y * PITCH.h };
  }

  function buildPlayers() {
    state.players = [];
    for (let t = 0; t < 2; t += 1) {
      for (let i = 0; i < FORMATION.length; i += 1) {
        const s = spotFor(t, FORMATION[i]);
        state.players.push({
          team: t, role: FORMATION[i].role, num: FORMATION[i].num,
          x: s.x, y: s.y, vx: 0, vy: 0, home: { ...s },
          stamina: 1, cooldown: 0, face: TEAMS[t].attack,
        });
      }
    }
  }

  function setWind(first) {
    // Wind blows mostly along the pitch: -1 (toward Coral's goal) .. +1 (toward Ember's).
    const roll = random();
    state.wind.dir = roll < 0.42 ? 1 : roll < 0.84 ? -1 : 0;
    state.wind.strength = state.wind.dir === 0 ? 2 + random() * 3 : 6 + random() * 8;
    state.wind.timer = WIND_PERIOD;
    state.wind.label = state.wind.dir === 0 ? 'CALM' : state.wind.dir === 1 ? 'TOWARD EMBER' : 'TOWARD CORAL';
    return first ? 0 : EVENT_WIND;
  }

  function kickoff(concededTeam) {
    buildPlayers();
    const cx = PITCH.x + PITCH.w / 2, cy = PITCH.y + PITCH.h / 2;
    state.ball.x = cx; state.ball.y = cy; state.ball.vx = 0; state.ball.vy = 0; state.ball.power = 0;
    // Ball starts with the team that conceded (or Coral at match start).
    const carrierTeam = concededTeam === null ? 0 : concededTeam;
    let best = null, bd = 1e9;
    for (const p of state.players) {
      if (p.team !== carrierTeam || p.role === 'GK') continue;
      const d = dist(p.x, p.y, cx, cy);
      if (d < bd) { bd = d; best = p; }
    }
    state.ball.owner = best; state.ball.lastTouch = carrierTeam;
    state.chain = 0;
    state.kickoffPause = 0.9;
  }

  function reset() {
    state.time = 0; state.clock = MATCH_SECONDS; state.over = false;
    state.score = [0, 0];
    state.stats = { shots: [0, 0], passes: [0, 0], possession: [0, 0], saves: [0, 0] };
    state.banner = null;
    setWind(true);
    kickoff(null);
  }

  function teamPlayers(t) { return state.players.filter((p) => p.team === t); }

  function nearestOf(t, x, y, skipGK) {
    let best = null, bd = 1e9;
    for (const p of state.players) {
      if (p.team !== t || (skipGK && p.role === 'GK')) continue;
      const d = dist(p.x, p.y, x, y);
      if (d < bd) { bd = d; best = p; }
    }
    return best;
  }

  function kickBall(from, tx, ty, speed, isShot, team) {
    const dx = tx - state.ball.x, dy = ty - state.ball.y;
    const len = Math.hypot(dx, dy) || 1;
    state.ball.vx = (dx / len) * speed; state.ball.vy = (dy / len) * speed;
    state.ball.owner = null; state.ball.power = isShot ? 1 : 0; state.ball.saveTried = false;
    state.ball.lastTouch = team;
    if (isShot) state.stats.shots[team] += 1;
    from.cooldown = 0.28;
    return EVENT_KICK;
  }

  function doPass(p) {
    // Pass to the teammate best placed toward the attacked goal, weighted by openness.
    const mates = teamPlayers(p.team).filter((m) => m !== p && m.role !== 'GK');
    let best = null, bs = -1e9;
    for (const m of mates) {
      const forward = (m.x - p.x) * TEAMS[p.team].attack;
      const openness = Math.min(...teamPlayers(1 - p.team).map((o) => dist(m.x, m.y, o.x, o.y)));
      const score = forward * 0.9 + openness * 1.6 - dist(p.x, p.y, m.x, m.y) * 0.25;
      if (score > bs) { bs = score; best = m; }
    }
    if (!best) return 0;
    // Lead the receiver a little; wind will bend it on the way (see stepBall).
    const lead = 0.32;
    return kickBall(p, best.x + best.vx * lead, best.y + best.vy * lead, SPEED.pass, false, p.team);
  }

  function doShoot(p) {
    const t = TEAMS[p.team];
    const gx = t.attack === 1 ? PITCH.x + PITCH.w : PITCH.x;
    const gy = PITCH.y + PITCH.h / 2 + (random() - 0.5) * GOAL.mouth * 0.55;
    let speed = SPEED.shootBase;
    if (p.team === 0) speed *= 1 + state.chain * CHAIN.shotBonusPerLink;
    // A tailwind strike: shooting with the wind behind you adds pace.
    if (Math.sign(state.wind.dir) === t.attack) speed *= 1.08;
    const ev = kickBall(p, gx, gy, speed, true, p.team);
    if (p.team === 0) state.chain = 0; // the chain is spent on the shot
    return ev;
  }

  function movePlayer(p, tx, ty, speed, dt) {
    const dx = tx - p.x, dy = ty - p.y;
    const d = Math.hypot(dx, dy);
    if (d < 3) { p.vx *= 0.6; p.vy *= 0.6; return; }
    const s = Math.min(speed, d / Math.max(dt, 0.001));
    p.vx = (dx / d) * s; p.vy = (dy / d) * s;
    p.x += p.vx * dt; p.y += p.vy * dt;
    if (Math.abs(p.vx) > 4) p.face = Math.sign(p.vx);
    p.x = clamp(p.x, PITCH.x + 8, PITCH.x + PITCH.w - 8);
    p.y = clamp(p.y, PITCH.y + 8, PITCH.y + PITCH.h - 8);
  }

  function aiControl(p, dt) {
    const ball = state.ball;
    const myGoalX = TEAMS[p.team].attack === 1 ? PITCH.x : PITCH.x + PITCH.w;
    const atkGoalX = TEAMS[p.team].attack === 1 ? PITCH.x + PITCH.w : PITCH.x;
    if (p.role === 'GK') {
      if (ball.owner === p) {
        // Gathered: punt long toward the far wing after a beat, into the wind's hands.
        p.cooldown -= dt;
        if (p.cooldown <= 0) {
          const tx = PITCH.x + PITCH.w / 2 + TEAMS[p.team].attack * PITCH.w * 0.18;
          const ty = PITCH.y + PITCH.h * (random() < 0.5 ? 0.3 : 0.7);
          kickBall(p, tx, ty, 520, false, p.team);
        }
        return;
      }
      // GK stands just in front of his own line and tracks the ball's height.
      const standX = TEAMS[p.team].attack === 1 ? PITCH.x + 16 : PITCH.x + PITCH.w - 16;
      const standY = clamp(ball.y, PITCH.y + PITCH.h / 2 - GOAL.mouth / 2, PITCH.y + PITCH.h / 2 + GOAL.mouth / 2);
      movePlayer(p, standX, standY, SPEED.gk, dt);
      return;
    }
    if (ball.owner === p) {
      // Carrier: drive toward goal; shoot in range, pass when pressed.
      const dGoal = dist(p.x, p.y, atkGoalX, PITCH.y + PITCH.h / 2);
      const presser = nearestOf(1 - p.team, p.x, p.y, true);
      const pressed = presser && dist(presser.x, presser.y, p.x, p.y) < 52;
      p.cooldown -= dt;
      if (dGoal < 215 && p.cooldown <= 0) { doShoot(p); return; }
      if (pressed && p.cooldown <= 0 && random() < 0.06) { doPass(p); return; }
      movePlayer(p, atkGoalX, PITCH.y + PITCH.h / 2 + (p.num % 3 - 1) * 60, SPEED.run * 0.94, dt);
      return;
    }
    if (ball.owner && ball.owner.team === p.team) {
      // Teammate of carrier: shift formation toward the ball, offer width.
      const shift = (ball.x - (PITCH.x + PITCH.w / 2)) * 0.22;
      movePlayer(p, p.home.x + shift, p.home.y + (ball.y - (PITCH.y + PITCH.h / 2)) * 0.14, SPEED.walk, dt);
      return;
    }
    if (ball.owner && ball.owner.team !== p.team) {
      // A presser who arrives on the carrier's shoulder may poke the ball loose.
      if (p.role !== 'GK' && dist(p.x, p.y, ball.owner.x, ball.owner.y) < 20 && p.cooldown <= 0) {
        p.cooldown = 0.9;
        if (random() < 0.12) {
          state.ball.owner = null;
          state.ball.vx = (random() - 0.5) * 200; state.ball.vy = (random() - 0.5) * 200;
          if (state.ball.lastTouch === 0) state.chain = 0;
        }
      }
      // Defending: nearest two press, the rest fall back toward own goal.
      const mates = teamPlayers(p.team).filter((m) => m.role !== 'GK')
        .sort((a, b) => dist(a.x, a.y, ball.x, ball.y) - dist(b.x, b.y, ball.x, ball.y));
      if (mates.indexOf(p) <= 1) movePlayer(p, ball.x, ball.y, SPEED.run * 0.97, dt);
      else movePlayer(p, p.home.x + (ball.x - p.home.x) * 0.18, p.home.y, SPEED.walk, dt);
      return;
    }
    // Loose ball: the side that played it sends its nearest men to meet it (receivers
    // run onto a pass instead of waiting at their spots); the other side sends one hunter.
    const mates = teamPlayers(p.team).filter((m) => m.role !== 'GK')
      .sort((a, b) => dist(a.x, a.y, ball.x, ball.y) - dist(b.x, b.y, ball.x, ball.y));
    const hunters = state.ball.lastTouch === p.team ? 3 : 1;
    if (mates.indexOf(p) < hunters) movePlayer(p, ball.x + ball.vx * 0.12, ball.y + ball.vy * 0.12, SPEED.run, dt);
    else movePlayer(p, p.home.x, p.home.y, SPEED.walk, dt);
  }

  function humanControl(p, control, dt) {
    const ball = state.ball;
    if (ball.owner === p) {
      const speed = control.sprint && p.stamina > 0.05 ? SPEED.sprint : SPEED.run;
      if (control.mx || control.my) movePlayer(p, p.x + control.mx * 100, p.y + control.my * 100, speed, dt);
      else { p.vx *= 0.7; p.vy *= 0.7; }
      p.cooldown -= dt;
      if (control.pass && p.cooldown <= 0) return doPass(p);
      if (control.shoot && p.cooldown <= 0) return doShoot(p);
      return 0;
    }
    // Not the carrier: the human steers the Coral man nearest the ball.
    const speed = control.sprint && p.stamina > 0.05 ? SPEED.sprint : SPEED.run;
    if (control.mx || control.my) movePlayer(p, p.x + control.mx * 100, p.y + control.my * 100, speed, dt);
    else movePlayer(p, ball.x, ball.y, SPEED.walk * 0.8, dt);
    if (control.tackle && ball.owner && ball.owner.team !== 0 && dist(p.x, p.y, ball.x, ball.y) < 30) {
      if (random() < 0.55) { ball.owner = null; ball.vx = (random() - 0.5) * 120; ball.vy = (random() - 0.5) * 120; state.chain = 0; }
    }
    return 0;
  }

  function stepBall(dt) {
    const ball = state.ball;
    let events = 0;
    if (ball.owner) {
      const o = ball.owner;
      ball.x = o.x + o.face * SPEED.dribble;
      ball.y = o.y;
      ball.vx = o.vx; ball.vy = o.vy;
      state.stats.possession[o.team] += dt;
      return events;
    }
    // In flight: friction plus the harbour wind bending the ball sideways along x.
    const fr = Math.exp(-1.6 * dt);
    ball.vx = ball.vx * fr + state.wind.dir * state.wind.strength * 2.4 * dt;
    ball.vy = ball.vy * fr;
    ball.x += ball.vx * dt; ball.y += ball.vy * dt;
    const speed = Math.hypot(ball.vx, ball.vy);

    // Goalkeepers get a save chance on shots arriving in their reach.
    for (const p of state.players) {
      if (p.role !== 'GK') continue;
      const defending = (p.team === 0 && ball.x < PITCH.x + 60) || (p.team === 1 && ball.x > PITCH.x + PITCH.w - 60);
      if (defending && ball.power > 0 && !ball.saveTried && dist(p.x, p.y, ball.x, ball.y) < 34 && speed > 180) {
        ball.saveTried = true;
        if (random() < 0.62) {
          ball.vx = -ball.vx * 0.45 + (random() - 0.5) * 90;
          ball.vy = (random() - 0.5) * 260;
          ball.power = 0; state.stats.saves[p.team] += 1;
          events |= EVENT_SAVE;
        }
      }
    }

    // Possession: a slow ball near a player is his; a completed Coral pass grows the chain.
    if (speed < 370) {
      const near = nearestOf(state.ball.lastTouch, ball.x, ball.y, false);
      const taker = nearestOf(0, ball.x, ball.y, false) && dist(nearestOf(0, ball.x, ball.y, false).x, nearestOf(0, ball.x, ball.y, false).y, ball.x, ball.y) < dist(near?.x ?? 1e9, near?.y ?? 1e9, ball.x, ball.y)
        ? nearestOf(0, ball.x, ball.y, false) : near;
      for (const p of state.players) {
        if (dist(p.x, p.y, ball.x, ball.y) < PLAYER_R + BALL_R + 6 && p.cooldown <= 0) {
          const prevTeam = state.ball.lastTouch;
          ball.owner = p; ball.vx = 0; ball.vy = 0; ball.power = 0;
          if (p.team === 0) {
            if (prevTeam === 0) { state.chain = Math.min(CHAIN.max, state.chain + 1); state.stats.passes[0] += 1; }
          } else {
            if (prevTeam === 1) state.stats.passes[1] += 1;
            if (prevTeam === 0) state.chain = 0; // intercepted: chain broken
          }
          state.ball.lastTouch = p.team;
          break;
        }
      }
      if (taker) { /* taker kept for readability of the rule above */ }
    }

    // Walls: top/bottom bounce; ends are goals or posts.
    const midY = PITCH.y + PITCH.h / 2;
    if (ball.y < PITCH.y + BALL_R) { ball.y = PITCH.y + BALL_R; ball.vy = Math.abs(ball.vy) * 0.7; }
    if (ball.y > PITCH.y + PITCH.h - BALL_R) { ball.y = PITCH.y + PITCH.h - BALL_R; ball.vy = -Math.abs(ball.vy) * 0.7; }
    if (ball.x < PITCH.x + BALL_R) {
      if (Math.abs(ball.y - midY) < GOAL.mouth / 2) {
        if (ball.power === 0) state.stats.shots[1] += 1;
        state.score[1] += 1; state.banner = { text: 'GOAL — EMBER DOCKERS', sub: 'The Dockers score. Coral restart.', until: state.time + 2.2 };
        events |= EVENT_GOAL_EMB | EVENT_WHISTLE; kickoff(0);
        return events;
      }
      ball.x = PITCH.x + BALL_R; ball.vx = Math.abs(ball.vx) * 0.7;
    }
    if (ball.x > PITCH.x + PITCH.w - BALL_R) {
      if (Math.abs(ball.y - midY) < GOAL.mouth / 2) {
        if (ball.power === 0) state.stats.shots[0] += 1;
        state.score[0] += 1; state.banner = { text: 'GOAL — CORAL MARINERS!', sub: state.chain > 0 ? '' : 'The Mariners score. Ember restart.', until: state.time + 2.2 };
        events |= EVENT_GOAL_COR | EVENT_WHISTLE; kickoff(1);
        return events;
      }
      ball.x = PITCH.x + PITCH.w - BALL_R; ball.vx = -Math.abs(ball.vx) * 0.7;
    }
    return events;
  }

  function step(dt, control, demo) {
    if (state.over) return 0;
    let events = 0;
    state.time += dt;
    if (state.kickoffPause > 0) { state.kickoffPause -= dt; return events; }
    state.clock = Math.max(0, MATCH_SECONDS - state.time);
    if (state.clock <= 0) {
      state.over = true;
      events |= EVENT_OVER | EVENT_WHISTLE;
      return events;
    }
    // Wind clock.
    state.wind.timer -= dt;
    if (state.wind.timer <= 0) {
      events |= setWind(false);
      state.banner = { text: 'THE WIND TURNS', sub: `Now: ${state.wind.label} · ${Math.round(state.wind.strength)} kn`, until: state.time + 1.6 };
    }
    // Pick Coral's active player: the carrier, else the nearest man to the ball.
    const carrier = state.ball.owner;
    let active = carrier && carrier.team === 0 ? carrier : nearestOf(0, state.ball.x, state.ball.y, true);
    state.activeIdx = state.players.indexOf(active);

    for (const p of state.players) {
      p.cooldown = Math.max(0, p.cooldown - dt * 0.5);
      if (p.team === 0 && p === active && !demo) {
        events |= humanControl(p, control || IDLE, dt);
      } else if (p.team === 0 && p === active && demo) {
        events |= demoControl(p, dt);
      } else {
        aiControl(p, dt);
      }
      // Stamina: sprinting drains, standing about refills.
      const moving = Math.hypot(p.vx, p.vy);
      if (moving > SPEED.run + 8) p.stamina = Math.max(0, p.stamina - dt * 0.22);
      else p.stamina = Math.min(1, p.stamina + dt * 0.05);
    }
    events |= stepBall(dt);
    if (state.banner && state.time > state.banner.until) state.banner = null;
    return events;
  }

  // Autopilot for the title demo and the screenshot scenes: plays by the same rules
  // (chase, pass when pressed, shoot in range) through the same kick functions.
  function demoControl(p, dt) {
    const ball = state.ball;
    if (ball.owner === p) {
      const atkGoalX = PITCH.x + PITCH.w;
      const dGoal = dist(p.x, p.y, atkGoalX, PITCH.y + PITCH.h / 2);
      if (dGoal < 285 && p.cooldown <= 0) return doShoot(p);
      const presser = nearestOf(1, p.x, p.y, true);
      if (presser && dist(presser.x, presser.y, p.x, p.y) < 44 && p.cooldown <= 0 && random() < 0.5) return doPass(p);
      const dGoal2 = dist(p.x, p.y, atkGoalX, PITCH.y + PITCH.h / 2);
      const laneY = PITCH.y + PITCH.h / 2 + (dGoal2 < 380 ? (p.num % 3 - 1) * 40 : Math.sin(state.time * 0.9 + p.num) * 110);
      movePlayer(p, atkGoalX, laneY, SPEED.run * (dGoal2 < 380 ? 1.3 : 1.12), dt);
      return 0;
    }
    movePlayer(p, ball.x, ball.y, SPEED.run * 0.96, dt);
    return 0;
  }

  reset();
  return { state, reset, step };
}
