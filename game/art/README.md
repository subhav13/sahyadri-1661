# Art source

The browser already includes its runtime assets. The Blender scripts here are optional. Run in a fresh checkout to avoid overwriting edited art. Use Blender 4.3.2 with Cycles and OpenImageDenoise. These scripts start from empty scenes or load intermediate files. They do not require a live editor.

1. From game/ after npm ci, run `npx tsx art/poses.ts` to generate art/moves.json.
2. Run `python3 art/fetch.py` with curl available to fetch the CC0 sources from Poly Haven. Network access and several gigabytes of scratch space are needed. The current catalogue may have changed since the source build.
3. For each script in this order, run `blender -b --python-exit-code 1 -P art/NAME.py` with the corresponding file name.

| Script | Output |
| --- | --- |
| prepare | forest.blend from the original glTF files |
| prototype | actors.blend from smith.py and the joint samples |
| live | four character meshes and the lighter officer under src/assets |
| rig_export | Sahyadri-Rig.blend, four animation FBXs and a material manifest |
| studio | Sahyadri-Cast.blend and Cast.png from the exported rigs |
| nature | five environment meshes, FBXs, glTF trees and map extracts |
| pass_terrain | PassFloor.fbx with two vertex channels controlling soil and dampness |
| trees | two transparent tree renders |
| pass | shot.blend with the forest, officer and column |
| finish | Sahyadri-Pass.blend and First-Light.png |

The FBX staging folder is ../Unreal/Import relative to game/. It is a partial export. Use the sibling Unreal directory for the complete project and extra roughness and normal maps. The standalone Blender files are written in game/. Runtime images in public are already converted to WebP. The current menu uses public/ambush.webp. The earlier forest still can be recreated with pass and finish. Convert art/tree0.png and art/tree1.png to corresponding WebPs with transparency.

The web costume format starts with a little-endian uint32 vertex count. Each vertex has three signed 16-bit positions in 1/24576 metre units, three signed 8-bit normal components, RGB bytes, then a joint ID, a packed metallic and roughness byte (high and low nibbles), an ambient occlusion byte and a material ID. A triangle index stream of uint32 values follows. Environment scans use unindexed interleaved float32 position, normal and UV records.

## Current character export

Use the committed Blender/Sahyadri-Rig.blend as input. Run the pose step above, then `blender -b --factory-startup --disable-autoexec --python-exit-code 1 -P art/dawn.py` from game/. This replaces all four FBXs, the manifest and Blender/Dawn.blend, then renders Blender/Dawn.png. Append `-- --export-only` to skip the render. The render needs a Cycles build with OpenImageDenoise. The published scene used the bpy 4.3.0 Python package. The import tests used Blender 4.3.2.

The committed landmarks.json suffices. To refit changed source portraits, run landmarks.py once in an isolated Python 3.12 environment with mediapipe 0.10.21, scipy and opencv-contrib-python 4.11.0.86. Check the alignment by eye before re-export. Both the web runtime and Blender read the same measurements. Re-run dawn.py last if using the original exporter above.
