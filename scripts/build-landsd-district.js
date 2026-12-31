import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {BufferGeometry,BufferAttribute} from 'three';
import {NodeIO,Document,VertexLayout} from '@gltf-transform/core';
import {ALL_EXTENSIONS,EXTMeshoptCompression} from '@gltf-transform/extensions';
import {MeshoptDecoder,MeshoptEncoder} from 'meshoptimizer';
import {fromHK,DATUM,STOPS,LENGTH,sample,roadSection} from '../src/alignment.js';
import {renderedGround} from '../src/environment.js';
import {PHASE2_MAIN,PHASE2_BRANCH,PHASE2_A9_LOOP,PHASE2_STOPS} from '../src/phase2-alignment.js';
import {phase2Clear} from '../src/phase2-world.js';
import {phase2ReturnLink} from '../src/phase2-service.js';
import {junctions,networkMask,surfaceSampler} from '../src/street/network.js';
import {LAU_FAU_SHAN_SHEETS,LAU_FAU_SHAN_ASSET,A8_LANDSD_SHEETS,A8_LANDSD_ASSET,A8_LANDSD_BOUNDS,HA_TSUEN_LANDSD_SHEETS,HA_TSUEN_LANDSD_ASSET,HA_TSUEN_LANDSD_BOUNDS,HA_TSUEN_MARKED_EDGE,inTerrainBounds,withoutLandsDRoads} from '../src/landsd-districts.js';

const district=process.argv[2]??'lau-fau-shan';
const districts={
 'lau-fau-shan':{sheets:LAU_FAU_SHAN_SHEETS,asset:LAU_FAU_SHAN_ASSET,name:'Lau Fau Shan · LandsD terrain'},
 a8:{sheets:A8_LANDSD_SHEETS,asset:A8_LANDSD_ASSET,bounds:A8_LANDSD_BOUNDS,name:'A8 and A9 · LandsD district'},
 'ha-tsuen':{sheets:HA_TSUEN_LANDSD_SHEETS,asset:HA_TSUEN_LANDSD_ASSET,bounds:HA_TSUEN_LANDSD_BOUNDS,name:'Ha Tsuen and Tin Shui Wai · LandsD district'}
};
if(!Object.hasOwn(districts,district))throw Error('Expected lau-fau-shan, a8 or ha-tsuen.');
const {sheets,asset,bounds,name}=districts[district],folder=process.argv[3]??'../landsd-pilot/review';
const approach=district==='a8',importInfrastructure=district==='ha-tsuen';
await Promise.all([MeshoptDecoder.ready,MeshoptEncoder.ready]);
const io=new NodeIO().setVertexLayout(VertexLayout.SEPARATE).registerExtensions(ALL_EXTENSIONS)
 .registerDependencies({'meshopt.encoder':MeshoptEncoder,'meshopt.decoder':MeshoptDecoder});
const doc=new Document(),buffer=doc.createBuffer(),scene=doc.createScene(name);
doc.getRoot().setDefaultScene(scene);
scene.setExtras({credit:'Contains 3D spatial data and imagery © Lands Department, HKSAR Government'});
const attribute=(type,array)=>doc.createAccessor().setType(type).setBuffer(buffer).setArray(array);

const cell=24,siteGrid=new Map();
const key=(x,z)=>x+','+z;
function index(point){
 const radius=point.width+point.fade;
 for(let i=Math.floor((point.x-radius)/cell);i<=Math.floor((point.x+radius)/cell);i++)
  for(let j=Math.floor((point.z-radius)/cell);j<=Math.floor((point.z+radius)/cell);j++){
   const id=key(i,j);
   if(!siteGrid.has(id))siteGrid.set(id,[]);
   siteGrid.get(id).push(point);
  }
}
const guideway=[];
let streets;
if(bounds){
 const {network}=withoutLandsDRoads(JSON.parse(await readFile('public/street/furniture.json','utf8')));
 streets=networkMask(network,renderedGround);
 for(const {F,P,r} of junctions(network,renderedGround).roads)for(const f of F){
  const turning=f===F.at(-1)?r.turningRadius||0:0;
  index({...f,y:f.y-.32,width:Math.max(P.carriageway/2,turning)+P.footpath+6,fade:14,street:true});
 }
 const main={start:LENGTH-650,length:LENGTH,stops:STOPS,sample,roadSection};
 for(const route of [main,PHASE2_MAIN,PHASE2_BRANCH,PHASE2_A9_LOOP,phase2ReturnLink]){
  for(let s=route.start??0;s<=route.length;s+=2){
   const p=route.sample(s);
   const station=(route.stops||[]).find(st=>Math.abs(st.s-s)<st.footprintLength/2+15);
   const width=station?.id==='A8'?20:station?16:Math.max(7,(route.roadSection?.(s).right??4)+4);
   const point={...p,y:Math.min(p.groundY,p.y-.3)-.30,width,fade:18,street:false};
   index(point);guideway.push(point);
  }
 }
}
function fitElevation(x,z,level){
 const candidates=siteGrid.get(key(Math.floor(x/cell),Math.floor(z/cell)))||[];
 let influence=0,height=level;
 for(const {x:px,z:pz,y,width,fade,street} of candidates){
  const d=Math.hypot(x-px,z-pz),t=Math.max(0,Math.min(1,(width+fade-d)/fade));
  const priority=t+(street&&t===1?.02:0)-d*.00003;
  if(priority<=influence)continue;
  influence=priority;
  height=level+(y-level)*t*t*(3-2*t);
 }
 return height;
}
function sampledTerrain(raw,x,z,y,clip,fit){
 const old=new BufferGeometry().setAttribute('position',new BufferAttribute(raw.getAttribute('POSITION').getArray(),3))
  .setIndex(new BufferAttribute(raw.getIndices().getArray(),1));
 old.computeBoundingBox();
 const {min,max}=old.boundingBox,height=surfaceSampler([{geometry:old}]);
 const x0=clip?clip.x0-x:-375,x1=clip?clip.x1-x:375;
 const z0=clip?clip.z0-z:-300,z1=clip?clip.z1-z:300;
 const cols=Math.ceil((x1-x0)/3),rows=Math.ceil((z1-z0)/3),points=[],uv=[],indices=[];
 for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
  const px=x0+(x1-x0)*i/cols,pz=z0+(z1-z0)*j/rows;
  const u=(px+375)/750,v=(pz+300)/600;
  const sx=Math.max(min.x+.03,Math.min(max.x-.03,min.x+(max.x-min.x)*u));
  const sz=Math.max(min.z+.03,Math.min(max.z-.03,min.z+(max.z-min.z)*v));
  const level=height(sx,sz);
  if(level===null)throw Error('Missing source terrain sample at '+[x+px,z+pz].join(', '));
  points.push(px,fit?fitElevation(x+px,z+pz,y+level)-y:level,pz);
  uv.push(u,v);
  if(i<cols&&j<rows){
   const a=j*(cols+1)+i,b=a+cols+1;
   indices.push(a,b,a+1,a+1,b,b+1);
  }
 }
 const geo=new BufferGeometry().setAttribute('position',new BufferAttribute(Float32Array.from(points),3))
  .setIndex(new BufferAttribute(Uint16Array.from(indices),1));
 geo.computeVertexNormals();
 return doc.createPrimitive()
  .setIndices(attribute('SCALAR',geo.index.array))
  .setAttribute('POSITION',attribute('VEC3',geo.attributes.position.array))
  .setAttribute('NORMAL',attribute('VEC3',geo.attributes.normal.array))
  .setAttribute('TEXCOORD_0',attribute('VEC2',Float32Array.from(uv)));
}
function terrain(sheet,root,{x,z},y){
 const raw=root.listNodes().find(node=>node.getExtras().category==='terrain')?.getMesh().listPrimitives()[0];
 if(!raw)throw Error('Missing terrain in '+sheet);
 let p;
 const clip=importInfrastructure&&sheet==='6-NW-7C'?HA_TSUEN_MARKED_EDGE:null;
 if(approach||clip)p=sampledTerrain(raw,x,z,y,clip,approach);
 else{
  const position=raw.getAttribute('POSITION'),xyz=position.getArray().slice(),min=position.getMin([]),max=position.getMax([]);
  // Snap sub-metre source registration differences to the common 750 × 600 m sheet grid.
  for(let i=0;i<xyz.length;i+=3){
   xyz[i]=(xyz[i]-min[0])*750/(max[0]-min[0])-375;
   xyz[i+2]=(xyz[i+2]-min[2])*600/(max[2]-min[2])-300;
  }
  p=doc.createPrimitive().setIndices(attribute('SCALAR',raw.getIndices().getArray()))
   .setAttribute('POSITION',attribute('VEC3',xyz));
  for(const key of ['NORMAL','TEXCOORD_0']){
   const source=raw.getAttribute(key);
   p.setAttribute(key,attribute(source.getType(),source.getArray()));
  }
 }
 const image=raw.getMaterial().getBaseColorTexture();
 const texture=doc.createTexture(sheet).setImage(image.getImage()).setMimeType(image.getMimeType());
 p.setMaterial(doc.createMaterial(sheet).setBaseColorTexture(texture).setMetallicFactor(0).setRoughnessFactor(1));
 scene.addChild(doc.createNode('Terrain · LandsD '+sheet).setTranslation([x,y,z])
  .setExtras({category:'terrain',sheet}).setMesh(doc.createMesh(sheet).addPrimitive(p)));
}
const structures=bounds?doc.createMaterial('LandsD buildings').setBaseColorFactor([.72,.72,.69,1]).setMetallicFactor(0).setRoughnessFactor(.91):null;
const infrastructure=importInfrastructure?doc.createMaterial('LandsD infrastructure').setBaseColorFactor([.62,.62,.58,1]).setMetallicFactor(0).setRoughnessFactor(.92):null;
const included=new Set();
function buildings(sheet,root,{x,z},y){
 const cells=new Map();
 for(const node of root.listNodes()){
  const {category:kind}=node.getExtras();
  const category=['lowrise','midrise','podium','tower'].includes(kind)?'building':'infrastructure';
  if(category==='infrastructure'&&(!infrastructure||!['bridge','footbridge','rail','subway'].includes(kind)))continue;
  const pol=node.getMesh().listPrimitives()[0],indices=pol.getIndices().getArray();
  const positions=pol.getAttribute('POSITION').getArray(),normals=pol.getAttribute('NORMAL').getArray();
  for(const feature of node.getExtras().features){
   const {id,first,count,bounds:[x0,,z0,x1,,z1]}=feature;
   const bx=x+(x0+x1)/2,bz=z+(z0+z1)/2,r=Math.hypot(x1-x0,z1-z0)/2;
   if(included.has(id)||!bounds.some(box=>inTerrainBounds(box,bx,bz,-.1)))continue;
   if(!phase2Clear(bx,bz,r+1)||streets.buildingBlocked(bx,bz,r+1)
    ||guideway.some(p=>Math.hypot(p.x-bx,p.z-bz)<p.width+r+1))continue;
   included.add(id);
   const k=category+':'+key(Math.floor(bx/180),Math.floor(bz/180));
   if(!cells.has(k))cells.set(k,{category,points:[],normals:[],indices:[],features:[]});
   const group=cells.get(k),seen=new Map();
   group.features.push({...feature,first:group.indices.length});
   for(const index of indices.subarray(first,first+count)){
    if(!seen.has(index)){
     seen.set(index,group.points.length/3);
     const i=index*3;
     group.points.push(positions[i],positions[i+1],positions[i+2]);
     group.normals.push(normals[i],normals[i+1],normals[i+2]);
    }
    group.indices.push(seen.get(index));
   }
  }
 }
 for(const [k,group] of cells){
  const Indices=group.points.length/3>65535?Uint32Array:Uint16Array;
  const p=doc.createPrimitive().setMaterial(group.category==='building'?structures:infrastructure).setIndices(attribute('SCALAR',Indices.from(group.indices)))
   .setAttribute('POSITION',attribute('VEC3',Float32Array.from(group.points)))
   .setAttribute('NORMAL',attribute('VEC3',Float32Array.from(group.normals)));
  scene.addChild(doc.createNode('LandsD '+sheet+' '+k).setTranslation([x,y,z])
   .setExtras({category:group.category,sheet,features:group.features}).setMesh(doc.createMesh().addPrimitive(p)));
 }
}
for(const sheet of sheets){
 const root=(await io.read(join(folder,sheet.toLowerCase()+'.glb'))).getRoot();
 const [e,y,n]=root.getExtras().origin,origin=fromHK(e,n);
 terrain(sheet,root,origin,y-DATUM);
 if(bounds)buildings(sheet,root,origin,y-DATUM);
}
doc.createExtension(EXTMeshoptCompression).setEncoderOptions({method:EXTMeshoptCompression.EncoderMethod.FILTER});
await io.write('public/assets/'+asset,doc);
console.log(name,sheets.length+' sheets',included.size+' structure features');
