import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {doorLeafPose} from '../operating.js';
import {fitTramBellows} from '../tram-bellows.js';
import {untexturedGLB} from './glb-geometry.js';

// 29 Sep 2026: split plug doors must leave the whole doorway clear; wheels sit under raised podiums or the cab floor.
const bytes=readFileSync('public/assets/art.glb');
const root=(await new GLTFLoader().parseAsync(untexturedGLB(bytes),'')).scene;
root.updateMatrixWorld(true);
const doors=[],leafMeshes=new Set(),solids=[];
root.traverse(n=>{if(/_door_(left|right)_[01]$/.test(n.name))doors.push(n);});
for(const d of doors)for(const l of d.children)l.traverse(m=>{if(m.isMesh)leafMeshes.add(m);});
root.traverse(n=>{if(n.isMesh&&!leafMeshes.has(n)&&!/_wheel_/.test(n.name))solids.push(n);});
assert.equal(doors.length,12,'Four doorways per section');
const ray=new T.Raycaster(),HALF=.535;

for(const d of doors){
 const leaves=d.children.filter(c=>/_leaf_[ab]$/.test(c.name));
 assert.equal(leaves.length,2,d.name+' has two leaves');
 const c=d.getWorldPosition(new T.Vector3()),out=Math.sign(c.x);
 // Horizontal rays through the doorway, from outside to 0.4 m inside the lining, hit nothing but the leaves.
 for(const z of [.75,1.2,1.7,2.2,2.5])for(const dz of [-.45,-.2,0,.2,.45]){
  ray.set(new T.Vector3(out*1.8,z,c.z+dz),new T.Vector3(-out,0,0));ray.far=1.8-.8;
  const hit=ray.intersectObjects(solids,false)[0];
  assert(!hit,`${d.name} obstructed by ${hit?.object.name} at height ${z}`);
 }
 const box=l=>new T.Box3().setFromObject(l);
 // Closed: the two leaves span the opening. Open: both clear it completely.
 const closed=box(leaves[0]).union(box(leaves[1]));
 assert(closed.min.z<=c.z-HALF+.005&&closed.max.z>=c.z+HALF-.005,d.name+' closed leaves cover the doorway');
 const {out:o,slide}=doorLeafPose(1);
 for(const l of leaves){const b=l.position.clone();l.position.x+=out*o;l.position.z+=Math.sign(b.z)*slide;l.updateMatrixWorld(true);
  const bb=box(l);assert(bb.max.z<=c.z-HALF+.001||bb.min.z>=c.z+HALF-.001,`${l.name} open leaf clears the doorway`);
  assert(out*bb.min.x>1.3||out*bb.max.x>1.36,`${l.name} slides outside the bodyside`);l.position.copy(b);l.updateMatrixWorld(true);}
}

// Every wheel is covered inside by a podium, seat or the raised cab floor/housing above the tyre.
let wheels=0;
root.traverse(n=>{if(!n.isMesh||!/_wheel_(left|right)_[01]$/.test(n.name))return;wheels++;
 const w=n.getWorldPosition(new T.Vector3()),side=Math.sign(w.x);
 for(const dz of [-.35,0,.35]){ray.set(new T.Vector3(side*1.08,2.4,w.z+dz),new T.Vector3(0,-1,0));ray.far=2;
  const hit=ray.intersectObjects(solids,false)[0];assert(hit&&hit.point.y>=.98,`${n.name} needs a raised cover, hit ${hit?.object.name} at ${hit?.point.y.toFixed(2)}`);}
});
assert.equal(wheels,12);
console.log('art interior: 12 doorways clear, 24 leaves, 12 wheels covered');

// Test both joints against the actual bodyshell, through straight, curved and graded poses.
const sections=['section_front','section_mid','section_rear'].map(name=>root.getObjectByName(name));
const bellows=sections.slice(0,2).map(g=>g.getObjectByName(g.name+'_rubber'));
const original=bellows.map(m=>m.geometry.attributes.position);
const updateBellows=fitTramBellows(sections);
const shell=sections.flatMap(g=>g.children.filter(m=>/^(body_|glass$)/.test(m.material?.name)));
for(const angle of [0,.42,-.42,.65,-.65]){
 sections[1].rotation.set(.10*Math.sign(angle),angle,0,'YXZ');
 sections[2].rotation.set(-.06*Math.sign(angle),angle*.15,0,'YXZ');
 for(let i=1;i<sections.length;i++){
  const a=sections[i-1],b=sections[i];
  b.position.add(a.localToWorld(new T.Vector3(0,.9,5.3)).sub(b.localToWorld(new T.Vector3(0,.9,-5.3))));
 }
 updateBellows();
 root.updateMatrixWorld(true);
 bellows.forEach((mesh,i)=>{
  const actual=mesh.geometry.attributes.position;
  assert.notEqual(actual,original[i],'Fleet instances can bend independently');
  for(let j=0;j<actual.count;j++){
   const z=original[i].getZ(j);
   const start=Math.abs(z-5)<1e-5;
   if(!start&&Math.abs(z-5.6)>1e-5)continue;
   const mouth=sections[i+(start?0:1)].worldToLocal(mesh.localToWorld(new T.Vector3().fromBufferAttribute(actual,j)));
   assert(Math.abs(mouth.z-(start?4.975:-4.975))<1e-5,'Both bellows mouths overlap their own car');
  }
  const section=sections[i];
  for(const z of [4.96,5.05,5.18,5.3,5.42,5.55,5.64]){
   for(const [x,y] of [[1,0],[-1,0],[0,1]]){
    ray.set(section.localToWorld(new T.Vector3(0,1.8,z)),new T.Vector3(x,y,0).transformDirection(section.matrixWorld));ray.far=2.2;
    assert(ray.intersectObjects([...shell,...bellows],false).length,`Open joint ${i} at z=${z}, yaw=${angle}`);
   }
  }
 });
}
console.log('Both articulated joints cover the sides and roof on straight, turning and graded sections.');
