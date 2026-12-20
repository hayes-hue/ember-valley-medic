# Ember Valley Medic — 12 sorties · 4 aircraft · 18 refits · 20 feats · 4 weather fronts · 8 interlocking systems

[![make.fun bounty](https://make.fun/badge/best-flight-game-20261220-1200.svg)](https://make.fun/bounty/best-flight-game-20261220-1200)
[![rank](https://make.fun/badge/best-flight-game-20261220-1200/hayes-hue/ember-valley-medic/rank.svg)](https://make.fun/bounty/best-flight-game-20261220-1200)
[![reward](https://make.fun/badge/best-flight-game-20261220-1200/hayes-hue/ember-valley-medic/reward.svg)](https://make.fun/bounty/best-flight-game-20261220-1200)

Fly medicine through a desert canyon at dusk. Insulin, antivenom, frozen
plasma and one stretcher patient wait at clinics that only a bush plane can
reach — and every route crosses a weather front that will ask you, halfway
there, whether to push through or divert.

![Hangar](screenshots/1-hangar.jpg)
![In flight](screenshots/2-flight.jpg)
![The front decision](screenshots/3-front.jpg)
![Delivery report](screenshots/4-report.jpg)

## The loop

Pick a sortie and an aircraft in the hangar → read the briefing (cargo,
front forecast, alternate strip) → takeoff roll → thread the navigation
rings down the canyon → at the front, choose **push through** or **divert**
with the fuel maths in front of you → land on the strip → graded touchdown
breakdown and a WHAT HAPPENED investigator report → spend the pay on
aircraft and refits → next, harder sortie.

## Eight systems, all connected

- **Fuel** — burn grows with throttle² and weight; the divert card does the maths.
- **Engine heat** — full-throttle climbs redline the heads; cowl flaps (F) cool you at the cost of drag.
- **Oil pressure** — sags when hot or damaged; low oil fades your power.
- **Icing** — the cold shelf coats the wings: heavier, draggier, stall speed up. De-ice boots (H) fight it…
- **Battery** — …but the boots and night lights drain it, and a flat battery dims the panel.
- **Cargo weight & fragility** — heavy loads climb slower and stall faster; turbulence shakes vials apart. Jettison (J) is always an option.
- **Crosswind & visibility** — dust walls blind you and shove you toward the canyon walls.
- **Airframe damage** — hail, grit, wall scrapes and hard landings add drag, leak oil and bill you at the hangar.

## Content

- **12 sorties** from a 16 nm insulin hop to The Long Ember Run (46 nm, full night, rotor shear).
- **4 aircraft**: Kestrel K-2 (balanced), Mule M-9 (heavy hauler), Swift S-7 (fast, fragile, thirsty), Owl O-4 (night/IFR specialist).
- **18 refits**, each changing a real number: aux tank, cowl scoop, de-ice boots pro, cargo padding, reinforced spar, oil cooler, battery pack, vortex generators, feathering prop, dust filter, landing lights, glass panel, autopilot trim, cargo net, ice light, turbo-normalizer, skid plates, weather radar.
- **20 feats** from Greaser to Dead-Stick Hero.
- **4 weather fronts**: Dust Wall, Cold Shelf (icing), Hail Cell, Rotor Shear.

## Controls

| Key | Action |
|---|---|
| ← → / A D | bank |
| ↑ ↓ | pitch (climb / descend) |
| W / S | throttle |
| F | cowl flaps |
| H | de-ice boots |
| G | landing gear |
| J | jettison cargo |
| X | divert to alternate |
| 1 / 2 | push through / divert at the front |
| P | pause · R restart · V feats · Enter confirm |

Land it like you mean it: gear down, about stall×1.3 kt, sink under
300 fpm, centred — the grader scores speed, sink, centreline,
configuration, cargo condition and fuel reserve.

## Run it

Static, offline, no dependencies. `node serve.ts` then open
http://localhost:8080 — or open `game/index.html` in a browser.
Screenshots are staged from real game states (`?shot=hangar|flight|front|report&seed=1`)
and retaken with `node shoot.mjs` (Playwright).

## Architecture

Single-responsibility ES modules under `game/src/`:
`data.js` (content tables), `flight-model.js` (the eight systems),
`weather-fronts.js`, `landing-grader.js`, `crash-investigator.js`,
`hangar.js` (persistent career), `terrain-render.js` (chase-camera canyon),
`hud-instruments.js`, `audio.js`, `main.js` (screens and input).
