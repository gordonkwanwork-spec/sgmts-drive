import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {fileURLToPath} from 'node:url';
import {NodeIO} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {MeshoptDecoder} from 'meshoptimizer';
import {MeshBVH} from 'three-mesh-bvh';
import {LENGTH, sample as baseSample, roadSection as baseRoad, fromHK} from '../alignment.js';
import {buildPhase2Stations} from '../phase2-stations.js';
import {buildChungFuTile,inChungFuChannel,A10_STAIR_OPENING,CHUNG_FU_FOOTBRIDGE,TSW_NEIGHBOURS,TSW_STRIP_BOUNDS} from '../chung-fu-tile.js';
import {buildPhase2World} from '../phase2-world.js';
import {buildCastlePeakLightRail} from '../city/castle-peak-light-rail.js';
import {TIN_YING_RAMP,TIN_YING_UNDERPASS,TIN_WAH_LINKS,TIN_WAH_ROAD_LEVEL,tinYingRoad} from '../tin-ying.js';
import {frames,nearestOn} from '../street/network.js';
import {PHASE2_MAIN as main, PHASE2_BRANCH as branch, PHASE2_A9_LOOP as loop, PHASE2_A9_PLATFORMS as platforms, PHASE2_A9_PODIUM as podium,
 PHASE2_STOPS as stops, PHASE2_JUNCTION as fork} from '../phase2-alignment.js';

const near = (actual, expected, tolerance = .001) => {
 assert(Math.abs(actual - expected) < tolerance, `${actual} differs from ${expected}`);
};
function checkJoin(a, b, dir = 1) {
 for (const k of ['x', 'y', 'z', 'groundY']) near(a[k], b[k]);
 near(a.tx, b.tx * dir);
 near(a.tz, b.tz * dir);
 near(a.grade, b.grade * dir);
}

assert.deepEqual(stops.map(stop => stop.id), ['A8', 'A9', 'A10']);
checkJoin(baseSample(LENGTH), main.sample(main.start));
assert.deepEqual(main.roadSection(main.start), baseRoad(LENGTH));
checkJoin(main.sample(fork.s), branch.sample(0));
checkJoin(branch.sample(branch.length), loop.sample(0));
checkJoin(branch.sample(branch.length), loop.sample(loop.length), -1);
near(branch.laneOffset(branch.length), loop.laneOffset(0));
near(branch.laneOffset(branch.length, -1), -loop.laneOffset(loop.length));

for (const route of [main, branch, loop]) {
 for (let s = route.start + 2; s < route.length - 2; s += .5) {
  const a = route.sample(s-2), b = route.sample(s+2), p = route.sample(s);
  near(Math.hypot(p.tx,p.tz), 1);
  near((b.y-a.y)/4, p.grade, .004);
  assert(Math.abs(p.grade) < .07 && p.y >= p.groundY - .001);
  const turn = Math.abs(Math.atan2(a.tx*b.tz-a.tz*b.tx, a.tx*b.tx+a.tz*b.tz));
  assert(turn < 4/(route === loop ? 18 : 30), 'ART turns through continuous, drivable curves');
 }
 for (const stop of route.stops) {
  const a = route.sample(stop.s - stop.footprintLength/2);
  const b = route.sample(stop.s + stop.footprintLength/2);
  near(a.y, b.y);
  near(a.tx, b.tx);
  near(a.tz, b.tz);
  assert.equal(a.covered, stop.id === 'A9');
  assert.equal(b.elevated, stop.id !== 'A9');
  near(route.laneOffset(stop.s), stop.dockLateral);
  near(route.laneOffset(stop.s, -1), -stop.dockLateral);
  near(route.laneOffset(stop.s, 1, [stop.id]), stop.island ? stop.dockLateral : stop.runningLane);
 }
}
const [a8, a9, a10] = stops.map(stop => (stop.id === 'A9' ? loop : main).sample(stop.s));
assert(a8.z > a9.z && a9.x < fork.x);
for(let d=-48;d<=128;d+=2){
 const p=main.sample(stops[0].s+d);
 near(p.x,a8.x+d*a8.tx,.01);
 near(p.z,a8.z+d*a8.tz,.01);
}
assert(a9.tz > .65,'A9 faces south after the hairpin');
near(Math.hypot(a9.x-fork.x,a9.z-fork.z),251,4);
const approach=branch.sample(branch.length);
assert(approach.tx*a9.tx+approach.tz*a9.tz<-.999,'the approach reverses through 180 degrees');
for(let s=0;s<branch.length;s+=1){
 const f=branch.sample(s);
 near(f.tx,approach.tx);
 near(f.tz,approach.tz);
 assert(Math.abs(f.grade)<.037,'the straight descent remains below a 3.7% grade');
}
const roads=JSON.parse(readFileSync(new URL('../../public/street/furniture.json',import.meta.url), 'utf8')).network.roads;
const tinWahPlan=roads.find(road=>road.tinWahApproach),tinWah=frames(tinWahPlan);
function atEasting(route,x,start=0){
 let low=start,high=route.length;
 for(let i=0;i<30;i++){
  const distance=(low+high)/2;
  if(route.sample(distance).x<x)low=distance;else high=distance;
 }
 return route.sample((low+high)/2);
}
for(let x=385;x<=635;x+=5){
 const rail=atEasting(main,x,fork.s),{f:road}=nearestOn(tinWah,rail.x,rail.z);
 const offset=(rail.x-road.x)*road.tz-(rail.z-road.z)*road.tx;
 assert(offset>19&&offset<30,'the viaduct stays close alongside the north side of Tin Wah Road');
 assert(rail.tx*road.tx+rail.tz*road.tz>Math.cos(8*Math.PI/180),'the alignments remain nearly parallel');
}
const [northLink,southLink]=TIN_WAH_LINKS;
for(const link of TIN_WAH_LINKS){
 const entrance=link.sample(0),road=tinWah.at(-1);
 assert(entrance.tx*road.tx+entrance.tz*road.tz>.999,'the bridge approaches leave Tin Wah Road on its tangent');
}
const crossingX=atEasting(main,725,fork.s);
assert(crossingX.z>atEasting(northLink,crossingX.x).z&&crossingX.z<atEasting(southLink,crossingX.x).z,
 'the viaduct enters the gap between the two bridges before the river');
for(let t=0;t<=loop.length;t+=1){
 const f=loop.sample(t),w=loop.roadSection(t).right;
 for(const side of [-1,1]){
  const dx=f.x+side*w*f.lx-a9.x,dz=f.z+side*w*f.lz-a9.z;
  const x=-dx*a9.lx-dz*a9.lz,z=-dx*a9.tx-dz*a9.tz;
  assert(f.covered&&x>podium.left&&x<podium.right&&z>podium.south&&z<podium.north,'the full turning carriageway stays inside the podium');
 }
}
assert.deepEqual(platforms.map(p=>[p.line,p.number]),[[1,1],[1,2],[2,3],[2,4]]);
const a9Ground=buildPhase2Stations({stops:[stops[1]],sample:()=>a9});
const a9Point=(x,z)=>({x:a9.x-a9.lx*x-a9.tx*z,z:a9.z-a9.lz*x-a9.tz*z});
for(const {edge,back,side,s,line} of platforms){
 const sign=line===1?-side:side;
 near(loop.roadSection(s).right,stops[1].platformEdge);
 near(loop.boardingOffset(s,sign),sign*stops[1].dockLateral);
 near(loop.laneOffset(s,sign),sign*(line===1?stops[1].dockLateral:stops[1].runningLane));
 for(const z of [-40,0,40]){
  const road=loop.sample(s+(line===1?-z:z)),p=a9Point(edge,z);
  near(road.y,a9.y);
  near(p.x,road.x+sign*stops[1].platformEdge*road.lx);
  near(p.z,road.z+sign*stops[1].platformEdge*road.lz);
  const walk=a9Point((edge+back)/2,z);
  near(a9Ground.groundAt(walk.x,walk.z,a9.y+.32),a9.y+.32);
 }
}
const concourse=a9Point(21,0);
near(a9Ground.groundAt(concourse.x,concourse.z,a9.y+.32),a9.y+.32);
const median=fromHK(817590,835834.9);
near(a10.x,median.x);
near(a10.z,median.z);
assert(a10.elevated && a10.y-a10.groundY>8);
assert(inChungFuChannel(fromHK(817480,835834.9).x,a10.z));
assert(!inChungFuChannel(a10.x,a10.z));

await MeshoptDecoder.ready;
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.decoder':MeshoptDecoder});
async function landsdModel(asset){
 const doc=await io.read(fileURLToPath(new URL('../../public/assets/'+asset,import.meta.url)));
 const model=new T.Group();
 for(const node of doc.getRoot().listNodes()){
  const mesh=node.getMesh();
  if(!mesh)continue;
  const primitive=mesh.listPrimitives()[0],geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.BufferAttribute(primitive.getAttribute('POSITION').getArray(),3));
  geometry.setIndex(new T.BufferAttribute(primitive.getIndices().getArray(),1));
  const object=new T.Mesh(geometry,new T.MeshStandardMaterial({map:node.getExtras().category==='terrain'?new T.Texture():null}));
  object.userData=node.getExtras();
  object.name=node.getName();object.position.fromArray(node.getTranslation());model.add(object);
 }
 return model;
}
const model=await landsdModel('chung-fu.glb');
const neighbours=await Promise.all(TSW_NEIGHBOURS.map(async tile=>({...tile,source:await landsdModel(tile.asset)})));
const tile=buildChungFuTile(model,4,neighbours);
assert.deepEqual(tile.bounds,TSW_STRIP_BOUNDS);
for(const [e,n] of [[817640,836300],[817645,835100],[817925,834500]]){
 const p=fromHK(e,n),height=tile.landHeight(p.x,p.z);
 assert(Number.isFinite(height)&&inChungFuChannel(p.x,p.z));
 assert(Number.isNaN(tile.groundAt(p.x,p.z,height)));
}
for(const n of [836000,835400,834800])for(let e=817255;e<818000;e+=10){
 const {x,z}=fromHK(e,n);
 const before=tile.landHeight(x,z-.3),seam=tile.landHeight(x,z),after=tile.landHeight(x,z+.3);
 assert([before,seam,after].every(Number.isFinite),`terrain gap at E${e} N${n}`);
 assert(Math.abs(before-after)<1.3,`terrain height jump at E${e} N${n}`);
}
const routeScene=new T.Scene();
const tinYing=tinYingRoad(tile.landHeight);
const junctionFrame=tinYing.sample(TIN_YING_UNDERPASS.centre);
near(junctionFrame.y,TIN_YING_UNDERPASS.y);
const {root,groundAt,roadHeight,tinYingCut,roadLanes}=buildPhase2World(routeScene,{chungFu:tile,tinWahRoad:{F:tinWah,P:tinWahPlan}});
assert(tinYingCut.length>100);
// Check the actual collision mesh, including the abutments at both ends.
// Recovery paths on the north deck head east and the south deck heads west.
const lanes=roadLanes.slice(4);
assert.equal(lanes.length,14);
for(const [i,{pts}] of lanes.entries()){
 const east=i<8?i%4<2:i%2===1;
 assert.equal(pts[0].x<pts.at(-1).x,east);
 for(let j=1;j<pts.length;j++){
  const a=pts[j-1],b=pts[j],run=Math.hypot(b.x-a.x,b.z-a.z);
  assert(Math.abs(a.y-b.y)<run*.09,'bridge lane has a sudden change of grade');
  const x=(a.x+b.x)/2,z=(a.z+b.z)/2,y=(a.y+b.y)/2;
  const surface=roadHeight(x,z,y);
  assert(Number.isFinite(surface)&&Math.abs(surface-y)<.04,`lane ${i}, interval ${j} misses the deck`);
  const ground=tile.landHeight(x,z);
  assert(ground===null||ground<surface,'terrain buries the road surface');
 }
}
for(let i=0;i<4;i++){
 const a=lanes[i].pts[i<2?lanes[i].pts.length-1:0],b=lanes[i+4].pts[i<2?0:lanes[i+4].pts.length-1];
 assert(Math.hypot(a.x-b.x,a.z-b.z)<.01&&Math.abs(a.y-b.y)<.08,'Tin Wah link joins the surveyed deck');
}
const ramp=TIN_YING_RAMP;
for(let d=0;d<ramp.length;d+=.5){
 const p=ramp.sample(d);
 assert(Math.abs(p.grade)<.07);
 for(const offset of [-3.75,-1.9,0,1.9,3.75]){
  const ground=tile.landHeight(p.x+offset*p.lx,p.z+offset*p.lz);
  if(!Number.isFinite(ground))continue;
  assert(ground<=p.y+.02,`Tin Ying branch carriageway is buried at ${d} m, offset ${offset} m`);
  if(d>ramp.bridgeStart+5&&d<ramp.bridgeEnd-5){
   assert(p.y-ground>2.3,`Tin Ying branch girder obstructs the tributary at ${d} m`);
  }
 }
}
assert(root.getObjectByName('Tin Ying SGMTS ramp bridge abutment'));
const eastLane={x:junctionFrame.x-5.8*junctionFrame.lx,z:junctionFrame.z-5.8*junctionFrame.lz};
const low=roadHeight(eastLane.x,eastLane.z,TIN_YING_UNDERPASS.y);
const high=roadHeight(eastLane.x,eastLane.z,TIN_WAH_ROAD_LEVEL);
near(low,TIN_YING_UNDERPASS.y+.018,.03);
assert(high-.8-low>5.4,'both roads are selectable by height and Tin Ying clears the upper bridge structure');
assert(root.children.some(m=>m.name==='Tin Ying Road underpass retaining wall'));
assert(root.children.some(m=>m.name==='Tin Wah Road link box girder'));
const approachDeck=root.getObjectByName('Tin Wah Road west approach deck');
assert(approachDeck);
const approachBounds=new T.Box3().setFromObject(approachDeck);
assert(approachBounds.max.x-approachBounds.min.x>110);

routeScene.updateMatrixWorld(true);
const routeMeshes=root.children.filter(mesh=>mesh.isMesh&&/box girder|parapet|carriageway|Chung Fu viaduct pier|Chung Fu bearing head/.test(mesh.name));
const roadBridges=model.children.filter(mesh=>mesh.userData.category==='bridge');
assert.equal(roadBridges.length,2);
const linkAsphalt=routeMeshes.find(mesh=>mesh.name==='Tin Wah Road link carriageway');
for(const source of model.children){
 const sourceBounds=new T.Box3().setFromObject(source);
 const possible=routeMeshes.filter(mesh=>new T.Box3().setFromObject(mesh).intersectsBox(sourceBounds));
 if(!possible.length)continue;
 const bvh=new MeshBVH(source.geometry,{indirect:true}),inverse=source.matrixWorld.clone().invert();
 for(const mesh of possible){
  // Each new approach ties into the skewed end of its existing road bridge.
  if(/^Tin Wah Road (?:link |bridge carriageway)/.test(mesh.name)&&roadBridges.includes(source))continue;
  assert(!bvh.intersectsGeometry(mesh.geometry,inverse.clone().multiply(mesh.matrixWorld)),
   `${mesh.name} intersects ${source.name}`);
 }
}
assert(root.children.filter(mesh=>mesh.name==='Tin Wah Road bridge carriageway').length===2);
const seamRay=new T.Raycaster();
for(const link of TIN_WAH_LINKS){
 const end=link.sample(link.length);
 const deck=(surface,distance,lateral=0)=>{
  seamRay.set(new T.Vector3(end.x+end.tx*distance+end.lx*lateral,3,end.z+end.tz*distance+end.lz*lateral),
   new T.Vector3(0,-1,0));
  return seamRay.intersectObjects(surface,false)[0]?.point.y;
 };
 for(const lateral of [-3.5,0,3.5]){
  const approach=deck([linkAsphalt],-.25,lateral),bridge=deck(roadBridges,.25,lateral);
  assert(Number.isFinite(approach)&&Number.isFinite(bridge)&&Math.abs(approach-bridge)<.12,
   'the driveable surfaces meet across both lanes');
 }
 const rise=(deck(roadBridges,2)-deck(roadBridges,.25))/1.75;
 const approachRise=deck([linkAsphalt],-.25)-deck([linkAsphalt],-1.25);
 near(approachRise,rise,.013);
}
const roof=new T.Box3().setFromObject(model.children.find(mesh=>mesh.userData.landsd_id==='I176803580903063C0'));
assert(a10.y-2.3-roof.max.y>1.6,'tail-track girder clears the covered footbridge roof');
for(const mesh of model.children.filter(mesh=>mesh.userData.category==='bridge')){
 const sourceNear=new T.Box3().setFromObject(mesh);
 const north=sourceNear.max.z<median.z;
 const gap=north?median.z-sourceNear.max.z:sourceNear.min.z-median.z;
 assert(gap>4.3,'the full deck and parapets fit in plan between the road bridges');
}
const channel=fromHK(817480,835834.9);
assert(Number.isNaN(groundAt(channel.x,channel.z,-6.4)),'walking cannot step into the LandsD channel');
near(groundAt(channel.x,channel.z,a10.y),a10.y,.02);
const access=buildPhase2Stations({stops:[stops[2]],sample:()=>a10,terrainHeight:tile.landHeight});
assert.equal(access.lifts.length,3);
const [lift]=access.lifts;
assert.deepEqual(lift.landings.map(q=>q.label),['Concourse / 大堂','Platform / 月台']);
assert.deepEqual(access.lifts.map(lift=>lift.landings.length),[2,2,2]);
for(const lift of access.lifts)lift.landings.forEach((q,i)=>{
 near(access.groundAt(q.x,q.z,q.y),q.y);
 assert.equal(access.liftAt(q).to,lift.landings[lift.destinations[i]]);
});
for(const [low,high] of [[835814,835829],[835841,835856]]){
 const heights=[];
 for(let e=817558.4;e<=817561.6;e+=.4)for(let n=low;n<=high;n+=.4){
  const p=fromHK(e,n);heights.push(tile.landHeight(p.x,p.z));
 }
 assert(6.25-.30-Math.max(...heights)>5.4,'the road carriageway below each truss span has headroom');
}
near(access.groundAt(CHUNG_FU_FOOTBRIDGE.x,CHUNG_FU_FOOTBRIDGE.z,6.25),6.25);
const north=fromHK(817683.2,835872),south=fromHK(817683.2,835807);
near(access.groundAt(north.x,north.z,5.89),5.89);
near(access.groundAt(south.x,south.z,6.25),6.25);
const {wallSlide,collectSolids}=await import('../collision.js');
const {freezeStatic}=await import('../scene-freeze.js');
globalThis.window={};
routeScene.add(access.root);
for(const node of routeScene.children)freezeStatic(node);
collectSolids(routeScene,[]);
function walkFrom(start,startY,targets){
 const p={...start,y:startY};
 for(const target of targets){
  let i=0;
  while(Math.hypot(p.x-target.x,p.z-target.z)>.035&&i++<1200){
   const dx=target.x-p.x,dz=target.z-p.z,len=Math.hypot(dx,dz),scale=Math.min(.14,len)/len;
   const move=wallSlide(p,dx*scale,dz*scale);
   const x=p.x+move.x,z=p.z+move.z,y=access.groundAt(x,z,p.y)??groundAt(x,z,p.y);
   if(Number.isFinite(y)&&y<p.y+.22)Object.assign(p,{x,z,y});
  }
  assert(i<1200,'walking stalled at '+JSON.stringify(p)+' aiming for '+JSON.stringify(target));
 }
 return p;
}
const local=(x,z)=>({x:a10.x-z,z:a10.z+x});
const platform=lift.landings[1].y;
const westTop=local(0,3.6),westBottom=local(0,-12.8);
const upper=walkFrom(westBottom,6.25,[westTop]);
near(upper.y,platform,.03);
const lower=walkFrom(westTop,platform,[westBottom]);
near(lower.y,6.25,.03);
assert(stops[2].platformEdge-A10_STAIR_OPENING.half-.046>=2,'both sides of the stair guard have 2 m to the platform edge');
for(const side of [-1,1]){
 const path=walkFrom(local(side*2.1,-14),platform,[local(side*2.1,4)]);
 near(path.y,platform,.03);
}
const medianGround=local(-2.45,19);
assert.equal(access.groundAt(medianGround.x,medianGround.z,0),null,'the median has no ground walkway');
const westPortal=local(-1.98,6),junction=local(-1.98,30);
for(const n of [835866,835810]){
 const x=fromHK(0,n).z-a10.z;
 const stairTop=local(x,30);
 const base=local(x,15),floorY=tile.landHeight(base.x,base.z)+.14;
 const steps=Math.ceil((6.25-floorY)/.17),stairEnd=local(x,28.4-(steps-1)*.29-.81);
 const reached=walkFrom(westPortal,6.25,[junction,stairTop,stairEnd]);
 near(reached.y,floorY,.03);
 near(walkFrom(reached,reached.y,[stairTop,junction,westPortal]).y,6.25,.03);
}
const canopyRay=new T.Raycaster();
const stationMeshes=access.root.children[0].children.filter(mesh=>mesh.isMesh);
function concourseHit(x,y,z,direction,far,meshes=stationMeshes){
 const at=local(x,z);
 canopyRay.set(new T.Vector3(at.x,y,at.z),direction);
 canopyRay.far=far;
 return canopyRay.intersectObjects(meshes,false)[0];
}
const up=new T.Vector3(0,1,0),lowerRoof=concourseHit(2,8.8,-22,up,.4).object;
const platformEnd=stops[2].footprintLength/2;
for(const end of [-1,1]){
 const z=end*(platformEnd-.10);
 for(const side of [-1,1])assert(concourseHit(side*2.4,platform+2.3,z,up,1),`platform roof does not reach ${z}`);
 const crosshead=concourseHit(.62,platform+2.1,end*(platformEnd-3),up,.7);
 assert(crosshead&&crosshead.distance<.6,`missing end canopy support at ${z}`);
}
for(const z of [-32,-8,-4,0,2.7]){
 assert(!concourseHit(0,8.8,z,up,.4,[lowerRoof]),`lower roof crosses lift or stair at ${z}`);
 for(const side of [-1,1])assert(concourseHit(side*2,8.8,z,up,.4,[lowerRoof]),`uncovered bypass at ${z}`);
}
for(const side of [-1,1])for(const z of [-35.7,-22.2,-5.1,.6]){
 const towardsEdge=new T.Vector3(0,0,side);
 assert(concourseHit(side*2.7,7.95,z,towardsEdge,.4),`missing canopy post at ${z}`);
}
const rain=new T.LineBasicMaterial();
access.shelterRain(rain);
const shader={uniforms:{},vertexShader:'#include <project_vertex>',fragmentShader:'#include <clipping_planes_fragment>'};
rain.onBeforeCompile(shader);
const wet=shader.uniforms.a10Shelter.value.image.data;
const cover=(x,z)=>wet[Math.floor((z+100)*4)*336+Math.floor((x+42)*4)]/10-20+a10.y;
for(const [x,z,y] of [
 [0,0,platform],[0,-22,6.25],[2,-32,6.25],[-2,-3,6.25],
 [-1.98,21,6.25],[0,-67,6.25],[0,30,6.25],[-16,30,6.25],[15,30,6.25],
 [-31.1,21,2.5],[24.9,22,2.5],[-31.1,31.8,6.25],[24.9,31.8,6.25]
])assert(cover(x,z)>y+1.85,'continuous shelter at '+[x,z]);
const lead=CHUNG_FU_FOOTBRIDGE;
const reached=walkFrom(local(0,-39.5),6.25,[lead,north,south,lead,local(0,-39.5)]);
near(reached.y,6.25,.03);
const a8Access=buildPhase2Stations({stops:[stops[0]],sample:()=>a8,terrainHeight:groundAt});
const a8Station=a8Access.root.children[0],a8Outer=stops[0].platformEdge+stops[0].width;
assert.equal(a8Access.lifts.length,2,'both stair-and-lift towers remain');
a8Station.updateMatrixWorld(true);
const a8Point=(x,z)=>a8Station.localToWorld(new T.Vector3(x,0,z));
const a8StairX=a8Outer+1.09,a8BeltX=a8Outer+2.98,topZ=7.5-stops[0].footprintLength/2,bottomZ=topZ+64*.29;
for(const side of [-1,1])for(const x of [a8StairX,a8BeltX]){
 const high=a8Point(side*x,side*(topZ-1)),low=a8Point(side*x,side*(bottomZ+1));
 near(a8Access.groundAt(high.x,high.z,a8.y+.32),a8.y+.32);
 const lowY=a8Access.groundAt(low.x,low.z,a8.groundY+.2);
 assert(Number.isFinite(lowY)&&lowY<a8.y-7);
 let previous=lowY;
 for(let z=bottomZ;z>=topZ;z-=.08){
  const p=a8Point(side*x,side*z);
  const y=a8Access.groundAt(p.x,p.z,previous);
  assert(Number.isFinite(y)&&y>=previous-.01&&y-previous<.25,'continuous uphill access');
  previous=y;
 }
 near(previous,a8.y+.32,.1);
 const mid=a8Point(side*x,side*(bottomZ+topZ)/2);
 mid.y=a8Access.groundAt(mid.x,mid.z);
 const move=a8Access.escalatorAt(mid);
 if(x===a8BeltX)assert(move&&(move.x*a8.tx+move.z*a8.tz)*side>.4,'both escalators move uphill');
 else assert.equal(move,null,'stairs stay stationary');
}
const a8Treads=a8Station.getObjectByName('A8 uphill escalator step guidance');
const handrails=a8Station.children.filter(mesh=>mesh.name==='A8 moving escalator handrail');
assert.equal(handrails.length,4);
const steel=a8Station.getObjectByName('A8 stainless escalator sides');
assert(steel.material.metalness>=.6&&!steel.material.transparent);
assert(a8Station.getObjectByName('A8 stair parapets'));
const phase=handrails[0].material.map.offset.x;
const treadMatrix=new T.Matrix4();
a8Treads.getMatrixAt(1,treadMatrix);
const stepBefore=new T.Vector3().setFromMatrixPosition(treadMatrix);
a8Access.animateEscalator(.2);
for(const handrail of handrails)assert.notEqual(handrail.material.map.offset.x,phase,'handrail circulates');
a8Treads.getMatrixAt(1,treadMatrix);
const stepAfter=new T.Vector3().setFromMatrixPosition(treadMatrix);
assert(stepAfter.y>stepBefore.y&&stepAfter.z<stepBefore.z,'escalator treads animate uphill');
const a8Rain=new T.LineBasicMaterial(),a8Shader={uniforms:{},vertexShader:'#include <project_vertex>',fragmentShader:'#include <clipping_planes_fragment>'};
a8Access.shelterRain(a8Rain);a8Rain.onBeforeCompile(a8Shader);
const a8Roof=a8Shader.uniforms.a8Shelter.value.image.data;
for(const side of [-1,1])for(const x of [side*a8StairX,side*a8BeltX])for(const z of [topZ-1,topZ+2,bottomZ-2,bottomZ+1].map(z=>side*z)){
 const roofY=a8Roof[Math.floor((z+100)*4)*336+Math.floor((x+42)*4)]/10-20+a8.y;
 const p=a8Point(x,z);
 assert(roofY-a8Access.groundAt(p.x,p.z)>2.3,'A8 flight and landings are covered');
}
const railInfrastructure=await landsdModel('landsd-infrastructure.glb');
const naiWaiBridge=railInfrastructure.children.find(mesh=>mesh.userData.features?.some(feature=>feature.id==='I166703159503063C0'));
const lightRail=buildCastlePeakLightRail({roads});
railInfrastructure.updateMatrixWorld(true);
lightRail.updateMatrixWorld(true);
const catenary=lightRail.getObjectByName('Light Rail posts');
const bridgeGeometry=new MeshBVH(naiWaiBridge.geometry,{indirect:true});
const wireGeometry=new MeshBVH(catenary.geometry,{indirect:true});
const wireToBridge=naiWaiBridge.matrixWorld.clone().invert().multiply(catenary.matrixWorld);
assert(!bridgeGeometry.bvhcast(wireGeometry,wireToBridge,{intersectsTriangles:(bridge,wire)=>bridge.intersectsTriangle(wire)}),
 'the continuous light rail contact wires clear the Nai Wai footbridge');
console.log('Phase 2 and Chung Fu stairs, bridge routes, lift landings and mesh clearances passed.');
