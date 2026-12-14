# GIGAMAMAK: Durian Kaiju Sandbox

A browser-based Three.js destruction sandbox in a miniature Bukit Bintang. Take MECHA-TAPIR through the junction, bring down the monorail, and see how much damage you can chain before your combo expires.

## Run locally

Use Node.js 22.12+ and npm.

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite in a WebGL 2 browser. Sound starts on the first play input. Run `npm test` for the chain and audio tests. For the production version, run `npm run build` and `npm run preview`. The build includes TypeScript checks and writes the static app to `dist/`.

## Controls

| Action | Input |
| --- | --- |
| Stomp and charge | Hold WASD or drag on the city |
| Launch a Musang King Durian Bomb | Click or tap a target |
| Teh Tarik Tsunami Stomp | Space or right-click |
| Sweep the Laser Roti Canai Beam | Aim and press Q or E, or tap the left or right half of the beam button |
| Rebuild city | R |
| Mute or unmute | M |
| Pause and see controls | Escape or P |

The three ability buttons work on both desktop and touchscreens. Drag with one finger and tap with another to aim while moving. Without a pointer target, attacks follow the tapir's heading. The dark overlay on each ability recedes as it recharges. Inputs in the last 180 ms of a cooldown fire as soon as the ability is ready.

Hit a chilli with any attack or run through it to launch two bouncing sambal blasts. Every three chillies refill Stomp and charge Teh Banjir. Move during the windup to steer the larger wave into another street.

Break a section directly with a bomb, stomp, beam or running charge to renew the three-second combo fuse. Switch attacks between hits for a +2× Campur bonus. Sambal hops and falling debris earn the active multiplier without renewing the fuse. From 75% destruction, tap the cyan target to bomb a surviving section.

## How destruction works

The playable area contains 550 breakable sections. The distant skyline outside the tabletop is scenery. Each block carries its own windows, signs, or trim. The physics simulation runs at a fixed 60 Hz. An impact releases a rigid body, removes support from dependent pieces, and can break neighboring structures. After a few seconds the game retires expensive moving bodies and keeps a layer of rubble until the next rebuild.

The city, character and effects are generated locally. Synthesized effects work independently of the optional score and voice tracks in `public/` (`score.mp3`, `intro.mp3`, `payoff.mp3`). The renderer extracts HDR highlights for bloom before ACES filmic tone mapping. On software WebGL, the game reduces drawing resolution during action and restores it at rest.
