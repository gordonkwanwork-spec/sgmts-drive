import {baked} from './baked.js';
import * as T from 'three';
import {fromHK,fromChainage,toChainage} from './alignment.js';
import {halfWidth,surfaceSampler} from './street/network.js';

export const LAU_FAU_SHAN_SHEETS=['2-SW-21B','2-SW-22A','2-SW-21D','2-SW-22C','6-NW-1B'];
export const LAU_FAU_SHAN_ASSET='lau-fau-shan-terrain.glb';
export const A8_LANDSD_ASSET='a8-landsd-district.glb';
export const HA_TSUEN_LANDSD_ASSET='ha-tsuen-landsd-district.glb';
export const HA_TSUEN_LANDSD_SHEETS=['6-NW-7D','6-NW-8C','6-NW-7C'];
export const A8_LANDSD_SHEETS=['6-NW-1D','6-NW-2C','6-NW-2A'];
const rect=(west,south,east,north)=>{
 const nw=fromHK(west,north),se=fromHK(east,south);
 return {x0:nw.x,x1:se.x,z0:nw.z,z1:se.z};
};
// The foreshore and town, with the south-eastern sheet left to the A9 approaches.
export const LAU_FAU_SHAN_BOUNDS=[rect(815750,836000,817250,837200),rect(815750,835400,816500,836000)];
export const NAI_WAI_ORTHOPHOTO='nai-wai-orthophoto.jpg';
const naiWaiTile=rect(816500,831200,817250,831800);
export const naiWaiImagery={value:1};
export function naiWaiTerrainMaterial(base,photo){
 if(!photo)return base;
 const material=base.clone();
 material.onBeforeCompile=shader=>{
  T.Material.prototype.onBeforeCompile.call(material,shader);
  shader.uniforms.naiWaiPhoto={value:photo};
  shader.uniforms.naiWaiImagery=naiWaiImagery;
  const {x0,z0,x1,z1}=naiWaiTile;
  shader.uniforms.naiWaiTile={value:new T.Vector4(x0,z0,x1-x0,z1-z0)};
  shader.vertexShader='uniform vec4 naiWaiTile; varying vec2 vNaiWaiTile;\n'+shader.vertexShader.replace(
   '#include <uv_vertex>','#include <uv_vertex>\nvNaiWaiTile=(position.xz-naiWaiTile.xy)/naiWaiTile.zw;');
  shader.fragmentShader='uniform sampler2D naiWaiPhoto; uniform float naiWaiImagery; varying vec2 vNaiWaiTile;\n'+shader.fragmentShader.replace(
   '#include <map_fragment>',`#include <map_fragment>
   vec2 tileEdge=min(vNaiWaiTile,1.0-vNaiWaiTile);
   float photoWeight=smoothstep(0.0,.016,min(tileEdge.x,tileEdge.y));
   diffuseColor.rgb=mix(diffuseColor.rgb,texture2D(naiWaiPhoto,vNaiWaiTile).rgb,photoWeight*naiWaiImagery*smoothstep(55.,185.,length(vViewPosition)));`);
 };
 return material;
}

export const A8_CYCLE_END=fromChainage(4005);
export const keepA8Crossing=crossing=>crossing.c!==4398;
export const A8_LANDSD_BOUNDS=[rect(815750,834800,817250,835400),rect(816500,835400,817250,836000)];
// The marked junction and housing just over the western sheet line.
export const HA_TSUEN_MARKED_EDGE=rect(817135,833725,817250,833880);
export const HA_TSUEN_LANDSD_BOUNDS=[rect(817250,833600,818750,834200),HA_TSUEN_MARKED_EDGE];
export function inTerrainBounds({x0,x1,z0,z1},x,z,pad=0){
 return x>=x0-pad&&x<=x1+pad&&z>=z0-pad&&z<=z1+pad;
}
export function inLauFauShan(x,z,pad=0){
 return LAU_FAU_SHAN_BOUNDS.some(box=>inTerrainBounds(box,x,z,pad));
}
// Compact the feature index before rendering or building collision/surface queries.
export function removeLandsDFeatures(root,removed){
 const meshes=[];
 root.traverse(mesh=>{
  if(!mesh.isMesh)return;
  if(removed.has(mesh.userData.landsd_id)){meshes.push(mesh);return;}
  const features=mesh.userData.features;
  if(!features?.some(({id})=>removed.has(id)))return;
  const keep=features.filter(({id})=>!removed.has(id));
  if(!keep.length){meshes.push(mesh);return;}
  const original=mesh.geometry.index.array;
  const indices=new original.constructor(keep.reduce((sum,{count})=>sum+count,0));
  let first=0;
  mesh.userData.features=keep.map(feature=>{
   const {first:from,count}=feature;
   indices.set(original.subarray(from,from+count),first);
   const range={...feature,first};
   first+=count;
   return range;
  });
  mesh.geometry.setIndex(new T.BufferAttribute(indices,1));
 });
 for(const mesh of meshes)mesh.removeFromParent();
}

// Survey feature bounds are local to their sheet mesh.
export function removeLandsDTransportConflicts(root,conflicts,excluded){
 root.updateWorldMatrix(true,true);
 const removed=new Set(),box=new T.Box3();
 const footprint=()=>[[box.min.x,box.min.z],[box.max.x,box.min.z],[box.max.x,box.max.z],[box.min.x,box.max.z]];
 root.traverse(mesh=>{
  if(!mesh.isMesh)return;
  const {category,features,landsd_id}=mesh.userData;
  if(landsd_id&&!category){
   box.setFromObject(mesh,true);
   if(!box.isEmpty()&&conflicts(footprint()))removed.add(landsd_id);
  }
  if(!['building','lowrise','midrise','tower','podium'].includes(category))return;
  for(const feature of features??[]){
   box.min.fromArray(feature.bounds);
   box.max.fromArray(feature.bounds,3);
   box.applyMatrix4(mesh.matrixWorld);
   if(conflicts(footprint()))removed.add(feature.id);
  }
 });
 for(const id of removed)excluded.add(id);
 if(removed.size)removeLandsDFeatures(root,removed);
}

// Fit the imported local buildings and station access to the playable terrain.
export function groundLandsDNeighbourhood(root,ground){
 root.traverse(mesh=>{
  const {category,features}=mesh.userData;
  if(!mesh.isMesh||!['building','footbridge'].includes(category))return;
  const {geometry}=mesh,{index,attributes:{position}}=geometry;
  const adjusted=new Set();
  for(const {id,first,count,bounds} of features){
   if(id==='Nai Wai · platforms and track')continue;
   const [x,y,z,X,,Z]=bounds;
   const level=Math.min(ground(x,z),ground(x,Z),ground(X,z),ground(X,Z),ground((x+X)/2,(z+Z)/2));
   const offset=level-y;
   if(Math.abs(offset)<.05)continue;
   // Keep the Nai Wai span at its surveyed level while the stair feet meet local ground.
   const fixedDeck=id==='I166703159503063C0';
   let bottom=Infinity,top=-Infinity;
   for(let i=first;i<first+count;i++){
    const vertex=index.getX(i);
    if(adjusted.has(vertex))continue;
    adjusted.add(vertex);
    const oldY=position.getY(vertex);
    const weight=fixedDeck?1-T.MathUtils.smoothstep(oldY-y,0,4):1;
    const newY=oldY+offset*weight;
    position.setY(vertex,newY);
    bottom=Math.min(bottom,newY);top=Math.max(top,newY);
   }
   bounds[1]=bottom;
   bounds[4]=top;
  }
  if(!adjusted.size)return;
  position.needsUpdate=true;
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
 });
}

export function gradeLandsDMeshes(meshes,grade){
 const changes=baked('grade '+meshes.map(m=>m.geometry.attributes.position.count),()=>meshes.map(({geometry})=>{
  const p=geometry.attributes.position,at=[],to=[];
  for(let i=0;i<p.count;i++){
   const y=p.getY(i),next=grade(p.getX(i),p.getZ(i),y);
   if(Math.abs(y-next)>=1e-4){at.push(i);to.push(next);}
  }
  return {at:Uint32Array.from(at),to:Float64Array.from(to)};
 }));
 for(const [m,{geometry}] of meshes.entries()){
  const p=geometry.attributes.position,{at,to}=changes[m];
  for(let i=0;i<at.length;i++)p.setY(at[i],to[i]);
  if(at.length){
   p.needsUpdate=true;
   geometry.computeBoundingBox();geometry.computeBoundingSphere();
  }
 }
}

// The same placing and grading for a tile that arrives during play, a few hundred points at a step: done at once it held up a phone for a
// fifth of a second. Every grade looks at one point only, so all of them can be applied to it before going on to the next.
export function* settleLand(source,grades){
 source.updateMatrixWorld(true);
 const at=new T.Vector3(),identity=new T.Matrix4();
 for(const mesh of source.children.filter(mesh=>mesh.userData.category==='terrain')){
  const p=mesh.geometry.attributes.position,m=mesh.matrixWorld,offset=new T.Vector3().setFromMatrixPosition(m),turned=!m.clone().setPosition(0,0,0).equals(identity);
  if(turned)mesh.geometry.applyMatrix4(m);
  for(let i=0;i<p.count;i++){
   at.fromBufferAttribute(p,i);if(!turned)at.add(offset);
   const y=grades.reduce((level,grade)=>{const next=grade(at.x,at.z,level);return Math.abs(level-next)>=1e-4?next:level;},at.y);
   p.setXYZ(i,at.x,y,at.z);
   if(i%200===199)yield;
  }
  p.needsUpdate=true;yield;
  mesh.geometry.computeBoundingBox();yield;mesh.geometry.computeBoundingSphere();
  mesh.userData.settled=true;yield;
 }
}
export function buildLandsDDistrict(source,bounds,anisotropy,name){
 source.name=name;
 source.updateMatrixWorld(true);
 const meshes=source.children.filter(mesh=>mesh.userData.category==='terrain');
 const contains=(x,z,pad=0)=>bounds.some(box=>inTerrainBounds(box,x,z,pad));
 for(const mesh of meshes){
  if(!mesh.userData.settled)mesh.geometry.applyMatrix4(mesh.matrixWorld);
  mesh.position.set(0,0,0);
  mesh.updateMatrix();
  mesh.matrixAutoUpdate=false;
  mesh.userData.cityTerrain=true;
  mesh.receiveShadow=true;
  mesh.material.map.anisotropy=anisotropy;
 }
 for(const mesh of source.children.filter(mesh=>['building','infrastructure'].includes(mesh.userData.category))){
  mesh.castShadow=true;mesh.receiveShadow=true;mesh.matrixAutoUpdate=false;
 }
 const height=surfaceSampler(meshes);
 function blend(x,z,y){
  if(!contains(x,z,24)||contains(x,z,-.005))return y;
  let nearest=24,edge=null;
  for(const {x0,x1,z0,z1} of bounds){
   const sx=T.MathUtils.clamp(x,x0+.3,x1-.3),sz=T.MathUtils.clamp(z,z0+.3,z1-.3);
   const d=Math.hypot(x-sx,z-sz);
   if(d<nearest){nearest=d;edge=[sx,sz];}
  }
  if(!edge)return y;
  const level=height(...edge),t=1-nearest/24;
  return level===null?y:T.MathUtils.lerp(y,level,t*t*(3-2*t));
 }
 return {root:source,bounds,contains,height,blend,gradeLand:grade=>gradeLandsDMeshes(meshes,grade)};
}

// Clip the runtime network before pavement, traffic, footbridges and masks are built.
export function withoutLandsDRoads(furniture){
 const bounds=[...A8_LANDSD_BOUNDS,...HA_TSUEN_LANDSD_BOUNDS];
 const {network}=furniture;
 if(!network)return furniture;
 function outside(road){
  if(road.phase2Plan)return [road];
  const pad=halfWidth(road)+2;
  const parts=[];
  let part=null,chainage=0;
  for(let i=1;i<road.pts.length;i++){
   const a=road.pts[i-1],b=road.pts[i],dx=b[0]-a[0],dz=b[1]-a[1],length=Math.hypot(dx,dz);
   if(length===0)continue;
   const cuts=[0,1];
   for(const box of bounds){
    if(dx)for(const x of [box.x0-pad,box.x1+pad])cuts.push((x-a[0])/dx);
    if(dz)for(const z of [box.z0-pad,box.z1+pad])cuts.push((z-a[1])/dz);
   }
   const ts=cuts.filter(t=>t>=0&&t<=1).sort((a,b)=>a-b);
   const point=t=>[a[0]+dx*t,a[1]+dz*t];
   for(let j=1;j<ts.length;j++){
    const lo=ts[j-1],hi=ts[j];
    if(hi-lo<1e-7)continue;
    const [x,z]=point((lo+hi)/2);
    if(bounds.some(box=>inTerrainBounds(box,x,z,pad))){part=null;continue;}
    if(!part){part={pts:[point(lo)],from:chainage+length*lo,to:0};parts.push(part);}
    part.pts.push(point(hi));
    part.to=chainage+length*hi;
   }
   chainage+=length;
  }
  if(parts.length===1&&parts[0].from<.01&&chainage-parts[0].to<.01)return [road];
  return parts.filter(p=>p.to-p.from>4).map(({pts,from,to},i)=>{
   const result={...road,pts,id:i===0?road.id:road.id+'-outside-'+i};
   if(from>.01)delete result.tie;
   if(chainage-to>.01){delete result.endTie;delete result.turningRadius;}
   for(const key of ['busLayby','taxiLayby']){
    const bay=road[key];
    if(!bay)continue;
    if(bay.at>from+24&&bay.at<to-24)result[key]={...bay,at:bay.at-from};
    else delete result[key];
   }
   return result;
  });
 }
 const end=toChainage(A8_CYCLE_END);
 const items=furniture.items?.filter(item=>!['corridor','cycleway'].includes(item.road)||!(item.ch>=end));
 const runs=furniture.runs?.flatMap(run=>{
  if(!['corridor','cycleway'].includes(run.road)||Math.max(run.from,run.to)<=end)return [run];
  if(Math.min(run.from,run.to)>=end)return [];
  return [{...run,from:Math.min(run.from,end),to:Math.min(run.to,end)}];
 });
 return {...furniture,items,runs,network:{...network,roads:network.roads.flatMap(outside)}};
}
