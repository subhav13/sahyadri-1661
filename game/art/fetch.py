import pathlib,json,subprocess,concurrent.futures,hashlib
P=pathlib.Path
import os
os.chdir(P(__file__).resolve().parent)
def get_json(url):
 return json.loads(subprocess.check_output(['curl','-fsSL','--retry','2',url]))
catalog={**get_json('https://api.polyhaven.com/assets?t=textures'), **get_json('https://api.polyhaven.com/assets?t=models')}
subprocess.run(['curl','-fsSL','https://polyhaven.com/license','-o','license'],check=True)
def fetch(pair):
 path,desc=pair
 assert 'zero/1.0' in P("license").read_text()
 path=P(path);path.parent.mkdir(parents=True,exist_ok=True)
 for i in range(2):
  if path.exists() and hashlib.md5(path.read_bytes()).hexdigest()==desc["md5"]:return
  subprocess.call(['curl','-fsSL','--max-time','180',desc['url'],'-o',str(path)])
 if not path.exists() or hashlib.md5(path.read_bytes()).hexdigest()!=desc["md5"]:print("Failed",path)
def get(name):
 d=json.loads(subprocess.check_output(['curl','-fsSL','--retry','1','https://api.polyhaven.com/files/'+name]))
 info=catalog[name];files=[]
 if info['type']==2:
  asset=d['gltf']['1k']['gltf']
  files=[(name+'/model.gltf',asset)]+[(name+'/'+s,t) for s,t in asset['include'].items()]
 else:
  for k in ['Diffuse','nor_gl','Rough']:
   a=d.get(k,{}).get('1k',{}).get('jpg')
   if a:files.append(('maps/'+name+'_'+k+'.jpg',a))
 print(name,sum(f[1]['size'] for f in files)//1000,'kb',flush=True)
 with open('sources','a') as f:f.write('* ['+info['name']+'](https://polyhaven.com/a/'+name+') by '+', '.join(info['authors'])+'\n')
 return files
with concurrent.futures.ThreadPoolExecutor(9) as p:
 files=sum(p.map(get,'brown_mud_03 brown_leather quatrefoil_jacquard_fabric rusty_metal_03 forest_ground_05 mossy_rock rock_face_03 grass_medium_01 fern_02 tree_small_02 dead_tree_trunk_02 namaqualand_cliff_01 rock_moss_set_01 island_tree_01'.split()),[])
 list(p.map(fetch,files))
