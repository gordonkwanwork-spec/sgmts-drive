// The ready-made trees (public/trees): every shape is whole, about a metre tall and inside the crown it was planted for.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {SPECIES} from '../street/leaf-trees.js';
const dir=new URL('../../public/trees/',import.meta.url),{trees}=JSON.parse(fs.readFileSync(new URL('feature-trees.json',dir))),file=fs.readFileSync(new URL('feature-trees.bin',dir)),bin=file.buffer.slice(file.byteOffset,file.byteOffset+file.length);
assert.deepEqual(Object.keys(trees).sort(),['bauhinia','chinese banyan','flame tree','golden trumpet']);
for(const [kind,{id,shapes}] of Object.entries(trees)){
 const species=SPECIES.find(s=>s.id===kind);assert.ok(species?.grown||kind==='chinese banyan',kind);
 for(const part of ['leaf','bark'])assert.ok(fs.existsSync(new URL(`${id}-${part}.webp`,dir)));
 assert.equal(shapes.length,2);
 shapes.forEach((s,i)=>{assert.equal(s.r,species.near[i][1].r??species.r,kind+' crown');
  for(const p of [s.leaf,s.bark,s.mid.leaf,s.mid.bark]){
   const pos=new Int16Array(bin,...p.position),index=new (p.wide?Uint32Array:Uint16Array)(bin,...p.index),n=pos.length/4;
   assert.equal(p.uv[1],n*2);assert.equal(p.normal[1],n*4);assert.equal(p.color[1],n*4);assert.ok(index.every(k=>k<n));
   for(let k=0;k<pos.length;k+=4){assert.ok(Math.hypot(pos[k],pos[k+2])/32767<=s.r*1.23,kind+' reaches past its crown');assert.ok(pos[k+1]/32767<=1.02);}
  }
  assert.ok(s.mid.leaf.triangles+s.mid.bark.triangles<3000&&s.leaf.triangles+s.bark.triangles<22000,kind+' weight');});
}
console.log('Feature trees whole and inside their crowns.');
