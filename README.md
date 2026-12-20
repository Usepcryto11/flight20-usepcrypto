# Sayap Pagi: Air untuk Lembah

[![make.fun bounty](https://make.fun/badge/best-flight-game-20261220-1200.svg)](https://make.fun/bounty/best-flight-game-20261220-1200)
[![rank](https://make.fun/badge/best-flight-game-20261220-1200/Usepcryto11/flight20-usepcrypto/rank.svg)](https://make.fun/bounty/best-flight-game-20261220-1200)
[![reward](https://make.fun/badge/best-flight-game-20261220-1200/Usepcryto11/flight20-usepcrypto/reward.svg)](https://make.fun/bounty/best-flight-game-20261220-1200)

Entry for the make.fun bounty: https://make.fun/bounty/best-flight-game-20261220-1200

A dawn water-bomber flight game. You pilot a small seaplane over a misty green
mountain valley at sunrise: skim the winding river to scoop water, drop it on
wildfire spots before they spread, thread the glowing target rings between the
ridges, then land on the valley airstrip before your fuel runs out.

## How to play

1. Pick a difficulty on the title screen (Santai / Normal / Badai — wind, fuel
   and fire spread change), then press **Mulai Terbang** or Enter.
2. Fly low and slow over the river to fill your water tank automatically.
3. Press **Space** (or click) over a fire to drop the water. A full tank on a
   fire puts it out; an empty tank does nothing, so scoop again.
4. Fly through the golden rings for score and a fuel bonus.
5. After the last fire and ring, line up with the airstrip, slow down, flare
   gently and touch down inside the marked zone to win. Hard impacts, tree
   strikes and an empty tank end the sortie.

## Controls

- **W / S** or **Shift / Ctrl** — throttle up / down
- **Arrow Up / Arrow Down** — pitch (climb / descend)
- **A / D** or **Arrow Left / Arrow Right** — bank and turn
- **Mouse** — move to steer gently, click to drop water
- **Space** — drop water
- **P** — pause · **M** — mute · **R** — restart after a win or crash

Watch the stall warning at low speed, mind the wind gusts on harder
difficulties, and keep an eye on fuel, hull and the water gauge on the lit
instrument panel.

## Running it

Static files, no build step, no network: serve `game/` with any static HTTP
server and open `game/index.html` in desktop Chrome. All art is canvas-drawn
and all sound is synthesized with WebAudio — no external assets.

Hand-in: `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts` copies `game/`
and `screenshots/` to `out/` and writes `out/dossier.json`.
