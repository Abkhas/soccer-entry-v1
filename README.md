# Emberwick vs Tidehaven — The Storm Cup Final

A 3D soccer game for the make.fun best-soccer-game-20261207-1600 bounty.
Bright daytime cup final at Harbour Light Stadium: Emberwick (ember-red)
vs Tidehaven (deep-teal), 11v11, two 45-minute halves, full time at 90:00.

## Play

- **WASD / arrows** — move the controlled player (yellow ring, auto-switches)
- **SPACE (hold)** — charge a pass, release to pass to the aimed receiver
- **F (hold)** — charge a shot, release to shoot at the aimed corner
- **SHIFT** — sprint (drains stamina)
- **Mouse** — aim passes and shots; **click** passes, **right-click** shoots
- **1 / 2 / 3** — formation at kick-off or half time (4-3-3 / 4-4-2 / 5-3-2)

## Systems

Passing with lanes and completion, pressing with a stamina cost, shooting
with elevation and a keeper who dives, per-player stamina, a crowd meter
that spikes on goals, formations and half-time substitutes, and a proof
screen with possession, pass completion, shots and a shot map.

## Run

```
node serve.ts        # then open http://localhost:8080
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # build the dossier
```

Screenshots are staged, deterministic states of one match
(0–0 at 12:34 → 1–0 at 67:10 → 1–1 at 78:44 → FULL TIME 2–1 at 90:00),
taken with `?shot=1..4`. Three.js r149 is vendored as `game/vendor/three.min.js`.
