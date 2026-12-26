# Sahyadri 1661

An original third-person battle in a forest pass at dawn. Close the western exit, break three standards and force the column to surrender. Inspired by the Battle of Umberkhind. The player is a fictional Maratha officer.

![The browser campaign at the western cairn](docs/images/ThePass.jpg)

**[Start the Devin assignment](DEVIN.md)** · [Game design](docs/DESIGN.md) · [Replay and testing](docs/REVIEW.md) · [UE setup](Unreal/README.md) · [Credits](game/CREDITS.md)

## What you have

| Path | Status |
|---|---|
| [Unreal](Unreal) | UE 5.5 project source and editor level builder for the drill, campaign and score mode. Includes character and environment FBXs, trees, textures and original audio. UE compilation and editor testing are pending. |
| [game](game) | Complete, playable TypeScript/WebGL campaign and score mode. Its combat, rules, UI and replay are the references for the native version. |
| [Blender](Blender) | Three packed Blender 4.3 character scenes. Edit the revised cast in FirstLight. The Rig and Cast files preserve the baseline for comparison. |
| [game/art](game/art) | Procedural character, scene and export scripts. They can overwrite generated outputs. Run on a work branch or scratch checkout. |
| [tools](tools) | Asset verification, Blender/FBX round trip and matched-frame review. |
| [docs](docs) | Gameplay specification, shot list, tests and labelled visual references. |

The first image here is WebGL. This cast study is a Blender render.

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

Use 1, 2 and 3 for the drill, campaign and score mode. Q shoves, F sweeps, E calls a volley, R triggers Patta Storm and T focuses a target. See [UE controls and packaging](Unreal/README.md).

## Run the portable First Light preview

Run `tools/field/test.sh` for the C++ rule tests and CPU timings. With Emscripten 3.1.74 activated, run `tools/field/build.sh` and open `output/FirstLight.html`. The standalone HTML uses the native project's C++ rule code with a top-down Canvas view. See the [First Light QA log](docs/FIRST-LIGHT.md) for the capture commands, timings and remaining native checks.

## Contributing and rights

Work in a branch. Include test commands, reproducible captures, performance context and attribution for added assets. Keep generated caches, dependency directories, credentials and local environment files out of commits. Keep engine distributions and restricted third-party content out of public sources.

Original code and associated documentation use the [MIT license](LICENSE). Third-party artwork is credited under CC0 in [the asset ledger](game/CREDITS.md). The key art and face textures are identified separately there. [Animation mapping](game/ANIMATIONS.md) and [the Three.js notice](game/public/THREE-LICENSE.txt) accompany the project. Unreal Engine is separately licensed by Epic. This community project has no affiliation with any commercial game studio.

## Reproducing the asset check

The source assets are listed in [tools/assets.json](tools/assets.json) with SHA-256 hashes. When intentionally replacing an asset, verify its licence, review its file path and credit, then run `python tools/index_assets.py`. Inspect the diff before committing. The index covers the Blender scenes, Unreal imports, browser textures, browser meshes and source motion and head data. Do not regenerate the index to silence a missing-file error.
