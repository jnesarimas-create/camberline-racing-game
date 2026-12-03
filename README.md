# CAMBERLINE — Brake Early, Apex Late

[![make.fun](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/jnesarimas-create/camberline-racing-game/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/jnesarimas-create/camberline-racing-game/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)

A complete, original 2.5D circuit racer for the [best racing game bounty](https://make.fun/bounty/best-racing-game-20261202-2000). Vanilla Canvas 2D, zero libraries, zero network — it plays offline in a desktop browser from its own files.

**The game:** pick one of 3 circuits (Capo Vento, Glacier Crest, Harbor Pier) and one of 3 car classes (Veloce Dart, Corsa GT-7, Strada Group-B), then race 5 AI rivals over 3 laps. A real slip-angle tire model rewards braking early before the apex: brake early, the nose rotates onto the kerb and the exit surges; brake late, you push wide into the gravel. Persistent skid ribbons, drift smoke, barrier sparks, a 5-light start gantry and a checkered photo finish.

**Controls:** WASD / arrows to drive, Space handbrake/drift, Shift boost, R restart, P pause. Mouse: click track/car cards, START, RACE AGAIN — or steer with the cursor while held.

**Play:** serve `game/` over any static HTTP server and open `game/index.html`, or run `node serve.ts` from the kit starter pattern. Screenshot scenes: `?shot=cover|apex|grid|finish&seed=1`.

**Build:** `MAKEFUN_OUTPUT_DIR=out node main.ts` writes `out/dossier.json` via the unchanged vendored `vendor/makefun-game.ts`.
