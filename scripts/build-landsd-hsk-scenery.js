// Import the registered scenery from the same indexed LandsD sheets used in the 3D comparison.
import {readFile,writeFile,rename} from 'node:fs/promises';
import {join} from 'node:path';
import {writeWesternTerrain} from './build-western-terrain.mjs';
import {Document,NodeIO,VertexLayout} from '@gltf-transform/core';
import {BufferAttribute,BufferGeometry} from 'three';
import {ALL_EXTENSIONS,EXTMeshoptCompression} from '@gltf-transform/extensions';
import {MeshoptDecoder,MeshoptEncoder} from 'meshoptimizer';
import {DATUM,fromHK} from '../src/alignment.js';
import {renderedGround} from '../src/environment.js';
import {phase2RoadClash} from '../src/phase2-world.js';
import {junctions,networkMask,streetTerrain,reserveClash,surfaceSampler} from '../src/street/network.js';
import {withoutLandsDRoads} from '../src/landsd-districts.js';
import {conflictsWithLandsDInfrastructure,landsdRemovedBuildingIds} from '../src/landsd-infrastructure.js';
import {
 HSK_VILLAGES_ASSET,WEST_ROUTE10_TERRAIN_SLICES,
 hskVillageReplacement,hskVillageStreetConflict
} from '../src/landsd-hsk-scenery.js';

const options=process.argv.slice(2),villagesOnly=options.includes('--villages-only');
const folder=options.find(arg=>!arg.startsWith('--'))??'../landsd-pilot/review';
const tiles=JSON.parse(await readFile(join(folder,'index.json'))).tiles;
const lots=JSON.parse(await readFile('public/lots/lots.json')).lots;
const replacement=hskVillageReplacement(lots);
const {network}=withoutLandsDRoads(JSON.parse(await readFile('public/street/furniture.json')));
const {roads}=junctions(network,renderedGround);
const streetMask=networkMask(network,renderedGround,roads);
const roadGrade=streetTerrain(network,renderedGround);
await Promise.all([MeshoptEncoder.ready,MeshoptDecoder.ready]);
const io=new NodeIO().setVertexLayout(VertexLayout.SEPARATE).registerExtensions(ALL_EXTENSIONS)
 .registerDependencies({'meshopt.encoder':MeshoptEncoder,'meshopt.decoder':MeshoptDecoder});

function makeDocument(name){
 const doc=new Document(),buffer=doc.createBuffer(),scene=doc.createScene(name);
 doc.getRoot().setDefaultScene(scene);
 scene.setExtras({credit:'Contains 3D spatial data and imagery © Lands Department, HKSAR Government'});
 const attr=(type,array)=>doc.createAccessor().setType(type).setBuffer(buffer).setArray(array);
 function mesh(label,material,extras,{xyz,normals,indices,uv}){
  const Index=xyz.length/3>65535?Uint32Array:Uint16Array;
  const prim=doc.createPrimitive().setMaterial(material)
   .setAttribute('POSITION',attr('VEC3',Float32Array.from(xyz)))
   .setAttribute('NORMAL',attr('VEC3',Float32Array.from(normals)))
   .setIndices(attr('SCALAR',Index.from(indices)));
  if(uv)prim.setAttribute('TEXCOORD_0',attr('VEC2',Float32Array.from(uv)));
  scene.addChild(doc.createNode(label).setMesh(doc.createMesh(label).addPrimitive(prim)).setExtras(extras));
 }
 async function save(name){
  doc.createExtension(EXTMeshoptCompression).setRequired(true)
   .setEncoderOptions({method:EXTMeshoptCompression.EncoderMethod.FILTER});
  const file=join('public/assets',name);
  await io.write(file+'.partial.glb',doc);
  await rename(file+'.partial.glb',file);
 }
 return {doc,mesh,save};
}
const landscape=makeDocument('Western hills · Route 10'),village=makeDocument('Hung Shui Kiu and Tin Sam village houses');
const palettes=new Map(Object.entries({lowrise:[.73,.70,.63],midrise:[.76,.74,.67],podium:[.70,.68,.61]})
 .map(([kind,rgb])=>[kind,village.doc.createMaterial('LandsD '+kind).setBaseColorFactor([...rgb,1]).setRoughnessFactor(.93)]));

const terrainInputs=new Map(),tileKey=(e,n)=>e+','+n;
function terrainInput(raw,tile,center,clips){
 const p=raw.getAttribute('POSITION'),P=p.getArray(),N=raw.getAttribute('NORMAL').getArray(),U=raw.getAttribute('TEXCOORD_0').getArray();
 const I=raw.getIndices().getArray(),min=p.getMin([]),max=p.getMax([]);
 const corners=Array.from({length:P.length/3},(_,i)=>{
  // Calibrate the sheet's sub-metre border offsets so adjacent textured sheets meet.
  const x=center.x+(P[i*3]-min[0])*750/(max[0]-min[0])-375;
  const z=center.z+(P[i*3+2]-min[2])*600/(max[2]-min[2])-300;
  const y=roadGrade(x,z,P[i*3+1]+6-DATUM);
  return [x,y,z,N[i*3],N[i*3+1],N[i*3+2],U[i*2],U[i*2+1]];
 });
 const geometry=new BufferGeometry()
  .setAttribute('position',new BufferAttribute(Float32Array.from(corners.flatMap(p=>p.slice(0,3))),3))
  .setIndex(new BufferAttribute(I,1));
 const height=surfaceSampler([{geometry}]);
 return {raw,tile,center,clips,corners,indices:I,height};
}
const seamStep=2,seamWidth=10,seamTargets=new Map();
function sharedTerrainEdges({tile,center}){
 const {e,north}=tile,{x,z}=center;
 const edges=[
  [0,x-375,z-300,600,-1,tileKey(e-750,north)],
  [0,x+375,z-300,600,1,tileKey(e+750,north)],
  [2,z-300,x-375,750,-1,tileKey(e,north+600)],
  [2,z+300,x-375,750,1,tileKey(e,north-600)]
 ].filter(([, , , , , neighbour])=>terrainInputs.has(neighbour));
 return edges.map(([axis,line,start,length,side])=>{
  const p=axis===0?2:0;
  function target(along){
   const coordinate=axis===0?[line,along]:[along,line];
   const key=coordinate.map(v=>Math.round(v*100)).join(',');
   if(seamTargets.has(key))return seamTargets.get(key);
   const [x,z]=coordinate,heights=[];
   // The same four probes give all participating tiles the identical corner height.
   for(const dx of [-.06,.06])for(const dz of [-.06,.06]){
    const a=x+dx,b=z+dz;
    const e=814250+750*Math.floor((a-fromHK(814250,0).x)/750);
    const n=831200+600*Math.ceil((fromHK(0,831200).z-b)/600);
    const y=terrainInputs.get(tileKey(e,n))?.height(a,b);
    if(Number.isFinite(y))heights.push(y);
   }
   const y=heights.length?heights.reduce((sum,v)=>sum+v,0)/heights.length:null;
   seamTargets.set(key,y);
   return y;
  }
  const levels=Array.from({length:Math.ceil(length/seamStep)+1},(_,i)=>target(start+Math.min(length,i*seamStep)));
  function height(along,fallback){
   const u=Math.max(0,Math.min(length,along-start))/seamStep;
   const i=Math.min(levels.length-2,Math.floor(u)),a=levels[i],b=levels[i+1];
   return a===null||b===null?fallback:a+(b-a)*(u-i);
  }
  return {axis,p,line,start,length,side,height};
 });
}
// A short textured skirt closes sub-vertex cracks at a shared source edge.
function appendSeamSkirts(xyz,normals,uv,indices,edges){
 const n=indices.length,seen=new Set();
 for(let i=0;i<n;i+=3)for(let j=0;j<3;j++){
  let a=indices[i+j],b=indices[i+(j+1)%3];
  const edge=edges.find(e=>Math.abs(xyz[3*a+e.axis]-e.line)<.002&&Math.abs(xyz[3*b+e.axis]-e.line)<.002);
  if(!edge||Math.abs(xyz[3*a+edge.p]-xyz[3*b+edge.p])<.0001)continue;
  if(xyz[3*a+edge.p]>xyz[3*b+edge.p])[a,b]=[b,a];
  const key=edge.axis+','+a+','+b;
  if(seen.has(key))continue;
  seen.add(key);
  const start=xyz.length/3;
  for(const v of [a,b])for(const drop of [0,10]){
   const p=xyz.slice(v*3,v*3+3);
   p[edge.axis]-=.012*edge.side;
   p[1]+=.02-drop;
   xyz.push(...p);normals.push(0,1,0);uv.push(...uv.slice(v*2,v*2+2));
  }
  const [u,v,w,x]=[start,start+1,start+2,start+3];
  if((edge.axis===0)===(edge.side>0))indices.push(u,w,v,v,w,x);
  else indices.push(u,v,w,v,x,w);
 }
}
function chooseTerrain(input){
 const {corners,indices:I,clips,tile}=input,edges=sharedTerrainEdges(input);
 const vertices=new Map(),xyz=[],normals=[],uv=[],indices=[],feather=[];
 function fit(vertex){
  let total=0,target=0,strongest=0;
  for(const edge of edges){
   const distance=Math.abs(vertex[edge.axis]-edge.line);
   if(distance>=seamWidth)continue;
   const t=1-distance/seamWidth,w=t*t*(3-2*t);
   target+=w*edge.height(vertex[edge.p],vertex[1]);total+=w;strongest=Math.max(strongest,w);
  }
  return total?vertex[1]+(target/total-vertex[1])*strongest:vertex[1];
 }
 function index(vertex){
  const key=vertex.map(v=>Math.round(v*1e6)).join(',');
  if(vertices.has(key))return vertices.get(key);
  const i=xyz.length/3,normal=vertex.slice(3,6),l=Math.hypot(...normal);
  vertices.set(key,i);
  const y=fit(vertex);
  xyz.push(vertex[0],y,vertex[2]);normals.push(...normal.map(v=>v/l));uv.push(...vertex.slice(6));
  feather.push(Math.abs(y-vertex[1])>.002);

  return i;
 }
 function clip(polygon,distance){
  const out=[];
  for(let j=0;j<polygon.length;j++){
   const a=polygon[j],b=polygon[(j+1)%polygon.length];
   const u=distance(a),v=distance(b);
   if(u>=0)out.push(a);
   if((u>=0)===(v>=0))continue;
   const t=u/(u-v);
   out.push(a.map((value,k)=>value+t*(b[k]-value)));
  }
  return out;
 }
 function stitch(polygon){
  const result=[];
  for(let j=0;j<polygon.length;j++){
   const a=polygon[j],b=polygon[(j+1)%polygon.length];
   result.push(a);
   const edge=edges.find(e=>Math.abs(a[e.axis]-e.line)<1e-5&&Math.abs(b[e.axis]-e.line)<1e-5);
   if(!edge)continue;
   const i=edge.p,ds=b[i]-a[i];
   if(Math.abs(ds)<.0001)continue;
   const lo=Math.min(a[i],b[i]),hi=Math.max(a[i],b[i]),knots=[];
   for(let p=edge.start+Math.ceil((lo+.00005-edge.start)/seamStep)*seamStep;p<hi-.00005;p+=seamStep)knots.push(p);
   if(ds<0)knots.reverse();
   for(const p of knots){
    const t=(p-a[i])/ds;
    result.push(a.map((v,k)=>v+t*(b[k]-v)));
   }
  }
  return result;
 }
 const addTriangle=(a,b,c)=>{
  const up=(b[2]-a[2])*(c[0]-a[0])-(b[0]-a[0])*(c[2]-a[2]);
  if(Math.abs(up)>1e-7)indices.push(index(a),index(up>0?b:c),index(up>0?c:b));
 };
 for(let i=0;i<I.length;i+=3){
  const tri=[corners[I[i]],corners[I[i+1]],corners[I[i+2]]];
  const xs=tri.map(p=>p[0]),zs=tri.map(p=>p[2]);
  for(const {x0,x1,z0,z1,east0,east1} of clips){
   if(Math.min(...xs)>=x1||Math.max(...xs)<=x0||Math.min(...zs)>=z1||Math.max(...zs)<=z0)continue;
   let p=tri;
   if(Math.min(...xs)<x0)p=clip(p,v=>v[0]-x0);
   if(Math.min(...zs)<z0)p=clip(p,v=>v[2]-z0);
   if(Math.max(...zs)>z1)p=clip(p,v=>z1-v[2]);
   if(Math.max(...xs)>Math.min(east0,east1)){
    const slope=(east1-east0)/(z1-z0);
    p=clip(p,v=>east0+(v[2]-z0)*slope-v[0]);
   }
   const boundary=stitch(p);
   if(boundary.length===p.length){
    for(let j=1;j+1<p.length;j++)addTriangle(p[0],p[j],p[j+1]);
   }else{
    const middle=p[0].map((_,k)=>p.reduce((sum,v)=>sum+v[k],0)/p.length);
    for(let j=0;j<boundary.length;j++)addTriangle(middle,boundary[j],boundary[(j+1)%boundary.length]);
   }
  }
 }
 if(!indices.length)throw Error('No terrain triangles within '+tile.id);
 const patched=new BufferGeometry().setAttribute('position',new BufferAttribute(Float32Array.from(xyz),3)).setIndex(indices);
 patched.computeVertexNormals();
 for(let i=0;i<feather.length;i++)if(feather[i]){
  const n=patched.attributes.normal;
  normals[i*3]=n.getX(i);normals[i*3+1]=n.getY(i);normals[i*3+2]=n.getZ(i);
 }
 patched.dispose();
 appendSeamSkirts(xyz,normals,uv,indices,edges);
 return {xyz,normals,indices,uv};
}

function convexHull(xz){
 const points=[...new Map(xz.map(p=>[p.join(),p])).values()].sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
 function half(points){
  const hull=[];
  for(const p of points){
   while(hull.length>1){
    const a=hull.at(-2),b=hull.at(-1);
    if((b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0])>1e-6)break;
    hull.pop();
   }
   hull.push(p);
  }
  return hull.slice(0,-1);
 }
 return [...half(points),...half(points.reverse())];
}
function tightRectangle(hull){
 let rect=null,area=Infinity;
 for(let i=0;i<hull.length;i++){
  const a=hull[i],b=hull[(i+1)%hull.length],dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz);
  const ux=dx/len,uz=dz/len,u=hull.map(([x,z])=>x*ux+z*uz),v=hull.map(([x,z])=>z*ux-x*uz);
  const a0=Math.min(...u),a1=Math.max(...u),b0=Math.min(...v),b1=Math.max(...v),size=(a1-a0)*(b1-b0);
  if(size>=area)continue;
  area=size;
  const cu=(a0+a1)/2,cv=(b0+b1)/2;
  rect={c:[cu*ux-cv*uz,cu*uz+cv*ux],u:[ux,uz],hw:(a1-a0)/2,hd:(b1-b0)/2};
 }
 return rect;
}
const kept=new Set(),blocked=new Set(),seen=new Set(),terrainSheets=[];
for(const tile of tiles){
 const nw=fromHK(tile.e,tile.north),se=fromHK(tile.e+750,tile.north-600),center=fromHK(tile.e+375,tile.north-300);
 const terrainClips=villagesOnly?[]:WEST_ROUTE10_TERRAIN_SLICES.filter(box=>nw.x<box.x1&&se.x>box.x0&&nw.z<box.z1&&se.z>box.z0);
 const villageTile=replacement.overlapsTile(nw,se);
 if(!terrainClips.length&&!villageTile)continue;
 const raw=await io.read(join(folder,tile.id.toLowerCase()+'.glb'));
 if(terrainClips.length){
  const terrain=raw.getRoot().listNodes().find(node=>node.getExtras().category==='terrain');
  const prim=terrain.getMesh().listPrimitives()[0];
  terrainInputs.set(tileKey(tile.e,tile.north),terrainInput(prim,tile,center,terrainClips));
  terrainSheets.push(tile.id);
 }
 if(!villageTile)continue;
 for(const node of raw.getRoot().listNodes()){
  const {category,features}=node.getExtras();
  if(!palettes.has(category))continue;
  const prim=node.getMesh().listPrimitives()[0],P=prim.getAttribute('POSITION').getArray(),N=prim.getAttribute('NORMAL').getArray(),I=prim.getIndices().getArray();
  const dy=6-DATUM,xyz=[],normals=[],indices=[],ranges=[];
  for(const feature of features){
   const {id,first,count}=feature,bounds=feature.bounds.map((v,i)=>v+[center.x,dy,center.z][i%3]);
   if(seen.has(id)||landsdRemovedBuildingIds.has(id))continue;
   const [x,y,z,X,Y,Z]=bounds;
   if(Y-y>18||(X-x)*(Z-z)>1600||!replacement.contains((x+X)/2,(z+Z)/2))continue;
   seen.add(id);
   const source=I.slice(first,first+count),vertices=[...new Set(source)];
   const footprint=convexHull(vertices.map(i=>[P[i*3]+center.x,P[i*3+2]+center.z]));
   if(footprint.length<3)continue;
   const roadRect=tightRectangle(footprint);
   if(hskVillageStreetConflict({footprint,roadRect},streetMask)||reserveClash(footprint,{closed:true})||phase2RoadClash(footprint)||conflictsWithLandsDInfrastructure(footprint)){
    blocked.add(id);continue;
   }
   kept.add(id);
   const mapped=new Map();
   for(const vertex of vertices){
    const base=vertex*3;
    mapped.set(vertex,xyz.length/3);
    xyz.push(P[base]+center.x,P[base+1]+dy,P[base+2]+center.z);
    normals.push(N[base],N[base+1],N[base+2]);
   }
   ranges.push({id,first:indices.length,count,bounds,footprint,roadRect});
   for(const vertex of source)indices.push(mapped.get(vertex));
  }
  if(ranges.length)village.mesh(tile.id+' '+category+' village houses',palettes.get(category),{category:'building',sheet:tile.id,features:ranges},{xyz,normals,indices});
 }
}
for(const input of terrainInputs.values()){
 const {tile,raw}=input,source=raw.getMaterial().getBaseColorTexture();
 const texture=landscape.doc.createTexture(tile.id+' orthophoto').setImage(source.getImage()).setMimeType(source.getMimeType());
 const mat=landscape.doc.createMaterial(tile.id+' · LandsD orthophoto').setBaseColorTexture(texture).setDoubleSided(true).setRoughnessFactor(1);
 landscape.mesh(tile.id+' western terrain',mat,{category:'terrain',sheet:tile.id},chooseTerrain(input));
}
if((!villagesOnly&&!terrainSheets.length)||!kept.size)throw Error('West terrain or village house selection is empty');
if(!villagesOnly)await writeWesternTerrain(landscape.doc);
await village.save(HSK_VILLAGES_ASSET);
await writeFile('src/landsd-hsk-villages.json',JSON.stringify({keptIds:[...kept].sort(),roadConflictIds:[...blocked].sort()})+'\n');
if(!villagesOnly)console.log(terrainSheets.length+' LandsD terrain sheets:',terrainSheets.join(', '));
console.log(kept.size+' imported village buildings; '+blocked.size+' intersecting roads or infrastructure omitted');
