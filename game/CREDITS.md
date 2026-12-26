# Art sources

Checked and downloaded 26 December 2026 (workspace clock). All third-party artwork listed here is CC0 1.0. No external assets load at play time.

## Quaternius

* [Universal Animation Library Standard](https://opengameart.org/content/universal-animation-library)
* [Universal Animation Library 2 Standard](https://opengameart.org/content/universal-animation-library-2)
* [Universal Base Characters Standard](https://quaternius.itch.io/universal-base-characters)

See ANIMATIONS.md for inspection and motion mapping. The full source packs are excluded from distribution.

## Poly Haven

[CC0 licence](https://polyhaven.com/license). The browser uses WebP derivatives. Blender uses source maps. The Unreal source package includes glTF trees with masked leaf materials and converted geometry and textures.
* [Spruit Sunrise](https://polyhaven.com/a/spruit_sunrise) by Greg Zaal
* [Forest Ground 04](https://polyhaven.com/a/forest_ground_04) by Rob Tuytel, Rico Cilliers
* [Metal Plate](https://polyhaven.com/a/metal_plate) by Rob Tuytel
* [Rocky Terrain 02](https://polyhaven.com/a/rocky_terrain_02) by Amal Kumar
* [Brown Mud 03](https://polyhaven.com/a/brown_mud_03) by Rob Tuytel
* [Bark Brown 02](https://polyhaven.com/a/bark_brown_02) by Rob Tuytel
* [Fabric Pattern 07](https://polyhaven.com/a/fabric_pattern_07) by Rob Tuytel

* [Brown Leather](https://polyhaven.com/a/brown_leather) by Rob Tuytel
* [Grass Medium 01](https://polyhaven.com/a/grass_medium_01) by Rob Tuytel, Rico Cilliers
* [Quatrefoil Jacquard Fabric](https://polyhaven.com/a/quatrefoil_jacquard_fabric) by colormass, Rico Cilliers
* [Mossy Rock](https://polyhaven.com/a/mossy_rock) by Rob Tuytel
* [Forest Ground 05](https://polyhaven.com/a/forest_ground_05) by Charlotte Baglioni
* [Rusty Metal 03](https://polyhaven.com/a/rusty_metal_03) by Amal Kumar
* [Rock Moss Set 01](https://polyhaven.com/a/rock_moss_set_01) by Kless Gyzen
* [Fern 02](https://polyhaven.com/a/fern_02) by Rob Tuytel, Rico Cilliers
* [Tree Small 02](https://polyhaven.com/a/tree_small_02) by Rico Cilliers
* [Namaqualand Cliff 01](https://polyhaven.com/a/namaqualand_cliff_01) by Jenelle van Heerden, Rico Cilliers
* [Dead Tree Trunk 02](https://polyhaven.com/a/dead_tree_trunk_02) by Jenelle van Heerden, Rico Cilliers
* [Island Tree 01](https://polyhaven.com/a/island_tree_01) by Rob Tuytel, Rico Cilliers
* [Rock Face 03](https://polyhaven.com/a/rock_face_03) by Dario Barresi, Rico Cilliers

## Art made for this release

The title art in ambush.webp and the face textures in officer.webp and column.webp were generated with OpenAI image generation for this project. The last file is a three-face atlas. The face images are bound to the adapted head geometry. The title illustration is used only in the menu. The Unreal source includes JPEG copies of the face textures. The cloth, steel and leather texture derivatives come from the Poly Haven materials listed above.

## Code and sound

Three.js is distributed under MIT. Its notice accompanies the build. The mountain emblem, clothing, weapons, landscape layout, particle textures, remaining poses and Web Audio sound design are original contributions. The head mesh in head.json is an adapted extract from the male base mesh. No complete stock character is distributed.

## Pass at Dawn

The four facial surfaces derive from the project's existing OfficerFace and ColumnFace artwork. [MediaPipe Face Mesh](https://github.com/google-ai-edge/mediapipe) 0.10.21 supplied offline landmark estimates. SciPy Delaunay triangulation generated the connectivity. The repository contains the measurements, custom mesh construction and authored rig changes. No model weights are bundled and the game makes no inference calls. The backdrop in the close-up Blender scene is a crop of the project's own dawn.webp from the earlier landscape render.

## Godot build

The game uses [Godot Engine](https://godotengine.org/license/) and [godot-cpp](https://github.com/godotengine/godot-cpp), both MIT licensed. The [Cinzel typeface](https://github.com/NDISCOVER/Cinzel) is distributed with its [SIL Open Font License](../Godot/game/type/OFL.txt). The five original forest and combat effects in Godot/game/sound were generated for this project with OpenAI Sound and trimmed and levelled for the encounter. No songs or samples from commercial games are included.

## Fast view

PassOfficer, PassCaptain, PassGuard and PassScout are eight-direction sprite sheets rasterised from the game's own skinned meshes, equipment and 18 animation clips. The fast renderer also reuses the trail and two tree textures. See scripts/bake-fast.ts and scripts/bake-fast.cpp for the offline renderer and src/fast.json for the frame map.
