# Sahyadri 1661

An original third-person battle in a forest pass at dawn. Close the western exit, break three standards and force the column to surrender. Inspired by the Battle of Umberkhind. The player is a fictional Maratha officer.

**[Play in your browser](https://sahyadri-1661-umberkhind.codesm.chatgpt.site/)** · [Join a live battle](https://sahyadri-1661-umberkhind.codesm.chatgpt.site/?watch=1) · [Fast view](https://sahyadri-1661-umberkhind.codesm.chatgpt.site/?q=fast) · [Controls](game/README.md#play)

Start with **Watch battle** and use Enter or **Take control** to step in. Press Q to open a shield and hold J to strike. Turn phones sideways. For a personal best, start **Hold the pass** yourself.

![The same volley before and after the Fast view revision](docs/images/FastComparison.jpg)

[River crossing on High](docs/images/DawnRiver.jpg) · [Play on High](https://sahyadri-1661-umberkhind.codesm.chatgpt.site/?q=high) · [Browser test results](game/TESTING.md#browser-release)

[Compare WebGL gameplay](docs/images/WebGLComparison.mp4) · [Compare Fast view gameplay](docs/images/FastComparison.mp4)

Both clips show the running browser game with a fixed capture clock. Fast view uses projected scenery and animated sprites on machines without accelerated WebGL. The three-stage campaign and the 90-second challenge share the same rules across renderers.

## Other builds

![Godot title screen rendered in the game](docs/images/Godot-title.png)

**[Watch the 10-second Godot fight](docs/images/FirstLight.mp4)** · [Play or build](Godot/README.md) · [Blender Cycles character study](Blender/Dawn.png) · [See the playable WebGL opening](docs/images/DawnWeb.jpg) and [the low preset in combat](docs/images/HoldWeb.jpg). The native Unreal survival encounter runs separately on Linux.

**[Pass at Dawn](docs/DAWN.md)** · [Game design](docs/DESIGN.md) · [Replay and testing](docs/REVIEW.md) · [UE setup](Unreal/README.md) · [Credits](game/CREDITS.md)

## Unreal gameplay

[Watch the 30-second fight](docs/images/Sahyadri-Unreal.mp4) · [GPU measurements and capture method](docs/UNREAL-RUN.md) · [Run it on Voyager](Unreal/README.md#experimental-voyager-linux-run)

![Standalone Unreal fight in FirstLight](docs/images/Sahyadri-Unreal.jpg)

Unreal Engine 5.9.0 ran the C++ survival encounter with 112 opponents. An automated pilot used the combat controls, with a separate time measurement and fixed-step capture. The public browser version uses its own renderer.

## What you have

| Path | Status |
|---|---|
| [Godot](Godot) | Standalone native game. A 90-second fight with 112 opponents, shield counters, captain morale, a live demo and original sound effects. |
| [Unreal](Unreal) | UE 5.5 C++ survival prototype. Includes project, native source, editor Python level builder, four skeletal FBXs, six environment FBXs, trees, textures and animation metadata. Built and run with the Linux UE 5.9 beta profile. Win64 and UE 5.5 remain unverified. |
| [game](game) | TypeScript campaign and score mode with WebGL 2 and Canvas renderers. Its combat, rules, UI and replay are the references for the native version. |
| [Blender](Blender) | Open [Dawn.blend](Blender/Dawn.blend) for the revised cast. The older Rig and Cast scenes remain as editable sources and comparisons. |
| [game/art](game/art) | Procedural character, scene and export scripts. They can overwrite generated outputs. Run on a work branch or scratch checkout. |
| [tools](tools) | Asset verification, Blender/FBX round trip, [standalone UE capture](Unreal/README.md#native-gameplay-capture) and matched-frame review. |
| [docs](docs) | Gameplay specification, shot list, tests and labelled visual references. |

The original Blender lineup is shown below for comparison.

![Studio study of the scout, officer, captain and guard](docs/images/Cast.png)

## Verify the starting point

Run from this directory using Python 3.10+ and Node 24 with npm. On Linux or macOS use `python3` where appropriate. No Git LFS is needed. The two tree buffers are large. A normal full checkout is sufficient.

```sh
python tools/verify.py
cd game
npm ci
npm test
npm run replay
npm run build
python scripts/standalone.py
```

Open the resulting **game/Sahyadri.html** in a hardware-accelerated browser, or run `npm run dev` inside game/ and open the local URL printed by Vite. Select **Begin campaign** or **Hold the pass**. Press Q to open a shield, left click to strike, T to focus and right click just before contact to parry. [Full controls and flags](game/README.md).

To check the packed scenes and FBXs from the top directory with Blender installed, run the following.

```sh
blender -b --factory-startup --disable-autoexec --python-exit-code 1 -P tools/check_blender.py
```

## Run the native prototype

Use Windows, Unreal Engine 5.5, Visual Studio 2022 with Game development with C++, a Windows SDK and a DX12 SM6 GPU. Follow [Unreal/README.md](Unreal/README.md). The first step is to build **SahyadriEditor**. The map is generated inside the editor from **Unreal/Content/Python/build_pass.py**. Opening the project initially shows Entry. The target native map is **/Game/Pass/FirstLight**. The repository does not include the engine, a prebuilt executable or a prebuilt .umap.

In Unreal, press Q to shove, F to sweep, T to focus and C to toggle camera assist. Press P to pause or Enter to restart. On Linux or macOS with a C++20 compiler, run `tools/test_pass.sh` to exercise the same encounter logic without the Unreal renderer. See [the validation notes](docs/DAWN.md) for what these tests cover.

## Contributing and rights

Work in a branch. Include test commands, reproducible captures, performance context and attribution for added assets. Keep generated caches, dependency directories, credentials and local environment files out of commits. Keep engine distributions and restricted third-party content out of public sources.

Original code and associated documentation use the [MIT license](LICENSE). Third-party artwork is credited under CC0 in [the asset ledger](game/CREDITS.md). The key art and face textures are identified separately there. [Animation mapping](game/ANIMATIONS.md) and [the Three.js notice](game/public/THREE-LICENSE.txt) accompany the project. Unreal Engine is separately licensed by Epic. This community project has no affiliation with any commercial game studio.

## Reproducing the asset check

The source assets are listed in [tools/assets.json](tools/assets.json) with SHA-256 hashes. When intentionally replacing an asset, verify its licence, review its file path and credit, then run `python tools/index_assets.py`. Inspect the diff before committing. The index covers the two Blender scenes, Unreal imports, browser textures, browser meshes and source motion and head data. Do not regenerate the index to silence a missing-file error.
