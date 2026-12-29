# First Light • Unreal Engine

[Gameplay](../docs/images/Sahyadri-Unreal.mp4) · [Measured results](../docs/UNREAL-RUN.md) · [Voyager Linux profile](#experimental-voyager-linux-run)

The source project targets 5.5. The tested GPU configuration uses a separate staging copy on UE 5.9.0. For the downloadable 5.9 project with an existing FirstLight map use its START-HERE.md.

Native C++ survival prototype for a Windows PC with UE 5.5, Visual Studio 2022 Game development with C++, a current Windows SDK and a DX12 Shader Model 6 GPU. The import uses Unreal's editor Python. No paid packs, downloads at runtime or third-party plugins are required.

## Opening the pass

1. Extract the entire folder, including Import, to a short local path. Right-click Sahyadri.uproject, generate Visual Studio project files and build **SahyadriEditor** in Development Editor / Win64. Open the project and let shaders compile.
2. Start in the empty Entry map. Save other work first. Use **Tools → Execute Python Script** and choose **Content/Python/build_pass.py**. Alternatively enter `py "C:/path/to/Unreal/Content/Python/build_pass.py"` in the Output Log console. Allow the first tree import and Nanite build to finish. Leave the FBX Interchange flag disabled as configured.
3. The script creates **/Game/Pass/FirstLight**, opens it and saves it. Wait for the "FirstLight saved" log message, then press Play and click in the viewport. In subsequent sessions, open FirstLight in the Content Browser. The editor starts on Entry so the initial project can load before the generated map exists.
4. Hold for 90 seconds or force all 112 soldiers to surrender. WASD moves, mouse aims, LMB or J cuts, RMB or K guards. Q shoves an exposed shield aside. F sweeps, Space rolls, T toggles focus, C toggles camera assist, P pauses and Enter restarts. Watch the short bar on the side of the earliest attack. Raise guard during its last 11 simulation ticks. Strike while the attacker reels to counter.
5. Follow the opening shield with a shove and a cut. Keep moving to separate the two scouts. Each of the four captains commands a section. Forcing a captain to yield makes that section stand down in a wave, leaving the next formation intact.

## Existing maps

The level builder refuses to overwrite FirstLight. Use a fresh checkout or preserve an edited map under a different name before regenerating. For the vertex-painted terrain and masked trees, use a fresh project copy. The new character imports go under `/Game/Pass/Dawn`. Building reuses the existing environment materials. Back up edited assets before running the script. The pawn reads role, animation path and section number from actor tags. It can infer sections for the old formation, whose character assets and positions will remain unchanged.

## Checking the native build

From the repository root, run `tools/test_pass.sh` on a C++20 host with a POSIX shell. This directly compiles the same PassFight.cpp used in the pawn. The 140-soldier stress case restores health every step to cover the entire clock. A second run uses 112 soldiers and normal player inputs with ideal parry timing, without health resets.

For an Unreal build, make sure each imported skeletal mesh has its take and the face and eye material slots match. Each FBX has 21 bones covering 18 clips, 24 frames per clip. Check the walk and dodge against the ground, the shield and sword in motion, head turns and how the field of view changes on focus. Verify the packaged map loads after cooking `/Game/Pass`. Record a trace with Unreal Insights on the intended GPU, especially in the first dense melee.

The native prototype covers this survival fight. The full campaign, matchlocks, archers and score progression remain in the browser game. The encounter projects the planar fight onto an uneven trail. Senses still use planar distance and view cones. The renderer still samples one animation at a time. The Linux beta run exercised build, import, rendering and automated combat. Human input feel and packaging remain untested.

## Camera

The shoulder camera eases up by at most 13° when opponents move behind the officer and the crowd closes in. It preserves the horizontal aim and the ends of the manual tilt range. The pilot test compares the old and assisted view every two control steps. The proxy uses a flat plane, a point 1.32 m up the officer and standing opponents 1.90 m tall with radius 0.40 m. It ignores terrain, animation, shields, weapons and impact shake. Use the position and pitch columns in each runtime CSV to find and review actual problem shots.

## Combat audio

Rebuild the map in a fresh project copy if it predates the five SoundWave imports. In normal play, the ravine loops in stereo. The officer's footsteps depend on travel, and the column's footsteps recede with the nearest walking soldier. Attack starts, guard breaks, blocks, parries and impacts trigger one-shots. These are 2D effects with pitch variation. They follow simulation state, so an animation can still place a foot before or after its sound.

## Native gameplay capture

The included runner targets a licensed local UE 5.5 installation on Windows (DX12) or Linux (Vulkan SM6) with an NVIDIA GPU. It provisions no machines. Install the matching C++ toolchain, Python 3.10+, Git, FFmpeg with libx264 and AAC, ffprobe and the NVIDIA driver. Allow at least 30 GiB of scratch space beyond the engine installation. Run from a clean revision, with a fresh output path. The runner copies the tracked project sources and imports. It never writes over an existing FirstLight level.

```powershell
python tools/capture_pass.py --ue "C:\Program Files\Epic Games\UE_5.5" --out D:\FirstLight-01
```

On Linux use `python3 tools/capture_pass.py --ue /opt/UE_5.5 --out /work/FirstLight-01`. Append `--dry-run` to list commands without building. Run `python3 tools/test_capture.py` for offline validation of the checkers and encoder. Those tests use a temporary pixel pattern, which is discarded.

The runner builds the Development Editor target, imports the map with editor Python, then launches the game twice with `-game`. Both runs use an input-only pilot for 1,800 control steps. They begin after 120 warm-up frames and use the same camera, pawn and fight logic as manual play. The pilot sees offscreen attackers and reacts more precisely than a person.

* `-PassBenchmark` records intervals between game ticks without requesting screenshots. This measures standalone game frame pacing on the selected host, including CPU costs. The trace does not measure GPU-only duration.
* `-PassCapture` uses fixed steps and synchronous viewport readback. `FirstLight.mp4` should contain 900 consecutive 1080p frames over 30 seconds. Its playback rate says nothing about real-time performance. Both automation passes disable the live audio device. During capture the game records the same sound events used in play. The runner mixes the samples offline at 48 kHz using exactly 800 samples per control step, so slow frame readback cannot stretch the sound. This mix is separate from the Unreal audio output.
* `evidence.json` contains the revision, engine, adapter, driver, benchmark timings, encounter results and video digest. Check the frame traces and `foley.csv` and view the clip before accepting the run. Raw frames occupy about 7.5 GB. Keep the scratch directory and logs private.

The checks reject mismatched encounter outcomes, missing animations, ground contact failures, sampled blank or static frames, missing frames and unsupported renderers. Inspect faces, foot contact, camera occlusion, shadows, attack timing, clipping and texture quality in motion. Cooking and packaged-build profiling are separate checks.

### Experimental Voyager Linux run

Voyager [lists UE 5.9.0 beta](https://docs.voyager.so/api/machines/images) with Vulkan, Clang and a private editor view. Its editor stream is for development and review. Keep the public browser game on its existing host. The native encounter is independent of the WebGL campaign.

The [recorded run](../docs/UNREAL-RUN.md) used the beta migration. The default capture profile still requires UE 5.5. The optional Linux profile checks for 5.9.0 and patches only a disposable project copy. It uses the installed engine's latest target defaults and sets `r.Nanite=0` to match the provider's initial compatibility recommendation. Inspect rock and tree detail, legacy FBX import, Python editor APIs and all four characters' motion before basing future work on the copy.

1. Before starting a machine, check workspace eligibility, the current `unreal` preset rate, available credits, image availability and Epic's license. The project scripts do not create an account, accept terms, rent a machine or change billing. Use a single GPU and a [hard machine budget](https://docs.voyager.so/api/machines/budgets) without a higher ceiling. A resume starts a fresh budget.
2. On an existing machine with the `unreal@5.9.0-11` image, use an unprivileged editor account. Stage a clean checkout with the tracked `Unreal/` and `tools/` directories and Git metadata. Confirm `UE_ROOT` points to the directory containing Engine. Check at least 30 GiB free, a working NVIDIA driver, Python 3.10+, GNU timeout and FFmpeg with libx264, AAC and ffprobe.
3. Run the following from the repository root. The first command only prints the plan. The second runs the builder, level importer, gameplay benchmark and capture with a three-hour process timeout. A process timeout does not release a machine.

```sh
python3 tools/capture_pass.py --ue "$UE_ROOT" --voyager-beta --out /project/FirstLight-01 --dry-run
tools/voyager_pass.sh /project/FirstLight-01
```

4. Copy out `FirstLight.mp4`, `evidence.json`, the CSVs and logs, or the failure logs if a stage fails. Keep the 7.46 GB raw capture on the temporary machine. Release the machine and check its final cost. Use `--no-resume` for file pulls from a paused machine.

A successful result requires hardware RHI identification and matching benchmark and capture outcomes. Use the separate benchmark for frame pacing. The fixed-rate capture measures the combat state and frame sequence.
