// Harbour Wind Cup — the match simulation.
//
// Everything the screenshots show is counted here, by the same functions that
// play the match: goals, shots, completed passes, saves and possession all
// come out of step(). The harbour wind veers every WIND_PERIOD seconds and
// bends any ball that is travelling free; Coral's completed passes build a
// chain, and each link makes Coral's next shot CHAIN_BONUS faster.

import {
  PITCH_W, PITCH_H, GOAL_HALF, PLAYER_R, BALL_R, MATCH_SECONDS,
  WIND_PERIOD, CHAIN_BONUS, SIDE_CORAL, SIDE_EMBER,
} from './config.js';
import { createRng, range, clamp, dist } from './random.js';

export const EVENT_NONE = 0;
export const EVENT_GOAL_COR = 1;
export const EVENT_GOAL_EMB = 2;
export const EVENT_OVER = 4;
export const EVENT_SAVE = 8;
export const EVENT_KICK = 16;

const COR = SIDE_CORAL;
const EMB = SIDE_EMBER;

// Formation homes in pitch fractions (x from the team's own goal, y down the
// pitch). Coral attacks the right-hand goal, Ember the left-hand one.
const SHAPE = [
  { role: 'GK', x: 0.035, y: 0.50 },
  { role: 'DF', x: 0.20, y: 0.26 },
  { role: 'DF', x: 0.20, y: 0.74 },
  { role: 'MF', x: 0.44, y: 0.36 },
  { role: 'MF', x: 0.44, y: 0.64 },
  { role: 'FW', x: 0.66, y: 0.50 },
];

const WALK = 150;
const RUN = 232;
const SPRINT = 305;
const DRIBBLE = 196;
const DRIBBLE_FAST = 262;

function makePlayer(side, spot, rng) {
  const homeX = side === COR ? spot.x * PITCH_W : (1 - spot.x) * PITCH_W;
  return {
    side,
    role: spot.role,
    hx: homeX,
    hy: spot.y * PITCH_H,
    x: homeX,
    y: spot.y * PITCH_H,
    vx: 0,
    vy: 0,
    faceX: side === COR ? 1 : -1,
    faceY: 0,
    stamina: 1,
    kickCd: 0,
    tackleCd: 0,
    thinkT: rng() * 0.1,
    tx: homeX,
    ty: spot.y * PITCH_H,
    wantSprint: false,
  };
}

export class World {
  constructor() {
    this.rng = createRng(1);
    this.players = [];
    this.ball = { x: PITCH_W / 2, y: PITCH_H / 2, vx: 0, vy: 0, owner: null, intended: null, fromKeeper: false, lastSide: COR, shotBy: null, saveTried: false };
    this.wind = { angle: 0, strength: 0, t: 0 };
    this.score = [0, 0];
    this.stats = { shots: [0, 0], passes: [0, 0], saves: [0, 0], poss: [0, 0] };
    this.chain = 0;
    this.t = 0;
    this.over = false;
    this.bannerT = 0;
    this.bannerSide = COR;
    this.freezeT = 0;
    this.controlled = null;
  }

  reset(seed) {
    this.rng = createRng(seed);
    this.players = [];
    for (const side of [COR, EMB]) {
      for (const spot of SHAPE) this.players.push(makePlayer(side, spot, this.rng));
    }
    this.score = [0, 0];
    this.stats = { shots: [0, 0], passes: [0, 0], saves: [0, 0], poss: [0, 0] };
    this.chain = 0;
    this.t = 0;
    this.over = false;
    this.bannerT = 0;
    this.freezeT = 0;
    this.veering();
    this.kickoff(COR);
  }

  // A new gust: mostly along the pitch one way or the other, never calm.
  veering() {
    const rng = this.rng;
    const along = rng() < 0.5 ? 0 : Math.PI;
    this.wind.angle = along + range(rng, -0.62, 0.62);
    this.wind.strength = range(rng, 170, 330);
    this.wind.t = 0;
  }

  kickoff(side) {
    for (const p of this.players) {
      p.x = p.hx;
      p.y = p.hy;
      p.vx = 0;
      p.vy = 0;
      p.kickCd = 0;
      p.tackleCd = 0;
    }
    const taker = this.players.find((p) => p.side === side && p.role === 'MF');
    taker.x = PITCH_W / 2 - (side === COR ? 16 : -16);
    taker.y = PITCH_H / 2;
    const b = this.ball;
    b.x = PITCH_W / 2;
    b.y = PITCH_H / 2;
    b.vx = 0;
    b.vy = 0;
    b.owner = taker;
    b.intended = null;
    b.fromKeeper = false;
    b.lastSide = side;
    b.shotBy = null;
    b.saveTried = false;
  }

  goalX(side) {
    // The goal this side attacks.
    return side === COR ? PITCH_W : 0;
  }

  ownGoalX(side) {
    return side === COR ? 0 : PITCH_W;
  }

  keeperOf(side) {
    return this.players.find((p) => p.side === side && p.role === 'GK');
  }

  nearestMate(p, includeKeeper = false) {
    let best = null;
    let bestD = Infinity;
    for (const q of this.players) {
      if (q === p || q.side !== p.side) continue;
      if (!includeKeeper && q.role === 'GK') continue;
      const d = dist(p.x, p.y, q.x, q.y);
      if (d < bestD) { bestD = d; best = q; }
    }
    return best;
  }

  // Launch the ball from its owner. kind: 'pass' | 'shot' | 'clear'.
  strike(kicker, dirX, dirY, speed, kind, targetMate) {
    const b = this.ball;
    const len = Math.sqrt(dirX * dirX + dirY * dirY) || 1;
    b.owner = null;
    b.vx = (dirX / len) * speed;
    b.vy = (dirY / len) * speed;
    b.x = kicker.x + (dirX / len) * (PLAYER_R + 4);
    b.y = kicker.y + (dirY / len) * (PLAYER_R + 4);
    b.lastSide = kicker.side;
    b.fromKeeper = kicker.role === 'GK';
    b.intended = kind === 'pass' ? targetMate : null;
    b.shotBy = kind === 'shot' ? kicker.side : null;
    b.saveTried = false;
    kicker.kickCd = 0.45;
    if (kind === 'shot') {
      this.stats.shots[kicker.side] += 1;
      if (kicker.side === COR) this.chain = 0;
    }
    return EVENT_KICK;
  }

  passBall(p, mate) {
    if (!mate) return EVENT_NONE;
    // Lead the receiver a little; the wind will bend the rest.
    const lead = 0.32;
    const tx = mate.x + mate.vx * lead;
    const ty = mate.y + mate.vy * lead;
    const speed = clamp(dist(p.x, p.y, tx, ty) * 2.4, 330, 620);
    return this.strike(p, tx - p.x, ty - p.y, speed, 'pass', mate);
  }

  shootBall(p) {
    const gx = this.goalX(p.side);
    const gy = PITCH_H / 2 + range(this.rng, -GOAL_HALF + 8, GOAL_HALF - 8);
    let speed = 660;
    if (p.side === COR) speed *= 1 + this.chain * CHAIN_BONUS;
    return this.strike(p, gx - p.x, gy - p.y, speed, 'shot', null);
  }

  clearBall(p) {
    const fwd = p.side === COR ? 1 : -1;
    return this.strike(p, fwd, range(this.rng, -0.5, 0.5), 560, 'clear', null);
  }

  // --- AI -----------------------------------------------------------------

  pickPassTarget(p) {
    const fwd = p.side === COR ? 1 : -1;
    let best = null;
    let bestScore = -Infinity;
    for (const q of this.players) {
      if (q === p || q.side !== p.side || q.role === 'GK') continue;
      const dx = (q.x - p.x) * fwd;
      const d = dist(p.x, p.y, q.x, q.y);
      if (d < 30) continue;
      let nearestFoe = Infinity;
      for (const f of this.players) {
        if (f.side === p.side) continue;
        nearestFoe = Math.min(nearestFoe, dist(q.x, q.y, f.x, f.y));
      }
      const score = dx * 0.9 + Math.min(nearestFoe, 220) - d * 0.35;
      if (score > bestScore) { bestScore = score; best = q; }
    }
    return best ?? this.nearestMate(p);
  }

  carrierBrain(p, dt) {
    p.thinkT -= dt;
    const gx = this.goalX(p.side);
    const dGoal = dist(p.x, p.y, gx, PITCH_H / 2);
    if (p.thinkT <= 0) {
      p.thinkT = range(this.rng, 0.1, 0.22);
      let foeNear = Infinity;
      for (const f of this.players) {
        if (f.side === p.side) continue;
        foeNear = Math.min(foeNear, dist(p.x, p.y, f.x, f.y));
      }
      if (p.role === 'GK') {
        return this.passBall(p, this.pickPassTarget(p));
      }
      if (dGoal < 400 && this.rng() < 0.8) return this.shootBall(p);
      if (foeNear < 78 || this.rng() < 0.16) {
        const mate = this.pickPassTarget(p);
        if (mate) return this.passBall(p, mate);
      }
      if (dGoal < 520 && this.rng() < 0.3) return this.shootBall(p);
    }
    // Dribble at the goal, weaving a little to keep it lively.
    const weave = Math.sin(this.t * 1.7 + p.hy) * 90;
    p.tx = gx;
    p.ty = PITCH_H / 2 + weave;
    p.wantSprint = dGoal > 260;
    return EVENT_NONE;
  }

  brain(p, dt, demo) {
    const b = this.ball;
    if (p.role === 'GK') return this.keeperBrain(p, dt);
    if (b.owner === p) return this.carrierBrain(p, dt);

    const myBall = b.owner && b.owner.side === p.side;
    const loose = !b.owner;
    let target = null;
    let sprint = false;

    if (loose) {
      // The closest outfielder on each side goes to the loose ball.
      if (this.isClosestMate(p, b.x, b.y)) { target = { x: b.x, y: b.y }; sprint = true; }
    } else if (!myBall) {
      if (this.isClosestMate(p, b.owner.x, b.owner.y)) {
        target = { x: b.owner.x, y: b.owner.y };
        sprint = true;
        this.maybeTackle(p, b.owner);
      } else if (this.isSecondClosestMate(p, b.owner.x, b.owner.y)) {
        // Contain: stand between the carrier and our goal.
        target = { x: (b.owner.x + this.ownGoalX(p.side)) / 2, y: (b.owner.y + PITCH_H / 2) / 2 };
      }
    }

    if (!target) {
      // Shape: home, shifted toward the ball's half of the pitch.
      const shiftX = (b.x - PITCH_W / 2) * 0.16;
      const shiftY = (b.y - PITCH_H / 2) * 0.10;
      target = { x: clamp(p.hx + shiftX, 20, PITCH_W - 20), y: clamp(p.hy + shiftY, 20, PITCH_H - 20) };
    }
    p.tx = target.x;
    p.ty = target.y;
    p.wantSprint = sprint;
    return EVENT_NONE;
  }

  isClosestMate(p, x, y) {
    let best = null;
    let bestD = Infinity;
    for (const q of this.players) {
      if (q.side !== p.side || q.role === 'GK') continue;
      const d = dist(q.x, q.y, x, y);
      if (d < bestD) { bestD = d; best = q; }
    }
    return best === p;
  }

  isSecondClosestMate(p, x, y) {
    const mates = this.players
      .filter((q) => q.side === p.side && q.role !== 'GK')
      .sort((a, b2) => dist(a.x, a.y, x, y) - dist(b2.x, b2.y, x, y));
    return mates[1] === p;
  }

  maybeTackle(p, carrier) {
    if (p.tackleCd > 0 || carrier.tackleCd > 0) return;
    if (dist(p.x, p.y, carrier.x, carrier.y) > PLAYER_R + 12) return;
    p.tackleCd = 0.9;
    carrier.tackleCd = 0.4;
    if (this.rng() < 0.52) {
      this.ball.owner = p;
      this.ball.intended = null;
      if (carrier.side === COR) this.chain = 0;
    }
  }

  keeperBrain(p, dt) {
    const b = this.ball;
    if (b.owner === p) {
      p.holdT = (p.holdT ?? 0) + dt;
      p.tx = p.hx;
      p.ty = PITCH_H / 2;
      if (p.holdT > 0.75) {
        p.holdT = 0;
        return this.passBall(p, this.pickPassTarget(p));
      }
      return EVENT_NONE;
    }
    const lineX = p.side === COR ? 30 : PITCH_W - 30;
    const towardUs = b.owner
      ? b.owner.side !== p.side
      : (p.side === COR ? b.vx < 0 : b.vx > 0);
    const danger = towardUs && Math.abs(b.x - this.ownGoalX(p.side)) < 300;
    p.tx = lineX;
    p.ty = clamp(b.y, PITCH_H / 2 - GOAL_HALF - 26, PITCH_H / 2 + GOAL_HALF + 26);
    p.wantSprint = danger;
    // Rush a loose ball that is closer to the keeper than to anyone else.
    if (!b.owner && dist(p.x, p.y, b.x, b.y) < 70 && this.isClosestMate(p, b.x, b.y)) {
      p.tx = b.x;
      p.ty = b.y;
      p.wantSprint = true;
    }
    return EVENT_NONE;
  }

  // --- the step -------------------------------------------------------------

  step(dt, ctl = {}) {
    if (this.over) return EVENT_NONE;
    let events = EVENT_NONE;
    const demo = !!ctl.demo;
    this.t += dt;
    if (this.t >= MATCH_SECONDS) {
      this.over = true;
      return EVENT_OVER;
    }

    this.wind.t += dt;
    if (this.wind.t >= WIND_PERIOD) this.veering();
    if (this.bannerT > 0) this.bannerT -= dt;

    const b = this.ball;
    if (b.owner) this.stats.poss[b.owner.side] += dt;

    if (this.freezeT > 0) {
      this.freezeT -= dt;
      this.pinBallToOwner();
      return events;
    }

    // Decide what everyone is doing.
    this.controlled = null;
    for (const p of this.players) {
      p.kickCd = Math.max(0, p.kickCd - dt);
      p.tackleCd = Math.max(0, p.tackleCd - dt);
      if (!demo && p.side === COR && p.role !== 'GK' && ctl.input) {
        // The human steers the Coral player nearest the ball (or the carrier).
        if (!this.controlled || b.owner === p) this.controlled = this.pickHumanPlayer(b);
      }
    }
    for (const p of this.players) {
      if (p === this.controlled) {
        events |= this.humanControl(p, ctl.input, dt);
      } else {
        events |= this.brain(p, dt, demo);
      }
    }

    this.movePlayers(dt);
    events |= this.moveBall(dt);
    return events;
  }

  pickHumanPlayer(b) {
    if (b.owner && b.owner.side === COR && b.owner.role !== 'GK') return b.owner;
    let best = null;
    let bestD = Infinity;
    for (const p of this.players) {
      if (p.side !== COR || p.role === 'GK') continue;
      const d = dist(p.x, p.y, b.x, b.y);
      if (d < bestD) { bestD = d; best = p; }
    }
    return best;
  }

  humanControl(p, input, dt) {
    const b = this.ball;
    p.tx = p.x + input.x * 40;
    p.ty = p.y + input.y * 40;
    p.wantSprint = input.sprint;
    p.directX = input.x;
    p.directY = input.y;
    if (b.owner === p && p.kickCd <= 0) {
      if (input.shoot) return this.shootBall(p);
      if (input.pass) {
        const mate = this.pickPassTarget(p);
        if (mate) return this.passBall(p, mate);
      }
    }
    if (input.tackle && b.owner && b.owner.side !== p.side) this.maybeTackle(p, b.owner);
    return EVENT_NONE;
  }

  movePlayers(dt) {
    for (const p of this.players) {
      let speed = p.role === 'GK' ? RUN : RUN;
      if (this.ball.owner === p) speed = p.wantSprint ? DRIBBLE_FAST : DRIBBLE;
      else if (p.wantSprint) speed = SPRINT;
      if (p.stamina < 0.25) speed *= 0.82;

      let dx = p.tx - p.x;
      let dy = p.ty - p.y;
      if (p === this.controlled && p.directX !== undefined) {
        dx = p.directX;
        dy = p.directY;
        if (!p.directX && !p.directY) { dx = 0; dy = 0; }
      }
      const d = Math.sqrt(dx * dx + dy * dy);
      let wantX = 0;
      let wantY = 0;
      if (d > 4) {
        wantX = (dx / d) * speed * Math.min(1, d / 60 + 0.25);
        wantY = (dy / d) * speed * Math.min(1, d / 60 + 0.25);
        p.faceX = dx / d;
        p.faceY = dy / d;
      } else if (this.ball.owner === p) {
        const gx = this.goalX(p.side);
        p.faceX = gx > p.x ? 1 : -1;
        p.faceY = 0;
      }
      const accel = 1500;
      p.vx += clamp(wantX - p.vx, -accel * dt, accel * dt);
      p.vy += clamp(wantY - p.vy, -accel * dt, accel * dt);
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.x = clamp(p.x, PLAYER_R, PITCH_W - PLAYER_R);
      p.y = clamp(p.y, PLAYER_R, PITCH_H - PLAYER_R);

      const moving = Math.sqrt(p.vx * p.vx + p.vy * p.vy);
      if (p.wantSprint && moving > RUN) p.stamina = Math.max(0, p.stamina - dt * 0.16);
      else p.stamina = Math.min(1, p.stamina + dt * 0.07);
    }
    // Gentle separation so players do not stack into one blob.
    for (let i = 0; i < this.players.length; i++) {
      for (let j = i + 1; j < this.players.length; j++) {
        const a = this.players[i];
        const c = this.players[j];
        const dx = c.x - a.x;
        const dy = c.y - a.y;
        const d = Math.sqrt(dx * dx + dy * dy);
        const min = PLAYER_R * 2 - 2;
        if (d > 0.01 && d < min) {
          const push = ((min - d) / 2) * 0.6;
          const ux = dx / d;
          const uy = dy / d;
          a.x -= ux * push;
          a.y -= uy * push;
          c.x += ux * push;
          c.y += uy * push;
        }
      }
    }
  }

  pinBallToOwner() {
    const b = this.ball;
    if (!b.owner) return;
    b.x = b.owner.x + b.owner.faceX * (PLAYER_R + 5);
    b.y = b.owner.y + b.owner.faceY * (PLAYER_R + 5);
    b.vx = 0;
    b.vy = 0;
  }

  moveBall(dt) {
    let events = EVENT_NONE;
    const b = this.ball;
    if (b.owner) {
      this.pinBallToOwner();
      return events;
    }

    // Free ball: the harbour wind gets hold of it.
    const speed = Math.sqrt(b.vx * b.vx + b.vy * b.vy);
    if (speed > 40) {
      b.vx += Math.cos(this.wind.angle) * this.wind.strength * dt;
      b.vy += Math.sin(this.wind.angle) * this.wind.strength * dt;
    }
    const drag = Math.exp(-1.05 * dt);
    b.vx *= drag;
    b.vy *= drag;
    b.x += b.vx * dt;
    b.y += b.vy * dt;

    const inMouth = Math.abs(b.y - PITCH_H / 2) <= GOAL_HALF;
    if (b.x < -8 && inMouth) return this.goalScored(EMB);
    if (b.x > PITCH_W + 8 && inMouth) return this.goalScored(COR);
    // The line turns the ball back — except inside the mouth, where it is
    // allowed through to become a goal.
    if (b.x < BALL_R && !inMouth) { b.x = BALL_R; b.vx = Math.abs(b.vx) * 0.55; }
    if (b.x > PITCH_W - BALL_R && !inMouth) { b.x = PITCH_W - BALL_R; b.vx = -Math.abs(b.vx) * 0.55; }
    if (b.y < BALL_R) { b.y = BALL_R; b.vy = Math.abs(b.vy) * 0.55; }
    if (b.y > PITCH_H - BALL_R) { b.y = PITCH_H - BALL_R; b.vy = -Math.abs(b.vy) * 0.55; }

    events |= this.tryCollect(dt);
    return events;
  }

  goalScored(side) {
    this.score[side] += 1;
    this.chain = 0;
    this.bannerSide = side;
    this.bannerT = 2.2;
    this.freezeT = 0.9;
    this.kickoff(side === COR ? EMB : COR);
    return side === COR ? EVENT_GOAL_COR : EVENT_GOAL_EMB;
  }

  tryCollect(dt) {
    const b = this.ball;
    const speed = Math.sqrt(b.vx * b.vx + b.vy * b.vy);
    // The keeper gets first claim on a ball arriving at his goal.
    for (const side of [COR, EMB]) {
      const gk = this.keeperOf(side);
      const d = dist(gk.x, gk.y, b.x, b.y);
      if (d >= PLAYER_R + 16) continue;
      const liveShot = b.shotBy !== null && b.shotBy !== side && !b.saveTried;
      if (liveShot) {
        // One decision per shot: he either stops this one or it flies on.
        b.saveTried = true;
        const chance = d < PLAYER_R + 8 ? 0.55 : 0.34;
        if (this.rng() < chance) {
          b.owner = gk;
          gk.holdT = 0;
          b.intended = null;
          b.shotBy = null;
          this.stats.saves[side] += 1;
          if (side === EMB) this.chain = 0;
          return EVENT_SAVE;
        }
        continue;
      }
      if (speed < 380) {
        // Not a live shot — a loose or rolling ball he simply gathers.
        b.owner = gk;
        gk.holdT = 0;
        b.intended = null;
        b.shotBy = null;
        if (side === EMB && b.lastSide === COR) this.chain = 0;
        return EVENT_NONE;
      }
    }
    if (speed > 430) return EVENT_NONE; // too hot to control cleanly
    for (const p of this.players) {
      if (p.role === 'GK') continue;
      if (dist(p.x, p.y, b.x, b.y) > PLAYER_R + 9) continue;
      if (p.kickCd > 0.25 && b.lastSide === p.side) continue; // the kicker cannot recollect at once
      const wasIntended = b.intended;
      b.owner = p;
      b.intended = null;
      b.shotBy = null;
      if (wasIntended && wasIntended.side === p.side) {
        // A completed pass: the team kept the ball. From the keeper it
        // counts in the stats but does not build Coral's chain. The
        // receiver gets a half-second shield so a chain can actually form.
        this.stats.passes[p.side] += 1;
        p.tackleCd = Math.max(p.tackleCd, 0.6);
        if (p.side === COR && !b.fromKeeper) this.chain += 1;
      } else if (p.side === EMB && b.lastSide === COR) {
        this.chain = 0; // interception
      }
      return EVENT_NONE;
    }
    return EVENT_NONE;
  }
}
