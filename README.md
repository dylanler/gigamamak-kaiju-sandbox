# GIGAMAMAK: Durian Kaiju Sandbox

A browser-based Three.js destruction sandbox in a miniature Bukit Bintang. Take MECHA-TAPIR through the junction, bring down the monorail, and see how much damage you can chain before your combo expires.

## Run locally

Use Node.js 22.12+ and npm.

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite in a WebGL 2 browser. Sound starts on the first interaction. For the production version, run `npm run build` and `npm run preview`. The build includes TypeScript checks and writes the static app to `dist/`.

## Controls

| Action | Input |
| --- | --- |
| Stomp and charge | Hold WASD or drag on the city |
| Launch a Musang King Durian Bomb | Click or tap a target |
| Teh Tarik Tsunami Stomp | Space or right-click |
| Sweep the Laser Roti Canai Beam | Aim and press Q or E for opposite directions |
| Rebuild city | R |
| Mute or unmute | M |
| Pause and see controls | Escape or P |

The three ability buttons work on both desktop and touchscreens. Without a pointer target, attacks follow the tapir's heading. The dark overlay on each ability recedes as it recharges.

## How destruction works

The playable area contains 550 breakable sections. The distant skyline outside the tabletop is scenery. Each block carries its own windows, signs, or trim. The physics simulation runs at a fixed 60 Hz. An impact releases a rigid body, removes support from dependent pieces, and can break neighboring structures. After a few seconds the game retires expensive moving bodies and keeps a layer of rubble until the next rebuild.

The city, character, effects, and audio are generated locally. The renderer extracts HDR highlights for bloom before ACES filmic tone mapping. On software WebGL, the game reduces drawing resolution during action and restores it at rest.
