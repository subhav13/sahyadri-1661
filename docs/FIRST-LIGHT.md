# First Light QA log

The UE 5.5 source, editor builder, editable Blender cast, and the C++ rules are on `devin/first-light`. The original WebGL campaign under `game/` remains the reference.

## Implementation and checks

- Verified the original 91 source assets and both Blender files before edits. The reference browser tests, ten seeded runs, 6,612-tick reference replay, production build, and standalone export passed.
- Built the 30-second drill first. The input tape resolved a blocked strike, shove, withheld shot, parry, counter and standard rout. Seed 1 won in 1,800 simulation ticks with score 7,265, five parries and three escapes.
- Extended the same rules across the exit defense, three standards, phased captain duel, surrender, and 90-second score mode. The tests exercise the 24/25 escape boundary, stage retries, all six standard orders, captain thresholds at 335 and 160 HP, and melee and firearm commitments. Ten seed runs per mode passed. Each replay compares hero position, stage, clock, health, score and ordered cues on every input tick. Campaign controller runs took 99–102 simulation seconds. Human pacing against the three-to-four-minute target remains unmeasured.
- Integrated skeletal pose evaluation, camera sweep and recovery, original spatial cues, tactical readout, and the editor-generated pass. Unreal import and presentation checks remain unrun.
- The first cast comparison showed flat projected eyes, gapped helmet coverage, abrupt hairline transitions, a rigid beard, and a narrow motion rig. The revised source adds iris, pupil and eye geometry, eyelid/gaze keys, helmet lining, hair and beard detail, and forearm, wrist and foot bones. A second render reduced the oversized eyes seen in the first iteration. Blender reopened the packed scenes and reimported all four 26-bone FBXs. The take is still 432 frames at 24 fps and the blink survived reimport.

On the 2-vCPU Linux VM, the optimized C++ harness measured 1,800 ticks after a 60-tick warm-up with 30, 60, 100 or 140 active units and a stationary player. The full-rule median and p95 times, in microseconds per tick, were 3.05 / 3.68, 6.97 / 9.09, 13.73 / 20.40 and 23.74 / 32.93 respectively. The 140-unit crowd-query-only median and p95 were 23.01 / 32.92 microseconds. These measurements exclude UE skeletal evaluation, renderer, audio, shaders, GPU, and frame presentation. Isolated maximum ticks were noisy under host scheduling, including a 13.39 ms outlier in the 60-unit full-rule case.

In Chrome, the standalone preview passed mouse and keyboard combat, pause, replay, audible sound, the tactical overlay, campaign intro skip and checkpoint retry, and score persistence across reload. Watch drill completed with five parries and 7,265 points. The test exposed an ambiguous hits-taken label and a stale shield-shove hint. Both labels were corrected and verified at the opening, shove, rout and results frames. Later campaign stages and the full score victory were driven by the automated controller.

| Check | Reproduce from the repository root |
|---|---|
| Asset hashes, project structure, editor Python syntax | `python tools/verify.py` |
| Native source asset references | `python Unreal/validate.py` |
| Original browser reference | `(cd game && npm ci && npm test && npm run replay && npm run build && python scripts/standalone.py)` |
| C++ rules and CPU timings | `tools/field/test.sh` |
| C++ address and undefined-behavior checks on Linux | `tools/field/test.sh -fsanitize=address,undefined -fno-omit-frame-pointer -no-pie` |
| Blender packed scenes, weights, motion and FBX round trip | `blender -b --factory-startup --disable-autoexec --python-exit-code 1 -P tools/check_blender.py` |
| Portable Wasm build | Activate Emscripten 3.1.74 and run `tools/field/build.sh`. Open `output/FirstLight.html` directly. |
| Matched Blender renders | Run `blender -b Blender/Sahyadri-Rig.blend -t 2 --disable-autoexec -P tools/study.py -- output/before` and repeat with `Blender/FirstLight.blend` and `output/after`. |

Regenerate the source cast and FBXs with `blender -b --disable-autoexec --python-exit-code 1 -P tools/cast.py` from a clean working tree. This rewrites the four FBXs, their material manifest and the editable scene. Review credits and run `python tools/index_assets.py` after intentional source-asset changes. Use the supplied [credits](../Unreal/CREDITS.md) for the original and reused assets.

## Evidence index

The artifacts are delivered with the session. Build outputs and videos can be regenerated locally.

| Artifact | Scope |
|---|---|
| FirstLight-playable.tar.gz | Self-contained HTML/Wasm build with playable drill, campaign and score mode. **Watch drill** exercises the seed 1 input controller. |
| FirstLight-drill.mp4 | Uncut 1120×630 recording from the portable rules and Canvas renderer. It includes original audio and the final HUD. |
| FirstLight-campaign.mp4 | Uncut seed 1 campaign from the opening to surrender. The recorded controller reached the end at input tick 6,794 with score 31,555. |
| FirstLight-cast-comparisons.tar.gz | Five matched Blender views of the baseline and revised officer and guard. Includes front, profile, back, guard and cut poses. |

To reproduce the portable recording, first run the Wasm build. Use Node 24 and FFmpeg.

```sh
npm install --prefix output --no-save @napi-rs/canvas@0.1.80
node tools/field/capture.cjs drill
python tools/field/mix.py drill
```

## Native verification remaining

The Linux VM has two Intel Xeon vCPUs and no exposed GPU. It has no UE installation, UnrealBuildTool, Windows SDK, or DX12. UE compilation, editor import, shader compilation, packaged gameplay, native gameplay footage, and GPU or animation profiling are unrun. The offline studio comparison shows stylized skin and rigid garments. Hand and weapon contact, cloth deformation, terrain planting, and close-up realism remain open. The pass and audio require in-engine visual and listening checks. The [Windows continuation steps](../Unreal/README.md) start at the editor build and carry through cooking and capture.
