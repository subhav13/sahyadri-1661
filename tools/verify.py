"""Check the portable checkout using only the Python standard library."""
import ast
import hashlib
import json
import re
import subprocess
import sys
from pathlib import Path

root=Path(__file__).resolve().parents[1]

def require(value,message):
    if not value:
        raise SystemExit(message)

def sha(path):
    h=hashlib.sha256()
    with path.open('rb') as stream:
        for block in iter(lambda: stream.read(1024*1024), b''):
            h.update(block)
    return h.hexdigest()

if sys.flags.optimize:
    raise SystemExit('Use Python without -O so all import assertions run.')
for name in ['DEVIN.md','game/package-lock.json','game/src/combat.ts',
             'Unreal/Source/Sahyadri/PassMode.cpp','Blender/Sahyadri-Rig.blend',
             'Blender/Sahyadri-Cast.blend','game/reference/umberkhind.json']:
    require((root/name).is_file(),f'Missing {name}')
checks=json.loads((root/'tools/assets.json').read_text())
for f,digest in checks.items():
    target=root/f
    require(target.is_file() and sha(target)==digest,f'Missing or changed asset: {f}')
print(f'Hashed {len(checks)} source assets.',flush=True)
for folder in ['tools','Godot','game/scripts','game/art','Unreal/Content/Python']:
    for file in (root/folder).glob('*.py'):
        ast.parse(file.read_text(encoding='utf-8'),filename=str(file))
for page in [root/'README.md',root/'DEVIN.md',root/'Godot/README.md',*list((root/'docs').glob('*.md'))]:
    for link in re.findall(r'\]\(([^)]+)\)',page.read_text(encoding='utf-8')):
        if not link.startswith(('https://','http://','#')):
            require((page.parent/link.split('#')[0]).exists(),f'Broken link: {link}')
replay=json.loads((root/'game/reference/umberkhind.json').read_text())
require(replay['hz']==60 and replay['final']['result']=='win','Bad replay header')
frames=[e[0] for e in replay['commands']]
require(frames and frames==sorted(set(frames)) and 0<=frames[0]<=frames[-1]<replay['frames'],'Bad frame order')
subprocess.run([sys.executable,str(root/'Unreal/validate.py')],check=True)
print('Source, documentation and replay structure checked. Run npm run replay in game/ for the behavioural test.')
