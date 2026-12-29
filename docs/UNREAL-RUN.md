# First Light • Unreal GPU run

[Watch the complete encounter sample](images/Sahyadri-Unreal.mp4) · [Same frame, two lighting passes](images/UnrealComparison.jpg) · [Engine and hardware record](unreal/evidence.json)

The native C++ encounter ran in Unreal Engine 5.9.0, changelist 61469031, on a single NVIDIA RTX PRO 6000 Blackwell Server Edition. The machine ran Linux and Vulkan SM6 with Voyager’s unreal@5.9.0-11 image and driver 620.70.10. The map is /Game/Pass/FirstLight. Both game launches used a 1920 × 1080 offscreen viewport with screen percentage set to 100. Nanite was disabled for this image.

## Frame pacing

Each row represents a separate 30-second benchmark with the same automated inputs. Each run warmed up for 120 frames, then measured game tick intervals with no screenshot readbacks. These are individual standalone editor game runs. CPU work and scheduling affect the results.

| Run | Frames | Average FPS | Median | 95th percentile | Longest frame | Over 33.33 ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| First import | 1,781 | 59.36 | 16.84 ms | 21.83 ms | 47.52 ms | 2 |
| Lower tree canopy, new sun and HUD | 1,633 | 54.41 | 18.46 ms | 20.78 ms | 59.36 ms | 4 |
| Rebalanced fill light, local exposure and parry cue | 1,652 | 55.03 | 18.10 ms | 22.24 ms | 68.06 ms | 4 |

The final build traded some throughput for stronger lighting, denser scenery and more readable combat prompts. The single-machine results do not predict other hardware or a packaged game. Inspect the [full final benchmark](unreal/benchmark.csv). The visible fight still has occasional shield and body intersections, identical faces in the rear ranks, limited gesture variety and some bright highlights when the camera turns into the sun.

## What the clip shows

The pilot drives the same pawn as manual play. It can sense offscreen enemies and times blocks more precisely than a person. The sample covers the opening 30 seconds of a 90-second survival encounter with 112 enemies. It ends at 19 health, 15 parries and 36 surrenders. All three benchmarks and captures reached that state after 1,800 control steps, including hit stops.

The [initial](unreal/initial.csv) and [final](unreal/capture.csv) capture traces match at all 900 frames when the elapsed wall-time column is excluded. Captures ran at fixed simulation steps with 30 frames per playback second. The live audio device was disabled. The soundtrack mixes the encounter's own samples from the [recorded sound events](unreal/foley.csv) at 48 kHz. The MP4 here is a smaller 720p copy. The video checksum in the evidence refers to the 1080p master.

## Reproduction

Start with the [Voyager instructions](../Unreal/README.md#experimental-voyager-linux-run). The source_revision field in the evidence identifies the initial transfer. The files field records SHA-256 hashes of the actual staged sources. The final scene was saved in the existing editor map after running pass_dawn.py and then its lighting-only adjustment. The repository folds the final dressing and lighting step into build_pass.py for new maps. The saved editable project contains the recorded map. The complete fresh-import path with this combined entry point still needs a clean rerun. A Windows build, UE 5.5 build, human playtest and cooked executable were outside this test.
