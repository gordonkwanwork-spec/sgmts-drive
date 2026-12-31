import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import * as T from 'three';
import {loadModernKit,renderModernBuildings} from '../city/kit/hk-modern.js';
import {loadSplat,createSplatMesh,setSplatsVisibleForFeed} from '../splat-lite.js';
import {cityPlots,dataDigest} from '../city/plots-headless.js';
import {junctions} from '../street/network.js';
import {fieldLevel,renderedGround} from '../environment.js';
import {LENGTH,PATH,sample} from '../alignment.js';
import {addSolidRoot,castSolid} from '../collision.js';
import {cabSchedule,reflectionSchedule,renderViews,reflectionCull,detailCull,detailReach,UNSEEN} from '../view-schedule.js';
import {freezeStatic,skipWhenHidden} from '../scene-freeze.js';
import {sweptKerbs} from '../street/kerbs.js';
import {withoutLandsDRoads} from '../landsd-districts.js';
import {nearestSegment,segmentBlocks} from '../polyline-search.js';

// The fast index still chooses the same segment and fraction, including at
// repeated vertices and when a chainage hint excludes the closest segment.
{
 const tree=segmentBlocks(PATH);
 for(let s=0;s<=LENGTH;s+=61){
  const p=sample(s);
  for(const lateral of [-310,0,285])for(const hint of [undefined,s,s-80]){
   const x=p.x+p.lx*lateral,z=p.z+p.lz*lateral;
   let index=-1,fraction=0,distanceSq=Infinity;
   for(let i=0;i<PATH.length-1;i++){
    const a=PATH[i],b=PATH[i+1];
    if(Number.isFinite(hint)&&(b.s<hint-100||a.s>hint+100))continue;
    const dx=b.x-a.x,dz=b.z-a.z;
    const t=Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz||1)));
    const distance=(x-a.x-t*dx)**2+(z-a.z-t*dz)**2;
    if(distance<distanceSq){distanceSq=distance;fraction=t;index=i;}
   }
   assert.deepEqual(nearestSegment(PATH,tree,x,z,hint),{index,fraction,distanceSq});
  }
 }
}

{
 const path=s=>({x:s,z:0,nx:0,nz:1,y:.15,base:0});
 const full=sweptKerbs(12,path),compact=sweptKerbs(12,path,{compact:true});
 const faces=parts=>parts.reduce((n,g)=>n+g.index.count/3,0);
 assert(faces(compact)<faces(full)*.42,'compact street kerbs keep detailed joints with fewer triangles');
 for(let i=0;i<full.length;i++){
  full[i].computeBoundingBox();compact[i].computeBoundingBox();
  assert(full[i].boundingBox.equals(compact[i].boundingBox),'render optimization keeps the kerb envelope');
 }
}


// 1. hk-modern: spatial 320 m shell chunking, shadow/feed/cube camera guards, and per-frame dedup.
{
 await loadModernKit({url:'missing-kit.glb'});
 const poly=(x,z)=>[{x:x-22,z:z-22},{x:x+22,z:z-22},{x:x+22,z:z+22},{x:x-22,z:z+22}];
 const sites=[
  {id:'s0',poly:poly(100,100),yaw:0,modern:'private-cross',seed:1},
  {id:'s1',poly:poly(500,100),yaw:0,modern:'private-cross',seed:2},
  {id:'s2',poly:poly(100,500),yaw:0,modern:'private-cross',seed:3},
  {id:'s3',poly:poly(500,500),yaw:0,modern:'private-cross',seed:4},
 ];
 for(const [i,site] of sites.entries())site.y=3+i;
 const root=renderModernBuildings(sites,{near:120});
 await root.userData.ready;
 const live=renderModernBuildings(sites,{near:120,staticCity:true});
 await live.userData.ready;
 assert.deepEqual(live.userData.sink.shells,root.userData.sink.shells);
 assert.deepEqual(live.userData.mallBridges,root.userData.mallBridges);
 assert.deepEqual(live.userData.stats(),root.userData.stats());
 root.updateMatrixWorld(true);
 const shells=root.children.filter(c=>c.name==='Modern shells');
 assert.equal(shells.length,4,'expected 4 spatial 320 m shell chunks');

 const scene=new T.Scene();
 const cam=new T.PerspectiveCamera(48,16/9,0.5,1600);
 cam.position.set(100,5,130);
 cam.lookAt(100,5,100);
 cam.updateMatrixWorld(true);
 cam.matrixWorldInverse.copy(cam.matrixWorld).invert();
 const info={render:{frame:1}};
 shells[0].onBeforeRender({info},scene,cam);
 const nearAtOrigin=root.userData.recs.map(r=>r.near);
 assert.ok(nearAtOrigin[0],'site at (100,100) should be near');
 assert.ok(!nearAtOrigin.at(-1),'site at (500,500) should start far');

 // Shadow, feed, and cube cameras must not recompute LOD when placed elsewhere.
 const farCam=new T.PerspectiveCamera(48,16/9,0.5,1600);
 farCam.position.set(500,5,530);
 farCam.lookAt(500,5,500);
 farCam.updateMatrixWorld(true);
 farCam.matrixWorldInverse.copy(farCam.matrixWorld).invert();

 const shadowCam=new T.OrthographicCamera(-50,50,50,-50,1,200);
 shadowCam.position.copy(farCam.position);
 shadowCam.updateMatrixWorld(true);
 shadowCam.matrixWorldInverse.copy(shadowCam.matrixWorld).invert();
 shells[0].onBeforeRender({info:{render:{frame:2}}},scene,shadowCam);
 assert.deepEqual(root.userData.recs.map(r=>r.near),nearAtOrigin);

 const feedCam=farCam.clone();
 feedCam.userData.isFeed=true;
 shells[0].onBeforeRender({info:{render:{frame:3}}},scene,feedCam);
 assert.deepEqual(root.userData.recs.map(r=>r.near),nearAtOrigin);

 const cubeWrap=new T.CubeCamera(1,100,new T.WebGLCubeRenderTarget(8));
 const cubeCam=farCam.clone();
 cubeWrap.add(cubeCam);
 shells[0].onBeforeRender({info:{render:{frame:4}}},scene,cubeCam);
 assert.deepEqual(root.userData.recs.map(r=>r.near),nearAtOrigin);

 // Second shell on same frame=1 is deduplicated (does not recompute LOD for moved camera).
 shells[1].onBeforeRender({info},scene,farCam);
 assert.deepEqual(root.userData.recs.map(r=>r.near),nearAtOrigin);

 // Next frame=5 allows update so (400,400) flips near.
 shells[1].onBeforeRender({info:{render:{frame:5}}},scene,farCam);
 assert.ok(root.userData.recs.some((r,i)=>r.near!==nearAtOrigin[i]),'expected LOD update on new frame');
}

// 2. splat-lite: compact textures, ArrayBuffer GC safety, sync sort & feed camera hiding.
{
 const origFetch=globalThis.fetch;
 let data;
 try{
  const bytes=await readFile(new URL('../../public/assets/a1-lion.gsplat',import.meta.url));
  globalThis.fetch=async()=>({arrayBuffer:async()=>bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength)});
  data=await loadSplat('a1-lion.gsplat');
 }finally{
  globalThis.fetch=origFetch;
 }
 assert.equal(data.ordered,true);
 assert.equal(data.n,50000);
 assert.equal(data.pos.buffer.byteLength,data.n*12,'pos must not retain entire fetched ArrayBuffer');
 assert.ok(data.textures[0] instanceof Float32Array);
 assert.ok(data.textures[1] instanceof Uint16Array);
 assert.ok(data.textures[2] instanceof Uint16Array);
 assert.ok(data.textures[3] instanceof Uint8Array);

 const mesh=createSplatMesh(data,{center:new T.Vector3(0,0.9,0),radius:1.4});
 assert.equal(mesh.material.uniforms.tA.value.type,T.FloatType);
 assert.equal(mesh.material.uniforms.tB.value.type,T.HalfFloatType);
 assert.equal(mesh.material.uniforms.tC.value.type,T.HalfFloatType);
 assert.equal(mesh.material.uniforms.tD.value.type,T.UnsignedByteType);

 const scene=new T.Scene();
 scene.add(mesh);
 mesh.updateMatrixWorld(true);
 const fakeRenderer={getDrawingBufferSize:v=>v.set(1280,720)};
 const orderAttr=mesh.geometry.attributes.order;

 const ortho=new T.OrthographicCamera(-10,10,10,-10,0.1,100);
 ortho.updateMatrixWorld(true);
 mesh.onBeforeRender(fakeRenderer,scene,ortho);
 assert.equal(orderAttr.updateRanges.length,0);

 const feed=new T.PerspectiveCamera(60,16/9,0.2,140);
 feed.userData.isFeed=true;
 feed.updateMatrixWorld(true);
 mesh.onBeforeRender(fakeRenderer,scene,feed);
 assert.equal(orderAttr.updateRanges.length,0);

 const persp=new T.PerspectiveCamera(48,16/9,0.2,500);
 persp.position.set(0,1.5,5);
 persp.lookAt(0,0.9,0);
 persp.updateMatrixWorld(true);
 mesh.onBeforeRender(fakeRenderer,scene,persp);
 assert.equal(orderAttr.updateRanges.length,1);
 const m=mesh.geometry.instanceCount;
 assert.equal(m,data.n);
 assert.equal(orderAttr.updateRanges[0].count,m);

 setSplatsVisibleForFeed(true);
 assert.equal(mesh.visible,false);
 setSplatsVisibleForFeed(false);
 assert.equal(mesh.visible,true);
}

// 3 & 4. cityPlots cache + invalidation, junctions memoization + mutation invalidation.
{
 const lots=JSON.parse(await readFile(new URL('../../public/lots/lots.json',import.meta.url),'utf8')).lots;
 const furniture=JSON.parse(await readFile(new URL('../../public/street/furniture.json',import.meta.url),'utf8'));
 const cache=JSON.parse(await readFile(new URL('../city/city-plots-cache.json',import.meta.url),'utf8'));
 assert.equal(dataDigest(furniture.network,lots),cache.hash);

 const t0=performance.now();
 const plots=cityPlots(furniture.network,lots);
 const dtCold=performance.now()-t0;
 assert.ok(dtCold<400,`cold cached cityPlots took ${dtCold.toFixed(1)} ms (limit 400 ms)`);
 const t1=performance.now();
 cityPlots(furniture.network,lots);
 const dtWarm=performance.now()-t1;
 assert.ok(dtWarm<30,`warm cached cityPlots took ${dtWarm.toFixed(1)} ms (limit 30 ms)`);
 assert.equal(plots.length,cache.plots.length);
 assert.ok(Array.isArray(plots.roads)&&plots.roads.length>0);

 const phase2=withoutLandsDRoads(furniture).network;
 assert.equal(dataDigest(phase2,lots),cache.phase2.hash);
 // The marked plan can survive clipping intact. Verify invalidation with
 // an actual centreline change even when both cache entries are identical.
 const edited=structuredClone(phase2);
 edited.roads[0].pts[0][0]+=.5;
 assert.notEqual(dataDigest(edited,lots),cache.phase2.hash);
 const clipped=cityPlots(phase2,lots);
 assert.deepEqual([...clipped],cache.phase2.plots);
 assert(clipped.roads.length>0);

 // Digest mismatch falls back cleanly to live computation.
 const smallNet={roads:furniture.network.roads.slice(0,2),areas:[]};
 assert.notEqual(dataDigest(smallNet,[]),cache.hash);
 const fallbackPlots=cityPlots(smallNet,[]);
 assert.ok(Array.isArray(fallbackPlots)&&Array.isArray(fallbackPlots.roads));

 // junctions memoization & in-place mutation invalidation (map editor safety).
 const netClone=structuredClone(furniture.network);
 const j1=junctions(netClone,renderedGround);
 const j2=junctions(netClone,renderedGround);
 assert.equal(j1,j2);
 netClone.roads[0].pts[0][0]+=1.5;
 const j3=junctions(netClone,renderedGround);
 assert.notEqual(j3,j1);
}

// 5. fieldLevel grid error < 0.02 m across 200 samples vs exact inverse-distance blend.
{
 const exactPts=Array.from({length:Math.ceil(LENGTH/40)+1},(_,i)=>{
  const r=sample(Math.min(LENGTH,i*40));
  return [r.x,r.z,r.groundY];
 });
 const exact=(x,z)=>{
  let w=0,y=0;
  for(const [px,pz,py] of exactPts){const k=1/((x-px)**2+(z-pz)**2+6400)**2;w+=k;y+=k*py;}
  return y/w;
 };
 let maxErr=0;
 for(let i=0;i<200;i++){
  const s=(i+0.5)/200*LENGTH,r=sample(s),ang=i*2.399963229728653,rad=40+(i%11)*45;
  const x=r.x+Math.cos(ang)*rad,z=r.z+Math.sin(ang)*rad;
  const err=Math.abs(fieldLevel(x,z)-exact(x,z));
  if(err>maxErr)maxErr=err;
 }
 assert.ok(maxErr<0.02,`fieldLevel max error ${maxErr.toFixed(4)} m exceeds 0.02 m`);
}

// 6. freezeStatic & skipWhenHidden: O(1) static skip, async child rebake, forced updates, hidden actor skip & resume.
{
 const scene=new T.Scene();
 scene.matrixAutoUpdate=false; // matches experience.js where scene root does not recompute identity each frame
 const root=new T.Group();root.position.set(10,0,0);
 const child=new T.Group();child.position.set(1,2,3);
 const leaf=new T.Group();leaf.position.set(4,5,6);
 child.add(leaf);root.add(child);scene.add(root);
 freezeStatic(root);
 assert.equal(root.matrixAutoUpdate,false);
 assert.equal(child.matrixAutoUpdate,false);
 assert.equal(leaf.matrixAutoUpdate,false);
 const pos=new T.Vector3();
 assert.deepEqual(pos.setFromMatrixPosition(leaf.matrixWorld).toArray(),[15,7,9]);

 let leafCalls=0;
 const baseLeafMW=leaf.updateMatrixWorld;
 leaf.updateMatrixWorld=function(f){leafCalls++;return baseLeafMW.call(this,f);};
 scene.updateMatrixWorld();
 assert.equal(leafCalls,0,'frozen subtree must skip child traversal on normal frame');

 scene.position.set(5,0,0);
 scene.updateMatrix();
 scene.updateMatrixWorld(true);
 assert.equal(leafCalls,1,'forced update must propagate into frozen subtree');
 assert.deepEqual(pos.setFromMatrixPosition(leaf.matrixWorld).toArray(),[20,7,9]);
 scene.position.set(0,0,0);
 scene.updateMatrix();
 scene.updateMatrixWorld(true);

 const lateChild=new T.Group();lateChild.position.set(2,3,4);
 const lateLeaf=new T.Group();lateLeaf.position.set(1,1,1);
 lateChild.add(lateLeaf);
 let lateCalls=0;
 const baseLateMW=lateChild.updateMatrixWorld;
 lateChild.updateMatrixWorld=function(f){lateCalls++;return baseLateMW.call(this,f);};
 root.add(lateChild);
 scene.updateMatrixWorld();
 assert.equal(lateCalls,1,'async child added via root.add must bake on next updateMatrixWorld');
 assert.equal(lateChild.matrixAutoUpdate,false);
 assert.equal(lateLeaf.matrixAutoUpdate,false);
 assert.deepEqual(pos.setFromMatrixPosition(lateLeaf.matrixWorld).toArray(),[13,4,5]);
 scene.updateMatrixWorld();
 assert.equal(lateCalls,1,'frozen root must skip again after async child bake');

 // Explicit child update inside frozen group (lift floor/door pattern).
 child.position.set(2,2,3);
 child.updateMatrix();
 child.updateMatrixWorld(true);
 assert.deepEqual(pos.setFromMatrixPosition(leaf.matrixWorld).toArray(),[16,7,9]);

 // skipWhenHidden keeps matrixAutoUpdate = true, skips when hidden, updates on show or force = true.
 const actor=new T.Group(),bone=new T.Group();
 bone.position.set(0,2,0);actor.add(bone);scene.add(actor);
 skipWhenHidden(actor);
 assert.equal(actor.matrixAutoUpdate,true,'collision.js expects moving actors to keep matrixAutoUpdate=true');
 let boneCalls=0;
 const baseBoneMW=bone.updateMatrixWorld;
 bone.updateMatrixWorld=function(f){boneCalls++;return baseBoneMW.call(this,f);};
 actor.visible=false;
 actor.position.set(50,0,0);
 scene.updateMatrixWorld();
 assert.equal(boneCalls,0,'hidden dynamic subtree must skip child traversal');
 actor.position.set(60,0,0);
 scene.updateMatrixWorld(true);
 assert.equal(boneCalls,1,'forced update must still update hidden dynamic subtree');
 assert.deepEqual(pos.setFromMatrixPosition(bone.matrixWorld).toArray(),[60,2,0]);
 actor.visible=true;
 actor.position.set(75,0,0);
 scene.updateMatrixWorld();
 assert.equal(boneCalls,2,'showing dynamic subtree must resume matrixWorld updates immediately');
 assert.deepEqual(pos.setFromMatrixPosition(bone.matrixWorld).toArray(),[75,2,0]);
}

// Stationary secondary views remain live. A moving vehicle, camera cut,
// reopened cockpit or renewed rainfall must never reuse an old parked view.
{
 const feed=cabSchedule(),reflect=reflectionSchedule(),cam=new T.PerspectiveCamera();
 const count=(hz,fn)=>Array.from({length:hz},(_,i)=>fn(i/hz)).filter(Boolean).length;
 assert.equal(count(60,t=>feed(t*1000,true,false)),60);
 const parked=count(60,t=>feed(1000+t*1000,true,true));
 assert(parked>=23&&parked<=25);
 assert(!feed(2000,false,true));
 for(let i=0;i<3;i++)assert(feed(2001+i,true,true));
 const idle=count(60,t=>reflect(cam,t,true));
 assert(idle>=9&&idle<=10);
 cam.position.x+=12;
 assert(reflect(cam,1,true));
 cam.rotation.y+=.5;
 assert(reflect(cam,1.01,true));
 assert(!reflect(cam,1.02,false));
 assert(reflect(cam,1.03,true));
 const moving=count(60,t=>{cam.position.x+=.08;return reflect(cam,2+t,true);});
 assert.equal(moving,30);
}

{
 const scene=new T.Scene();
 let updates=0;
 scene.updateMatrixWorld=()=>updates++;
 assert.throws(()=>renderViews(scene,()=>{
  assert(!scene.matrixWorldAutoUpdate);
  throw Error('interrupted offscreen pass');
 }),/interrupted offscreen/);
 assert.equal(updates,1);
 assert(scene.matrixWorldAutoUpdate);
 scene.matrixWorldAutoUpdate=false;
 renderViews(scene,()=>{});
 assert(!scene.matrixWorldAutoUpdate);
 assert.equal(updates,1);

 const mesh=(x,r,visible,staticMesh)=>{
  const m=new T.Mesh();
  m.matrixAutoUpdate=!staticMesh;m.visible=visible;
  m.userData.sphere=new T.Sphere(new T.Vector3(x,0,0),r);
  scene.add(m);return m;
 };
 const distant=mesh(1000,20,true,true),edge=mesh(340,40,true,true);
 const hidden=mesh(900,2,false,true),moving=mesh(1000,20,true,false);
 const cull=reflectionCull(scene);
 cull.hide(new T.Vector3());
 assert(!distant.visible&&edge.visible&&!hidden.visible&&moving.visible);
 cull.restore();
 assert(distant.visible&&edge.visible&&!hidden.visible&&moving.visible);
}
// Phones: long pieces are cut into blocks that keep every triangle and follow their owner; small far things go, tall ones stay.
{
 const scene=new T.Scene(),still=(g,x)=>{const m=new T.Mesh(g,new T.MeshBasicMaterial());m.position.x=x;m.updateMatrixWorld();m.matrixAutoUpdate=false;scene.add(m);return m;};
 const land=still(new T.PlaneGeometry(1000,1000,130,130).rotateX(-Math.PI/2),0),kerb=still(new T.BoxGeometry(2,.2,2),900),tower=still(new T.BoxGeometry(20,90,20),1500);
 const cull=detailCull(scene),total=land.geometry.index.count;
 assert(land.children.length>8&&land.layers.mask===UNSEEN);
 assert.equal(land.children.reduce((n,c)=>n+c.geometry.index.count,0),total);
 land.material=new T.MeshBasicMaterial();assert(land.children.every(c=>c.material===land.material));
 const look=x=>{for(let i=0;i<10;i++)cull(new T.Vector3(x,0,0));};
 look(0);assert(kerb.layers.mask===UNSEEN&&tower.layers.mask===1);
 // Undrawn is still solid.
 addSolidRoot(kerb);assert(castSolid(new T.Vector3(895,0,0),new T.Vector3(1,0,0),20));look(800);assert(kerb.layers.mask===1);
 assert(detailReach(.2,3)<detailReach(9,3)&&detailReach(60,3)===Infinity);
 // Rows of copies: the short cut finds exactly what three finds testing every one.
 const row=new T.InstancedMesh(new T.BoxGeometry(.3,2,.3),new T.MeshBasicMaterial(),400),place=new T.Matrix4();
 for(let i=0;i<400;i++)row.setMatrixAt(i,place.makeRotationY(i).setPosition(i%20*3,1,Math.floor(i/20)*3));
 row.position.set(5,0,5);row.updateMatrixWorld();row.matrixAutoUpdate=false;row.geometry.computeBoundsTree();
 const plain=new T.Raycaster();let struck=0;
 for(let k=0;k<300;k++){
  const from=new T.Vector3(Math.sin(k*7)*40+30,1+Math.sin(k),Math.cos(k*3)*40+30),dir=new T.Vector3(Math.sin(k*5),Math.sin(k*2)*.05,Math.cos(k*5)).normalize();
  plain.set(from,dir);plain.far=35;const want=plain.intersectObject(row,false)[0],got=castSolid(from,dir,35,[],[row]);
  assert.equal(!!got,!!want);if(want){struck++;assert(Math.abs(got.distance-want.distance)<1e-6);}
 }
 assert(struck>50,'rays struck '+struck);
 // The cab screens keep to their rate on the move.
 const due=cabSchedule(9);let drawn=0;for(let t=0;t<1000;t+=16)drawn+=due(t,true,false);assert(drawn>=9&&drawn<=13,'cab pictures '+drawn);
}
console.log('Perf regression checks passed: hk-modern chunks/guards/dedup, splat textures/sync sort/feed toggle, cityPlots cache (<100 ms), junctions memoization, fieldLevel grid (<0.02 m), scene-freeze.');
