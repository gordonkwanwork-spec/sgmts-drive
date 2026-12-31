import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {fromHK,DATUM} from '../alignment.js';
import {LANDSD_INFRASTRUCTURE_ASSET,landsdRemovedBuildingIds,landsdInfrastructureIds,landsdRetainedBuildingIds} from '../landsd-infrastructure.js';
import {reviewTrains} from './trains.js';
import {hskVillageRoadConflictIds,hskVillageSourceIds} from '../landsd-hsk-scenery.js';
import {indexFootprints} from './conflicts.js';
import {SHEK_PO_BOUNDS,shekPoExcavation} from '../city/shek-po-channel.js';
import {riverExcavation} from '../a2-river-alignment.js';
import {roadEarthworks,TIN_YING_EDGE} from '../tin-ying.js';
import {castlePeakTrackGround} from '../city/castle-peak-light-rail.js';
import {surfaceSampler} from '../street/network.js';
import './viewer.css';

const $=id=>document.getElementById(id);
const data=new URL('landsd-review-data/',document.baseURI);
const stage=$('viewport'),scene=new T.Scene(),camera=new T.PerspectiveCamera(46,1,1,18000);
const renderer=new T.WebGLRenderer({antialias:true,powerPreference:'low-power'});
renderer.setPixelRatio(Math.min(1.5,devicePixelRatio));stage.append(renderer.domElement);
scene.background=new T.Color(0xdde8ea);
scene.add(new T.HemisphereLight(0xf7fcff,0x859390,2.1));
const sun=new T.DirectionalLight(0xfff7e9,2.45);sun.position.set(-600,1200,-850);scene.add(sun);
const controls=new OrbitControls(camera,renderer.domElement);
controls.maxDistance=10000;controls.minDistance=18;controls.maxPolarAngle=Math.PI/2-.015;
const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const places={hsk:[816720,832690,1120],a2River:[816775,832690,400],hau:[816145,834550,900],lau:[816525,836300,780],tsw:[818235,835650,3200],chung:[817560,835835,900]};
const tiles=new Map(),queued=new Set(),inFlight=new Set(),failed=new Set(),overview=new Map();
const ray=new T.Raycaster(),pointer=new T.Vector2();
const overlapFill=new T.MeshBasicMaterial({color:0xed113c,transparent:true,opacity:.83,side:T.DoubleSide,depthTest:false,depthWrite:false});
const overlapEdge=new T.LineBasicMaterial({color:0xfff1f3,transparent:true,opacity:.95,depthTest:false,depthWrite:false});
const selection=new T.Box3Helper(new T.Box3(),0xdf6e24);
selection.visible=false;
Object.assign(selection.material,{depthTest:false,depthWrite:false,transparent:true});
selection.renderOrder=20;scene.add(selection);
const storageKey='sgmts-landsd-review-v1';
const hidden=new Map();
try{for(const item of JSON.parse(localStorage.getItem(storageKey)??'[]'))hidden.set(item.id,item);}catch{}
let manifest,game,trains,findConflict=()=>null,detailed=[],candidates=[],picked=null,renderPending=false,tileTimer;
const gameGroup=new T.Group();scene.add(gameGroup);
const importedBatches=[],importedIds=new Set();
const usedIds=new Set([...landsdInfrastructureIds,...landsdRetainedBuildingIds,...hskVillageSourceIds]);
const landsdStatus=[{layer:'referenceLandsD',label:'Reference only'},{layer:'usedLandsD',label:'Used in game',color:0x6aa88e},
 {layer:'excludedLandsD',label:'Excluded from game',color:0xeb934c}];
const getStatus=id=>hidden.has(id)||removedBuildings.has(id)?2:usedIds.has(id)?1:0;
let terrainCut,plazaCut,lightRailBounds,a2RiverBounds,shekPoLoaded=false;
const cutVertices=new WeakMap();
const satellite={value:1},terrainColor={value:new T.Color(0x8a936e)};
const terrainPaint={
 map:{value:null},region:{value:new T.Vector4()},opacity:{value:0},
 road:{value:new T.Color(0x407daf)},footpath:{value:new T.Color(0xb0aca0)}
};
function setTinYingCut(samples){
 if(samples.length<2)return;
 const length=(samples.length-1)*3;
 const route={length,sample(s){
  const i=Math.min(samples.length-2,Math.floor(s/3)),t=s/3-i;
  const [x,y,z]=samples[i].map((v,k)=>T.MathUtils.lerp(v,samples[i+1][k],t));
  return {x,y,z};
 }};
 const xs=samples.map(([x])=>x),zs=samples.map(([, ,z])=>z);
 terrainCut={earth:roadEarthworks(route,TIN_YING_EDGE,5),bounds:new T.Box3(
  new T.Vector3(Math.min(...xs)-20,-Infinity,Math.min(...zs)-20),
  new T.Vector3(Math.max(...xs)+20,Infinity,Math.max(...zs)+20))
 };
}
// Match the survey terrain to the captured paving levels while the game layer is visible.
function setPlazaCut(){
 game.updateMatrixWorld(true);
 const plazaNames=new Set(['Hung Shui Kiu regional plaza','A2 riverside square']);
 const bounds=new T.Box3(),surfaces=[];
 for(const node of game.children){
  if(!node.isMesh||!plazaNames.has(node.userData.name??node.name))continue;
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',node.geometry.attributes.position.clone());
  geometry.setIndex(node.geometry.index);
  geometry.applyMatrix4(node.matrixWorld);
  geometry.computeBoundingBox();
  bounds.union(geometry.boundingBox);
  surfaces.push({geometry});
 }
 if(surfaces.length)plazaCut={height:surfaceSampler(surfaces),bounds};
}
function applyGameTerrainCuts(mesh){
 if(!terrainCut&&!shekPoLoaded&&!plazaCut&&!lightRailBounds&&!a2RiverBounds)return;
 let cut=cutVertices.get(mesh);
 if(!cut){
  mesh.updateWorldMatrix(true,false);
  const vertices=[],box=new T.Box3().setFromObject(mesh);
  const cutPlaza=plazaCut&&box.intersectsBox(plazaCut.bounds);
  const cutLightRail=lightRailBounds?.intersectsBox(box);
  const cutA2River=a2RiverBounds?.intersectsBox(box);
  if(cutPlaza||cutLightRail||cutA2River||(terrainCut&&box.intersectsBox(terrainCut.bounds))||(shekPoLoaded&&box.intersectsBox(SHEK_PO_BOUNDS))){
   const pos=mesh.geometry.attributes.position,p=new T.Vector3();
   for(let i=0;i<pos.count;i++){
    p.fromBufferAttribute(pos,i).applyMatrix4(mesh.matrixWorld);
    const grade=terrainCut?.earth.grade(p.x,p.z,p.y)??p.y;
    let y=shekPoLoaded?shekPoExcavation(p.x,p.z,grade):grade;
    if(cutA2River)y=riverExcavation(p.x,p.z,y);
    if(cutLightRail)y=castlePeakTrackGround(p.x,p.z,y);
    if(cutPlaza){
     const paving=plazaCut.height(p.x,p.z);
     if(paving!=null)y=Math.min(y,paving-.12);
    }
    const y0=pos.getY(i);
    if(y< p.y-.01)vertices.push([i,y0,y0+y-p.y]);
   }
  }
  cut={vertices};cutVertices.set(mesh,cut);
 }
 const visible=gameGroup.visible;
 if(!cut.vertices.length||cut.visible===visible)return;
 cut.visible=visible;
 const g=mesh.geometry,pos=g.attributes.position;
 for(const [i,source,graded] of cut.vertices)pos.setY(i,visible?graded:source);
 pos.needsUpdate=true;g.computeBoundingBox();g.computeBoundingSphere();
}
function installRoadPaint(mesh){
 applyGameTerrainCuts(mesh);
 const material=mesh.material;
 if(material.userData.roadPaint)return;
 material.userData.roadPaint=true;
 material.customProgramCacheKey=()=> 'landsd-game-road-paint';
 material.onBeforeCompile=shader=>{
  Object.assign(shader.uniforms,{gameRoadMap:terrainPaint.map,gameRoadRegion:terrainPaint.region,
   satelliteVisible:satellite,plainTerrainColor:terrainColor,gameRoadOpacity:terrainPaint.opacity,gameRoadColor:terrainPaint.road,gameFootwayColor:terrainPaint.footpath});
  shader.vertexShader='varying vec2 reviewXZ;\n'+shader.vertexShader.replace('#include <begin_vertex>',
   '#include <begin_vertex>\nreviewXZ=(modelMatrix * vec4(transformed, 1.0)).xz;');
  shader.fragmentShader=`
   varying vec2 reviewXZ;
   uniform sampler2D gameRoadMap;
   uniform vec4 gameRoadRegion;
   uniform float satelliteVisible,gameRoadOpacity;
   uniform vec3 plainTerrainColor;
   uniform vec3 gameRoadColor,gameFootwayColor;
  `+shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
   diffuseColor.rgb=mix(plainTerrainColor,diffuseColor.rgb,satelliteVisible);
   vec2 roadUV=(reviewXZ-gameRoadRegion.xy)/max(abs(gameRoadRegion.zw),vec2(0.001))*sign(gameRoadRegion.zw);
   if(gameRoadRegion.z!=0.0&&all(greaterThanEqual(roadUV,vec2(0.0)))&&all(lessThanEqual(roadUV,vec2(1.0)))){
    vec4 coverage=texture2D(gameRoadMap,roadUV);
    float road=coverage.r/max(0.001,coverage.r+coverage.g);
    vec3 fragmentColor=mix(gameFootwayColor,gameRoadColor,road);
    diffuseColor.rgb=mix(diffuseColor.rgb,fragmentColor,coverage.a*gameRoadOpacity);
   }`);
 };
 material.needsUpdate=true;
}
const removedBuildings=new Set([...landsdRemovedBuildingIds,...hskVillageRoadConflictIds]);
const overlaps=new T.Group();scene.add(overlaps);
const source=new T.Group();scene.add(source);
function render(){
 if(renderPending)return;
 renderPending=true;requestAnimationFrame(()=>{renderPending=false;renderer.render(scene,camera);});
}
new ResizeObserver(()=>{
 camera.aspect=stage.clientWidth/Math.max(1,stage.clientHeight);camera.updateProjectionMatrix();
 renderer.setSize(stage.clientWidth,stage.clientHeight,false);render();
}).observe(stage);
controls.addEventListener('change',()=>{
 const topView=controls.getPolarAngle()<.07;
 $('topView').textContent=topView?'Tilted view':'Top view';
 render();clearTimeout(tileTimer);tileTimer=setTimeout(refreshArea,180);
});
const moveKeys=new Set(),forward=new T.Vector3(),stride=new T.Vector3();
let moveFrame=0,lastMoveTime=0,lastMoveTiles=0;
const moveCodes=new Set(['KeyW','KeyA','KeyS','KeyD','Space','ControlLeft','ControlRight']);
const shiftCodes=new Set(['ShiftLeft','ShiftRight']);
const pressed=(...codes)=>codes.some(code=>moveKeys.has(code));
renderer.domElement.tabIndex=0;
renderer.domElement.setAttribute('aria-label','3D map. WASD moves, Shift boosts, Space rises, and Control descends.');
renderer.domElement.addEventListener('pointerdown',()=>renderer.domElement.focus({preventScroll:true}));
function moveCamera(now){
 moveFrame=0;
 if(![...moveKeys].some(code=>moveCodes.has(code)))return;
 const dt=Math.min(.05,(now-lastMoveTime)/1000);
 lastMoveTime=now;
 const along=Number(moveKeys.has('KeyW'))-Number(moveKeys.has('KeyS'));
 const across=Number(moveKeys.has('KeyD'))-Number(moveKeys.has('KeyA'));
 const vertical=Number(pressed('Space'))-Number(pressed('ControlLeft','ControlRight'));
 if(along||across||vertical){
  camera.getWorldDirection(forward);forward.y=0;forward.normalize();
  const speed=T.MathUtils.clamp(.52*controls.getDistance(),16,1800)*(pressed(...shiftCodes)?3:1);
  stride.set(forward.x*along-forward.z*across,vertical,forward.z*along+forward.x*across).normalize().multiplyScalar(dt*speed);
  camera.position.add(stride);
  controls.target.add(stride);
  controls.update();
  if(now-lastMoveTiles>240){lastMoveTiles=now;refreshArea();}
 }
 moveFrame=requestAnimationFrame(moveCamera);
}
window.addEventListener('keydown',event=>{
 if(!manifest||event.altKey||event.metaKey||event.target.closest?.('input,select,textarea,[contenteditable]'))return;
 if(shiftCodes.has(event.code)){moveKeys.add(event.code);return;}
 if(!moveCodes.has(event.code)||event.code==='Space'&&event.target.closest?.('button'))return;
 moveKeys.add(event.code);event.preventDefault();
 if(!moveFrame){lastMoveTime=performance.now();moveFrame=requestAnimationFrame(moveCamera);}
});
window.addEventListener('keyup',event=>moveKeys.delete(event.code));
window.addEventListener('blur',()=>moveKeys.clear());
document.addEventListener('visibilitychange',()=>{if(document.hidden)moveKeys.clear();});
$('topView').onclick=()=>{
 const direction=controls.getPolarAngle()<.07?new T.Vector3(-.40,.72,.60):new T.Vector3(0,1,.001);
 direction.setLength(controls.getDistance());
 camera.position.copy(controls.target).add(direction);
 controls.update();
};
function selectArea(){
 clearSelection();
 const [west,south,east,north]=manifest.bounds;
 const full=[(west+east)/2,(south+north)/2,Math.hypot(east-west,north-south)*.90];
 const [e,n,range]=places[$('area').value]??full,p=fromHK(e,n);
 controls.target.set(p.x,18,p.z);camera.position.copy(controls.target).add(new T.Vector3(-.40,.72,.60).multiplyScalar(range));
 controls.update();refreshArea();render();
}
$('area').onchange=selectArea;
function tileDistance(t){
 const p=fromHK(t.e+375,t.north-300);
 return Math.hypot(Math.max(0,Math.abs(p.x-controls.target.x)-375),Math.max(0,Math.abs(p.z-controls.target.z)-300));
}
function updateStatus(){
 const count=detailed.filter(id=>tiles.has(id)).length,unavailable=detailed.filter(id=>failed.has(id)).length;
 const shown=manifest?manifest.tiles.length+' indexed sheets':'Loading sheet index';
 $('mapStatus').textContent=shown+(manifest?' · '+count+' local detail sheets':'')+(inFlight.size?' · Loading detail…':'')+
 ($('candidates').checked&&candidates.length?' · '+candidates.length+' possible overlaps':'')+
 (unavailable?' · '+unavailable+' detail '+(unavailable===1?'sheet unavailable':'sheets unavailable'):'')+(!game?' · Loading game assets…':'');
}
function refreshArea(){
 if(!manifest)return;
 const range=controls.getDistance(),limit=range>3300?850:Math.min(1550,range*.83+190);
 detailed=manifest.tiles.filter(t=>tileDistance(t)<limit).sort((a,b)=>tileDistance(a)-tileDistance(b)).slice(0,range>3300?9:16).map(t=>t.id);
 for(const [id,tile] of tiles)tile.root.visible=detailed.includes(id);
 for(const id of detailed)if(!tiles.has(id)&&!failed.has(id)&&!inFlight.has(id))queued.add(id);
 for(const id of queued)if(!detailed.includes(id))queued.delete(id);
 trimCache();pump();applyLayers();
}
function trimCache(){
 if(tiles.size<=20)return;
 for(const [id,{root}] of tiles){
  if(detailed.includes(id))continue;
  root.removeFromParent();
  root.traverse(o=>{
   o.geometry?.dispose();
   for(const material of Array.isArray(o.material)?o.material:[o.material]){
    material?.map?.dispose();material?.dispose();
   }
  });
  tiles.delete(id);
  if(tiles.size<=20)break;
 }
}
function pump(){
 while(inFlight.size<3&&queued.size){
  const id=queued.values().next().value;queued.delete(id);inFlight.add(id);
  const record=manifest.tiles.find(t=>t.id===id);
  loadTile(record).catch(error=>{failed.add(id);console.warn(id,error);}).finally(()=>{inFlight.delete(id);refreshArea();});
 }
 updateStatus();
}
async function loadTile(record){
 const {scene:root}=await loader.loadAsync(new URL(record.id.toLowerCase()+'.glb',data).href);
 const {x,z}=fromHK(record.e+375,record.north-300);root.position.set(x,6-DATUM,z);
 const features=[],batches=[];
 root.traverse(o=>{
  if(!o.isMesh)return;
  const kind=o.userData.category,building=['tower','podium','midrise','lowrise'].includes(kind);
  if(kind==='terrain'){o.material.map.anisotropy=2;installRoadPaint(o);return;}
  const ranges=o.userData.features??[];
  const batch={...maskable(o),building,ranges:[]};
  for(const feature of ranges){
   const [a,b,c,d,e,f]=feature.bounds,y=6-DATUM;
   const bounds=[a+x,b+y,c+z,d+x,e+y,f+z];
   const item={...feature,bounds,sheet:record.id,kind,building};
   batch.ranges.push(item);features.push(item);
  }
  batches.push(batch);
 });
 tiles.set(record.id,{root,features,batches});root.visible=detailed.includes(record.id);source.add(root);
}
function maskable(mesh){
 const original=mesh.geometry.index.array;
 mesh.geometry.setIndex(new T.BufferAttribute(original.slice(),1).setUsage(T.DynamicDrawUsage));
 return {mesh,original,active:[]};
}
function applyIndexMask(batch,parts,all){
 const signature=parts.length===all.length&&!batch.filtered?'all':parts.map(item=>item.id).join(',');
 if(signature===batch.signature)return;
 const {mesh,original}=batch,index=mesh.geometry.index;
 let total=0;
 batch.active=parts.map(item=>{
  const start=total;total+=item.count;
  if(signature!=='all')index.array.set(original.subarray(item.first,item.first+item.count),start);
  return {start,item};
 });
 if(signature==='all')index.array.set(original);
 index.needsUpdate=true;mesh.geometry.setDrawRange(0,total);batch.signature=signature;
}
function showStatuses(batch,ranges,allow=()=>true){
 const checked=landsdStatus.map(status=>$(status.layer).checked);
 const parts=[[],[],[]],{mesh}=batch;
 for(const item of ranges){
  const status=getStatus(item.id);
  if(checked[status]&&allow(item,status))parts[status].push(item);
 }
 const signature=parts.map(list=>list.map(item=>item.id).join(',')).join('|');
 if(batch.statusSignature!==signature){
  batch.statusSignature=signature;
  if(!Array.isArray(mesh.material)){
   const base=mesh.material;
   mesh.material=landsdStatus.map(({color},i)=>{
    if(i===0)return base;
    const mat=base.clone();
    mat.color.setHex(color);return mat;
   });
  }
  const selected=parts.flat();
  batch.filtered=selected.some((item,i)=>ranges[i]!==item);
  applyIndexMask(batch,selected,ranges);
  mesh.geometry.clearGroups();
  let first=0;
  for(const [i,list] of parts.entries()){
   const count=list.reduce((sum,item)=>sum+item.count,0);
   if(count)mesh.geometry.addGroup(first,count,i);
   first+=count;
  }
 }
 const ghost=$('ghost').checked;
 for(const material of mesh.material){
  if(material.transparent===ghost)continue;
  material.transparent=ghost;material.opacity=ghost?.36:1;
  material.depthWrite=!ghost;material.needsUpdate=true;
 }
 return batch.active;
}
const gameMaterials=new Map();
function applyLayers(){
 satellite.value=$('satellite').checked?1:0;
 gameGroup.visible=$('game').checked;
 const gameGhost=$('ghostGame').checked;
 terrainPaint.opacity.value=gameGroup.visible?(gameGhost?.37:.90):0;
 trains?.setLayer(gameGhost);
 for(const [material,original] of gameMaterials){
  const transparent=gameGhost||original.transparent;
  const opacity=original.opacity*(gameGhost?.32:1);
  if(material.transparent===transparent&&material.opacity===opacity)continue;
  material.transparent=transparent;material.opacity=opacity;
  material.depthWrite=gameGhost?false:original.depthWrite;material.needsUpdate=true;
 }
 for(const mesh of overview.values()){
  const {category,sheet}=mesh.userData;
  const layer=category==='terrain'?'terrain':'buildings';
  mesh.visible=$(layer).checked&&!tiles.get(sheet??mesh.name)?.root.visible;
  if(category==='terrain')installRoadPaint(mesh);
  if(mesh.visible&&category==='massing'&&mesh.userData.ranges){
   const {ranges}=mesh.userData;
   mesh.userData.mask??=maskable(mesh);
   showStatuses(mesh.userData.mask,ranges);
  }
 }
 const marked=new Set(),visibleCandidates=[];
 for(const {root,features,batches} of tiles.values()){
  if(!root.visible)continue;
  const terrain=root.children.find(x=>x.userData.category==='terrain');if(terrain)terrain.visible=$('terrain').checked;
  if(terrain)installRoadPaint(terrain);
  for(const asset of features)if(game&&asset.building&&getStatus(asset.id)!==2&&asset.conflict===undefined)asset.conflict=findConflict(asset.bounds);
  for(const batch of batches){
   const {mesh,building,ranges}=batch;
   mesh.visible=$(building?'buildings':'infra').checked;
   const active=showStatuses(batch,ranges,(item,status)=>!importedIds.has(item.id)&&
    !(status!==2&&$('preview').checked&&item.conflict));
   if(mesh.visible)for(const {item} of active){
    if(getStatus(item.id)===2||!item.conflict||marked.has(item.id))continue;
    marked.add(item.id);visibleCandidates.push(item);
   }
   mesh.userData.batch=batch;
  }
 }
 for(const batch of importedBatches){
  batch.mesh.visible=$('infra').checked;
  showStatuses(batch,batch.ranges);
 }
 const overlapList=$('overlapList'),previous=overlapList.value;
 candidates=visibleCandidates.sort((a,b)=>b.conflict.area-a.conflict.area||a.id.localeCompare(b.id));
 overlapList.replaceChildren(new Option(candidates.length?'Choose an overlap ('+candidates.length+')':'None',''),
  ...candidates.map(item=>new Option(item.conflict.id+' · '+Math.round(item.conflict.area)+' m² · '+item.sheet,item.id)));
 if(candidates.some(item=>item.id===previous))overlapList.value=previous;
 drawOverlaps();
 updateStatus();render();
}
function drawOverlaps(){
 for(const object of [...overlaps.children]){object.removeFromParent();object.geometry.dispose();}
 if(!$('candidates').checked||!candidates.length)return;
 const fill=[],edges=[],items=[];
 for(const item of candidates){
  const y=item.bounds[4]+.55;
  for(const {polygon,id,area} of item.conflict.regions){
   const hit={...item,conflict:{id,area}};
   const points=polygon.map(([x,z])=>new T.Vector2(x,z));
   const faces=T.ShapeUtils.triangulateShape(points,[]);
   for(const face of faces){
    for(const i of face)fill.push(points[i].x,y,points[i].y);
    items.push(hit);
   }
   for(let i=0;i<points.length;i++){
    const a=points[i],b=points[(i+1)%points.length];
    edges.push(a.x,y,a.y,b.x,y,b.y);
   }
  }
 }
 const mesh=new T.Mesh(new T.BufferGeometry(),overlapFill);
 mesh.geometry.setAttribute('position',new T.Float32BufferAttribute(fill,3));
 mesh.renderOrder=10;mesh.userData.items=items;
 const lines=new T.LineSegments(new T.BufferGeometry(),overlapEdge);
 lines.geometry.setAttribute('position',new T.Float32BufferAttribute(edges,3));
 lines.renderOrder=11;
 overlaps.add(mesh,lines);
}
for(const id of ['terrain','satellite','buildings','infra','usedLandsD','referenceLandsD','excludedLandsD','game','ghost','ghostGame','candidates','preview'])$(id).onchange=applyLayers;
function formatPoint(p){
 const origin=fromHK(0,0);
 return 'E '+Math.round(p.x-origin.x).toLocaleString()+' · N '+Math.round(origin.z-p.z).toLocaleString()+' · '+(p.y+DATUM).toFixed(1)+' mPD';
}
function clearSelection(){
 picked=null;selection.visible=false;$('decision').disabled=$('restore').disabled=true;
 $('details').textContent='Select a red overlap area, building, bridge or terrain point.';
}
function showAsset(item){
 picked=item;
 const {id,sheet,kind,bounds,conflict}=item;
 selection.box.min.fromArray(bounds);selection.box.max.fromArray(bounds,3);
 selection.visible=true;
 $('details').textContent=sheet+' · '+kind+' · '+id+'\n'+(hidden.has(id)?'Hidden in this review':landsdStatus[getStatus(id)].label)+(conflict?'\nPossible overlap with '+conflict.id+' · '+Math.round(conflict.area)+' m² in plan.':'');
 $('decision').disabled=hidden.has(id);$('restore').disabled=!hidden.has(id);render();
}
function save(){
 localStorage.setItem(storageKey,JSON.stringify([...hidden.values()]));
 $('hidden').replaceChildren(new Option(hidden.size?'Choose an asset ('+hidden.size+')':'None',''),
  ...[...hidden.values()].map(item=>new Option(item.id+' · '+item.sheet,item.id)));
}
save();
function focusAsset(item){
 showAsset(item);
 const at=selection.box.getCenter(new T.Vector3());
 const offset=camera.position.clone().sub(controls.target).setLength(260);
 controls.target.copy(at);camera.position.copy(at).add(offset);
 controls.update();refreshArea();
}
$('hidden').onchange=()=>{const item=hidden.get($('hidden').value);if(item)focusAsset(item);};
$('overlapList').onchange=()=>{const item=candidates.find(item=>item.id===$('overlapList').value);if(item){$('ghostGame').checked=true;focusAsset(item);}};
$('decision').onclick=()=>{if(picked){const {id,sheet,kind,bounds,conflict}=picked;hidden.set(id,{id,sheet,kind,bounds,conflict:conflict&&{id:conflict.id,area:conflict.area}});save();showAsset(picked);applyLayers();}};
$('restore').onclick=()=>{if(picked){hidden.delete(picked.id);save();showAsset(picked);applyLayers();}};
$('exportPlan').onclick=()=>{
 const url=URL.createObjectURL(new Blob([JSON.stringify({version:1,reference:'HK1980 / mPD',terrain:'LandsD',hideLandsD:[...hidden.values()].map(({id,sheet,kind,conflict})=>({id,sheet,kind,conflict}))},null,2)+'\n'],{type:'application/json'}));
 const link=document.createElement('a');link.href=url;link.download='sgmts-landsd-review.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
};
let down;
renderer.domElement.addEventListener('pointerdown',e=>{down=[e.clientX,e.clientY];});
renderer.domElement.addEventListener('pointerup',e=>{
 if(e.button!==0||!down||Math.hypot(e.clientX-down[0],e.clientY-down[1])>4)return;
 const rect=renderer.domElement.getBoundingClientRect();
 pointer.set(2*(e.clientX-rect.left)/rect.width-1,1-2*(e.clientY-rect.top)/rect.height);ray.setFromCamera(pointer,camera);
 const patch=overlaps.children[0];
 const overlapHit=patch&&ray.intersectObject(patch,false)[0];
 if(overlapHit){showAsset(patch.userData.items[overlapHit.faceIndex]);return;}
 const targets=[...(gameGroup.visible?game?.children??[]:[]),...[...overview.values()].filter(mesh=>mesh.visible)];
 for(const {root} of tiles.values())if(root.visible)root.traverse(o=>{if(o.isMesh&&o.visible)targets.push(o);});
 for(const {mesh} of importedBatches)if(mesh.visible)targets.push(mesh);
 const hits=ray.intersectObjects(targets,false);
 const hit=($('ghostGame').checked&&hits.find(({object})=>object.userData.batch))||hits[0];
 if(!hit)return;
 const {batch,category}=hit.object.userData;
 if(batch){
  const offset=3*hit.faceIndex;
  const range=batch.active.find(r=>offset>=r.start&&offset<r.start+r.item.count);
  if(range){showAsset(range.item);return;}
 }
 picked=null;selection.visible=false;$('decision').disabled=$('restore').disabled=true;
 const sampleRay=new T.Raycaster(hit.point.clone().setY(1200),new T.Vector3(0,-1,0));
 const land=category==='terrain'||category==='massing'?null:sampleRay.intersectObjects(targets.filter(o=>o.userData.category==='terrain'),false)[0];
 $('details').textContent=(category==='terrain'?'LandsD terrain':category==='massing'?'LandsD overview massing · zoom in for detail':'Game · '+(category??'asset'))+'\n'+formatPoint(hit.point)+
  (land?'\n'+(hit.point.y-land.point.y).toFixed(1)+' m relative to LandsD terrain at this point.':'');
 render();
});
async function initialise(){
 loader.loadAsync(new URL('assets/'+LANDSD_INFRASTRUCTURE_ASSET,document.baseURI).href).then(({scene:root})=>{
  const buildings=[];
  root.traverse(mesh=>{
   if(!mesh.isMesh)return;
   const {category:kind,features,sheet}=mesh.userData;
   if(kind==='building'){buildings.push(mesh);return;}
   const ranges=features.map(feature=>({...feature,kind,sheet:feature.sheet??sheet??'LandsD'}));
   for(const {id} of ranges)importedIds.add(id);
   const batch={...maskable(mesh),ranges};
   mesh.userData.batch=batch;
   importedBatches.push(batch);
  });
  for(const mesh of buildings)mesh.removeFromParent();
  scene.add(root);applyLayers();
 }).catch(error=>console.warn('LandsD highway and railway overview unavailable',error));
 const response=await fetch(new URL('index.json',data));if(!response.ok)throw Error('LandsD sheet index is unavailable.');
 manifest=await response.json();selectArea();
 loader.loadAsync(new URL('overview.glb',data).href).then(({scene:root})=>{
  root.children.forEach(mesh=>overview.set(mesh.name,mesh));scene.add(root);applyLayers();
 }).catch(()=>{});
 loader.loadAsync(new URL('assets/tuen-ma-train.glb',document.baseURI).href).then(({scene:model})=>{
  trains=reviewTrains(model,gameGroup,camera,render);
  trains.setLayer($('ghostGame').checked);
 }).catch(error=>console.warn('Tuen Ma trains unavailable',error));
 const result=await loader.loadAsync(new URL('sgmts-city.glb',data).href);
 game=result.scene;
 const coverage=game.children.find(o=>o.userData.category==='road-coverage');
 if(coverage){
  const {originX,originZ,width,height,metresPerPixel}=coverage.userData.cal;
  terrainPaint.map.value=coverage.material.map;
  const depth=height*metresPerPixel;
  const zDown=coverage.userData.zDown;
  terrainPaint.region.value.set(originX,zDown?originZ:originZ+depth,width*metresPerPixel,zDown?depth:-depth);
  coverage.removeFromParent();
 }
 const extras=game.userData.footprints?game.userData:result.parser.json.scenes[0].extras;
 setTinYingCut(extras?.tinYingCut??[]);
 setPlazaCut();
 const ballast=game.children.find(o=>(o.userData.name??o.name)==='Light Rail ballast');
 if(ballast){
  lightRailBounds=new T.Box3().setFromObject(ballast).expandByScalar(22);
  lightRailBounds.min.y=-Infinity;lightRailBounds.max.y=Infinity;
 }
 shekPoLoaded=Boolean(game.getObjectByName('Shek Po Channel water'));
 const river=game.children.find(o=>(o.userData.name??o.name)==='Flowing water');
 if(river){
  a2RiverBounds=new T.Box3().setFromObject(river).expandByScalar(52);
  a2RiverBounds.min.y=-Infinity;a2RiverBounds.max.y=Infinity;
 }
 for(const id of extras?.landsdExcluded??[])removedBuildings.add(id);
 if(extras?.landsdInGame){
  usedIds.clear();for(const id of extras.landsdInGame)usedIds.add(id);
 }
 for(const mesh of game.children){
  const material=mesh.material;
  if(material&&!gameMaterials.has(material))gameMaterials.set(material,{
   transparent:material.transparent,opacity:material.opacity,depthWrite:material.depthWrite
  });
 }
 gameGroup.add(game);findConflict=indexFootprints(extras?.footprints??[]);applyLayers();
}
initialise().catch(error=>{$('mapStatus').textContent=error.message;console.error(error);});
