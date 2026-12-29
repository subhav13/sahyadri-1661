// Keep full source scans in Unreal. Produce lighter 3D geometry for the Godot trial.
import {MeshoptSimplifier as opt} from '../game/node_modules/meshoptimizer/meshopt_simplifier.js';
import fs from 'node:fs';
import path from 'node:path';
await opt.ready;
const input = process.argv[2];
for (const tree of ['tree_small_02', 'island_tree_01']) {
  const dir = path.join(input, tree);
  const metadata = path.join(dir, 'model.gltf');
  const doc = JSON.parse(fs.readFileSync(metadata));
  const file = path.join(dir, doc.buffers[0].uri);
  const bytes = fs.readFileSync(file);
  const blocks = [];
  let offset = 0;
  function view(i) {
    const item = doc.accessors[i], buf = doc.bufferViews[item.bufferView];
    const type = {5126: Float32Array, 5123: Uint16Array, 5125: Uint32Array}[item.componentType];
    const n = {SCALAR:1,VEC2:2,VEC3:3}[item.type];
    return new type(bytes.buffer,bytes.byteOffset+(buf.byteOffset||0)+(item.byteOffset||0),item.count*n);
  }
  function save(i, array, n) {
    const item = doc.accessors[i];
    const buf = doc.bufferViews[item.bufferView];
    item.componentType = array instanceof Float32Array ? 5126 : 5125;
    item.count = array.length / n;
    buf.byteOffset = offset;
    buf.byteLength = array.byteLength;
    if (item.min) {
      item.min = Array(n).fill(Infinity);
      item.max = Array(n).fill(-Infinity);
      array.forEach((v,k)=>{
        item.min[k%n] = Math.min(v,item.min[k%n]);
        item.max[k%n] = Math.max(v,item.max[k%n]);
      });
    }
    blocks.push(Buffer.from(array.buffer,array.byteOffset,array.byteLength));
    offset += array.byteLength;
  }
  for (const prim of doc.meshes[0].primitives) {
    const src = prim.attributes;
    const mat = doc.materials[prim.material];
    const pos = view(src.POSITION);
    const indices = new Uint32Array(view(prim.indices));
    if (mat.name.endsWith('_leaves')) {
      // Each cluster is a bent leaf at a real sample from the crown. Whole
      // leaf islands are too small for ordinary edge collapse at this LOD.
      const clusterCount = 2300;
      let seed = 1661;
      const random = () => ((seed = (Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
      const points=[], normals=[], uv=[], ids=[];
      const normal = view(src.NORMAL);
      for(let j=0;j<clusterCount;j++){
        const v = indices[Math.floor(random()*indices.length)]*3;
        const phi=random()*Math.PI*2, c=Math.cos(phi), s=Math.sin(phi);
        const r = .08+random()*.136;
        const rise = r*(random()-.4);
        const k = points.length/3;
        for(const [a,b,z] of [[-1,0,0],[0,.58,0],[1,0,0],[0,-.58,0],[0,0,.25]]) {
          points.push(pos[v]+r*(a*c-b*s),pos[v+1]+a*rise+z*r,pos[v+2]+r*(a*s+b*c));
          normals.push(normal[v],normal[v+1],normal[v+2]);
          uv.push(.5+a*.39,.5+b*.68);
        }
        for(let t=0;t<4;t++) ids.push(k+t,k+4,k+(t+1)%4);
      }
      save(src.POSITION,new Float32Array(points),3);
      save(src.NORMAL,new Float32Array(normals),3);
      for(const prop of Object.keys(src)) if(prop.startsWith('TEXCOORD'))save(src[prop],new Float32Array(uv),2);
      save(prim.indices,new Uint32Array(ids),1);
      delete mat.alphaCutoff;
      mat.alphaMode = 'OPAQUE';
    } else {
      const target = mat.name.endsWith('branches') ? 4200 : 3100;
      const [ix] = opt.simplify(indices,pos,3,target*3,0.06,['Permissive','Prune']);
      const [remap,count] = opt.compactMesh(ix);
      for(const [name, access] of Object.entries(src)){
        const attr = view(access);
        const n = name.startsWith("TEXCOORD")?2:3;
        const data = new Float32Array(count*n);
        for(let i=0;i<remap.length;i++) if(remap[i]<count) {
          for(let j=0;j<n;j++) data[remap[i]*n+j]=attr[i*n+j];
        }
        save(access,data,n);
      }
      save(prim.indices,ix,1);
    }
    console.log(mat.name, indices.length/3,'->',doc.accessors[prim.indices].count/3);
  }
  doc.buffers[0].byteLength = offset;
  fs.writeFileSync(file,Buffer.concat(blocks));
  fs.writeFileSync(metadata,JSON.stringify(doc));
}
