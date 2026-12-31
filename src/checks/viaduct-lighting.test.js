// Geometry checks use an image handle; browser checks verify embedded textures.
globalThis.self??=globalThis;
globalThis.createImageBitmap??=async()=>({width:1024,height:1024,close(){}});
// Surveyed rail overlay and night lighting of Hung Shui Kiu Station and its entrances.
// Run: node src/checks/viaduct-lighting.test.js
import assert from 'node:assert/strict';
import {sample,project,LENGTH,STOPS,RAILWAY,railSample,roadSection,CYCLE_BRIDGES} from '../alignment.js';

// The two LandsD rail troughs remain continuous and nearly straight through the station.
const STEP=2;
let minTurnRadius=Infinity;
for(let u=0;u<=RAILWAY.length;u+=STEP){
 const p=RAILWAY.at(u),q=RAILWAY.at(u-STEP);
 for(const k of ['x','y','z','tx','tz','heading','westY','eastY','west','east'])assert(Number.isFinite(p[k]),`rail ${k} finite at u=${u}`);
 assert(Math.abs(Math.hypot(p.tx,p.tz)-1)<1e-9);
 assert(RAILWAY.distance(p.x,p.z)<.01);
 assert(Math.abs(p.westY-q.westY)<.38&&Math.abs(p.eastY-q.eastY)<.38,`no sudden deck steps at u=${u}`);
 const turn=Math.abs(Math.atan2(q.tx*p.tz-q.tz*p.tx,q.tx*p.tx+q.tz*p.tz));
 if(turn>1e-9)minTurnRadius=Math.min(minTurnRadius,STEP/turn);
}
const a2=STOPS[1],centre=railSample(a2.s);
assert.equal(RAILWAY.station,a2.s);assert(Math.abs(centre.u-RAILWAY.stationU)<1e-6);
for(let d=-105;d<=105;d+=4){
 const p=RAILWAY.at(RAILWAY.stationU+d);
 assert(Math.abs(p.heading-centre.heading)<.02,`station alignment near straight at ${d}m`);
 assert(Math.abs((p.x-centre.x)*centre.lx+(p.z-centre.z)*centre.lz)<.15);
 assert(Math.abs(p.west-centre.west)<.14&&Math.abs(p.east-centre.east)<.14,'platform distance remains consistent through the station');
}
const r=sample(project(centre.x,centre.z));
assert((centre.x-r.x)*r.lx+(centre.z-r.z)*r.lz < -100,'station remains beyond the plaza');

// Environment uses the imported viaduct and fixtures, with no residual procedural deck or piers.
const noop=new Proxy(function(){},{get:(t,k)=>k===Symbol.toPrimitive?()=>0:k==='canvas'?{}:noop,apply:()=>noop,set:()=>true});
globalThis.document??={createElement:()=>({width:0,height:0,getContext:()=>noop,style:{}})};
document.createElementNS??=()=>({addEventListener(){},removeEventListener(){},set src(value){}});
const T=await import('three'),{buildEnvironment,sceneryClear,cycleClearance}=await import('../environment.js');
for(let s=0;s<LENGTH;s+=30){const r=sample(s);assert(!sceneryClear(r.x,r.z,10));}
const {GLTFLoader}=await import('three/addons/loaders/GLTFLoader.js'),{readFile}=await import('node:fs/promises');
const data=await readFile('public/assets/street-kit.glb'),kit=await new GLTFLoader().parseAsync(data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength),'');
const furniture=JSON.parse((await import('node:fs')).readFileSync(new URL('../../public/street/furniture.json',import.meta.url),'utf8'));
const scene=new T.Scene(),env=buildEnvironment(scene,kit.scene,{furniture}),meshes=[];scene.traverse(o=>{if(o.isMesh)meshes.push(o);});
assert(!meshes.some(m=>m.name==='MTR-viaduct'||m.name.startsWith('MTR-pier')),'Only the LandsD railway deck and piers are used');
const rails=meshes.filter(m=>m.name==='MTR-rail');assert.equal(rails.length,1);
rails[0].geometry.computeBoundingBox();
const box=rails[0].geometry.boundingBox;
for(let u=0;u<=RAILWAY.length;u+=STEP){
 const p=RAILWAY.at(u);
 assert(box.min.y<=p.westY+.15&&box.max.y>=p.eastY+.15-1e-5);
}
assert(rails[0].castShadow&&rails[0].receiveShadow);
const station=scene.getObjectByName('Hung Shui Kiu Station');assert(Math.hypot(station.position.x-centre.x,station.position.z-centre.z)<1e-6);assert(Math.abs(station.rotation.y-centre.heading)<1e-9);
const night=meshes.filter(m=>m.name==='Station night lighting'),nightOnly=night.filter(m=>m.userData.nightOnly);
assert.equal(night.length,4,'station lighting merges into four meshes');assert.equal(nightOnly.length,2);
const glass=station.children.find(m=>m.material.transparent).material;
env.setNight(false);assert(nightOnly.every(m=>!m.visible),'LED lines and light spill hidden by day');assert.equal(glass.emissiveIntensity,0);assert.equal(glass.emissive.getHex(),0);
env.setNight(true);assert(nightOnly.every(m=>m.visible),'LED lines and light spill shown at night');assert(glass.emissiveIntensity>0&&glass.emissive.getHex()!==0,'station glazing glows warm at night');
env.setNight(false);assert.equal(glass.emissive.getHex(),0,'day appearance restored');
// Paving light pools: HSK concourse, both HSWRL entrances and every SGMTS ramp end have baked lamp positions.
const near=(x,z,r)=>env.lampPositions.some(l=>Math.hypot(l.x-x,l.z-z)<r);
const hall=station.localToWorld(new T.Vector3(-22,0,0));assert(near(hall.x,hall.z,16),'concourse hall lights the plaza');
const entrances=scene.getObjectByName('A2 interchange square').children.filter(g=>g.name==='HSWRL underground entrance');
assert.equal(entrances.length,2);
for(const entrance of entrances){const p=entrance.getWorldPosition(new T.Vector3());assert(near(p.x,p.z,10));}
const {stationAccess}=await import('../environment.js');let ramps=0;
for(const st of STOPS)for(const platform of st.platforms)for(const dir of [-1,1]){if(st.id==='A1'&&dir===-1)continue;const {a,b}=stationAccess(st,platform,dir);for(const p of [a[1],b[1]])assert(near(p.x,p.z,1.5),`ramp lamp at ${st.id}`);ramps++;}
console.log(`Surveyed track mesh and side-platform alignment passed (lowest sampled local radius: ${minTurnRadius.toFixed(1)} m).`);
console.log(`Night lighting checks passed: 4 merged station lighting meshes, day/night toggles, lamp pools at the concourse, both HSWRL entrances and ${ramps} SGMTS ramps.`);

for(const p of env.plots)assert(sceneryClear(p.x,p.z,p.radius),'Every building clears the full cycleway and bridge approaches');
assert(env.plantings.length>5000,'Dense planted verges');
assert.equal(new Set(env.plantings.map(p=>p.kind)).size,5);
for(const p of env.plantings){const s=project(p.x,p.z),r=sample(s);const low=p.verge&&['grass','meadow'].includes(p.kind);assert(Math.hypot(p.x-r.x,p.z-r.z)>=roadSection(s).right+(p.strip?3.95:low?4:4.2)&&cycleClearance(p.x,p.z)>=(p.strip?2.2:low?2.35:2.7)&&env.plots.every(q=>Math.hypot(q.x-p.x,q.z-p.z)>=q.radius+.5),'Adjacent planting stays outside paths and buildings');assert(p.heightScale>=1.3,'Taller verge planting');}
// City furniture keys the two D1 crossings by junction and underpass chainage.
for(const road of ['J3971','U4398','depot','service'])assert(env.lampPositions.some(l=>l.road===road),road+' is lit');
assert(env.lampPositions.some(l=>l.kind==='underbridge'),'underbridges are lit');
for(const l of env.lampPositions)assert(Number.isFinite(l.x+l.y+l.z),'Finite lamp position');
for(const m of meshes.filter(m=>m.name==='Road D1 connecting alignment'&&m.material===env.materials.road))assert(m.userData.nightOverlay,'D1 surface receives lighting');
env.update(800,2);assert.equal(env.windTime.value,2);env.setNight(true);
assert(meshes.filter(m=>m.name==='Fixed night illumination').every(m=>m.visible));

const {pedestrianBridges}=await import('../pedestrian-footbridges.js');
const {pavementLight}=await import('../environment.js');
for(const bridge of pedestrianBridges){
 for(let z=-bridge.half+1;z<bridge.half;z+=1){
  const p=bridge.world(0,z);assert(pavementLight(new T.Vector3(p.x,bridge.datum+6.4,p.z),env.lampPositions)>.3,'Pedestrian deck continuously lit');
 }
}
// Verges between the left footpath and cycle track are planted wherever at least 0.9 m of open grass exists.
{const {pavementLight}=await import('../environment.js'),{cycleOffset,cycleSample,cycleCrossing,cycleBridgeAt,cycleBridgeHeight,JUNCTIONS}=await import('../alignment.js');
 const cells=new Map(),key=(x,z)=>Math.floor(x/2)+','+Math.floor(z/2);for(const p of env.plantings){const k=key(p.x,p.z);if(!cells.has(k))cells.set(k,[]);cells.get(k).push(p);}
 const near=(x,z,d)=>{for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)for(const p of cells.get((Math.floor(x/2)+i)+','+(Math.floor(z/2)+j))||[])if(Math.hypot(p.x-x,p.z-z)<d)return true;return false;};
 let open=0,planted=0;
 for(let s=10;s<LENGTH-10;s+=5){const inner=-(roadSection(s).right+3.75),outer=cycleOffset(s)+2;if(inner-outer<.45)continue;const lat=(inner+outer)/2,r=sample(s),x=r.x+r.lx*lat,z=r.z+r.lz*lat;
  if(!sceneryClear(x,z,0,true)||STOPS.some(st=>Math.abs(s-st.s)<st.footprintLength/2+14))continue;open++;if(near(x,z,1.6))planted++;}
 assert(planted/open>.9,`verge planted ${planted}/${open}`);
 // Nothing planted between the A2 plaza and the cycle track.
 const a2=STOPS[1];assert(!env.plantings.some(p=>{const s=project(p.x,p.z),r=sample(s),lat=(p.x-r.x)*r.lx+(p.z-r.z)*r.lz;return s>a2.s-110&&s<a2.s+120&&lat<cycleOffset(s)-2&&lat>-84;}),'No vegetation between the A2 plaza and the cycle track');
 // The ground-level cycle track sits in lamp light, except under station roofs and at road crossings.
 const lamps=env.lampPositions.map(l=>({...l,axis:l.axis||sample(l.s)}));let dark=[];
 for(let s=10;s<LENGTH-10;s+=2){if(cycleCrossing(s)||STOPS.some(st=>Math.abs(s-st.s)<st.footprintLength/2+2)||!cycleBridgeAt(s)&&JUNCTIONS.some(j=>Math.abs(j.s-s)<j.halfWidth+4))continue;const c=cycleSample(s),v=new T.Vector3(c.x,c.groundY+cycleBridgeHeight(s),c.z);if(pavementLight(v,lamps.filter(l=>Math.abs(l.x-v.x)<30&&Math.abs(l.z-v.z)<30))<.3)dark.push(s);}
 assert(dark.length<8,'Cycle track dark at '+dark.slice(0,10).join(','));
 // Planting carries the baked lamp light used at night.
 const glow=meshes.filter(m=>m.isInstancedMesh&&/^vegetation-/.test(m.name)).flatMap(m=>[...m.geometry.attributes.nightGlow.array]);assert(glow.filter(g=>g>.3).length>glow.length*.2,'Verge planting lit at night');
 // Trees (canopy and trunk) use the wind/night-light shader and most catch lamp spill.
 const trees=meshes.filter(m=>m.isInstancedMesh&&/^(foliage|trunk)-/.test(m.name));assert(trees.every(m=>m.material.customProgramCacheKey()==='verge-wind-v3'),'Tree materials keep the night-light shader');
 const treeGlow=trees.flatMap(m=>[...m.geometry.attributes.nightGlow.array]);assert(treeGlow.filter(g=>g>.2).length>treeGlow.length*.6,'Trees lit at night');
 console.log(`Verge fill ${planted}/${open}, clear A2 plaza strip, lit cycle track (${dark.length} dark samples) and lit planting passed`);}
console.log(`${env.plantings.length} clear verge plantings, wind updates, connecting road lamps and lit D1 surfaces passed`);

for(const b of pedestrianBridges)for(const lamp of env.lampPositions.filter(l=>l.kind==='lamp_connecting')){
 const dx=lamp.x-b.frame.x,dz=lamp.z-b.frame.z;
 const lateral=dx*b.frame.lx+dz*b.frame.lz,along=dx*b.frame.tx+dz*b.frame.tz;
 if(Math.abs(along)<b.half)assert(Math.abs(lateral)>3,'Lamp inside footbridge roof on '+b.road.name);
}
assert.equal(scene.children.filter(g=>g.name.startsWith('Pedestrian footbridge')).length,8);
assert.equal(meshes.filter(m=>m.name==='Moving lift floor').length,16);
assert(!meshes.some(m=>m.name==='Cycle bridge approach ramp'||m.name.startsWith('cycle-ramp-pier-')));
assert(!meshes.some(m=>m.name.startsWith('planter-')),'No concrete tree boxes');
assert(meshes.some(m=>m.name.startsWith('tree-shrub-')),'Trees have shrub underplanting');
assert.equal(new Set(env.trees.map(t=>t.kind)).size,6,'Six tree species');assert(env.trees.some(t=>t.kind.startsWith('bare')),'Some trees are leafless');
assert(!meshes.some(m=>/^(foliage|foliage-leaf)-bare/.test(m.name)),'Leafless species have no crown');
console.log('Pedestrian spans and lift floors, six tree species (two leafless) and shrub bases passed');

const plantsWithLOD=meshes.filter(m=>m.userData.full&&m.userData.low);
assert(plantsWithLOD.length>100,'Planting is divided into small distance-selectable cells');
for(const mesh of plantsWithLOD){const full=mesh.userData.full,low=mesh.userData.low;assert((low.index?.count||low.attributes.position.count)<(full.index?.count||full.attributes.position.count)*.35,'Distant geometry is substantially smaller');}
const plant=plantsWithLOD.find(m=>m.userData.s>700&&m.userData.s<2000),s=plant.userData.s;
env.update(s,0);assert(plant.visible&&plant.geometry===plant.userData.full,'Nearby detail retained');
env.update(s+150,0);assert(plant.visible&&plant.geometry===plant.userData.low,'Distant plant simplified');
env.update(s+700,0);assert(!plant.visible,'Far planting culled');
console.log('Near/full, distant/simplified and far/culled vegetation checks passed');
