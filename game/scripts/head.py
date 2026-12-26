import sys,json,numpy as np,pathlib
file=pathlib.Path(sys.argv[1]);a=json.loads(file.read_text());buf=(file.parent/a['buffers'][0]['uri']).read_bytes()
def arr(i):
 ac=a['accessors'][i];v=a['bufferViews'][ac['bufferView']]
 return np.frombuffer(buf,dtype={5123:'uint16',5126:'float32',5125:'uint32'}[ac['componentType']],offset=v.get('byteOffset',0),count=ac['count']*(3 if ac['type']=='VEC3' else 1))
mesh=a['meshes'][-1]['primitives'][0]
p=arr(mesh['attributes']['POSITION']).reshape(-1,3);t=arr(mesh['indices']).reshape(-1,3)
t=t[(p[t][:,:,1]>1.505).all(axis=1)]
ids,ix=np.unique(t.flatten(),return_inverse=True)
v=(p[ids]-[0,1.6,0])*[-1.12,1.05,-1.19]
open('src/head.json','w').write(json.dumps([v.round(4).flatten().tolist(),ix.tolist()],separators=(',',':')))
