# Release observations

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
