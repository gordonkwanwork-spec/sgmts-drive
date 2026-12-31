import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {buildCastlePeakLightRail,castlePeakTrackFrames,castlePeakTrackGround} from '../city/castle-peak-light-rail.js';
import {removeLandsDTransportConflicts} from '../landsd-districts.js';
import {frameAt,networkMask,surfaceSampler} from '../street/network.js';

const {network}=JSON.parse(readFileSync(new URL('../../public/street/furniture.json',import.meta.url)));
const lightRail=buildCastlePeakLightRail(network);
const ballast=surfaceSampler([lightRail.getObjectByName('Light Rail ballast')]);
const rails=surfaceSampler([lightRail.getObjectByName('Light Rail steel')]);
const length=castlePeakTrackFrames.at(-1).d;
for(let d=.25;d<length-.25;d+=.47){
 const f=frameAt(castlePeakTrackFrames,d);
 const bed=ballast(f.x,f.z);
 assert(bed!=null&&Math.abs(bed-f.y-.12)<.03,'continuous ballast at '+d);
 for(const offset of [-2.4375,-1.0025,1.0025,2.4375]){
  const x=f.x+offset*f.lx,z=f.z+offset*f.lz,top=rails(x,z);
  assert(top!=null&&Math.abs(top-f.y-.3075)<.03,'continuous rail at '+d);
 }
 if(d>15&&d<length-15)assert(castlePeakTrackGround(f.x,f.z,f.y+8)<bed,'terrain clears the ballast');
}

// Both features share a sheet-local mesh. Only the one over the world-space road is excluded.
const localRoad={id:'test-street',pts:[[60,-50],[60,50]],preset:'local'};
const {overlapsCarriageway}=networkMask({roads:[localRoad]});
assert(overlapsCarriageway([[45,-2],[75,-2],[75,2],[45,2]]),'a road through the middle intersects the footprint');
const box=()=>new T.BoxGeometry(2,2,2);
const twoBuildings=new T.Mesh(mergeGeometries([box(),box().translate(20,0,0)]));
twoBuildings.userData={category:'building',features:[
 {id:'in-road',first:0,count:36,bounds:[-1,-1,-1,1,1,1]},
 {id:'beside-road',first:36,count:36,bounds:[19,-1,-1,21,1,1]}
]};
const tile=new T.Group();tile.position.x=60;tile.add(twoBuildings);
const removed=new Set();
removeLandsDTransportConflicts(tile,overlapsCarriageway,removed);
assert.deepEqual([...removed],['in-road']);
assert.deepEqual(twoBuildings.userData.features.map(({id,first})=>[id,first]),[['beside-road',0]]);
assert.equal(twoBuildings.geometry.index.count,36);
console.log('Castle Peak track continuity, terrain clearance and world-space building exclusion passed.');
