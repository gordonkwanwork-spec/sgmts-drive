import * as T from 'three';
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {BUILDINGS} from '../depot.js';
import {fromHK,sample,project} from '../alignment.js';
import {inShekPoChannel} from '../city/shek-po-channel.js';
import {mask} from '../comparison/capture.js';

const decoration=/advert|station sign|illumination|screen text|guide lines|guidance|marking|paint|lamp|bollard|\btrees?\b|vegetation|hedge|grass|shrub|lights?|ramp trucks|ramp wheels/i;
const structures=/pier|column|girder|deck|parapet|road|paving|footpath|bridge|stairs|carriageway/i;

export async function captureReviewGame({scene,kitCity,lotGroup,envRoots,stations,extensionWorld,paving,materials}){
 const source=new T.Scene();
 source.name='SGMTS City review';
 const colors={building:0x7299bb,station:0x5ba2c4,transport:0x4b779c,pavement:0xb0aca0,site:0xa7a191};
 const palette=Object.fromEntries(Object.entries(colors).map(([kind,color])=>[kind,new T.MeshStandardMaterial({color,roughness:.87,side:T.DoubleSide})]));
 const cal={originX:-2300,originZ:-5100,width:3000,height:4096,metresPerPixel:1.6};
 const roadMask=mask(cal,'#00ff00'),roads=[],pavements=[],landsdInGame=new Set();
 const addRoad=(mesh,kind,accept)=>{(kind==='road'?roads:pavements).push({mesh,accept});};
 const isRoad=mesh=>mesh.material===materials.road||mesh.material===materials.busBay||/carriageway$/.test(mesh.name);
 const isPaving=mesh=>mesh.userData.corridorPaving||/footpath|footway|pavement|paving|forecourt|regional plaza|riverside square|bank paths/i.test(mesh.name)||
  [materials.walk,materials.walkGrey,materials.walkBuff].includes(mesh.material);

 const inCorridorGround=(x,y,z)=>{
  const p=sample(project(x,z));
  return y-p.groundY<1.8&&y-p.groundY>-1.8;
 };
 const crossing=fromHK(817373.3,835828.5);
 const exposedGround=(x,y,z)=>!inShekPoChannel(x,z)&&(!extensionWorld?.tinYingCut||
  Math.abs(x-crossing.x)>20||Math.abs(z-crossing.z)>69);
 const batches=new Map(),matrix=new T.Matrix4(),transform=new T.Matrix4();
 scene.updateMatrixWorld(true);
 scene.traverse(o=>{
  if(o.userData.landsd_id)landsdInGame.add(o.userData.landsd_id);
  if(o.isMesh)for(const feature of o.userData.features??[])if(feature.id)landsdInGame.add(feature.id);
 });
 function add(root,kind,filter=()=>true){
  if(!root)return;
  root.traverse(o=>{
   if(!o.isMesh||o.isSkinnedMesh||o.userData.cityTerrain||o.userData.landsd_id||decoration.test(o.name)||!filter(o))return;
   if(!o.geometry.attributes.position?.count)return;
   function part(m){
    const geometry=new T.BufferGeometry();
    for(const name of ['position','normal'])if(o.geometry.attributes[name])geometry.setAttribute(name,o.geometry.attributes[name].clone());
    const count=geometry.attributes.position.count;
    geometry.setIndex(o.geometry.index?.clone()??new T.BufferAttribute(Uint32Array.from({length:count},(_,i)=>i),1));
    if(!geometry.attributes.normal)geometry.computeVertexNormals();
    geometry.applyMatrix4(m);geometry.computeBoundingBox();
    const q=geometry.boundingBox.getCenter(new T.Vector3());
    const category=typeof kind==='function'?kind(o):kind;
    const cell=[category,Math.floor(q.x/500),Math.floor(q.z/500)].join(':');
    if(!batches.has(cell))batches.set(cell,[]);
    batches.get(cell).push(geometry);
   }
   if(o.isInstancedMesh){for(let i=0;i<o.count;i++){o.getMatrixAt(i,matrix);part(transform.multiplyMatrices(o.matrixWorld,matrix));}}
   else part(o.matrixWorld);
  });
 }
 // The Tuen Ma assets are already batched by material in the game. Keep their UVs,
 // signs, glazing and finishes in the review while retaining the comparison palette around them.
 function addRailAsset(root,category,include=()=>true){
  root?.traverse(o=>{
   if(!o.isMesh||!o.visible||!include(o))return;
   const mesh=o.isInstancedMesh?new T.InstancedMesh(o.geometry,o.material,o.count):new T.Mesh(o.geometry,o.material);
   if(o.isInstancedMesh)mesh.instanceMatrix=o.instanceMatrix;
   mesh.name=o.name;
   mesh.userData.category=typeof category==='function'?category(o):category;
   o.matrixWorld.decompose(mesh.position,mesh.quaternion,mesh.scale);
   source.add(mesh);
  });
 }
 add(kitCity,'building',o=>o.geometry.hasAttribute('sGrid'));
 add(lotGroup,'building');
 for(const {root} of stations)add(root,'station');
 addRailAsset(scene.getObjectByName('Tuen Ma Line'),'transport',o=>/^Railway (steel|concrete|wire|insulator|ballast)$/.test(o.name));
 addRailAsset(scene.getObjectByName('Shek Po Channel'),'water');
 add(scene.getObjectByName('Route 10 · playable carriageways'),'transport',isRoad);
 addRailAsset(scene.getObjectByName('A2 river and promenades'),o=>o.name==='Flowing water'?'water':'site');
 const streetKind=mesh=>isPaving(mesh)?'pavement':'transport';
 add(extensionWorld?.root,streetKind,o=>o.parent===extensionWorld.root&&structures.test(o.name)&&!(/terrain/i.test(o.name)));
 for(const mesh of extensionWorld?.root.children??[]){
  if(/carriageway$/.test(mesh.name)&&!/^Tin Wah/.test(mesh.name))addRoad(mesh,'road',/^Tin Ying Road/.test(mesh.name)?null:extensionWorld.surfaceInReview);
  else if(/raised footpath|Channel bank paths/.test(mesh.name))addRoad(mesh,'pavement',extensionWorld.surfaceInReview);
 }
 for(const root of envRoots){
  if(Number.isFinite(root.userData.s)){
   add(root,streetKind,o=>structures.test(o.name)||isRoad(o)||isPaving(o));
   root.traverse(mesh=>{
    if(!mesh.isMesh)return;
    if(mesh.material===materials.road)addRoad(mesh,'road',inCorridorGround);
    else if(mesh.userData.corridorPaving)addRoad(mesh,'pavement',inCorridorGround);
   });
  }
  else if(root.name==='Hung Shui Kiu Station')addRailAsset(root,'station');
  else if(root.name==='MTR-rail'||root.name==='Castle Peak Road Light Rail and planters')addRailAsset(root,'transport');
  else if(/^(?:A1 terminal roundabout|A1 loop footpath|A1-connected-throat)$/.test(root.name)){
   add(root,streetKind);
   root.traverse(mesh=>{if(mesh.isMesh)addRoad(mesh,isPaving(mesh)?'pavement':'road');});
  }
  else if(/Drawn street network|SGMTS depot|sewage|footbridge|A2 iconic|square|forecourt|junction|underpass/i.test(root.name)){
   const stationSquare=/^A2 (?:interchange|riverside) square$/.test(root.name);
   if(stationSquare)addRailAsset(root,'pavement',isPaving);
   add(root,mesh=>isRoad(mesh)?'transport':isPaving(mesh)?'pavement':'site',
    mesh=>!stationSquare||!isPaving(mesh));
   root.traverse(mesh=>{
    if(!mesh.isMesh||decoration.test(mesh.name))return;
    if(isRoad(mesh))addRoad(mesh,'road',exposedGround);
    else if(isPaving(mesh))addRoad(mesh,'pavement',exposedGround);
   });
  }
 }
 add(paving,'pavement');
 if(paving)addRoad(paving,'pavement');
 for(const {mesh,accept} of pavements)roadMask.project(mesh,accept);
 roadMask.ctx.fillStyle='#ff0000';
 for(const {mesh,accept} of roads)roadMask.project(mesh,accept);
 const maskTexture=new T.CanvasTexture(roadMask.c);
 maskTexture.flipY=false;
 const maskMesh=new T.Mesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({map:maskTexture}));
 maskMesh.name='Game road coverage';maskMesh.userData={category:'road-coverage',cal,zDown:true};
 source.add(maskMesh);
 for(const [cell,parts] of batches){
  const kind=cell.split(':')[0],mesh=new T.Mesh(mergeGeometries(parts),palette[kind]);
  mesh.name=cell;mesh.userData.category=kind;source.add(mesh);
  for(const part of parts)part.dispose();
 }
 const footprints=kitCity.userData.sink.shells.map(({P,y0,y1},i)=>({id:'City building '+(i+1),poly:P.map(p=>[p.x,p.z]),y0,y1}));
 for(const lot of lotGroup.userData.cityPlan)for(const poly of lot.footprints)footprints.push({id:'Lot '+lot.lotId,poly});
 for(const [i,b] of BUILDINGS.entries())footprints.push({id:'Depot '+(i+1),poly:[[b.x0,b.z0],[b.x1,b.z0],[b.x1,b.z1],[b.x0,b.z1]]});
 const sewage=scene.getObjectByName('Sewage treatment complex');
 for(const {name,poly} of sewage?.userData.buildingFootprints??[])footprints.push({id:name,poly});
 source.userData={footprints,landsdInGame:[...landsdInGame].sort(),
  landsdExcluded:scene.userData.landsdExcluded??[],tinYingCut:extensionWorld?.tinYingCut??[]};
 return new GLTFExporter().parseAsync(source,{binary:true});
}
