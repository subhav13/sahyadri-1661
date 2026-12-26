# First Light • Unreal Engine 5.5

Native C++ survival prototype for a Windows PC with UE 5.5, Visual Studio 2022 Game development with C++, a current Windows SDK and a DX12 Shader Model 6 GPU. The import uses Unreal's editor Python. No paid packs, downloads at runtime or third-party plugins are required.

## Opening the pass

1. Extract the entire folder, including Import, to a short local path. Right-click Sahyadri.uproject, generate Visual Studio project files and build **SahyadriEditor** in Development Editor / Win64. Open the project and let shaders compile.
2. Start in the empty Entry map. Save other work first. Use **Tools → Execute Python Script** and choose **Content/Python/build_pass.py**. Alternatively enter `py "C:/path/to/Unreal/Content/Python/build_pass.py"` in the Output Log console. Allow the first tree import and Nanite build to finish. Leave the FBX Interchange flag disabled as configured.
3. The script creates **/Game/Pass/FirstLight**, opens it and saves it. Wait for the "FirstLight saved" log message, then press Play and click in the viewport. In subsequent sessions, open FirstLight in the Content Browser. The editor starts on Entry so the initial project can load before the generated map exists.
4. Survive 90 seconds or clear 112 soldiers. Move with WASD and aim with the mouse. Hold left click to alternate cuts. Hold right click to defend the front. Raise guard in the last 180 ms of a cut, then strike the staggered attacker to counter. Scouts circle held guards. Captains have more armour and hit harder. A raised blade locks the attack direction, so a sideways dodge can clear it. Q sweeps a crowd. Space dodges. Both consume stamina. R restarts. T rotates the mesh offset in 90° steps if your importer uses different axes.

The level builder avoids overwriting an existing FirstLight map. If interrupted, check the Output Log. Rename a partially generated map before rerunning. It reuses existing imports by folder. For a completely clean import, extract into a fresh directory.

## Scope and validation

The web campaign has its own renderer and simulation. This project implements the survival encounter in C++ with its own movement, three enemy roles, separation, stagger, guard, attack timing, camera and HUD. It has no browser UI, audio or campaign progression. The ground is a tiled combat surface. Movement uses play bounds, with possible camera clipping near scenery.

The four character FBXs contain 16 bones each and a 432-frame take at 24 fps. Import/manifest.json lists the 18 consecutive clips, each 24 frames. The map pairs each skeletal actor with its take through actor tags. Keep the tags and /Game/Pass asset paths intact. The packaged game configuration cooks the generated folder.

The source machine had Blender and no Unreal Editor. Blender reimport and Python syntax checks were performed. UBT compilation, asset import in Unreal, shader compilation, gameplay and device performance need validation on an Unreal workstation. This is source, without a precompiled executable or pregenerated .umap.
