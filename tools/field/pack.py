"""Embed the local Wasm build, source and original mono audio into a transportable page."""
import base64
import json
from pathlib import Path

field = Path(__file__).resolve().parent
root = field.parents[1]
out = root / 'output'
audio = {p.stem: base64.b64encode(p.read_bytes()).decode()
         for p in (root / 'Unreal/Import/Audio').glob('*.wav')}
template = (field / 'index.html').read_text()
for token, body in [('ENGINE', (out / 'engine.cjs').read_text()), ('AUDIO', json.dumps(audio)),
                    ('RENDER', (field / 'render.cjs').read_text()), ('BOOT', (field / 'boot.js').read_text())]:
    template = template.replace('/* ' + token + ' */', body)
(out / 'FirstLight.html').write_text(template, encoding='utf-8')
