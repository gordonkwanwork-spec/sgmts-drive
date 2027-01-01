// What stands behind something is not drawn from the recorded stretch of line; everything is, away from it (src/unseen.js, view-schedule.js).
import assert from 'node:assert/strict';
import * as T from 'three';
import {createSight,CELL} from '../unseen.js';
import {detailCull,UNSEEN} from '../view-schedule.js';
const scene=new T.Scene(),block=(name,x,z)=>{const m=new T.Mesh(new T.BoxGeometry(10,10,10),new T.MeshStandardMaterial());m.name=name;m.position.set(x,5,z);m.updateMatrixWorld();m.matrixAutoUpdate=false;scene.add(m);return m;};
const front=block('front',600,10),behind=block('behind',700,10),stranger=block('not recorded',800,10),beside=block('beside',60,10);
let kept=null;const kit=new T.Group();kit.userData={pieces:8,keep:f=>{kept=[...Array(8).keys()].filter(f);return 5;},recs:[{}]};
const cell=(x,z)=>(Math.floor(x/CELL)+2048)*4096+Math.floor(z/CELL)+2048,name=n=>n+'|24|36|#1';
// Two stretches, each from the ground and from the air. The far one sees `behind` too.
const record={pieces:8,kit:Uint8Array.of(0b101),names:['front','behind','beside'].map(name),line:Float32Array.of(0,0,0,0, 200,0,0,1),bytes:1,bits:Uint8Array.of(0b001,0b011,0b1011,0b011),owner:Uint32Array.of(1,2,3,60000),cell:Uint32Array.of(cell(600,10),cell(700,10),cell(60,10),0)};
assert.equal(createSight(scene,new Set(),{userData:{...kit.userData,pieces:9}},record),null,'a record of another city is not used');
assert.equal(createSight(scene,new Set(),kit,null),null);
const sight=createSight(scene,new Set(),kit,record);assert.deepEqual(kept,[0,2]);
const cull=detailCull(scene,false,sight),on=m=>m.layers.mask!==UNSEEN,eye=new T.Vector3(0,3,0);
cull(eye);assert(on(front)&&!on(behind));assert(on(stranger),'what the record does not know stays');assert(on(beside),'nothing close by goes');
assert(kit.userData.recs[0].off&&!sight.ground(700,10)&&sight.ground(600,10));
cull(new T.Vector3(200,3,0));assert(on(behind)&&!kit.userData.recs[0].off,'the next stretch');
cull(eye);assert(!on(behind));cull(new T.Vector3(0,72,0));assert(on(behind),'from the air');
cull(eye);cull(new T.Vector3(0,3,60));for(const m of [front,behind,stranger,beside])assert(on(m),'away from the line everything is drawn');
assert(!sight.on&&sight.ground(5000,5000));
console.log('Unseen things: ok');
