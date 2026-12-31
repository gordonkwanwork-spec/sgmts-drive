import assert from 'node:assert/strict';
import fs from 'node:fs';
import {polygonContains,circleIntersects,rectangle,segmentsCross,edges,boundaryDistance} from '../lots/geometry.js';
import {pointInPolygon} from '../lots/wand.js';
import {junctions,networkMask} from '../street/network.js';
import {cityDiagnostics} from '../city-plan.js';
import {readSetting,writeSetting} from '../settings.js';
const ctx2d=new Proxy({},{get:(_,k)=>k==='measureText'?()=>({width:0}):k==='createLinearGradient'?()=>({addColorStop(){}}):()=>{},set:()=>true});
globalThis.document={createElement:()=>({getContext:()=>ctx2d,width:0,height:0})};
const {massingParts,buildLots,occupiedBy,useOf,lotMaterials}=await import('../lots/massing.js');
const {villageFrontageClear,villageOverlap,villageRoadLayout}=await import('../lots/village.js');
const {villageMassingMeshes}=await import('../lots/village-houses.js');
const frontage=villageFrontageClear([{c:[100,200],u:[0,1],v:[-1,0],w:10,d:20,gap:4}]);
assert(!frontage(117,200,0),'rear apron stays clear of village infill');
assert(!frontage(86,200,.2),'front forecourt stays clear of village infill');
assert(!frontage(90,210,2.1),'village canopies stay off the side of the rotated frontage');
assert(frontage(85,200,.9),'free land just beyond the forecourt stays available');
const road=networkMask({roads:[{preset:'local',pts:[[0,-100],[0,100]]}],areas:[]});
let queries=0;for(const radius of [0,1,5,10,20,40,60])for(let x=-100;x<=100;x+=5){const expected=Math.abs(x)<7.15+radius+.5;assert.equal(road.blocked(x,0,radius),expected,`road radius ${radius}, x ${x}`);queries++;}
const diagonal=networkMask({areas:[{finish:'buff',pts:[[9,9],[11,9],[11,11],[9,11]]}]});assert(diagonal.onPaving(0,0,15));assert(!diagonal.onPaving(0,0,12));
const grass=networkMask({areas:[{finish:'grass',pts:[[0,0],[10,0],[10,10],[0,10]]}]});assert(grass.buildingBlocked(5,5));assert(!grass.blocked(5,5));
const notch=[[0,0],[120,0],[120,120],[85,120],[85,55],[75,55],[75,120],[0,120]];
assert(!polygonContains(notch,rectangle({x:60,z:60,w:80,d:80})), 'concave notch crossing must fail');
const synthetic={id:'audit-gic',zone:'G/IC',maxStoreys:3,poly:[[0,0],[120,0],[120,120],[0,120]]};
const ctx={ground:(x,z)=>x*.01+z*.005,allowed:()=>true};
const a=massingParts(synthetic,ctx),b=massingParts(synthetic,ctx);assert(a.footprints.length>0);
assert.deepEqual(a.trees,b.trees,'generation deterministic');assert.deepEqual(a.footprints,b.footprints);
const {lots}=JSON.parse(fs.readFileSync(new URL('../../public/lots/lots.json',import.meta.url)));
const {renderedGround,sceneryClear}=await import('../environment.js');
const {network}=JSON.parse(fs.readFileSync(new URL('../../public/street/furniture.json',import.meta.url)));
const actualRoads=networkMask(network,renderedGround);
const modelCtx={ground:renderedGround,
 allowed:(x,z,r)=>sceneryClear(x,z,r)&&!actualRoads.buildingBlocked(x,z,r),
 allowedLow:(x,z,r)=>sceneryClear(x,z,r,true)&&!actualRoads.blocked(x,z,r)};
// The residential towers at 25-72 and 34A-45 are kit buildings now (src/city/corridor-plots.js towerPlots).
for(const id of ['43B-south']){
 const lot=lots.find(l=>l.id===id),out=massingParts(lot,modelCtx);
 assert(out.footprints.length>0,id+' keeps the blocks clear of the gazette streets');
 for(const p of out.footprints)assert(polygonContains(lot.poly,p)&&p.every(([x,z])=>!actualRoads.buildingBlocked(x,z,.45)),id+' fits its parcel and roads');
}
const logistics=lots.find(l=>l.id==='42A-22'),parking=rectangle(logistics.model.parking);
const logisticsParts=massingParts(logistics,{...modelCtx,allowed:sceneryClear});
assert.equal(logisticsParts.ramps.length,2,'42A-22 has its original warehouse and a second one');
assert(polygonContains(logistics.poly,parking),'parking is inside the logistics parcel');
let footprints=0,trees=0,yards=0;
for(const lot of [synthetic,...lots.filter(l=>l.model?.type==='massing')]){
 const out=massingParts(lot,ctx);
 if(lot.id==='V-TIN-SAM'){
  const north=Math.min(...lot.poly.map(p=>p[1])),south=Math.max(...lot.poly.map(p=>p[1]));
  const bands=[0,0,0];
  for(const shape of out.footprints){
   const z=shape.reduce((sum,p)=>sum+p[1]/shape.length,0);
   bands[Math.floor(3*(z-north)/(south-north))]++;
  }
  assert(bands.every(count=>count>=20),`${lot.id} leaves a third of the village sparsely populated`);
  assert(out.lawns.length>=8,`${lot.id} has too few planted pockets for a full village`);
 }
 for(const p of out.footprints){assert(polygonContains(lot.poly,p),`${lot.id} footprint outside parcel`);footprints++;}
 for(const p of out.surfaces){assert(polygonContains(lot.poly,p),`${lot.id} hardscape outside parcel`);yards++;}
 for(const t of out.trees){const radius=t.s*2.6+.5;assert(boundaryDistance([t.x,t.z],lot.poly)>=radius,`${lot.id} canopy outside parcel`);assert(!out.footprints.some(p=>circleIntersects(t.x,t.z,radius+1,p)),`${lot.id} canopy meets building`);assert(!out.surfaces.some(p=>circleIntersects(t.x,t.z,radius,p)),`${lot.id} canopy meets hardscape`);if(!t.village)assert.equal(t.y,ctx.ground(t.x,t.z));trees++;}
 if(['open','green'].includes(useOf(lot.zone)))assert.equal(out.footprints.length,0,'green/open zoning preserved');
}
const T=await import('three'),kit=new T.Group(),truck=new T.Group();truck.name='truck';truck.add(new T.Mesh(new T.BoxGeometry(2,3,10),new T.MeshStandardMaterial()));kit.add(truck);
const built=await buildLots(lots,{...ctx,kit});assert(built.children.length>0);assert(built.userData.cityPlan.length>0);built.traverse(n=>{if(n.isMesh)assert(n.geometry,'batched city geometry is valid');});
const villageArea=lots.find(l=>l.id==='V-50');
for(const id of ['V-50','47-38','V-29'])assert.equal(lots.find(l=>l.id===id).model.type,'none',id+' uses LandsD houses');
const villageLots=lots.filter(l=>useOf(l.zone)==='village'&&l.model.type==='massing'),M=lotMaterials();
const villageGroup=await buildLots(villageLots,{ground:()=>0,allowed:()=>true});
const houseGlb=fs.readFileSync(new URL('../../public/assets/village-houses.glb',import.meta.url));
const houseAsset=JSON.parse(houseGlb.subarray(20,20+houseGlb.readUInt32LE(12)));
const houseTemplates=[[],[],[],[]],placedVariants=new Set();
assert.equal(houseAsset.nodes.length,15);
for(const node of houseAsset.nodes){
 const bounds=new T.Box3(),{storeys}=node.extras;
 for(const primitive of houseAsset.meshes[node.mesh].primitives){
  const {min,max}=houseAsset.accessors[primitive.attributes.POSITION];
  bounds.expandByPoint(new T.Vector3(...min));bounds.expandByPoint(new T.Vector3(...max));
 }
 houseTemplates[storeys].push({name:node.name,storeys,size:bounds.getSize(new T.Vector3()),center:bounds.getCenter(new T.Vector3())});
}
assert.deepEqual(houseTemplates.slice(1).map(templates=>templates.length),[1,2,12]);
for(const lot of villageLots){
 assert.equal(lot.model.type,'massing');
 const context={ground:()=>0,allowed:()=>true},village=massingParts(lot,context);
 assert(village.footprints.length>=5,lot.id);
 assert(village.trees.some(t=>t.shrub)&&village.trees.some(t=>!t.shrub),lot.id);
 if(lot.comparison===false){
  const outline=[...lot.poly,...edges(lot.poly).map(([a,b])=>[(a[0]+b[0])/2,(a[1]+b[1])/2])];
  assert(outline.every(p=>pointInPolygon(p,villageArea.poly)||boundaryDistance(p,villageArea.poly)<.02),`${lot.id} extends outside draft Area 50`);
 }
 if(lot.id!=='V-SAN-UK-TSUEN')assert(village.lawns.length>0,`${lot.id} has no village green`);
 for(const lawn of village.lawns){
  assert(polygonContains(lot.poly,lawn),`${lot.id} lawn outside its village zone`);
  assert(![...village.footprints,...village.surfaces].some(p=>villageOverlap(p,lawn)),`${lot.id} lawn occupied by buildings or paving`);
  assert(village.trees.some(t=>!t.shrub&&circleIntersects(t.x,t.z,0,lawn)),`${lot.id} has an unplanted village green`);
 }
 const headings=new Set(village.footprints.map(([a,b])=>Math.round(Math.atan2(b[1]-a[1],b[0]-a[0])*20)));
 assert(headings.size>=3,`${lot.id} collapsed into uniform building rows`);
 for(const [i,shape] of village.footprints.entries()){
  assert(polygonContains(lot.poly,shape));
  assert(!village.footprints.slice(i+1).some(other=>villageOverlap(shape,other)),'massing blocks intersect');
 }
 const lanes=village.parts.filter(p=>p.material===M.villageLane),courts=village.parts.filter(p=>p.material===M.villageCourt);
 assert(lanes.length>=2&&courts.length>0,lot.id);
 assert(village.parts.some(p=>p.material===M.villageEarth),lot.id);
 const p=courts[0].geometry.attributes.position,x=p.getX(0),y=p.getY(0),z=p.getZ(0);
 assert(Math.abs(villageGroup.userData.villageHeight(x,z)-y)<.02,'walking grade must follow the rendered platform');
 const detailed=massingParts(lot,{...context,villageHouses:{byStoreys:houseTemplates}});
 for(const key of ['footprints','surfaces','trees','lawns'])assert.deepEqual(detailed[key],village[key],`${lot.id} ${key} changed`);
 assert.deepEqual(detailed.walkables.map(g=>g.attributes.position.array),village.walkables.map(g=>g.attributes.position.array));
 assert.equal(detailed.houses.length,village.footprints.length);
 const roofs=village.parts.filter(p=>p.material===M.villageRoof);
 for(const [i,house] of detailed.houses.entries()){
  const {size,name}=house.template;
  const fit={...house,w:size.x*house.scale[0],d:size.z*house.scale[2]};
  assert(polygonContains(village.footprints[i],rectangle(fit)),`${lot.id} ${name} exceeds its blockout`);
  assert(polygonContains(village.footprints[i],rectangle(house.base)),`${name} foundation exceeds its blockout`);
  assert(Math.abs(house.y+size.y*house.scale[1]-roofs[i].geometry.attributes.position.getY(0))<.001,`${name} changed the blockout height`);
  placedVariants.add(name);
 }
}
assert.equal(placedVariants.size,15);
const strip={roads:[{id:'test-lane',preset:'local',pts:[[1000,5000],[1000,5170]]}],areas:[]};
const roadFrames=junctions(strip,()=>0).roads,streetMask=networkMask(strip,()=>0,roadFrames);
const villageRoads=villageRoadLayout(roadFrames,streetMask);
const roadLot={id:'village-road-test',zone:'V',poly:[[1008,5005],[1165,5005],[1165,5165],[1008,5165]]};
const roadCtx={ground:()=>0,allowed:(x,z,r)=>!streetMask.buildingBlocked(x,z,r),villageRoads};
const roadside=massingParts(roadLot,{...roadCtx,villageHouses:{byStoreys:houseTemplates}});
assert(roadside.houses.filter(h=>h.x<1017).length>=6,'front doors should line the close edge of the street');
assert(roadside.grayBlocks.length>0&&roadside.grayBlocks.every(b=>!villageRoads.detailed(b.x,b.z)),'gray blocks stay behind the detailed edge');
assert(roadside.houses.every(h=>villageRoads.detailed(h.x,h.z)),'only houses near transport use the Blender kit');
assert.deepEqual(roadside.footprints,massingParts(roadLot,roadCtx).footprints,'switching detail cannot move footprints');
for(const m of villageMassingMeshes(roadside.grayBlocks))assert.equal(m.geometry.index.count/3,12,'interior houses use a twelve-triangle box');
const jitter=massingParts({...synthetic,id:'mask-test-0',zone:'GB'},{ground:()=>0,allowed:(x,z,r)=>x-r>=37.75});assert(jitter.trees.length>0);assert(jitter.trees.every(t=>t.x-(2.6*t.s+.5)>=37.75),'final jittered canopy respects exclusions');
const ownership=occupiedBy([{...synthetic,model:{type:'none'}}]);assert(ownership(50,50));assert(ownership(-5,50,10));assert(ownership.study(50,50));assert(!ownership.study(500,500));
const warnings=cityDiagnostics(lots,{});assert(warnings.some(w=>w.includes('missing')));assert(!warnings.some(w=>w.includes('self-crossing')),'source-reviewed parcel rings remain simple');
globalThis.localStorage={getItem(){throw Error('blocked');},setItem(){throw Error('blocked');}};assert.equal(readSetting('a','smooth'),'smooth');writeSetting('a','cinematic');assert.equal(readSetting('a'),'cinematic');
let listener,options,requests=0;Object.defineProperty(globalThis,'navigator',{value:{},configurable:true});globalThis.matchMedia=()=>({matches:false});globalThis.addEventListener=(_,f,o)=>{listener=f;options=o;};globalThis.document={documentElement:{requestFullscreen(){requests++;return Promise.resolve();}}};
const {autoFullscreen}=await import('../fullscreen.js');autoFullscreen();assert.equal(options.once,true);listener();assert.equal(requests,1);
console.log(`City plan: ${queries} radius queries, diagonal paving, concave containment, ${footprints} footprints/${yards} hardscapes/${trees} canopies, determinism, ownership, diagnostics, safe storage/fullscreen passed`);
