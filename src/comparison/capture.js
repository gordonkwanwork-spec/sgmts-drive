// Capture from the assembled scene so a parcel, a frontage plot and a building have distinct outlines.
import {Vector3,Matrix4} from 'three';
import {BUILDINGS,SITE,CV_ROAD,CV_ROAD_WIDTH} from '../depot.js';
import {STW_TANKS,STW_YARDS,UTILITY_BRIDGE} from '../sewage-plant.js';
import {STOPS,sample,PATH,LOOP,cycleSample,CYCLE_INTERRUPTS,cycleTrackEnd} from '../alignment.js';
import {corridorReserve} from '../lots/wand.js';
import {shekPoChannel} from '../city/shek-po-channel.js';
import {CHUNG_FU_CHANNEL} from '../chung-fu-tile.js';
import {PHASE2_MAIN,PHASE2_A9_FOOTPRINT} from '../phase2-alignment.js';
import {TIN_YING_PLAN_POINTS,TIN_YING_RAMP,TIN_YING_ASPHALT} from '../tin-ying.js';

const xy=p=>[p.x,p.z];
const round=v=>Math.round(v*10)/10;
export function mask(cal,colour){
 const c=document.createElement('canvas');c.width=cal.width;c.height=cal.height;
 const ctx=c.getContext('2d'),k=1/cal.metresPerPixel;
 ctx.setTransform(k,0,0,k,-cal.originX*k,-cal.originZ*k);
 ctx.fillStyle=ctx.strokeStyle=colour;ctx.lineJoin=ctx.lineCap='round';
 function path(points){ctx.beginPath();ctx.moveTo(...points[0]);for(const p of points.slice(1))ctx.lineTo(...p);}
 function fill(points){if(points.length<3)return;path(points);ctx.closePath();ctx.fill();}
 function line(points,width){if(points.length<2)return;path(points);ctx.lineWidth=width;ctx.stroke();}
 // Union the horizontal projections of actual triangles, including meshes already merged or instanced.
 function project(mesh,include){
  if(!mesh.isMesh)return;
  const geo=mesh.geometry,pos=geo.attributes.position,idx=geo.index;
  const v=new Vector3(),mat=new Matrix4(),triangles=idx?idx.count:pos.count;
  for(let j=0;j<(mesh.isInstancedMesh?mesh.count:1);j++){
   if(mesh.isInstancedMesh){mesh.getMatrixAt(j,mat);mat.premultiply(mesh.matrixWorld);}else mat.copy(mesh.matrixWorld);
   const pts=new Float64Array(pos.count*2),heights=include?new Float32Array(pos.count):null;
   for(let i=0;i<pos.count;i++){v.fromBufferAttribute(pos,i).applyMatrix4(mat);pts[i*2]=v.x;pts[i*2+1]=v.z;if(heights)heights[i]=v.y;}
   ctx.beginPath();
   for(let i=0;i<triangles;i+=3){
    const a=2*(idx?idx.getX(i):i),b=2*(idx?idx.getX(i+1):i+1),d=2*(idx?idx.getX(i+2):i+2);
    const area=(pts[b]-pts[a])*(pts[d+1]-pts[a+1])-(pts[b+1]-pts[a+1])*(pts[d]-pts[a]);
    if(Math.abs(area)<.01||include&&!include((pts[a]+pts[b]+pts[d])/3,heights[a/2]/3+heights[b/2]/3+heights[d/2]/3,(pts[a+1]+pts[b+1]+pts[d+1])/3))continue;
    const q=area>0?b:d,r=area>0?d:b;
    ctx.moveTo(pts[a],pts[a+1]);ctx.lineTo(pts[q],pts[q+1]);ctx.lineTo(pts[r],pts[r+1]);ctx.closePath();
    if(i%1500===1497){ctx.fill();ctx.beginPath();}
   }
   ctx.fill();
  }
 }
 return {c,ctx,fill,line,project};
}
export async function captureComparison({scene,lots,environment,lotGroup,kitCity,stations,roads}){
 const response=await fetch(import.meta.env.BASE_URL+'lots/ozp-underlay.json');
 if(!response.ok)throw Error('Cannot load the OZP coordinates.');
 const base=await response.json(),m=base.metresPerPixel;
 const cells=lots.flatMap(lot=>lot.poly);
 const terminus=PHASE2_MAIN.sample(PHASE2_MAIN.length);
 cells.push(...PHASE2_A9_FOOTPRINT.map(xy),...TIN_YING_PLAN_POINTS.map(xy),[terminus.x+120,terminus.z-120]);
 const left=Math.min(0,...cells.map(([x])=>Math.floor((x-base.originX)/m)));
 const top=Math.min(0,...cells.map(([,z])=>Math.floor((z-base.originZ)/m)));
 const right=Math.max(base.width,...cells.map(([x])=>Math.ceil((x-base.originX)/m)));
 const bottom=Math.max(base.height,...cells.map(([,z])=>Math.ceil((z-base.originZ)/m)));
 const cal={...base,originX:base.originX+left*m,originZ:base.originZ+top*m,width:right-left,height:bottom-top};
 const built=mask(cal,'#006b62'),used=mask(cal,'#899895');
 scene.updateMatrixWorld(true);
 const sink=kitCity.userData.sink;
 for(const sh of sink.shells)built.fill(sh.P.map(xy));
 for(const rec of lotGroup.userData.cityPlan){
  for(const p of rec.footprints)built.fill(p);
  for(const p of rec.surfaces)used.fill(p);
 }
 for(const g of lotGroup.children)if(g.userData.lotId)g.traverse(built.project);
 for(const p of environment.plots){
  const c=Math.cos(p.angle),s=Math.sin(p.angle);
  built.fill([[-1,-1],[1,-1],[1,1],[-1,1]].map(([u,v])=>[p.x+u*p.w*c/2+v*p.d*s/2,p.z-u*p.w*s/2+v*p.d*c/2]));
 }
 for(const b of BUILDINGS)built.fill([[b.x0,b.z0],[b.x1,b.z0],[b.x1,b.z1],[b.x0,b.z1]]);
 const sanWai=scene.getObjectByName('San Wai · LandsD buildings');
 const sewage=scene.getObjectByName('Sewage treatment complex');
 for(const {poly} of sewage?.userData.buildingFootprints??[])built.fill(poly);
 sanWai?.traverse(built.project);
 for(const name of ['A8 and A9 · LandsD district','Ha Tsuen and Tin Shui Wai · LandsD district','LandsD railway, highway and Nai Wai','Hung Shui Kiu and Tin Sam · LandsD village houses']){
  scene.getObjectByName(name)?.traverse(mesh=>{
   if(mesh.userData.category==='building')built.project(mesh);
   if(['infrastructure','highway','rail','footbridge'].includes(mesh.userData.category))used.project(mesh);
  });
 }
 const lightRail=scene.getObjectByName('Castle Peak Road Light Rail and planters');
 if(lightRail)for(const mesh of lightRail.children){
  if(/^Light Rail (ballast|masonry|planted)$/.test(mesh.name))used.project(mesh);
 }
 for(const t of STW_TANKS){built.ctx.beginPath();built.ctx.arc(t.cx,t.cz,t.r,0,2*Math.PI);built.ctx.fill();}
 const river=scene.getObjectByName('A2 river and promenades');
 if(river){
  for(const name of ['Riverside promenade','Promenade access ramp','Upper riverside footpath','Grassed embankment','Plaza terrace steps','Station promenade ramp','Terrace upper landing']){
   for(const mesh of river.getObjectsByProperty('name',name))used.project(mesh);
  }
  used.ctx.save();used.ctx.fillStyle='#387eaa';river.getObjectByName('Flowing water').traverse(used.project);used.ctx.restore();
 }
 // Use the elevated deck surfaces in plan, with no ground mask in the 3D review.
 scene.getObjectByName('Route 10 · playable carriageways')?.traverse(m=>{
  if(m.name==='Route 10 carriageway')used.project(m);
 });
 const extension=scene.getObjectByName('Phase 2 extension');
 extension?.traverse(m=>{
  if(/(?: carriageway| raised footpath|Channel bank paths)$/.test(m.name))used.project(m);
 });
 if(extension){
  used.ctx.save();used.ctx.fillStyle='#387eaa';used.fill(CHUNG_FU_CHANNEL.map(xy));used.ctx.restore();
 }
 used.ctx.beginPath();used.ctx.arc(LOOP.center.x,LOOP.center.z,LOOP.outerRadius+3.75,0,2*Math.PI);used.ctx.fill();
 used.fill(SITE);used.line(CV_ROAD.map(xy),CV_ROAD_WIDTH);
 for(const y of STW_YARDS)used.fill(y.poly);
 used.line([UTILITY_BRIDGE.start,UTILITY_BRIDGE.end],UTILITY_BRIDGE.width);
 for(const {x,z,r} of corridorReserve()){used.ctx.beginPath();used.ctx.arc(x,z,r,0,2*Math.PI);used.ctx.fill();}
 const end=cycleTrackEnd(),gaps=CYCLE_INTERRUPTS.filter(g=>g.start<end);
 const starts=[0,...gaps.map(g=>g.end)],ends=[...gaps.map(g=>g.start),end];
 for(const [i,start] of starts.entries()){const end=ends[i];
  if(end<=start)continue;
  used.line(Array.from({length:Math.ceil((end-start)/4)+1},(_,i)=>xy(cycleSample(Math.min(end,start+i*4)))),4);
 }
 for(const root of scene.children){
  if(root.name==='Drawn street network'||/^(junction-|underpass-|Pedestrian footbridge )/.test(root.name))root.traverse(used.project);
 }
 for(const name of ['Plot paving','Hung Shui Kiu regional plaza','A2 riverside square','A2 commercial forecourt','A2 iconic footbridge']){
  scene.getObjectByName(name)?.traverse(used.project);
 }
 for(const name of ['Hung Shui Kiu Station','A2 commercial frontage']){
  scene.getObjectByName(name)?.traverse(m=>{if(m.name!=='A2 commercial forecourt')built.project(m);});
 }
 scene.traverse(m=>{
  if(m.name==='HSWRL underground entrance')m.traverse(built.project);
  if(/(?:^|-)oc-roof-\d+$/.test(m.name))built.project(m);
  if(m.name==='A1 island hardstanding'||m.name==='A1-connected-throat')m.traverse(used.project);
 });
 for(const {root} of stations)root.traverse(used.project);

 // Tint carriageways inside the existing occupied mask so parcel coverage uses the same footprint.
 const {road,busBay}=environment.materials;
 used.ctx.save();
 used.ctx.globalCompositeOperation='source-atop';
 used.ctx.fillStyle='#364456';
 scene.traverse(m=>{
  const apron=m.name==='Depot yard'||m.name==='Continuous depot entrance apron';
  const terminalRoad=m.parent?.name==='A1-connected-throat'&&m.material?.map===road.map;
  if(!apron&&(m.material===road||m.material===busBay||terminalRoad||/Tin (Ying|Wah).*carriageway/.test(m.name)))used.project(m);
 });
 used.ctx.fillStyle='#899895';
 const streets=scene.getObjectByName('Drawn street network');
 for(const {x,z,radius,style} of streets?.userData.turningIslands||[]){
  if(style==='painted')continue;
  used.ctx.beginPath();used.ctx.arc(x,z,radius,0,2*Math.PI);used.ctx.fill();
 }
 used.ctx.restore();
 if(extension){
  used.ctx.save();
  used.ctx.fillStyle='#387eaa';
  used.ctx.globalCompositeOperation='destination-over';
  for(const ring of shekPoChannel)used.fill(ring);
  used.ctx.restore();
 }
 const extensionStreets=extension?[{name:'Tin Ying Road',width:TIN_YING_ASPHALT*2,points:TIN_YING_PLAN_POINTS.map(p=>xy(p).map(round))},
  {name:'Tin Ying SGMTS access ramp',width:TIN_YING_RAMP.roadSection(0).right*2,points:Array.from({length:Math.ceil(TIN_YING_RAMP.length/4)+1},(_,i)=>xy(TIN_YING_RAMP.sample(i*4)).map(round))}]:[];
 return {version:4,captured:new Date().toISOString(),cal,lots:lots.filter(lot=>lot.comparison!==false).map(({id,zone,note,poly,draftSheet})=>({id,zone,note,poly,draftSheet})),
  stops:STOPS.map(st=>({id:st.id,name:st.en||st.name,point:xy(sample(st.s)).map(round)})),
  streets:[...roads.map(({r,F,P})=>({name:r.name||r.id,width:P.carriageway,points:F.map(f=>xy(f).map(round))})),...extensionStreets],
  route:PATH.filter((_,i)=>i%4===0).map(p=>xy(p).map(round)),
  built:built.c.toDataURL(),used:used.c.toDataURL()};
}
