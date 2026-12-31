import assert from 'node:assert/strict';
import * as T from 'three';
import {serviceRoute} from '../phase2-service.js';
import {laneCoordinates} from '../street/drive-materials.js';
import {routeDistance,trimSurvey} from '../street/drive-visibility.js';

const route=serviceRoute(true),distance=routeDistance(route.sample,route.length);
const lanes=laneCoordinates(route),profile=new T.BufferAttribute(new Float32Array(8),4);
assert.equal(route.stops.length,10);
for(const stop of route.stops){
 const p=route.sample(stop.s);
 assert.equal(distance(p.x,p.z),0,stop.id+' must retain its foreground');
}
for(const s of [78,420,1370,2350,3700,4460,6490]){
 const p=route.sample(s),lat=route.laneOffset(s,1);
 const v=new T.Vector3(p.x+lat*p.lx,p.y,p.z+lat*p.lz);
 profile.array.fill(0);
 lanes(v,profile,0);
 assert(profile.getZ(0)+profile.getW(0)>2,'missing carriageway at '+s);
 assert(Math.abs(profile.getY(0))<.05,'wheel bands drifted at '+s);
 v.y-=6;
 lanes(v,profile,1);
 assert.equal(profile.getW(1),0,'wear leaked under deck at '+s);
}

// Sheet-local bounds, distant low-rise, visible skyline, shared feature IDs.
const root=new T.Group();
function feature(id,x,height,category='building'){
 const mesh=new T.Mesh(new T.BoxGeometry(5,height,5));
 mesh.position.x=x;
 mesh.userData={category,features:[{id,first:0,count:36,bounds:[-2.5,0,-2.5,2.5,height,2.5]}]};
 root.add(mesh);
 return mesh;
}
const far=feature('far',700,8),tower=feature('tower',700,80);
const shared=feature('shared',800,6);
feature('shared',50,6);
const bridge=feature('bridge',900,6,'rail');
assert.equal(trimSurvey(root,(x,z,r)=>Math.abs(x)-r),1);
assert.equal(far.parent,null);
for(const o of [tower,shared,bridge])assert.equal(o.parent,root);
console.log('Route visibility, survey trimming and service lane shading passed.');
