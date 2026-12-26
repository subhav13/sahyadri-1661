"""Update the source-asset ledger only after reviewing new assets and credits."""
from pathlib import Path
import hashlib
import re
import json
root = Path(__file__).resolve().parents[1]
folders = ['Blender','game/public','game/src/assets','Unreal/Import']
files = [p for d in folders for p in (root/d).rglob('*') if p.is_file() and not re.fullmatch(r'\.blend[0-9]+', p.suffix)]
files.extend([root/'game/art/landmarks.json', root/'game/src/head.json', root/'game/src/motion.json'])
assets = {p.relative_to(root).as_posix():hashlib.sha256(p.read_bytes()).hexdigest() for p in files}
(root/'tools/assets.json').write_text(json.dumps(assets,indent=2,sort_keys=True)+'\n', encoding='utf-8')
print(len(files),'assets indexed. Review git diff and credits before committing.')
