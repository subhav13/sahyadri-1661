# Sahyadri 1661 • Godot 4

![The in-engine title screen](../docs/images/Godot-title.png)

**Enter the pass** starts a playable 90-second encounter. **Watch the fight** drives the officer with an automated player. It has faster reactions and more awareness than a human player. Press Enter during the demonstration to take control in a fresh fight.

## Play

Unpack the whole archive. On Windows start `Sahyadri.exe`. On Linux start `./Sahyadri.x86_64`. Keep the executable, PCK and combat extension together. The game runs offline and uses OpenGL 3.3 or later. Desktop keyboards and a mouse are supported. The builds are unsigned.

| Action | Control |
|---|---|
| Move, turn and look up or down | WASD and mouse |
| Cut, chain cuts | Left button or J, hold to repeat |
| Block, timed parry | Right button or K |
| Shove, sweep, roll | Q, F, Space |
| Lock or release the nearest target in view | T |
| Pause or resume | P or Escape |
| Restart, return to title, watch demonstration | R or Enter, M, F8 |

Open with a shove when the first guard closes. Cut as his shield drops. When the short bar over a threatening soldier turns white, raise your guard and cut to counter. Fight to either side of the lane to split the scouts. Hold out for 90 seconds or force the entire column to yield. Each captain who surrenders takes his own section out of the fight.

## How it works

* [PassFight](../Unreal/Source/Sahyadri/PassFight.cpp) runs at 60 Hz in both engines. [The extension](bridge.cpp) moves controls and poses across the Godot boundary. The [pilot](../Unreal/Source/Sahyadri/PassPilot.h) uses normal movement and action inputs. A hit briefly freezes the combat clock, so 1,800 inputs need not produce 1,800 simulation ticks.
* The editor imports the original skeletal FBXs and samples 18 clips on the officer and 112 opponents. Nearby skeletons interpolate joint poses at clip changes. The pass uses the same formation seed, height data and painted surface as the Unreal project. The GPU shaders shade cloth, metal, earth and leaf litter. Six dye variations, three face atlas regions and small changes in height distinguish members of each rank.
* [Forest preparation](forest.mjs) uses the pinned meshoptimizer dependency from the browser project. The source trees contain 1.6 to 2.1 million triangles each. The Godot process simplifies wood and replaces dense leaves with folded clusters sampled from the crown. Each tree ends up around 16,400 triangles. The source scans stay intact.
* The [sound controller](game/foley.gd) uses foot travel, attack state and contact events for the mix. Distant footfalls recede as soldiers stop moving. A more precise animation system would drive those cues from foot and blade contacts.

## Rebuild on Linux x86-64

Use Godot 4.7.2 with its matching export templates, Git, SCons 4.9.1, Node 24, Python 3.10+ and a C++20 compiler. Build the 4.5 bindings for the extension's minimum API version. From the repository root, choose a new SDK directory outside this repository.

```sh
SDK="$PWD/../godot-cpp-4.5"
git clone --depth 1 --branch godot-4.5-stable https://github.com/godotengine/godot-cpp.git "$SDK"
cp Godot/pass.json "$SDK/pass.json"
(cd "$SDK" && scons platform=linux target=template_release build_profile=pass.json -j3)
npm ci --prefix game
python3 Godot/prepare.py
Godot/build_link.sh "$SDK"
godot --headless --path Godot/game --import
godot --headless --path Godot/game --script "$PWD/Godot/check.gd"
godot --path Godot/game
```

The bindings revision used here is `e83fd0904c13356ed1d4c3d09f8bb9132bdc6b77`. Run the layout and combat tests with `tools/test_pass.sh`. Use the matching preset with `godot --headless --path Godot/game --export-release Linux "$PWD/Sahyadri.x86_64"`. The script stages generated files in `Godot/game/art` and links into `Godot/game/bin`. Keep authored assets in the source directories.

For the Windows x86-64 cross-build use a separate checkout of the same SDK. With LLVM-MinGW 20261215, set `env.Append(CXXFLAGS=["-include", "cstdlib"])` immediately before `library = env.GodotCPP()` in that SDK's SConstruct for its use of free and realloc. Copy pass.json as above. Set WINSDK and MINGW to absolute paths.

```sh
(cd "$WINSDK" && scons platform=windows target=template_release use_llvm=yes use_mingw=yes mingw_prefix="$MINGW" build_profile=pass.json -j2)
CXX="$MINGW/bin/x86_64-w64-mingw32-clang++" Godot/build_link.sh "$WINSDK" game windows
godot --headless --path Godot/game --export-release Windows "$PWD/Sahyadri.exe"
```

## Capture

On a graphical host choose a new directory for the frames. FFmpeg and NumPy are needed for encoding. The capture reads the actual Godot viewport. The mixer uses the corresponding logged events so that a slow renderer cannot stretch the audio.

```sh
RUN="$PWD/FirstLightCapture"
godot --path Godot/game --fixed-fps 20 --resolution 1280x720 --audio-driver Dummy -- --demo --silent --events --frames=200 --record="$RUN" > "$RUN.log" 2>&1
python3 Godot/mix.py "$RUN" "$RUN.mp4"
```

See [the verification notes](../docs/DAWN.md) and [art credits](../game/CREDITS.md). The native slice is one encounter. It has no facial capture, independent finger animation, full cloth simulation or individual foot IK. There can be intersections in a dense melee. The Godot footage cannot establish performance on a gaming GPU or the quality of an Unreal render.
