# Reviewing the same fight twice

The production method adapts [Movez's 3D studio article](https://x.com/0xMovez/article/2133949526553567667) to this project. Keep one clock for reproducible comparisons, assign each file a clear owner, start with the place and the human action, then render, inspect and correct. Check installed software directly. Version numbers and service claims in the article are outside this project's test evidence.

See [the current native tests and new character captures](DAWN.md).

## Baseline evidence

| File | What it establishes |
|---|---|
| [The pass](images/ThePass.jpg) | Real-time browser combat composition at the western cairn. |
| [Officer](images/OfficerClose.jpg) | WebGL opening close-up. Inspect the static eyes, beard, hand shape and folds. |
| [Riverbed](images/standard.jpg), [captain](images/captain.jpg), [surrender](images/surrender.jpg) | Browser checkpoints captured during an accelerated simulation. |
| [Cast](images/Cast.png) | Blender Cycles studio render. The four designs read left to right as scout, playable officer, captain and guard. |
| [Menu](images/Sahyadri.jpg) | Generated key art with the browser interface. Use as a palette and costume reference only. |
| [Replay](../game/reference/umberkhind.json) | Player commands, frame markers, numeric settings, events, state samples and final metrics from the simulation. |

The supplied capture set contains no UE render. The handoff includes a working WebGL campaign and a separate UE survival prototype. No native performance, packaged gameplay or editor import result has been verified. The web software fallback measured 1.78 FPS in a short 960 × 540 Chromium sample at 595 × 334 internal resolution with 45 active slots. Hardware acceleration is essential for practical testing.

## Replay contract

From game/ run `npm run replay`. The script records the bot's intent using the real game, plays that tape on a new simulation without the bot, then plays the checked-in tape and compares it with saved outcomes. Use `npm run record` only after a reviewed design change. Keep the prior tape in Git. Node version and floating-point differences can affect long simulations. The initial recording used Node 24.22.3.

The tape uses seed 1, 45 slots and a fixed outer clock at 60 ticks per second. Begin with a normal story opening. Frame 0 precedes the first step. A row in commands gives the frame, yaw in radians from forward toward the right, W held, block held, and one command to queue. Preserve yaw and held values until the next row. Apply the command only on that row. Dispatch before the game step, including during hit stop. Shot times use this outer clock. The score clock excludes the introduction, hit stop and part of slow motion. UE uses centimetres and degrees.

Phase changes and positions are sampled after the step. The second field in each sample is stage / flags / captain phase / status. Stage 3 resets the flag counter. Read the first occurrence of each event from markers. For meaningful UE comparisons, reproduce the intent of the encounter and use event anchors. Different locomotion and navigation will drift from the web trajectory. Give the UE test its own reproducible input tape and fixed camera.

| Reference frame | Event | Inspection question |
|---|---|---|
| 0–480 | Reveal and control transfer | Does the hand settle on the grip before the player takes over? |
| 481–489 | Shove and first heavy impact | Is the shield contact visible and the reaction aligned? |
| 2,510 | First parry | Can the player identify the vulnerable attacker immediately? |
| 4,760 | First standard | Does morale visibly propagate from the falling standard? |
| 5,259 | First shot | Is the muzzle clear and the warning legible? |
| 5,853 | First counter event | Does the weapon connect during the actual hit window? |
| 6,028 | Captain stage | Do the spectators make room and track the duel? |
| 6,531 and 6,563 | Reinforcements and broken shield | Is each change driven once, with the proper equipment state? |
| 6,611 | Victory event | Continue capturing beyond the event for the kneel, flag and silence. |

The recorded 6,612 ticks contain 4,940 command rows. The result is 36,127 points, chain 147, five parries, eleven hits taken, 57 allies standing and 93.04 seconds on the score clock. The accelerated browser screenshots came from a different run.

## Capture protocol

1. Store build SHA, hardware, quality preset, resolution, render scale, seed, spawn layout, camera transform and exposure with each take. Record fixed-rate video with the same warm-up period. Lock time of day and camera path. Play a separate free-camera pass to catch collisions.
2. Capture a neutral turntable and a dawn close-up, then a wide fight. Watch at normal speed with sound, quarter speed, and muted at thumbnail size. Keep the sword hand, nearest threat, upper-body silhouette and objective readable. Check foot slide, cloth intersections, gaze, lip and eyelid motion, weapon swaps, overdraw, repeated cycles, shadows and camera occlusion.
3. Compare actual video frame numbers using the supplied Python tool with FFmpeg and ffprobe on PATH. For a 30-second, 60 fps clip, an example is below. Use a fresh output folder. The tool extracts unmodified PNGs and writes a local HTML comparison. It flags identical frames. A visual reviewer decides whether a change helped.
4. List the five most visible defects, assign an owner and a measurable correction, fix, recapture and compare. Repeat twice or more. Keep evidence for regressions and unresolved issues. Never substitute an illustration for a gameplay frame.

```sh
python tools/compare.py before.mp4 after.mp4 output/review-01 --frames 0 120 480 489 900 1500 1799
```

## Native acceptance tests

| Test | Pass condition |
|---|---|
| Fresh checkout | Build Editor, import the complete map, cook and launch standalone. No missing content, fallback mannequins, pink materials or required network calls. |
| Character motion | Record idle, jog, steep slope, 180° turn, block, shove, parry, dodge, strike, stagger and surrender. Report worst planted-foot drift and grip separation in cm. Seek under 3 cm foot drift per plant and 2 cm grip error. |
| Frame timing | In a packaged development build, profile warm and cold runs. Record CPU game/render thread, GPU, memory, draw calls, hitch count, median and p95 frame times for 30, 60, 100 and 140 active soldiers. Include visible counts separately. Target 1080p at 60 fps on the named test PC. Report actual figures, including misses. |
| Fairness | Run ten deterministic seeds per mode. Assert at most four melee and one firearm commitment, no repeated contact per swing, no shooting through allies and no damage after surrender. Verify dodge, counter and shield boundaries on both sides of each window. |
| Perception | Hide behind cover, move out of sight, cause a sound elsewhere, then break contact. Log last-seen and last-heard positions, loss of certainty, search and return to duty. |
| Mission | Test escape 24 versus 25, checkpoint death in each stage, all six standard orders, single reward per rout, both captain thresholds, surrender, results, best-score persistence and warm retry. |
| First player | A new player can describe the goal after 10 seconds and complete a round unaided. Keep this unverified until observed. |
| Delivery | Provide one uncut combat clip with HUD, three matched before/after pairs, a trace, logs, patch or branch, exact build commands and known limitations. |

Use Unreal Insights and the in-engine counters on playback. Automated test results and real-player assessment answer different questions. Save large builds, raw traces and video outside Git. Keep an evidence index with locations and hashes.
