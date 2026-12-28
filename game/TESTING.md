# Release observations

## Browser release

### Dawn lighting and combat feedback

[Play the public release](https://sahyadri-1661-umberkhind.codesm.chatgpt.site/) · [WebGL comparison](../docs/images/WebGLComparison.mp4) · [Fast view comparison](../docs/images/FastComparison.mp4) · [High preset at the riverbed](../docs/images/DawnRiver.jpg)

The release check used the same opening nine seconds of Hold the pass on both sides of the change. The harness ran 180 browser frames per capture at 50 ms intervals. At five seconds it took control with Enter, then used forward movement, shove, strike, volley, sweep and dodge. For each renderer the objective text, chain text and takeover-button state matched for all 180 samples. This checks visible continuity. The full simulation replay is a separate test.

| Capture | Active enemies | Final score | Chain |
| --- | ---: | ---: | ---: |
| Fast view | 140 | 8,986 | 78 |
| WebGL Low with SwiftShader | 45 | 9,461 | 64 |

Both captures used a 1280 × 720 viewport. The WebGL Low gameplay capture preceded the final change to expire arrows on the rain event. The final volley test verifies impact, pause, expiry and retry. A separate 640 × 360 High check placed the officer at the crossing in stage two, then moved the camera sideways by 0.6 metres. The reflection pass was active for both views. This was an instrumented location check with software graphics. The capture rate says nothing about real-time GPU performance.

All ten automated campaigns passed. The 6,612-step replay reproduced 36,127 points. The published page, three URL variants and 44 assets matched the packaged bytes. A fresh signed-out Chromium session at 844 × 390 with touch emulation passed takeover, shove, strike, pause, resume, return to menu, campaign start and intro skip. No physical phone or dedicated GPU was tested.

#### Frame timing in Fast view

The table follows run order. Each run loaded the packaged files in a fresh page of the same headless Chromium process, with WebGL and GPU acceleration disabled, a 1152 × 648 viewport and 140 active enemies. After a 1.5 second warmup in Watch battle, the test sampled live animation frames for 11 seconds without screenshots. Frame intervals include browser scheduling. The later build reduced scene resolution automatically while the HUD stayed at viewport resolution.

| Build | Scene width | Intervals | FPS | Median frame | 95th percentile |
| --- | ---: | ---: | ---: | ---: | ---: |
| Original | 1040 | 65 | 5.88 | 150.0 ms | 340.0 ms |
| Dawn with adaptation | 680 | 216 | 19.40 | 33.4 ms | 150.0 ms |
| Dawn with adaptation | 680 | 192 | 17.35 | 50.0 ms | 133.3 ms |
| Original | 1040 | 97 | 8.77 | 83.3 ms | 236.6 ms |

This shared CPU host was highly variable. Early tests of the standalone builds at fixed 1040-pixel width measured 5.51 FPS before and 4.04 FPS after. Repeats gave 6.24–8.39 before and 5.23–8.74 after. This prompted automatic resolution scaling. The final measurements compare the two default experiences, with different pixel counts. Slow frames still affect parry timing on this machine. These results cannot predict phone or GPU performance.

### Earlier browser release

[Launch the public game](https://sahyadri-1661-umberkhind.codesm.chatgpt.site/) or [jump straight into a battle](https://sahyadri-1661-umberkhind.codesm.chatgpt.site/?watch=1). No sign-in needed. The hosted page, three query variants and all 42 other files matched the deployed build byte for byte. Fresh Chromium sessions completed the following checks on the public release.

| Renderer | Viewport | Check |
| --- | --- | --- |
| Fast view, GPU and WebGL disabled | 1152 × 648 | Start in Watch battle, take over with Enter, move, shove, strike, pause and resume |
| Fast view, touch emulation | 844 × 390 | Tap Watch battle, take over, shove, strike, pause, resume, return to the menu, start the campaign and skip to cairn defence |
| WebGL 2 Low, SwiftShader | 1152 × 648 | Live battle and keyboard takeover with 45 active enemies, movement, shove, strike, pause and resume |

The public Fast view benchmark used requestAnimationFrame timestamps on a shared CPU host with GPU and WebGL disabled. The live AI fought through 161 frame intervals in 11.02 seconds, averaging 14.61 FPS. The subsequent takeover, movement, strike, pause and resume passed. An earlier 11.02-second sample after manual takeover averaged 25.96 FPS. The subsequent pause assertion timed out in that run. The benchmark now samples the battle before takeover so a fallen officer cannot cut the test short. Both samples exclude loading and screenshot time.

A standalone, CPU-only Hold the pass sample averaged 23.3 FPS over 11 seconds at 1152 × 648. The fallback draws at most 1040 × 680 internally and retains 140 active enemies. The earlier software WebGL baseline averaged 1.18 FPS at the same viewport with 45 active enemies. These views differ in rendering technique, scene detail and population. The results do not measure physical phone or GPU performance.

A forced Medium WebGL test at 1152 × 648 drew the crowd but hit a 60-second screenshot timeout on SwiftShader. A separate 640 × 360 fixed-clock test captured three Medium frames in 49.6 seconds. The 3D path needs hardware acceleration for real-time play. The title artwork is a separate illustration. Neither the playable browser game nor its captures run Unreal Engine.

The [WebGL Low clip](../docs/images/WebGL.mp4) and [Fast view clip](../docs/images/Fast.mp4) each contain 180 consecutive browser captures at 1280 × 720. At five seconds the harness presses Enter, moves forward, shoves and attacks. The capture clock advances 50 ms between frames while the simulation steps at 60 Hz. Playback at 20 FPS is independent of render speed. Game audio was scheduled on the same capture clock. The WebGL recording predates the addition of Fast view. The Fast view recording uses the released game. Neither clip uses the menu illustration as gameplay.

The simulation suite passed all ten campaign seeds. The 6,612-step reference replay reached surrender with 36,127 points. The tests also check health, score and clock continuity across takeover, protection of personal records and recovery of 3D detail after a slow interval.

### Reproduce

Run from game/ after npm ci. The browser checks require Python Playwright with Chromium. Use --chromium to select a local executable. Without --live the script reads the single-file export into an isolated document and rejects any outgoing HTTP request.

```sh
npm test
npm run replay
npm run offline
python3 scripts/browser_checks.py --mode cpu --touch
python3 scripts/browser_checks.py --live --mode cpu --measure
python3 scripts/browser_checks.py --live --mode cpu --touch
python3 scripts/browser_checks.py --live --mode low --software
```

## Pass at Dawn

See [the current validation notes](../docs/DAWN.md). The following observations describe earlier baselines.

## Baseline build

The TypeScript production build and the simulation checks in `npm test` passed. The suite covers shield blocking, shove, parry, dodge distance, delayed volley, falling units, escape loss, defeat at each checkpoint, fast stage resets, and a full score round with immediate replay. The score bot initially lost under sustained gunfire. It now tracks the matchlock telegraph and blocks incoming shots.

The ten seeded bot runs alternate between the 140 and 45 active slot budgets. All ten cleared three officers and the captain. They finished with 74–100 health and 0–4 escapes. Their results clocks ranged from 92.6 to 96.7 simulated seconds. The opening and hit-stop time are excluded from that clock.

The tactics tests cover shot cancellation at release, movement into a firing lane, screening a living captain, reacting to a volley, withdrawing from a storm, flanking a held block, releasing a defeated target, riposting and nearby morale. A full score simulation measured at most four simultaneous melee commitments and one gunner. These are rule-based tactics.

In an instrumented Chromium pass on the low preset, the 60 Hz simulation advanced between captures at the opening, riverbed, first rout, captain, white flag and results. The replay ended with five parries, ten hits taken and 34,978 points. It measures behaviour and rendering at selected frames. It cannot establish sustained frame rate.

Both Blender files reopened with four armatures, 18 timeline markers and eight used image files packed. Blender reimported the four FBXs with 16 bones and 432 samples each. The Unreal checks cover file references, manifest, Python syntax and asset structure. The editor and build tools are unavailable on the source machine.

### Rendering and input checks

On a 960 × 540 Chromium viewport with SwiftShader, the first defence averaged 0.96 FPS before the software fallback and 1.78 FPS with it. Each measurement spans 15 animation frame intervals after seven warm-up frames. Both ended at 595 × 334 internal resolution and 45 active slots. The camera and crowd are moving and these short runs have high variability. The software path is still too slow for normal play on the test host. A hardware-accelerated browser is recommended. No real device or discrete GPU performance has been verified.

The keyboard test covered selecting Hold the Pass with arrows and Enter, focusing with T, shoving, pausing, resuming and releasing the target. The touch test on the standalone HTML covered campaign selection, intro, skip, shove and pause. Both preceded the software-only character optimisation. The high quality capture used a delayed frame with the combat camera after the shoulder adjustment.

## Earlier browser baseline

The Sites preview relay was unavailable. Local testing used a standalone bundle in fresh headless Chromium contexts with SwiftShader. Input checks covered mouse strikes, keyboard moves, the settings menu, campaign start and skip, pause, return to menu, score mode and a landscape touch tap. An instrumented unminified build advanced the ordinary bot simulation between selected browser frames for visual checks of the opening, riverbed, rout, captain, white flag and results. This was an accelerated checkpoint test.

The 844 × 390 touch viewport had a measured five-frame sample of 5.6 FPS using software WebGL at reduced resolution with static scenery cached. Samples during camera changes and initial shader warmup were lower. The debug draw count displays the last render pass and can exclude the scenery pass on software GL. These checks do not establish 30 FPS on phone hardware, 60 FPS on a laptop or 100 fighters visible at those rates. No physical gamepad or mobile device was attached. The browser logged software GPU readback warnings during screenshot capture. No external service is needed by the game.

The bot tests measure simulation correctness. Independent new-player testing, real hardware profiling, controller feel, audio balance and public signed-out access remain to be verified.


## First Light visual revision

I rebuilt the standalone game, repeated the simulation suite and checked the title screen and rendered combat in Chromium with SwiftShader. The updated bundle includes the Blender-derived geometry and textures. The earlier FPS result predates this change. The high setting was very slow under software rendering, especially during first use. A timing sample from these CPU-only tests cannot stand in for hardware results. The high-quality combat still uses a delayed frame capture so the textures are ready. The campaign checkpoint captures use the accelerated browser harness described above.

The Blender 4.3.2 package checks found 41 packed file images in the pass scene and six in the rig file. The reimported Officer and Guard FBXs each had a 16-bone armature and 432 sample frames. The reimported heights were 1.97 m and 1.85 m. The Blender illustration predates the last edits to the rig's facial geometry. The web meshes are derived from the revised rig. The Unreal source is distributed separately and has not been compiled.
