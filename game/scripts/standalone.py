"""Bundle Vite output as a file that also works without an HTTP origin."""
from pathlib import Path
import base64
import re
import sys

def bundle(p):
    s=(p/'index.html').read_text()
    s=s.replace("</head>","<!--\n"+(Path(__file__).resolve().parents[2]/"LICENSE").read_text()+"\n"+(p/"THREE-LICENSE.txt").read_text()+"\n-->\n</head>")
    def embed_script(m):
        source=(p/m[1]).read_text().replace('</script>','<\\/script>')
        # Vite emits mesh URLs relative to the JS chunk, even with base=./.
        for mesh in sorted((p/m[1]).parent.glob("*.mesh")):
            encoded = base64.b64encode(mesh.read_bytes()).decode()
            source = source.replace(mesh.name, "data:application/octet-stream;base64,"+encoded)
        if '.mesh`' in source: raise ValueError('Unresolved external mesh')
        return '<script type="module">'+source+'</script>'
    s=re.sub(r'<script[^>]+src="([^"]+)"></script>',embed_script,s)
    s=re.sub(r'<link rel="stylesheet"[^>]+href="([^"]+)">',lambda m:'<style>'+(p/m[1]).read_text()+'</style>',s)
    return re.sub(r'\./[\w-]+\.webp',lambda m:'data:image/webp;base64,'+base64.b64encode((p/m[0]).read_bytes()).decode(),s)
if __name__=='__main__':
    Path(sys.argv[1] if len(sys.argv)>1 else 'Sahyadri.html').write_text(bundle(Path('dist')))
