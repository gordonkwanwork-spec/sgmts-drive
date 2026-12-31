import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {frames,frameAt,nearestOn,halfWidth,networkMask} from '../street/network.js';
import {roadEarthworks} from '../tin-ying.js';
import {castlePeakRoadPoints,castlePeakBendRadius} from './marked-roads.js';

const parallelRoad=frames({pts:castlePeakRoadPoints,bendRadius:castlePeakBendRadius});
const naiWaiChainage=nearestOn(parallelRoad,6.6,-6.2).d;
const heightProfile=[[-239.52,281.62,.997],[-136.16,166.11,2.257],[-75.13,93.17,2.562],
 [6.6,-6.2,3.29],[113.58,-127.28,4.253],[351.67,-390.55,5.049],[477.4,-533.03,5.562],
 [553.04,-612.87,5.307],[589.29,-647.43,4.977],[684.19,-723.01,4.610],
 [768.61,-794.68,4.616],[886.61,-896.56,3.623],[974.6,-964.1,3.43],[1109.8,-1068.8,3.26]];
const roadHeights=frames({pts:heightProfile.map(([x,z])=>[x,z]),levels:heightProfile,bendRadius:95});
const stationClearance=d=>T.MathUtils.smoothstep(103-Math.abs(d-naiWaiChainage),0,57);
const centreline=parallelRoad.map(f=>{
 const offset=19.95+1.85*stationClearance(f.d);
 const x=f.x+f.lx*offset,z=f.z+f.lz*offset;
 return [x,z,nearestOn(roadHeights,x,z).f.y];
});
const track={id:'castle-peak-light-rail',pts:centreline.map(([x,z])=>[x,z]),levels:centreline,bendRadius:0,carriageway:9,footpath:.01};
export const castlePeakTrackFrames=frames(track);
const trackLength=castlePeakTrackFrames.at(-1).d;
const at=d=>frameAt(castlePeakTrackFrames,d);
const stationD=nearestOn(castlePeakTrackFrames,6.6,-6.2).d;
export const naiWaiTrackFrame=along=>at(stationD+along);
const trackGrade=roadEarthworks({length:trackLength,sample:at},7.3,3.2);
export const castlePeakTrackGround=(x,z,y)=>Math.min(y,trackGrade.grade(x,z,y));
export const castlePeakTrackReserve=networkMask({roads:[track]});

export function buildCastlePeakLightRail(network){
 const road=network.roads.find(r=>r.id==='city-castle-peak-hsk');
 if(!road)return null;
 const roadFrames=frames(road),roadEdge=halfWidth(road);
 const crossings=networkMask({roads:network.roads.filter(r=>
  ['city-yick-yuen-east','city-casa-de-oro-through'].includes(r.id))});
 const root=new T.Group();root.name='Castle Peak Road Light Rail and planters';
 const materials={
  ballast:new T.MeshStandardMaterial({color:0x514a41,roughness:1}),
  sleepers:new T.MeshStandardMaterial({color:0x665d54,roughness:.94}),
  steel:new T.MeshStandardMaterial({color:0x777b7a,metalness:.72,roughness:.32}),
  posts:new T.MeshStandardMaterial({color:0x5a6060,metalness:.45,roughness:.65}),
  masonry:new T.MeshStandardMaterial({color:0xaaa89a,roughness:.94}),
  planted:new T.MeshStandardMaterial({color:0x617447,roughness:1})
 };
 const boxes=new Map(),up=new T.Vector3(0,1,0),delta=new T.Vector3(),cross=new T.Vector3(),normal=new T.Vector3();
 const matrix=new T.Matrix4(),a3=new T.Vector3(),b3=new T.Vector3();
 function beam(key,a,b,lat,lift,width,depth,pad=.012){
  a3.set(a.x+a.lx*lat,a.y+lift,a.z+a.lz*lat);
  b3.set(b.x+b.lx*lat,b.y+lift,b.z+b.lz*lat);
  delta.subVectors(b3,a3);
  const length=delta.length();
  delta.divideScalar(length);cross.crossVectors(up,delta).normalize();normal.crossVectors(delta,cross);
  matrix.makeBasis(cross,normal,delta).setPosition(a3.lerp(b3,.5));
  const g=new T.BoxGeometry(width,depth,length+pad).applyMatrix4(matrix);
  if(!boxes.has(key))boxes.set(key,[]);
  boxes.get(key).push(g);
 }
 function box(key,p,lat,lift,width,depth,length){
  beam(key,{...p,x:p.x-p.tx*length/2,z:p.z-p.tz*length/2},
   {...p,x:p.x+p.tx*length/2,z:p.z+p.tz*length/2},lat,lift,width,depth,0);
 }
 function sweep(key,offset,width,bottom,top,lower=()=>0){
  const pos=[],uv=[],indices=[];
  const section=[[-width/2,top],[width/2,top],[width/2,bottom],[-width/2,bottom]];
  for(let side=0;side<4;side++){
   const base=pos.length/3;
   for(const [i,f] of castlePeakTrackFrames.entries()){
    for(const [lat,y] of [section[side],section[(side+1)%4]]){
     const l=offset+lat;
     pos.push(f.x+f.lx*l,f.y+y-lower(f.d),f.z+f.lz*l);
     uv.push(l,f.d);
    }
    if(i){const j=base+2*i;indices.push(j-2,j,j-1,j-1,j,j+1);}
   }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setIndex(indices);g.computeVertexNormals();
  if(!boxes.has(key))boxes.set(key,[]);
  boxes.get(key).push(g);
 }
 sweep('ballast',0,7.05,-.04,.12);
 for(const offset of [-1.72,1.72]){
  for(const rail of [-.7175,.7175])sweep('steel',offset+rail,.082,.1625,.3075);
  // Lower the continuous contact wire below the Nai Wai footbridge soffit.
  sweep('posts',offset,.04,5.93,5.97,d=>.38*T.MathUtils.smoothstep(24-Math.abs(d-stationD+10.5),0,13));
  for(let d=.75;d<trackLength-.5;d+=.77)box('sleepers',at(d),offset,.13,2.50,.16,.16);
 }
 // Keep the planter interruptions around the platforms and pedestrian approaches.
 const stationStart=stationD-43,stationEnd=stationD+43;
 for(let d=0;d<trackLength;d+=3){
  if(d>stationStart-18&&d<stationEnd+18)continue;
  const a=at(d),b=at(Math.min(trackLength,d+3)),mid=at((a.d+b.d)/2);
  const gap=nearestOn(roadFrames,mid.x,mid.z).lat-roadEdge-3.6;
  if(gap<=1.25||crossings.onStreet(mid.x,mid.z,3.5))continue;
  const width=Math.min(2.3,gap-.4),lat=-3.7-width/2;
  for(const side of [-1,1])beam('masonry',a,b,lat+side*(width-.12)/2,.18,.12,.45);
  beam('planted',a,b,lat,.31,width-.24,.16);
 }
 for(let d=22;d<trackLength-10;d+=34){
  if(Math.abs(d-stationD)<46)continue;
  const f=at(d);
  if(crossings.onStreet(f.x,f.z,2))continue;
  box('posts',f,0,3.12,.17,6.24,.17);
  box('posts',f,0,6.12,4.33,.085,.09);
 }
 for(const [key,parts] of boxes){
  const geometry=mergeGeometries(parts),mesh=new T.Mesh(geometry,materials[key]);
  for(const part of parts)part.dispose();
  mesh.name='Light Rail '+key;mesh.receiveShadow=true;root.add(mesh);
 }
 return root;
}
