# Sahyadri 1661

A free browser game inspired by the Battle of Umberkhind. You play a fictional Maratha officer under Shivaji Maharaj. The pass, concealed archers and surrender are historical inspirations. The three standards, playable officer and duel are dramatised.

## The ambush

The illustrated menu opens on a live camera move around the officer. The four character designs come from Blender. They share a 432-frame motion library and have separate equipment, faces and levels of detail. The browser draws the battle in real time with WebGL 2. See [RESEARCH.md](RESEARCH.md) for the rendering and animation workflow.

Press **T** to track an opponent. Raise guard just before contact and strike the marked attacker to riposte. Shield bearers screen a living officer, matchlock soldiers look for a clear lane, and infantry try to flank a held guard. A successful parry can make nearby men hesitate. Staggered movement and different reactions to incoming arrows leave room to break through.

## Play

Use a current browser with WebGL 2 and hardware acceleration. Turn touch devices sideways. Select **Begin campaign**. Click or tap the opening to skip it. Shove the first shield with Q and follow with held strikes. Watch for the orange diamond above an attacker. Raise block in the final 180 ms for a parry.

1. Defend the western cairn for 60 seconds. If 25 soldiers escape, retry the stage.
2. Seek out the red standards along the pass. Defeat their officers in any order. Each returns 35 health and a volley and triggers a rout.
3. Follow the captain marker. Shove his shield, manage the reinforcements and watch for the delayed third swing. The captain offers his sword in surrender.

**Hold the pass** lasts 90 seconds. Keep the chain alive for a multiplier up to 6×. Each new wave brings health and another volley. Enter restarts immediately. The best score and preferences stay in local storage when available.

| Action | Keyboard and mouse | Standard gamepad |
| --- | --- | --- |
| Move | WASD | Left stick |
| Look | Mouse, left and right arrows | Right stick |
| Focus / release | T or middle click | View / Back |
| Strike | Left click or J | X |
| Block | Right click or K | LB or LT |
| Sweep | F | Y |
| Shove | Q | B |
| Dodge | Space | A |
| Volley | E | RB |
| Patta Storm | R at full resolve | RT |
| Pause | Esc | Start |

Touch uses a left stick, drag to aim and six buttons. Storm appears when ready. Volleys target the nearest suitable opponent in the facing cone or land eight metres ahead. The gold ring shows the target before impact. Settings include volume, drums, mute, camera shake, larger text and toggle block.

## Build and verify

Use Node 22.12+ or 24 with npm. Run the following from the project directory.

```sh
npm ci
npm test
npm run build
npm run dev
```

Serve the contents of **dist** on any static HTTPS host. No server-side logic or external asset calls are required. For a local single HTML file, run **npm run offline** with Python 3 installed. Open **Sahyadri.html** in a WebGL 2 browser. Local storage availability for file URLs varies.

| Query | Effect |
| --- | --- |
| ?debug=1 | Frame timing, draw count, active slots, LOD scaling and strike radius |
| ?q=low | Lower resolution and 45 active slots with up to 250 background soldiers |
| ?q=med | 140 active slots and up to 900 background soldiers at normal resolution |
| ?q=high | Desktop budget with higher pixel density where supported |
| ?autoplay=1 | Play the campaign with the input bot |
| ?cine=1 | Automated play with camera motion and gameplay HUD hidden |
| ?hold=1 | Start score mode immediately |
| ?skip=1 | Start the defence immediately |

The game scales rendering load according to measured frame time. On Low, SwiftShader and llvmpipe use the 17,110-triangle officer, a simpler character shader and a scenery cache. This remains slow on the test machine. Asset provenance and animation mapping are in CREDITS.md and ANIMATIONS.md. The sampled motion and adapted head are checked in. Their optional extraction scripts require the original CC0 files. Use scripts/sample.mjs with the two Standard animation GLBs and scripts/head.py with the male base glTF and NumPy.

## Structure

The fixed step runs at 60 Hz. **src/game.ts** manages the campaign and checkpoints. **src/missions.ts** holds locations, timers and rank thresholds. **src/config.ts** defines combat tuning. **src/hero.ts**, **src/enemy.ts**, **src/tactics.ts** and **src/combat.ts** implement combat. **src/rig.ts** bakes poses into a float texture for **src/crowd.ts**. **src/world.ts** builds a seeded valley. Input, presentation, effects, sound and persistence are separate modules.

## Build limits

The characters are stylised and their animation is joint-driven. The shaders use analytic haze, rim lighting, sky lighting and soft projected shadows. Cascaded shadows, full cloth simulation, fully planted feet and a zero-allocation render loop remain unfinished. Distant hardware load, timing on physical phones, controller rumble and unaided new-player completion have not been certified. Guards and the Maratha survival count are staged abstractions. The matchlock and sword poses share parts of the rig. Some clipping, sliding and abrupt transitions are possible, especially at the edge of the pass. The bot reaches the ending faster than the three-to-four-minute design goal. See TESTING.md for measured results.

Original code is licensed under MIT. Third-party artwork is CC0. The Three.js licence accompanies the build.
