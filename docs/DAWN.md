# Pass at Dawn

## The Godot encounter

[Run the Godot game](../Godot/README.md) to play the current survival encounter. The Linux x86-64 export ran through 1,800 automated input steps in the same C++ simulation as Unreal. The game also has a Windows cross-build. Windows runtime behaviour still needs verification. The Godot renderer in the test environment used Mesa llvmpipe, a CPU rasterizer.

The front rank commits to close combat while the next rank spreads away from the more crowded flank. Each soldier counts active allies ahead of him only after sensing the player. When the screen thins, the reserve moves forward. The regression case removes a screening soldier and checks that the reserve advances on the next decision cycle. A different case checks a guard moving to screen a captain.

The 19 in-engine checks cover loading the cast, starting from the title, pause, focus, a successful shove through a shield, four-metre roll, strike, sweep, movement, timed guard, a counter that earns a surrender, reset and returning from the automated run. The extracted Linux build with no controls pressed had 46 health left after 360 inputs. The 1,800-input pilot finished with 19 health, 15 parries and 36 surrenders. The Windows executable and DLL were checked for x86-64 headers and archive integrity only. Character heights, outfits and faces vary across ranks. Individual heads still share three painted sources. The automated player may spot attackers behind the camera.

### Reproducing the footage

[Watch the fight](images/FirstLight.mp4) · [Read the run data](godot-run.json)

The recording covers four parries and 25 surrenders. At about seven seconds the officer parries, then the captain yields and his section follows. The close exchanges also show the limits of the current animation. Equipment can intersect, cloth motion is approximate and faces repeat. The repository MP4 is a smaller encode of the original capture. The video hash in the run data refers to the full-quality download.

The [playable revision](https://github.com/subhav13/sahyadri-1661/tree/96831f8cb73938ce86f2b929bf2740f847f824c7) includes the same simulation, scene and assets used in the recording. The video starts directly in Watch the fight mode. The frame capture ran at a fixed 20 frames per game second on the Godot 4.7.2 compatibility renderer with software OpenGL. Wall-clock rendering was substantially slower. The ten seconds are continuous, with the in-game sound samples mixed offline from control-step events, as described in [the recording instructions](../Godot/README.md#capture). The title screenshot is an actual game viewport. Its source run and the Linux release build produced identical title frames.

## Play the opening exchange

In the browser build, choose **Begin campaign** for the new close-up, or **Hold the pass** for the changing attack lanes. Press Q to break the first shield and left-click to strike. Watch the soldier behind the first attacker. He can turn to cover the less crowded side while his partner winds up. The score encounter checks both shoulders and the pass edges. The campaign retains the original replay rules.

![WebGL opening in Chromium, high preset](images/DawnWeb.jpg)

![WebGL score encounter in Chromium, low preset](images/HoldWeb.jpg)

These frames came from the built WebGL game running on software WebGL with frame scheduling controlled for capture. They show the opening and a shove. Real-time performance on a gaming PC is unmeasured.

## The native encounter

[PassFight.cpp](../Unreal/Source/Sahyadri/PassFight.cpp) drives the [Unreal pawn](../Unreal/Source/Sahyadri/PassMode.cpp) and the [headless C++ tests](../tools/pass_test.cpp). Follow the [editor setup](../Unreal/README.md) for the map.

The opening shield approaches down the middle. Two scouts arrive on staggered lines. A long guard invites a flank. A shove costs stamina and opens a guard for 156 ticks. Raising the shield within 11 ticks of a frontal hit staggers the attacker for 90 ticks. A dodge can clear a committed cut. A successful counter resolves once. Downing the captain prompts only his own section to kneel, with the delay increasing by distance.

The simulation steps at 60 Hz. Soldiers reconsider goals at 10 Hz. Neighbour separation uses a one-metre grid. Sight uses distance and angle on the open lane. Nearby attacks can reveal a position. Search memory expires. The arena has no obstacle-aware pathfinding. Further work includes contact alignment, animation transitions, more facial geometry and performance at crowd scale.

### Before the first UE run

These results come from the simulation, Blender imports and the recording tools. The published Godot clip predates these UE changes.

* [Cast assignments](../Unreal/Content/Python/pass_cast.py) give the 112 opponents 95 combinations of three painted faces, six costume palettes and six hair colours. Direct neighbours along and across the formation use different faces. Each body varies up to 4% in width and 3% in height. Reach and collision stay fixed. Reimporting the three soldier FBXs checked 32,328 UV corners across the faces and wet eyelid strips. Each fits inside the selected third of the atlas.
* The [camera test](../tools/pilot_test.cpp) found potential obstructions at 271 of 900 sampled positions with fixed elevation and 19 with the assisted orbit. These are simplified geometric checks on the 30-second input path. Inspect camera movement, weapon clipping and the true silhouettes in Unreal.
* The same pilot triggered 239 footfalls, 34 movement and weapon swishes, 51 impacts and 36 metal contacts. The [mixer](../tools/pass_audio.py) produced 1,440,000 stereo sample frames for the full 30 seconds. The encoder test uses separate temporary fixtures. Actual engine playback and synchronization with the viewport remain unverified.

### Preparing a native run

The [capture runner](../tools/capture_pass.py) launches a standalone game twice, once for frame timing and once for a fixed-rate 30-second clip. [Setup and interpretation](../Unreal/README.md#native-gameplay-capture) cover hardware and evidence checks. Neither a UE build nor a GPU timing result is available yet.

The new painted trail replaces the cube. In Blender the reimported FBX contained 29,202 vertices and its height differed from the source by less than 8 mm at 22,080 sampled positions. The pawn traces against this surface to place the camera and actors. Individual foot placement still needs IK. The level builder mixes mud and forest litter, varies surface dampness, masks the tree leaves, and applies scanned grain to the costume dyes.

## Character study

![Blender Cycles officer and guard](../Blender/Dawn.png)

Open [Dawn.blend](../Blender/Dawn.blend) at frame 10 for this setup. The foreground uses the editable rigs. A forest plate from the earlier landscape sits behind them. The four roles use individually measured surfaces, UVs, eyelid and jaw controls, fitted hair and independent boot bones. The helmets have linked mail. The eyes still use portrait colour and a gloss region. There is no full facial performance rig. The Blender materials and lighting are specific to this study. The browser uses lighter geometry and the Unreal importer builds separate materials.

[Rebuild the character files](../game/art/README.md) only when needed. The packed rig, Blender study, four FBXs and landmark measurements are all supplied.

## Reproducible checks

| Check | Observed result |
| --- | --- |
| `python3 tools/verify.py` | Asset digests, source references, FBX and replay structure checked. |
| `tools/test_pass.sh` | Timing boundaries, dodge distance, direction lock, focus, shove limit, interrupted attacks, search, screening, flanking and local surrender passed. |
| `tools/test_pass.sh -fsanitize=address,undefined -fno-omit-frame-pointer -no-pie` | Same cases passed on Linux with GCC 14.2. |
| 30-second input test | At the generated starting positions, the portable pilot finished with 19 health, 15 parries and 36 surrenders on GCC 14.2. This is a simulation test. |
| 140-soldier stress case | 5,400 simulation ticks. Three simultaneous windups at peak. Health is replenished to exercise the entire clock. |
| 112-soldier input-only pilot | A regular formation with the opening shield and two scouts. All 112 surrendered in 3,661 simulation ticks with 115 parries. The pilot sees all telegraphs and has ideal timing. This is a logic test. |
| `blender -b --factory-startup --disable-autoexec --python-exit-code 1 -P tools/check_blender.py` | Three scenes opened. Four reimported FBXs had 21 joints and 432 samples. Head height through the walk ranged from 1.471 to 1.505 m. |
| `npm test`, `npm run replay` and `npm run offline` in game/ | Ten campaign seeds cleared, tactical checks passed, the campaign reproduced 6,612 ticks, and the standalone bundle built. |
| Chromium with SwiftShader | Both preset captures completed without console errors. Score mode accepted Q and opened the pause menu. |

No Unreal Editor, UnrealBuildTool, Windows SDK or hardware GPU was available for this run. The pawn, map builder, import, material assignments, cooked binary and device performance still require a UE 5.5 session. There is no Unreal gameplay capture here.
