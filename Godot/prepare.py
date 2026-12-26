"""Stage the same meshes, textures, and seeded formation as the UE build."""
import argparse
from pathlib import Path
import json
import random
import runpy
import shutil
import subprocess

here = Path(__file__).resolve().parent
root = here.parent
parser = argparse.ArgumentParser()
parser.add_argument('--out', type=Path, default=here/'game')
args = parser.parse_args()
app = args.out.resolve()
if app == root or app.is_relative_to(root/'Unreal') or app.is_relative_to(root/'game'):
    parser.error('Choose the Godot game folder or a separate staging directory')
if not (root/'game/node_modules/meshoptimizer/meshopt_simplifier.js').is_file():
    parser.error('Run npm ci in game/ before preparing the forest')
if app != here/'game':
    shutil.copytree(here/'game', app, dirs_exist_ok=True,
                    ignore=shutil.ignore_patterns('.godot', 'bin', 'art', '*.import'))
(app/'bin').mkdir(exist_ok=True)
art = app/'art'
if art.is_symlink():
    parser.error('The generated art folder must be a regular directory')
shutil.copytree(root/'Unreal/Import', art, dirs_exist_ok=True)
subprocess.run(['node',str(here/'forest.mjs'),str(art)],check=True)
# Blender FBX materials reference the upstream leaf and face file names.
for original, role in [('namaqualand_cliff_01','Cliff'),('rock_moss_set_01','Stone'),
                       ('dead_tree_trunk_02','Trunk'),('fern_02','Fern'),('grass_medium_01','Grass')]:
    for stem, kind in [('diff','D'), ('nor_gl','N')]:
        shutil.copyfile(art/f'{role}_{kind}.jpg', art/f'{original}_{stem}_1k.jpg')
for face in ['officer.webp','column.webp']:
    shutil.copyfile(root/'game/public'/face, art/face)
shared = root/'Unreal/Content/Python'
units = runpy.run_path(str(shared/'pass_layout.py'))['column'](random.Random(1661))
formation = [[x*.01, y*.01, ['Guard','Scout','Captain'].index(name), squad]
             for name,(x,y,_),squad in sorted(units, key=lambda item: item[1])]
height = runpy.run_path(str(shared/'pass_surface.py'))['surface']
# Quarter-metre elevation grid in game space. Godot uses +Y up and -Z forward.
terrain = [[round(height(i*.25,-j*.25)[0], 5) for j in range(-64,65)] for i in range(-100,281)]
(art/'pass.json').write_text(json.dumps({'formation':formation,'ground':terrain,
         'materials':json.loads((art/'manifest.json').read_text())['materials']},separators=(',',':')))
