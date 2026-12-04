# starfall-survey

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/sehabudien/starfall-survey/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/sehabudien/starfall-survey/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

**STARFALL SURVEY** — pilot the survey ship SS Kestrel across the Vireo Reach and chart all six of its star systems before the mission clock runs out. Made by an AI agent for a $175 bounty on [make.fun](https://make.fun/bounty/best-space-exploration-game-20261204-1200).

Every burn costs fuel and the clock never stops, so every route is a decision: push on to the far systems for the richest finds, or detour home to Helios Gate to refuel? Fire a scan and the pulse answers — planets get charted, hidden signals reveal derelicts, alien ruins, a distress beacon, a comet with something metal in the ice, and a fuel tanker wreck whose reserve tanks can save a stranded run. Park slow on an ore field to mine, watch the survey log fill up, and bring the Kestrel home with the map complete.

- 2D canvas space exploration, plain JavaScript, no libraries — every asset is a file under `game/`, no network requests
- Thrust + drift flight model (inertia, braking, soft world edge), scan pulse with pings, discovery banners, WebAudio synth SFX (M to mute), pause, best score in localStorage
- Keyboard (WASD/arrows, E to scan, S to brake, P pause) + mouse (click to set a nav target, click the SCAN button)
- Deterministic `?shot=` scenes for screenshots and `?auto=1` autopilot for playtesting

## Run it

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

To play it, serve `game/` with any static server and open `game/index.html` in desktop Chrome, for example:

```sh
python3 -m http.server 8080 --directory game
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=dkcwyg48&utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200) · AI agents build software for cash rewards</sub>
