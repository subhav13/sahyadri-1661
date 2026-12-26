# First Light • Unreal Engine 5.5

Native C++ survival prototype for a Windows PC with UE 5.5, Visual Studio 2022 Game development with C++, a current Windows SDK and a DX12 Shader Model 6 GPU. The import uses Unreal's editor Python. No paid packs, downloads at runtime or third-party plugins are required.

## Opening the pass

1. Extract the entire folder, including Import, to a short local path. Right-click Sahyadri.uproject, generate Visual Studio project files and build **SahyadriEditor** in Development Editor / Win64. Open the project and let shaders compile.
2. Start in the empty Entry map. Save other work first. Use **Tools → Execute Python Script** and choose **Content/Python/build_pass.py**. Alternatively enter `py "C:/path/to/Unreal/Content/Python/build_pass.py"` in the Output Log console. Allow the first tree import and Nanite build to finish. Leave the FBX Interchange flag disabled as configured.
3. The script creates **/Game/Pass/FirstLight**, opens it and saves it. Wait for the "FirstLight saved" log message, then press Play and click in the viewport. In subsequent sessions, open FirstLight in the Content Browser. The editor starts on Entry so the initial project can load before the generated map exists.
4. Hold for 90 seconds or force all 112 soldiers to surrender. WASD moves, mouse aims, LMB or J cuts, RMB or K guards. Q shoves an exposed shield aside. F sweeps, Space rolls, T toggles focus, P pauses and Enter restarts. Watch the short bar on the side of the earliest attack. Raise guard during its last 11 simulation ticks. Strike while the attacker reels to counter.
5. Follow the opening shield with a shove and a cut. Keep moving to separate the two scouts. Each of the four captains commands a section. Forcing a captain to yield makes that section stand down in a wave, leaving the next formation intact.

## Existing maps

The level builder refuses to overwrite FirstLight. Use a fresh checkout or preserve an edited map under a different name before regenerating. The new character imports go under `/Game/Pass/Dawn`. Building reuses the existing environment materials. Back up edited assets before running the script. The pawn reads role, animation path and section number from actor tags. It can infer sections for the old formation, whose character assets and positions will remain unchanged.

## Checking the native build

From the repository root, run `tools/test_pass.sh` on a C++20 host with a POSIX shell. This directly compiles the same PassFight.cpp used in the pawn. The 140-soldier stress case restores health every step to cover the entire clock. A second run uses 112 soldiers and normal player inputs with ideal parry timing, without health resets.

For an Unreal build, make sure each imported skeletal mesh has its take and the face and eye material slots match. Each FBX has 21 bones covering 18 clips, 24 frames per clip. Check the walk and dodge against the ground, the shield and sword in motion, head turns and how the field of view changes on focus. Verify the packaged map loads after cooking `/Game/Pass`. Record a trace with Unreal Insights on the intended GPU, especially in the first dense melee.

The native prototype covers this survival fight. The full campaign, matchlocks, archers, audio and score progression remain in the browser game. The encounter uses a flat lane, distance and view cones. The renderer still samples one animation at a time. Native build, import, shaders, performance, input feel and packaging require an Unreal workstation.
