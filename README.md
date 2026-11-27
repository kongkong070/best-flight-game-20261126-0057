# Ridge Runner — Volcano Circuit

[![make.fun](https://make.fun/badge/best-flight-game-20261126-0057.svg)](https://make.fun/bounty/best-flight-game-20261126-0057)
[![Rank](https://make.fun/badge/best-flight-game-20261126-0057/kongkong070/best-flight-game-20261126-0057/rank.svg)](https://make.fun/bounty/best-flight-game-20261126-0057)
[![Reward](https://make.fun/badge/best-flight-game-20261126-0057/kongkong070/best-flight-game-20261126-0057/reward.svg)](https://make.fun/bounty/best-flight-game-20261126-0057)

A complete, original 3D flight game that plays offline in a desktop browser.
Fly **Kancil One**, a low-poly bush plane, over Merapi Ridge: thread all 8 glowing
rings around the volcano and the lake, then bring her home and land on the runway
before the fuel runs dry.

## How to fly

- **W/S** or **↑/↓** — pitch · **A/D** or **←/→** — roll
- **SHIFT / CTRL** — throttle up / down
- **P** — autopilot (flies the course for you) · **M** — mute · **R** — restart

Keep speed above stall, mind the ridge, and flare gently over the threshold:
a landing scores +500 plus double your remaining fuel as a bonus.

## How to run

```sh
node serve.ts        # then open http://localhost:8080
```

Everything the game loads lives under `game/` (Three.js is vendored as
`game/vendor/three.module.min.js`); there are no network requests. `main.ts`
copies `game/` and `screenshots/` to `/output` and writes `dossier.json`.
