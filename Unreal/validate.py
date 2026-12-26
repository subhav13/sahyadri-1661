"""Offline checks for the source bundle. Run with standard Python before import."""
from pathlib import Path
import struct
import json
import ast
import urllib.parse
import wave

root = Path(__file__).resolve().parent
data = root / 'Import'
meta = json.loads((data / 'manifest.json').read_text())
project = json.loads((root / 'Sahyadri.uproject').read_text())
assert project['Modules'][0]['Name'] == 'Sahyadri'
assert len(meta['clips']) == 18 and meta['clips'][11] == 'fall'
ast.parse((root / 'Content/Python/build_pass.py').read_text(encoding='utf-8'))
for name in ['Officer','Guard','Scout','Captain','Cliff','Stone','Trunk','Grass','Fern','Standard','Matchlock','Cart']:
    path = data / (name + '.fbx')
    raw = path.read_bytes()
    assert raw.startswith(b'Kaydara FBX Binary'), path
    if name in ('Officer','Guard','Scout','Captain'):
        assert all(k in raw for k in [b'Root', b'Pelvis', b'Thigh_R', b'Thigh_L', b'AnimationCurve', b'Tulwar']), name
    print(name, 'FBX', struct.unpack_from('<I', raw, 23)[0])
for name in ['Birds','Breath','Cloth','Guard','Horn','Retreat','Ring','Shot','Steel','Step','Volley','Water']:
    with wave.open(str(data / 'Audio' / (name + '.wav')), 'rb') as cue:
        assert (cue.getnchannels(), cue.getsampwidth(), cue.getframerate()) == (1, 2, 44100), name
        assert cue.getnframes() > 0, name
for name in ['Cliff','Stone','Trunk','Grass','Fern','Trail','Metal','Hide','Cotton']:
    suffixes = ['N', 'R'] if name in ('Metal','Hide','Cotton') else ['N','D']
    if name == 'Trail':
        suffixes.append('R')
    for suffix in suffixes:
        path = data / (name+'_'+suffix+'.jpg')
        assert path.read_bytes().startswith(b'\xff\xd8'), path
for name in ['ColumnFace','OfficerFace']:
    assert name in meta['materials']
    assert (data/(name + '_D.jpg')).read_bytes().startswith(b'\xff\xd8')
for name in ['tree_small_02', 'island_tree_01']:
    path = data / name
    gltf = json.loads((path/'model.gltf').read_text())
    for item in gltf['buffers'] + gltf['images']:
        uri = path / urllib.parse.unquote(item['uri'])
        assert uri.is_file() and uri.stat().st_size >= item.get('byteLength', 1), uri
    print(name, 'all referenced files present')
print('Source and asset references checked. Compilation and editor import require Unreal Engine.')
