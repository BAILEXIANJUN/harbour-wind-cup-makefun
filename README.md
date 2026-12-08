[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/BAILEXIANJUN/harbour-wind-cup-makefun/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/BAILEXIANJUN/harbour-wind-cup-makefun/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

# Harbour Wind Cup

An original 6-a-side soccer game for the make.fun "Make the best soccer game" bounty.

**The idea in one line: the wind is the twelfth player.** A harbour wind turns every
20 seconds — shown on the scoreboard gauge and the corner flags — and bends every
pass and shot in flight. Into the wind you keep it short; with the wind behind you,
you shoot early and long. Coral's completed passes also build a **pass chain**: each
link adds +16% pace to the next Coral shot, and losing the ball breaks the chain.

## The match

- Coral Mariners (you, teal) vs Ember Dockers (AI, ember), one 2-minute match.
- Complete game on one screen: pitch, two goals, two teams, a ball, a scoreboard
  and a clock, kick-offs after goals, goalkeepers who save and distribute, tackles,
  stamina, and a full-time screen with shots / passes / saves / possession — every
  number counted by the same functions that play the match.
- Controls: WASD / arrows move · Shift sprint · J pass · K shoot · L tackle · P pause.
- Title screen plays a live demo match behind it (the same autopilot that stages
  the screenshots).

## Layout

- `main.ts` — hands the entry in: copies `game/` and `screenshots/` to the output
  and writes `dossier.json` with the vendored library.
- `game/` — the playable game, plain static files, no build step, no network.
  - `src/world.js` — the match simulation (wind, chain, AI, keepers, stats).
  - `src/render.js` — scoreboard, pitch, flags, banners, full-time screen.
  - `src/shots.js` — screenshot scenes, each really played forward by the sim.
  - `src/input.js`, `src/audio.js`, `src/config.js`, `src/random.js`.
- `screenshots/` — 1 title, 2 live attack with a charged chain, 3 a Coral goal,
  4 full time with the match stats.
- `serve.ts` — local play: `node serve.ts`, then open http://localhost:8080.

MIT licensed (see LICENSE).
