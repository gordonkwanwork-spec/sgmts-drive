import * as T from 'three';
import {MeshoptDecoder} from 'meshoptimizer/meshopt_decoder.module.js';
import {kitLibrary} from '../street/furniture.js';

const SHELL_WIDTH=7.5,SHELL_DEPTH=8.5,EDGE=.10;
let download;

export function villageHouseLibrary(scene){
  const library=kitLibrary(scene),byStoreys=[[],[],[],[]],windows=new Set();
  for(const node of [...scene.children].sort((a,b)=>a.name.localeCompare(b.name))){
   const storeys=node.userData.storeys;
   if(!/^V\d\d$/.test(node.name)||!byStoreys[storeys])continue;
   const parts=library(node.name),bounds=new T.Box3();
   for(const {geometry,material} of parts){
    geometry.computeBoundingBox();
    bounds.union(geometry.boundingBox);
    if(material.name==='village_window')windows.add(material);
   }
   const size=bounds.getSize(new T.Vector3()),center=bounds.getCenter(new T.Vector3());
   if(Math.min(size.x,size.y,size.z)<=0)throw Error('Empty village template '+node.name);
   for(const {geometry} of parts)geometry.translate(-center.x,-bounds.min.y,-center.z);
   byStoreys[storeys].push({name:node.name,storeys,parts,size,center});
  }
  if(byStoreys.slice(1).some(parts=>!parts.length))throw Error('Missing village height variants');
  return {byStoreys,windows};
}

export function loadVillageHouses(loader,base){
 if(!download)download=loader.setMeshoptDecoder(MeshoptDecoder).loadAsync(base+'assets/village-houses.glb?v=populated-1').then(({scene})=>villageHouseLibrary(scene))
  .catch(error=>{console.warn('Village house models unavailable',error);return null;});
 return download;
}

// Use the front or a side of the approved rectangle, whichever faces the nearest lane.
// A quarter turn swaps the two target dimensions and keeps the same world footprint.
function frontTurn({x,z,angle},lanes){
 let dx=0,dz=0,best=Infinity;
 for(const {line} of lanes)for(let i=1;i<line.length;i++){
  const [a,b]=line[i-1],[c,d]=line[i],u=c-a,v=d-b;
  const t=T.MathUtils.clamp(((x-a)*u+(z-b)*v)/(u*u+v*v),0,1);
  const px=a+t*u-x,pz=b+t*v-z,l=px*px+pz*pz;
  if(l<best){best=l;dx=px;dz=pz;}
 }
 const u=dx*Math.cos(angle)-dz*Math.sin(angle),v=dx*Math.sin(angle)+dz*Math.cos(angle);
 if(Math.abs(u)>Math.abs(v))return u>0?1:-1;
 return v<0?2:0;
}

export function fitVillageHouse(block,y,template,lanes=[]){
 const turn=frontTurn(block,lanes),quarter=turn===1||turn===-1;
 const {x,z}=block,angle=block.angle+turn*Math.PI/2,{size,center}=template;
 const sx=((quarter?block.d:block.w)-2*EDGE)/size.x,sz=((quarter?block.w:block.d)-2*EDGE)/size.z;
 const u=-center.x*sx,v=-center.z*sz,c=Math.cos(angle),s=Math.sin(angle);
 const base={x:x+c*u+s*v,z:z-s*u+c*v,w:SHELL_WIDTH*sx,d:SHELL_DEPTH*sz,angle};
 return {x,y,z,angle,scale:[sx,block.h/size.y,sz],template,base};
}

export function villageHouseMeshes(houses){
 const cells=new Map();
 for(const house of houses){
  const key=house.template.name+':'+Math.floor(house.x/100)+':'+Math.floor(house.z/100);
  if(!cells.has(key))cells.set(key,[]);
  cells.get(key).push(house);
 }
 return [...cells.values()].flatMap(group=>group[0].template.parts.map(({geometry,material})=>{
  const mesh=new T.InstancedMesh(geometry,material,group.length),m=new T.Matrix4(),s=new T.Vector3();
  group.forEach(({x,y,z,angle,scale},i)=>mesh.setMatrixAt(i,m.makeRotationY(angle).scale(s.fromArray(scale)).setPosition(x,y,z)));
  mesh.name='Village house '+group[0].template.name;
  mesh.userData.sharedHouseGeometry=true;
  mesh.castShadow=mesh.receiveShadow=true;
  return mesh;
 }));
}

const grayBlockGeometry=new T.BoxGeometry(1,1,1).translate(0,.5,0);
const grayBlockMaterial=new T.MeshStandardMaterial({color:0x9da29f,roughness:.97});
export function villageMassingMeshes(blocks){
 const cells=new Map(),matrix=new T.Matrix4(),size=new T.Vector3();
 for(const block of blocks){
  const key=Math.floor(block.x/125)+':'+Math.floor(block.z/125);
  if(!cells.has(key))cells.set(key,[]);
  cells.get(key).push(block);
 }
 return [...cells.values()].map(cell=>{
  const mesh=new T.InstancedMesh(grayBlockGeometry,grayBlockMaterial,cell.length);
  cell.forEach(({x,y,z,w,d,h,angle},i)=>mesh.setMatrixAt(i,matrix.makeRotationY(angle).scale(size.set(w,h,d)).setPosition(x,y,z)));
  mesh.name='Village gray blocks';
  mesh.userData.sharedHouseGeometry=true;
  mesh.receiveShadow=true;
  return mesh;
 });
}

export function lightVillageWindows(kit,on){
 for(const m of kit?.windows||[]){m.emissive.set(0xffc991);m.emissiveIntensity=on?.16:0;}
}
