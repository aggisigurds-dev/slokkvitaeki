import { NodeIO, getBounds } from '@gltf-transform/core'; import { ALL_EXTENSIONS } from '@gltf-transform/extensions'; import { MeshoptDecoder } from 'meshoptimizer'; import fs from 'node:fs';
await MeshoptDecoder.ready; const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.decoder':MeshoptDecoder});
const u={}; for(const f of fs.readdirSync('../../vef').filter(f=>f.endsWith('.glb'))){const d=await io.read('../../vef/'+f),b=getBounds(d.getRoot().listScenes()[0]);let t=0,n=0;for(const m of d.getRoot().listMeshes())for(const p of m.listPrimitives()){n++;t+=(p.getIndices()?.getCount()??p.getAttribute('POSITION').getCount())/3;}
u[f.slice(0,-4)]=[b.min.map(x=>+x.toFixed(2)),b.max.map(x=>+x.toFixed(2)),Math.round(t),n,d.getRoot().listMaterials().map(m=>m.getName().slice(0,10)).join(',')];}
for(const[k,v]of Object.entries(u))console.log(k,JSON.stringify(v[0]),JSON.stringify(v[1]),v[2]+' þríh',v[3],v[4]);
