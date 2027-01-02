import {trackFrame} from './landsd-rail-alignment.js';
import {inTerrainBounds,naiWaiTerrainMaterial} from './landsd-districts.js';
import {buildCastlePeakLightRail} from './city/castle-peak-light-rail.js';
import {buildSquareExtension,inSquareExtension,extensionGrade} from './a2-square-extension.js';
import {buildSquareLife,setSquareLifeNight} from './a2-square-life.js';
import {parkLamp} from './street/park-lamp.js';
import {buildA2River,riverReserve,riverExcavation} from './a2-river.js';

import {depotWall,wallGround} from './depot-retaining-wall.js';
import {buildParkingLotEntrance} from './parking-lot.js';
import {buildPedestrianBridges,footbridgeTerrain,cityForecourtGround,setCityFootbridges,nearCityFootbridge} from './pedestrian-footbridges.js';
import {buildIconicBridge} from './a2-footbridge.js';
import {signalCrossingMarkings} from './street/sandbox/street-rules.js';
import {cityDetails} from './street/city-details.js';
import {streetPaving} from './street/paving.js';
import {k1Profile,sweptKerbs} from './street/kerbs.js';
import {buildHungShuiKiu,buildWesternRailEntrances,setHungShuiKiuNight} from './hung-shui-kiu.js';
import {siteCoordinates,insidePortal,worldCoordinates,datum,pavingY,portalX,portalZ,halfWidth as portalHalfWidth,zMin,zMax,frontage,rail as stationAxis,platformY} from './a2-site.js';
import {buildArcade,buildGardens,buildSquarePaving,setA2GardensNight} from './a2-gardens.js';
import {canopyTreeAssets,setCanopyTreesNight,treeHash} from './street/canopy-trees.js';
import {createPlazaAssets} from './plaza.js';
import {buildFountain} from './fountain.js';
import {windMaterial,PLANT_NIGHT} from './street-models.js';
import {segmentBlocks,nearestSegment} from './polyline-search.js';
import {TessellateModifier} from 'three/addons/modifiers/TessellateModifier.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {mergeByMaterial} from './batching.js';
import {terminalCurve,depotCurve,depotExitCurve,depotInner} from './routes.js';
import {SITE as DEPOT_SITE,paved as depotPaved,corridorClear,BUILDINGS as DEPOT_BUILDINGS,BAYS as DEPOT_BAYS,CV_STALLS,CV_FENCE,CV_PARK,CV_ROAD,CV_ROAD_WIDTH,nearServiceRoad,nearDepotBounds,MASTS,MAST_HEIGHT} from './depot.js';
import {buildSewagePlants} from './sewage-plant.js';
import {pointInPolygon} from './lots/wand.js';
import {lotMaterials} from './lots/massing.js';
import {LITE} from './lite.js';
import {cutUp,UNSEEN} from './view-schedule.js';
import * as T from 'three';
// ponytail: phones draw a shorter scenery distance (the fog hides most of the difference).
let sceneryScale=1;export const setSceneryScale=k=>{sceneryScale=k;};// the governor sheds distance under load
const PHONE=typeof matchMedia!=='undefined'&&matchMedia('(pointer:coarse)').matches;
import {buildCycleAids} from './street/cycle-aids.js';
import {keepLeftBollard} from './city/refuge.js';
import {buildCrossings,crossingY,cycleAprons} from './city/crossings.js';
import {lookMarkingMaterial,lookMarkingMesh} from './street/look-marking.js';
import {unlitCrossing,mountRailingPlates} from './city/unlit-crossing.js';
import {dashAlong,dashGeometry,dashMaterial,softRailing} from './soft-lines.js';
import {placeFurniture,kitLibrary,furnitureMaterials,railingBuilder,pavingAt,pavingBreaks,EMPTY as NO_FURNITURE} from './street/furniture.js';
import {setKitNight} from './street/operator-kit.js';
import {setParkLampNight} from './street/park-lamp.js';
import {CV_FRAME,setNetwork,ROAD} from './street/roads.js';
import {dressRoundabout,dressTerminalIsland,dressTurningIsland} from './street/roundabout.js';
import {junctions,networkStages,networkMask,streetTerrain,frames,halfWidth} from './street/network.js';
import {hillMesh} from './street/hills.js';
import {treeTemplates} from './street/trees.js';
import {LENGTH,STOPS,sample,LOOP,roadSection,fromChainage,project,PATH,BRIDGES,CROSSINGS,footpathHeight,cycleOffset,CYCLE_WIDTH,CHANNELS,JUNCTIONS,UNDERPASSES,DEPOT,RAILWAY,cycleCrossing,cycleTrackEnd,cycleHeight,sideCrossing,crossingGeometry,junctionGap,laneOffset,curveRadius,returnOffset,CROSSOVER_START,END_STOP,CYCLE_GAPS,CYCLE_INTERRUPTS,cycleBridgeHeight,cycleSample,PLATFORM_RISE} from './alignment.js';
export {JUNCTIONS,UNDERPASSES} from './alignment.js';
// The corridor kerb opens where a junction's road and kerb returns meet it, per lateral side (skewed roads open each side differently).
const inJunction=(s,side)=>side?junctionGap(s,side):junctionGap(s,1)||junctionGap(s,-1);
const inDepot=s=>Math.abs(s-DEPOT.gate)<DEPOT.opening/2;
export const depotKerbHeight=(s,side)=>side===1&&Math.abs(s-DEPOT.gate)<DEPOT.opening/2+3?Math.min(footpathHeight(s),.02+.13*Math.max(0,Math.min(1,(Math.abs(s-DEPOT.gate)-DEPOT.opening/2)/3))):footpathHeight(s);
const positiveFootpathHeight=s=>depotKerbHeight(s,1);
// Ground-level corridor footpaths also stop where a road passes under the viaduct (shifted along the skewed road).
const underRoad=(s,side)=>UNDERPASSES.some(j=>{const g=crossingGeometry(j),lat=side*(roadSection(j.s).right+1.9);return Math.abs(s-j.s-lat*g.tan)<(j.halfWidth+.5)/g.cos;});
const groundCrossing=(s,side)=>side?inJunction(s,side)||underRoad(s,side):inJunction(s)||underRoad(s,1)||underRoad(s,-1);
// Any fence line opens 6 m either side of a pedestrian crossing.
export const crossingGap=(start,end)=>CROSSINGS.some(c=>start<c.s+6&&end>c.s-6);
// Dropped kerb / tactile width of a station crossing; kerbside railings stop 0.3 m short of it (site photos 18.01.42 (1), (3)).
// Half the gap between the two solid lines: .14 m, widening past the refuge island (5 m either way, .45 m half-width) of a station crossing.
const centreLine=q=>{let w=.14;for(const c of CROSSINGS){const u=Math.min(1,Math.max(0,(13-Math.abs(q-c.s))/7.6));w=Math.max(w,.14+.44*u*u*(3-2*u));}return w;};
export const CROSSING_HALF=2,railGap=(start,end)=>CROSSINGS.some(c=>start<c.s+CROSSING_HALF+.3&&end>c.s-CROSSING_HALF-.3);
// Corridor lines stop at the outer edge of each junction's corridor crossings; the yellow box replaces them inside.
// Near a corridor crossing: at grade, the span between the two corridor crossings widened by m−10 (the old |s−j.s|<halfWidth+m);
// under a viaduct, the skewed road footprint across the corridor plus m.
const nearCrossing=(s,m,list=[...JUNCTIONS,...UNDERPASSES])=>list.some(j=>{const g=crossingGeometry(j);return j.underpass?Math.abs(s-j.s)<(j.halfWidth+m)/g.cos+Math.abs(g.tan)*12:s>g.crossS[-1]-(m-10)&&s<g.crossS[1]+(m-10);});
const inBox=s=>JUNCTIONS.some(j=>{const g=crossingGeometry(j);return s>g.crossS[-1]-1.6&&s<g.crossS[1]+1.6;});
// Yellow box stays within the dedicated corridor, between its two pedestrian crossings, stopping ~1 m short of each crossing's
// stud row (crossing centre +1.65 m) as at HK junctions (e.g. Des Voeux Road), so it never touches the zebra bars or studs.
const BOX_INSET=2.75;
// Junction-local frame: x across (= −lateral), z = −(s − j.s).
export function junctionBox(j){const g=crossingGeometry(j),z0=-(g.crossS[1]-BOX_INSET-j.s),z1=-(g.crossS[-1]+BOX_INSET-j.s);
 // The 300 mm outline must also clear the narrower end of the D1 taper.
 const w=Math.min(...[z0,0,z1].map(z=>roadSection(j.s-z).right))-.15;
 const poly=[[-w,z1],[w,z1],[w,z0],[-w,z0]];
 const lattice=[],step=2.2*Math.SQRT2;for(const sign of [-1,1]){const ks=poly.map(([x,z])=>z-sign*x);for(let k=Math.ceil(Math.min(...ks)/step)*step+.37;k<Math.max(...ks);k+=step){const xs=[];poly.forEach((a,i)=>{const b=poly[(i+1)%poly.length],fa=a[1]-sign*a[0]-k,fb=b[1]-sign*b[0]-k;if((fa>0)!==(fb>0))xs.push(a[0]+(b[0]-a[0])*fa/(fa-fb));});xs.sort((a,b)=>a-b);for(let i=0;i+1<xs.length;i+=2)lattice.push([[xs[i],sign*xs[i]+k],[xs[i+1],sign*xs[i+1]+k]]);}}
 return {poly,lattice};}
// Test the whole panel, including the junction zebras beyond the corner returns.
export function fenceAllowed(start,end,side){
 const overlaps=(centre,half)=>start<centre+half&&end>centre-half;
 const lat=side===1||side===-1?side:0;
 return !sample(start).elevated&&!sample(end).elevated&&!groundCrossing(start,lat)&&!groundCrossing(end,lat)
  &&!railGap(start,end)
  &&!JUNCTIONS.some(j=>[-1,1].some(d=>overlaps(crossingGeometry(j).crossS[d],6)))
  &&!stationFenceSpans.some(p=>p.side===side&&start<p.end&&end>p.start)
  &&!(side===1&&overlaps(DEPOT.gate,22));
}
// A1 island facility pads: lateral offset from the loop centre (station frame) and length along the station axis.
export const A1_PADS=[{lat:-6.5,length:12,pillars:5},{lat:0,length:12,pillars:5},{lat:6.5,length:11,pillars:4}];
export function stationAccess(st,platform,dir){
 const r=sample(st.s),along=platform.centerOffset+dir*44.8,angle=0;
 const transform=new T.Matrix4().makeRotationFromEuler(new T.Euler(angle,r.heading,0,'YXZ')).setPosition(r.x,r.y,r.z);
 const bend=st.id==='A1'?Math.max(0,-dir*44.8-25)*.42:0;
 const a=[7.05,7.05+st.width].map(x=>new T.Vector3(-platform.side*(x+bend),sample(st.s+along).y-r.y+.30+PLATFORM_RISE,-along).applyMatrix4(transform));
 let end,b;
 for(let length=10;length<=80;length+=2){
  end=st.s+along+dir*length;const q=sample(end);
  b=[roadSection(end).right,roadSection(end).right+3.75].map(x=>new T.Vector3(q.x+q.lx*platform.side*x,q.groundY+footpathHeight(end)+.003,q.z+q.lz*platform.side*x));
  if(Math.abs(a[0].y-b[0].y)/a[0].distanceTo(b[0])<=1/15)break;
 }

 return {a,b,end};
}
const stationFenceSpans=STOPS.flatMap(st=>st.platforms.map(p=>({side:p.side,start:st.id==='A1'?st.s+p.centerOffset-44.8:stationAccess(st,p,-1).end,end:stationAccess(st,p,1).end})));
// Static neutral-white LED pools; preserve the pavement colour beneath them.
// Only `count` lamps can cast real light. Each fades to zero as it nears the (count+1)-th lamp's distance or the
// range limit, so a lamp leaving the set is already dark: no pop as the camera moves along a row of lamps.
export function lampFade(distances,count,range=140,band=14){
 const cut=Math.min(range,[...distances].sort((a,b)=>a-b)[count]??range);
 return distances.map(d=>Math.min(1,Math.max(0,(cut-d)/band)));
}
// Trees catch a lamp's wider, round spill on their canopy and trunk, not just the pool cast on the paving.
export function treeLight(v,lamps,radius=18){
 let glow=0;for(const l of lamps){const dy=l.y-v.y;if(dy<-2||dy>15)continue;const d2=(v.x-l.x)**2+(v.z-l.z)**2;glow=Math.max(glow,Math.exp(-d2/(radius*radius))*.8);}
 return glow;
}
// The triangles of a surface that some lamp may reach, or null. cells: lamps by 50 m square.
export function litPart(surface,matrix,cells){
 const p=surface.attributes.position,ix=surface.index?.array,n=ix?ix.length:p.count,keep=[],v=new T.Vector3(),R=55;
 for(let i=0;i<n;i+=3){
  let x0=Infinity,x1=-Infinity,z0=Infinity,z1=-Infinity;const q=[0,1,2].map(k=>ix?ix[i+k]:i+k);
  for(const k of q){v.fromBufferAttribute(p,k).applyMatrix4(matrix);x0=Math.min(x0,v.x);x1=Math.max(x1,v.x);z0=Math.min(z0,v.z);z1=Math.max(z1,v.z);}
  let lit=false;
  for(let a=Math.floor((x0-R)/50);a<=Math.floor((x1+R)/50)&&!lit;a++)for(let b=Math.floor((z0-R)/50);b<=Math.floor((z1+R)/50)&&!lit;b++)
   lit=!!cells.get(a+','+b)?.some(l=>l.x>x0-R&&l.x<x1+R&&l.z>z0-R&&l.z<z1+R);
  if(lit)keep.push(...q);}
 if(!keep.length)return null;if(keep.length===n)return surface;
 const part=new T.BufferGeometry();for(const name in surface.attributes)part.setAttribute(name,surface.attributes[name]);part.setIndex(keep);return part;
}
export function pavementLight(v,lamps){
 let glow=0;
 for(const l of lamps){
  const height=l.y-v.y;if(height<.1||height>15||l.kind==='deck'&&height>1.5)continue;
  const dx=v.x-l.x,dz=v.z-l.z;if(Math.abs(dx)>55||Math.abs(dz)>55)continue;
  if(l.kind==='mast'){glow=Math.max(glow,1.3*Math.exp(-(dx*dx+dz*dz)/(30*30)));continue;}// 14 m floodlight: wide, bright round pool
  const r=l.axis||sample(l.s),along=dx*r.tx+dz*r.tz,across=dx*r.lx+dz*r.lz;
  const radius=l.kind==='cycle'?12:l.kind==='shelter'?10:Math.max(14,Math.min(22,height*2.1)),width=l.kind==='cycle'?6.5:l.kind==='shelter'?6.5:Math.max(8.5,height*1.25);
  glow=Math.max(glow,Math.exp(-(along*along/(radius*radius)+across*across/(width*width)))*.9);
 }
 return glow;
}
export function channelDepth(x,z){return Math.max(0,...CHANNELS.map(c=>{const r=sample(c.s),dx=x-r.x,dz=z-r.z;return Math.abs(dx*r.lx+dz*r.lz)<c.extent?3.8*Math.max(0,Math.min(1,(c.width/2+3-Math.abs(dx*r.tx+dz*r.tz))/3)):0;}));}
const cycleLine=Array.from({length:Math.ceil(LENGTH/3)+1},(_,i)=>{
 const s=Math.min(i*3,LENGTH),f=cycleSample(s);
 return {...f,s,trackY:f.groundY+cycleBridgeHeight(s)};
});
const cycleBlocks=segmentBlocks(cycleLine);
export function cycleClearance(x,z){return Math.sqrt(nearestSegment(cycleLine,cycleBlocks,x,z).distanceSq);}
// Scenery must clear every nearby bend and crossing road, not just its placement sample.
// `low` = grass/shrub planting: may run up to the cycle-track edge and around cycle bridges.
// Scenery keeps out of the depot site (lot 41B) and a radius around its boundary.
function nearDepotSite(x,z,radius){if(!nearDepotBounds(x,z,radius+CV_ROAD_WIDTH/2+16))return false;if(pointInPolygon([x,z],DEPOT_SITE)||nearServiceRoad(x,z,radius+CV_ROAD_WIDTH/2+14)!=null)return true;for(let i=0;i<DEPOT_SITE.length;i++){const [ax,az]=DEPOT_SITE[i],[bx,bz]=DEPOT_SITE[(i+1)%DEPOT_SITE.length],dx=bx-ax,dz=bz-az,t=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz)));if(Math.hypot(x-ax-t*dx,z-az-t*dz)<radius+2)return true;}return false;}
export function sceneryClear(x,z,radius,low=false,sHint){
 if(inSquareExtension(x,z,radius)||riverReserve(x,z,radius)||nearCityFootbridge(x,z,radius))return false;
 if(Math.hypot(x-LOOP.center.x,z-LOOP.center.z)<LOOP.outerRadius+3.75+radius)return false;
 const ps=sHint!==undefined?sHint:project(x,z),r=sample(ps),lat=(x-r.x)*r.lx+(z-r.z)*r.lz;if((r.c>680&&r.c<980&&lat< -12+radius&&lat> -145-radius)||nearDepotSite(x,z,radius)||channelDepth(x,z)>0)return false;
 if(Math.hypot(x-r.x,z-r.z)<roadSection(ps).right+3.75+radius)return false;
 if(cycleClearance(x,z)<CYCLE_WIDTH/2+radius+(low?.2:1.5))return false;
 for(const gap of CYCLE_GAPS){const c=sample(gap.centre),dx=x-c.x,dz=z-c.z,along=dx*c.tx+dz*c.tz,lat=dx*c.lx+dz*c.lz;if(Math.abs(along)<gap.end-gap.centre+3+radius&&Math.abs(lat-(cycleOffset(gap.centre)-6))<12+radius)return false;}
 return [...JUNCTIONS,...UNDERPASSES].every(j=>{const g=crossingGeometry(j),dx=x-g.C.x,dz=z-g.C.z;return Math.abs(dx*g.n.x+dz*g.n.z)>j.halfWidth+j.footway+1.25+radius||Math.abs(dx*g.u.x+dz*g.u.z)>j.extent+radius;});
}
const V=new T.Vector3(), Q=new T.Quaternion(), S=new T.Vector3(), M=new T.Matrix4();
let seed=9173;const rnd=()=>{seed=(1664525*seed+1013904223)>>>0;return seed/4294967296;};
export function paintTexture(kind){if(kind.startsWith('walk'))return streetPaving(kind==='walk-grey'?'grey':kind==='walk-buff'?'buff':'red');
 const c=document.createElement('canvas');c.width=c.height=512;const x=c.getContext('2d');
 if(kind.startsWith('leaf')){
  x.clearRect(0,0,512,512);
  for(let i=0;i<220;i++){let px=256+(rnd()-.5)*430,py=256+(rnd()-.5)*420; if(Math.hypot((px-256)/230,(py-256)/235)>1)continue;const blossom=kind==='leaf-flowering'&&rnd()<.32;x.fillStyle=blossom?`hsl(${312+rnd()*25} 48% ${55+rnd()*18}%)`:kind==='leaf-golden'?`hsl(${38+rnd()*22} 56% ${35+rnd()*22}%)`:`hsl(${88+rnd()*32} 25% ${19+rnd()*24}%)`;x.beginPath();x.ellipse(px,py,10+rnd()*16,5+rnd()*11,rnd()*6.28,0,6.28);x.fill();}
 }else{
  const base={road:[72,75,77],walk:[151,91,79],grass:[85,102,60],wall:[191,187,169]}[kind]||[160,160,150];
  const d=x.createImageData(512,512);for(let i=0;i<d.data.length;i+=4){const n=(rnd()-.5)*(kind==='grass'?48:22);d.data[i]=base[0]+n;d.data[i+1]=base[1]+n;d.data[i+2]=base[2]+n;d.data[i+3]=255;}x.putImageData(d,0,0);
  if(kind.startsWith('walk')){
   const colors=kind==='walk-grey'?['#969b98','#797f7d','#a7aaa1','#686f6c']:kind==='walk-buff'?['#b5a98c','#c1b69d','#9c947d','#837f71']:['#a67863','#985c4b','#b38e73','#7d7770'];
   x.fillStyle='#565a53';x.fillRect(0,0,512,512);
   const flag=kind!=='walk',tileHeight=flag?64:32;
   for(let row=0;row<512/tileHeight;row++)for(let col=-1;col<8;col++){
    const xx=col*64+(flag?0:(row%2)*32),yy=row*tileHeight;x.fillStyle=colors[Math.floor(rnd()*colors.length)];x.fillRect(xx+1,yy+1,62,tileHeight-2);if(kind==='walk-buff'){x.fillStyle='#686c5e';if((row+col)%2)x.fillRect(xx+31,yy+1,2,62);else x.fillRect(xx+1,yy+31,62,2);}
    x.fillStyle='rgba(230,220,197,.16)';x.fillRect(xx+2,yy+2,60,1);
   }
   // Dark stone bands and patched pavers break up the brick fields.
   for(const y of [0,256]){x.fillStyle='#656d68';x.fillRect(0,y,512,12);x.fillStyle='#b4b19e';x.fillRect(0,y+12,512,5);}
   for(let i=0;i<1800;i++){x.fillStyle=i%3?'rgba(36,42,33,.12)':'rgba(215,207,181,.16)';x.fillRect(rnd()*512,rnd()*512,1+rnd()*5,1+rnd()*3);}
   for(let i=0;i<16;i++){const px=rnd()*512,py=rnd()*512;x.strokeStyle='rgba(35,44,36,.24)';x.lineWidth=.7;x.beginPath();x.moveTo(px,py);x.lineTo(px+8,py+4);x.lineTo(px+17,py+2);x.stroke();}
  }
  if(kind==='wall'){x.strokeStyle='#9d9a8e';x.lineWidth=3;for(let y=0;y<512;y+=128){x.beginPath();x.moveTo(0,y);x.lineTo(512,y);x.stroke();}}
 }
 const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=8;return t;
}
export function ribbonArrays(start,end,left,right,yOffset=0,terrain=false,cut=false,sampler=sample,pos=[],uv=[],idx=[]){
 if(end<=start)return {pos,uv,idx};
 const base=pos.length/3,steps=Math.ceil((end-start)/2),stations=Array.from({length:steps+1},(_,i)=>start+(end-start)*i/steps);
 // Include each dropped-kerb break explicitly so coarse ribbon triangles cannot cover tactile pads or bury feet.
 if(yOffset===footpathHeight||yOffset===positiveFootpathHeight){for(const j of JUNCTIONS){const g=crossingGeometry(j);for(const s of [...g.gaps[1],...g.gaps[-1],...[-1,1].flatMap(t=>[-4,-1.5,1.5,4].map(d=>g.crossS[t]+d))])if(s>start&&s<end)stations.push(s);}for(const c of CROSSINGS)for(const d of [-7.5,-1.5,1.5,7.5])if(c.s+d>start&&c.s+d<end)stations.push(c.s+d);stations.sort((a,b)=>a-b);}
 for(const j of JUNCTIONS){const g=crossingGeometry(j);for(const q of [...g.gaps[1],...g.gaps[-1]])if(q>start&&q<end)stations.push(q);}
 for(const sign of [-1,1])for(const d of [DEPOT.opening/2,DEPOT.opening/2+3]){const q=DEPOT.gate+sign*d;if(q>start&&q<end)stations.push(q);}
 if(cut===cycleCrossing)for(const gap of CYCLE_INTERRUPTS)for(const q of [gap.start,gap.end])if(q>start&&q<end)stations.push(q);
 stations.sort((a,b)=>a-b);for(let i=stations.length-1;i>0;i--)if(stations[i]-stations[i-1]<1e-7)stations.splice(i,1);
 const n=stations.length-1;
 for(let i=0;i<=n;i++){let s=stations[i],r=sampler(s),y=(terrain?r.groundY:r.y)+(typeof yOffset==='function'?yOffset(s):yOffset);
  for(const edge of [left,right]){const lat=typeof edge==='function'?edge(s):edge;pos.push(r.x+r.lx*lat,y,r.z+r.lz*lat);uv.push(lat/5,s/5);}
 }
 // Drop a whole quad if either triangle folds or either edge runs backwards.
 const up=(a,b,c)=>(pos[b*3+2]-pos[a*3+2])*(pos[c*3]-pos[a*3])-(pos[b*3]-pos[a*3])*(pos[c*3+2]-pos[a*3+2]);
 for(let i=0;i<n;i++){const j=base+i*2,a=sample(stations[i]),b=sample(stations[i+1]),forward=k=>(pos[(k+2)*3]-pos[k*3])*(b.x-a.x)+(pos[(k+2)*3+2]-pos[k*3+2])*(b.z-a.z);if(!(cut&&(typeof cut==='function'?cut:inJunction)((stations[i]+stations[i+1])/2))&&up(j,j+2,j+1)>1e-8&&up(j+1,j+2,j+3)>1e-8&&forward(j)>0&&forward(j+1)>0)idx.push(j,j+2,j+1,j+1,j+2,j+3);}
 return {pos,uv,idx};
}
export function ribbon(start,end,left,right,yOffset=0,terrain=false,cut=false,sampler=sample){
 const {pos,uv,idx}=ribbonArrays(start,end,left,right,yOffset,terrain,cut,sampler);
 let g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));if(idx.length||pos.length)g.setIndex(idx);if(idx.length)g.computeVertexNormals();return g;
}
export function terrainLevel(x,z,s){for(const j of [...JUNCTIONS,...UNDERPASSES]){const g=crossingGeometry(j),dx=x-g.C.x,dz=z-g.C.z;if(Math.abs(dx*g.u.x+dz*g.u.z)<j.extent+1&&Math.abs(dx*g.n.x+dz*g.n.z)<j.halfWidth+j.footway+.5)return crossingY(j,x,z);}const d=sample(DEPOT.s),lat=(x-d.x)*d.lx+(z-d.z)*d.lz,along=(x-d.x)*d.tx+(z-d.z)*d.tz;if(lat>0&&lat<55&&Math.abs(along+DEPOT.s-DEPOT.gate)<20)return Math.min(d.y,sample(DEPOT.gate-18).y,sample(DEPOT.gate+18).y)-.3;if(nearDepotBounds(x,z)&&pointInPolygon([x,z],DEPOT_SITE))return d.y-.8;/* under the yard: deep enough that offset night overlays never bleed through */const road=nearServiceRoad(x,z,5);if(road!=null)return road-.1;
 // City rebuild 2: beside the corridor the ground is the corridor's own; from 40 m out it eases into the smooth city field
 // (fieldLevel), a function of position only, so streets and lots away from the corridor meet no terraces.
 const r=sample(s),u=Math.max(0,Math.min(1,(Math.hypot(x-r.x,z-r.z)-40)/80));const natural=u>0?r.groundY+(fieldLevel(x,z)-r.groundY)*u*u*(3-2*u):r.groundY;return footbridgeTerrain(x,z,s,natural);}
// Smooth city ground: the corridor's ground levels (one sample every 40 m) blended by inverse distance with an 80 m soft core.
let FIELD_X=null,FIELD_Z=null,FIELD_Y=null,FIELD_GRID=null;
function ensureFieldSamples(){
 if(FIELD_X)return;
 const n=Math.ceil(LENGTH/40)+1;
 FIELD_X=new Float64Array(n);FIELD_Z=new Float64Array(n);FIELD_Y=new Float64Array(n);
 for(let i=0;i<n;i++){const r=sample(Math.min(LENGTH,i*40));FIELD_X[i]=r.x;FIELD_Z[i]=r.z;FIELD_Y[i]=r.groundY;}
}
function exactFieldLevel(x,z){
 ensureFieldSamples();
 const fx=FIELD_X,fz=FIELD_Z,fy=FIELD_Y,n=fx.length;
 let w=0,y=0;
 for(let k=0;k<n;k++){const dx=x-fx[k],dz=z-fz[k],d=dx*dx+dz*dz+6400,inv=1/(d*d);w+=inv;y+=inv*fy[k];}
 return y/w;
}
function ensureFieldGrid(){
 if(FIELD_GRID)return FIELD_GRID;
 ensureFieldSamples();
 const fx=FIELD_X,fz=FIELD_Z,fy=FIELD_Y,n=fx.length;
 let minX=Infinity,maxX=-Infinity,minZ=Infinity,maxZ=-Infinity;
 for(let k=0;k<n;k++){const px=fx[k],pz=fz[k];if(px<minX)minX=px;if(px>maxX)maxX=px;if(pz<minZ)minZ=pz;if(pz>maxZ)maxZ=pz;}
 const step=16,x0=Math.floor((minX-960)/step)*step,z0=Math.floor((minZ-960)/step)*step;
 const nx=Math.ceil((maxX+960-x0)/step)+1,nz=Math.ceil((maxZ+960-z0)/step)+1,vals=new Float32Array(nx*nz);
 for(let j=0;j<nz;j++){
  const wz=z0+j*step,row=j*nx;
  for(let i=0;i<nx;i++){
   const wx=x0+i*step;let w=0,y=0;
   for(let k=0;k<n;k++){const dx=wx-fx[k],dz=wz-fz[k],d=dx*dx+dz*dz+6400,inv=1/(d*d);w+=inv;y+=inv*fy[k];}
   vals[row+i]=y/w;
  }
 }
 return FIELD_GRID={step,x0,z0,nx,nz,vals};
}
export function fieldLevel(x,z){
 const g=ensureFieldGrid(),gx=(x-g.x0)/g.step,gz=(z-g.z0)/g.step;
 if(gx<0||gx>=g.nx-1||gz<0||gz>=g.nz-1)return exactFieldLevel(x,z);
 const ix=gx|0,iz=gz|0,tx=gx-ix,tz=gz-iz,row=iz*g.nx+ix,v=g.vals;
 const a=v[row]+(v[row+1]-v[row])*tx,b=v[row+g.nx]+(v[row+g.nx+1]-v[row+g.nx])*tx;
 return a+(b-a)*tz;
}
// Fixed world grid prevents the folded wide-offset ribbons that left terrain holes.
// Terrain extends beneath the surrounding city and eases down to the backdrop.
export const CITY_TERRAIN_RADIUS=800;// Tin Ha Road lies 545 m from the corridor; the rim eases down beyond it
export function renderedGround(x,z,sHint){const s=sHint??project(x,z),r=sample(s),d=Math.hypot(x-r.x,z-r.z),u=Math.max(0,Math.min(1,(d-700)/100)),fade=u*u*(3-2*u);return terrainLevel(x,z,s)*(1-fade)-5*fade;}
export function terrainPatch(start,end,grade=(x,z,y)=>y,cache=new Map(),terrainCutouts=[],extraTerrainCutout=null){
 const pts=PATH.filter(p=>p.s>=Math.max(0,start-5)&&p.s<=end+5),step=8,p=[],uv=[],idx=[];
 const minX=Math.floor((Math.min(...pts.map(p=>p.x))-CITY_TERRAIN_RADIUS)/step)*step,maxX=Math.max(...pts.map(p=>p.x))+CITY_TERRAIN_RADIUS+step,minZ=Math.floor((Math.min(...pts.map(p=>p.z))-CITY_TERRAIN_RADIUS)/step)*step,maxZ=Math.max(...pts.map(p=>p.z))+CITY_TERRAIN_RADIUS+step;
 const axis=(lo,hi,edges)=>[...new Set([
  ...Array.from({length:Math.ceil((hi-lo)/step)+1},(_,i)=>lo+i*step),
  ...edges.filter(v=>v>lo&&v<hi)
 ])].sort((a,b)=>a-b);
 const xs=axis(minX,maxX,terrainCutouts.flatMap(b=>[b.x0,b.x1]));
 const zs=axis(minZ,maxZ,terrainCutouts.flatMap(b=>[b.z0,b.z1]));
 const nx=xs.length,nz=zs.length,inside=[],owned=[],surveyGround=[];// a square belongs to the section nearest its first corner: inside a bend its corners can be nearest to sections far apart, and no section may drop it
 for(let z=0;z<nz;z++)for(let x=0;x<nx;x++){const wx=xs[x],wz=zs[z],key=wx+','+wz;let v=cache.get(key);if(!v){
   const s=project(wx,wz),r=sample(s),dist=Math.hypot(wx-r.x,wz-r.z);
   let y=grade(wx,wz,renderedGround(wx,wz,s)-.24)-channelDepth(wx,wz);
   // Include a grid diagonal so no terrain triangle climbs across the roadway or its footpath.
   if(dist<36&&dist<roadSection(s).right+3.75+step*Math.SQRT2)y=Math.min(y,r.groundY-.30);
   // A whole terrain triangle can overlap the offset track even if none of its vertices are on it.
   if(dist<100){
    const hit=nearestSegment(cycleLine,cycleBlocks,wx,wz);
    if(hit.distanceSq<(CYCLE_WIDTH/2+step*Math.SQRT2)**2){
     const a=cycleLine[hit.index],b=cycleLine[hit.index+1];
     y=Math.min(y,Math.min(a.trackY,b.trackY)-.55);
    }
   }
   y=wallGround(wx,wz,y);
   y=cityForecourtGround(wx,wz,y,step*Math.SQRT2);
   y=riverExcavation(wx,wz,y);
   if(inSquareExtension(wx,wz,9))y=Math.min(y,extensionGrade(wx,wz,renderedGround)-.48);
   v={s,y,inside:dist<=CITY_TERRAIN_RADIUS};cache.set(key,v);
  }
  let ground=v.y;
  if(Math.abs(v.s-STOPS[1].s)<150){const local=siteCoordinates(wx,wz);const {x,z}=local;
   if(z>zMin-6 && z<zMax+6 && x>frontage(z).x-2 && x<20)ground=Math.min(ground,pavingY(x,z)-.7);
   if(insidePortal(x,z,12)||(Math.abs(x-portalX)<portalHalfWidth+12 && z>portalZ[0] && z<portalZ[1]))ground=Math.min(ground,datum-5);}
  p.push(wx,ground,wz);uv.push(wx/5,wz/5);inside.push(v.inside);owned.push(v.s>=start&&(v.s<end||end>=LENGTH));
  if(extraTerrainCutout)surveyGround.push(extraTerrainCutout(wx,wz));
 }
 for(let z=0;z<nz-1;z++)for(let x=0;x<nx-1;x++){const a=z*nx+x,b=a+1,c=a+nx,d=c+1;if(owned[a]&&[a,b,c,d].every(i=>inside[i])&&!(extraTerrainCutout&&[a,b,c,d].every(i=>surveyGround[i]))&&!terrainCutouts.some(box=>inTerrainBounds(box,(xs[x]+xs[x+1])/2,(zs[z]+zs[z+1])/2)))idx.push(a,c,b,b,c,d);}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();return g;
}
// Continuous separate path at ground level, eased around the corridor bends.
export function cycleRibbon(start,end,left=-2,right=2,height=0){return ribbon(start,end,left,right,s=>cycleBridgeHeight(s)+height,true,cycleCrossing,cycleSample);}
export function cycleGeometry(){return cycleRibbon(0,cycleTrackEnd());}
// Sweep a closed structural cross-section along the same centreline as the road.
function appendStructure(positions,indices,start,end,section,sampler=sample,colors=null,tone=null){
 if(end<=start)return;
 const base=positions.length/3,n=Math.ceil((end-start)/2),count=section.length;
 for(let i=0;i<=n;i++){const s=start+(end-start)*i/n,r=sampler(s);for(let k=0;k<count;k++){const [x,y]=section[k];positions.push(r.x+r.lx*(typeof x==='function'?x(s):x),r.y+(typeof y==='function'?y(s):y),r.z+r.lz*(typeof x==='function'?x(s):x));if(colors){const low=k<2?.8:1;colors.push(tone*low,tone*low,tone*low*.97);}}}
 for(let i=0;i<n;i++)for(let j=0;j<count;j++){const a=base+i*count+j,b=base+i*count+(j+1)%count;indices.push(a,b,a+count,b,b+count,a+count);}
 for(const i of [0,n])for(let j=1;j<count-1;j++)indices.push(base+i*count,base+i*count+j,base+i*count+j+1);
}
export function structureGeometry(start,end,section,sampler=sample){if(end<=start)return new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute([],3)).setAttribute('normal',new T.Float32BufferAttribute([],3)).setIndex([]);const positions=[],indices=[];
 appendStructure(positions,indices,start,end,section,sampler);
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setIndex(indices);g.computeVertexNormals();return g;
}
// occupied(x,z): true inside an OZP lot that has its own model (src/lots), so filler buildings stay out of it.
// furniture: public/street/furniture.json (lamps, bins, signs, signals, railings, paving), placed by src/street/furniture.js.
// drawFurniture:false (street editor) keeps the furniture's lamps, fences and paving but draws no furniture meshes.
// furniture.network: roads and areas drawn in the street editor (street/network.js). Filler towers, side-road lamps, railway piers
// and planting keep off them; the editor (drawFurniture false) draws the network itself.
export function* environmentStages(scene,streetKit,{occupied=()=>false,furniture=NO_FURNITURE,drawFurniture=true,districtAt,lazyNight=false,sanWai=null,extension=false,terrainCutouts=[],backdropCutouts=terrainCutouts,extraTerrainCutout=null,terrainGeometry=null,naiWaiPhoto=null,terrainGrade=(x,z,y)=>y,sceneryAllowed=()=>true,buildingAllowed=()=>true,villageAllowed=()=>true,drawBackdropHills=true,streetClearance=()=>Infinity,crossingAllowed=()=>true}={}){setNetwork(furniture.network,renderedGround);setCityFootbridges(junctions(furniture.network,renderedGround).footbridges,crossingAllowed);const net=networkMask(furniture.network,renderedGround),streetGrade=streetTerrain(furniture.network,renderedGround),grade=(x,z,y)=>streetGrade(x,z,terrainGrade(x,z,y)),terrainGrid=new Map(); const FM=furnitureMaterials(); const backdropMaterial=new T.MeshStandardMaterial({color:0x657647,roughness:1});
 const backdropParts=[];
 const backdrop=(x0,x1,z0,z1)=>backdropParts.push(
  new T.PlaneGeometry(x1-x0,z1-z0).rotateX(-Math.PI/2).translate((x0+x1)/2,-5,(z0+z1)/2)
 );
 const backdropX=[...new Set([-7000,7000,...backdropCutouts.flatMap(b=>[b.x0,b.x1])])].sort((a,b)=>a-b);
 const backdropZ=[...new Set([-7000,7000,...backdropCutouts.flatMap(b=>[b.z0,b.z1])])].sort((a,b)=>a-b);
 yield;
 for(let i=1;i<backdropX.length;i++)for(let j=1;j<backdropZ.length;j++){
  const x0=backdropX[i-1],x1=backdropX[i],z0=backdropZ[j-1],z1=backdropZ[j];
  if(!backdropCutouts.some(box=>inTerrainBounds(box,(x0+x1)/2,(z0+z1)/2)))backdrop(x0,x1,z0,z1);
 }
 scene.add(new T.Mesh(mergeGeometries(backdropParts),backdropMaterial));
 yield;
 for(const part of backdropParts)part.dispose();
 yield;
 const roadTex=paintTexture('road'),paverTex=paintTexture('walk'),greyPaver=paintTexture('walk-grey'),buffPaver=paintTexture('walk-buff'),pavers=[paverTex,greyPaver,buffPaver];
 const mats={road:new T.MeshStandardMaterial({map:roadTex,roughness:.91}),walk:new T.MeshStandardMaterial({map:paverTex,roughness:.9}),grass:new T.MeshStandardMaterial({map:paintTexture('grass'),roughness:1}),concrete:new T.MeshStandardMaterial({color:0xc6c2ac,roughness:.9,side:T.DoubleSide}),lamp:FM.lamp,galvanised:FM.galvanised,kerb:new T.MeshStandardMaterial({color:0xc4c2b6,roughness:.92,vertexColors:true,side:T.DoubleSide}),channel:new T.MeshStandardMaterial({color:0x9a9890,roughness:.95}),kerbJoint:new T.MeshStandardMaterial({color:0x2c2f27,roughness:1}),yellow:new T.MeshStandardMaterial({color:0xffcf22,roughness:.8}),white:new T.MeshStandardMaterial({color:0xece8d3,roughness:.8}),teal:new T.MeshStandardMaterial({color:0x47776b,roughness:.85}),metal:FM.metal};
 const terrainMaterial=mats.terrain=naiWaiTerrainMaterial(mats.grass,naiWaiPhoto);
 mats.busBay=new T.MeshStandardMaterial({map:roadTex,color:new T.Color().setRGB(2.6,2.4,2.15),roughness:.96});
 // Crossing paving: yellow blister tactile (65 mm dome grid; ribbon UVs are metres/5).
 {const c=document.createElement('canvas');c.width=c.height=150;const x=c.getContext('2d');x.fillStyle='#d9b12a';x.fillRect(0,0,150,150);x.strokeStyle='#a68b40';x.lineWidth=2;x.strokeRect(1,1,148,148);
  for(let row=0;row<5;row++)for(let col=0;col<5;col++){const cx=15+col*30,cy=15+row*30,d=x.createRadialGradient(cx-2,cy-2,1,cx,cy,7.5);d.addColorStop(0,'#f3d468');d.addColorStop(1,'#a98518');x.fillStyle=d;x.beginPath();x.arc(cx,cy,7.5,0,Math.PI*2);x.fill();}
  const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(5/.3,5/.3);t.anisotropy=4;mats.tactile=new T.MeshStandardMaterial({map:t,bumpMap:t,bumpScale:.003,roughness:.85});}
 mats.dotted=dashMaterial(mats.white,.55/1.5);mats.lookRight=lookMarkingMaterial(true);mats.lookLeft=lookMarkingMaterial(false);
 function lookMarking(s,lat,kerb,right){
  const r=sample(s);
  return lookMarkingMesh(right?mats.lookRight:mats.lookLeft,(across,towardKerb)=>{
   const x=r.x+r.lx*lat+kerb*(r.lz*across+r.lx*towardKerb);
   const z=r.z+r.lz*lat+kerb*(-r.lx*across+r.lz*towardKerb);
   return [x,sample(s+(x-r.x)*r.tx+(z-r.z)*r.tz).y+.03,z];
  });
 }
 mats.walkGrey=new T.MeshStandardMaterial({map:greyPaver,roughness:.9});mats.walkBuff=new T.MeshStandardMaterial({map:buffPaver,roughness:.9});const PAVING={red:mats.walk,grey:mats.walkGrey,buff:mats.walkBuff};
 const citySignals=[],groups=[],instances={},plots=[],fences=[],trees=[],lampPositions=[],plantings=[],windTime={value:0},plantMeshes=[],detailMeshes=[],railingMeshes=[];
 const geo={box:new T.BoxGeometry(1,1,1),cone:new T.ConeGeometry(1,1,8)};
 // Each tree kind gets its own wind/night-light material (Material.clone() would drop the shader hook).
 // Keep the seeded street layout independent of the change in crown geometry.
 paintTexture('leaf').dispose();
 yield;
 const canopyAssets=canopyTreeAssets();
 yield;
 const treeKinds=treeTemplates().map(k=>{
  if(!k.leaf)return k;
  paintTexture('leaf-'+k.leaf).dispose();
  const sp=canopyAssets.species.find(s=>s.trunk===k.name);
  const clumps=windMaterial(sp.material,windTime),wind=clumps.onBeforeCompile;
  clumps.onBeforeCompile=shader=>{
   wind(shader);
   sp.material.onBeforeCompile(shader);
   shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
    diffuseColor.rgb*=mix(.45,1.15,smoothstep(.12,.86,vMapUv.y));`);
  };
  clumps.customProgramCacheKey=()=>'verge-canopy';
  k.crown?.dispose();k.cards?.dispose();
  return {...k,crown:sp.crownGeo.clone().translate(0,-.5,0),clumps};
 });
 const trunk=windMaterial(new T.MeshStandardMaterial({vertexColors:true,roughness:1}),windTime);
 const plazaAssets=createPlazaAssets();
 const craneBeacon=new T.MeshStandardMaterial({color:0xff3020,emissive:0xff3020,emissiveIntensity:0});
 const windowMats=[];
 const KEEP_BATCH_KEY=/^(?:trunk|foliage|tree[-_]|vegetation|street-(?:trunk|foliage|leaf)|garden-(?:trunk|foliage|shrub))|(?:^|-)oc-roof$/;
 const SOFT_BATCH_KEY=/vegetation|foliage|leaf|grass|meadow|fern|shrub|flower|illumination|spill|LED|guidance|marking|zebra|contact shadow|ramp trucks|hk-modern-detail/i;
 const NO_SHADOW_KEY=/^(?:railing_|city-(?:tree-pit|hydrant|hedge|sign|light-head)|gully_grating|kerb_weir|furn-cycle-leaf|wayfinding_sign|cycle_sign|litter_bin|pillar_box|manhole|keep-left|traffic_cone|bollard|cv-stall-line|depot-(?:bay-line|stop-bar|downpipe|floodlight)|door-track|underbridge-LED|terminal-light-head)/i;
 const DETAIL_CULL_KEY=/^(?:gully_grating|kerb_weir|city-(?:hydrant|tree-pit)|litter_bin|pillar_box|manhole|keep-left|bollard|traffic_cone|wayfinding_sign|cycle_sign|railing_(?:type2|post|crossing))/i;
 const RAILING_KEY=/^(railing_(?:type2|post|crossing)\w*)-\d+$/;
 const normBoxCache=new WeakMap();
 const normGeo=g=>{if(normBoxCache.has(g))return normBoxCache.get(g);let out=g;if(g?.type==='BoxGeometry'&&g.parameters?.width===1&&g.parameters?.height===1&&g.parameters?.depth===1&&g.attributes.position?.count===24&&g.index?.count===36&&!g.attributes.color){if(!g.boundingBox)g.computeBoundingBox();const b=g.boundingBox,e=1e-5;if(Math.abs(b.min.x+.5)<e&&Math.abs(b.max.x-.5)<e&&Math.abs(b.min.y+.5)<e&&Math.abs(b.max.y-.5)<e&&Math.abs(b.min.z+.5)<e&&Math.abs(b.max.z-.5)<e)out=geo.box;}normBoxCache.set(g,out);return out;};
 function batch(key,geometry,material,pos,scale,rot=new T.Euler(),chunk=0){
  geometry=normGeo(geometry);const ch=Math.max(0,chunk|0);
  Q.setFromEuler(rot);M.compose(pos,Q,scale);
  if(KEEP_BATCH_KEY.test(key)){
   const k=key+'-'+ch;if(!instances[k])instances[k]={geometry,material,matrices:[],chunk:ch,keyed:true};
   instances[k].matrices.push(M.clone());return;
  }
  const railing=RAILING_KEY.exec(key)?.[1],soft=SOFT_BATCH_KEY.test(key),noShadow=NO_SHADOW_KEY.test(key);
  const cell=railing?'|'+Math.floor(pos.x/96)+'|'+Math.floor(pos.z/96):'';
  const k='B|'+geometry.uuid+'|'+material.uuid+'|'+(soft?1:0)+'|'+(noShadow?1:0)+'|'+ch+cell;
  const b=instances[k]||(instances[k]={geometry,material,matrices:[],chunk:ch,soft,noShadow,railing,detail:true,firstKey:key,multi:false});
  if(!DETAIL_CULL_KEY.test(key))b.detail=false;
  if(b.firstKey!==key)b.multi=true;
  b.matrices.push(M.clone());
 }
 const signalLensBuckets=new Map(),sigColor=new T.Color(),LIT=Object.fromEntries([0xff4633,0xffd65b,0x55ff95].map(h=>[h,new T.Color(h)]));
 function signalLens(key,geometry,material,pos,rot,chunk=0){
  const id=geometry.uuid+'|'+material.uuid;
  let b=signalLensBuckets.get(id);if(!b)signalLensBuckets.set(id,b={geometry,material,matrices:[],slots:[],mesh:null});
  Q.setFromEuler(rot);M.compose(pos,Q,ONE);const idx=b.matrices.length;b.matrices.push(M.clone());
  const slot={lastHex:0x293731,material:{get lit(){return LIT[slot.lastHex];},color:{setHex(hex){if(hex===slot.lastHex)return;slot.lastHex=hex;if(!b.mesh)return;sigColor.setHex(hex);b.mesh.setColorAt(idx,sigColor);b.mesh.instanceColor.needsUpdate=true;}}}};
  b.slots.push(slot);return slot;
 }
 const signalBodyBuckets=new Map();
 function signalBody(geometry,material,pos,rot,chunk=0){
  const ch=Math.max(0,Math.min(groups.length-1,chunk|0)),id=material.uuid+'|'+ch;
  let b=signalBodyBuckets.get(id);if(!b)signalBodyBuckets.set(id,b={material,chunk:ch,items:[]});
  Q.setFromEuler(rot);M.compose(pos,Q,ONE);b.items.push({geometry,matrix:M.clone()});
 }
 function box(key,mat,x,y,z,w,h,d,heading=0,chunk=0){batch(key,geo.box,mat,new T.Vector3(x,y,z),new T.Vector3(w,h,d),new T.Euler(0,heading,0),chunk);}
 function at(s,lat){const r=sample(s);return new T.Vector3(r.x+r.lx*lat,r.groundY,r.z+r.lz*lat);}
 // Blender street-kit templates instanced like the boxes; parts keep the template's own materials.
 const kitParts=kitLibrary(streetKit);
 function kit(name,pos,rot,scale,ch){kitParts(name).forEach((part,i)=>batch(name+'-'+i,part.geometry,part.material,pos,scale||ONE,rot instanceof T.Euler?rot:new T.Euler(0,rot,0),ch));}
 const ONE=new T.Vector3(1,1,1),kerbTone=x=>{const v=Math.sin(x*12.9898)*43758.5453;return v-Math.floor(v);};
 // H3105A gullies against the kerb every 25 m (clear of junctions, crossings, platforms and structures); every third has an overflow weir kerb.
 const GULLIES=[],WEIRS=[];
 yield;
 for(let q=20.5,i=0;q<LENGTH-20;q+=25,i++)for(const side of [-1,1]){const r=sample(q);
  if(r.elevated||sample(q-1).elevated||sample(q+1).elevated||nearCrossing(q,14)||crossingGap(q-3,q+3)||STOPS.some(st=>Math.abs(st.s-q)<st.footprintLength/2+st.stagger/2+30)||side===1&&Math.abs(q-DEPOT.gate)<DEPOT.opening/2+6||q>CROSSOVER_START-80)continue;
  const g={s:q,side};GULLIES.push(g);if((i+(side>0?1:0))%3===0&&footpathHeight(q-.5)>.29&&footpathHeight(q+.5)>.29)WEIRS.push(g);}
 // Parapet run per bridge (distance along the route); VB3 runs off the end of the line, so it has no far ramped end.
 const PARAPET_SPANS=BRIDGES.map(b=>[fromChainage(b.start),b.end>=4526?Infinity:fromChainage(b.end)]),parapetSpan=q=>PARAPET_SPANS.find(([a,b])=>q>a-3&&q<b+3)||[-Infinity,Infinity];
 // HyD profiled concrete vehicle parapet from s to e: inner face at lateral face(q), dir the outward sign, standing on base(q) above road level.
 // 100 mm upstand, battered face, 250 mm top, 830 mm high; SSD8A ends of the run [A,B] ramp down to 125 mm over 2.33 m.
 // Single grey galvanised top rail (1.02–1.10 m) on base-plated posts, starting 1 m beyond each ramped end.
 function hydParapet(group,s,e,face,dir,base,A,B,ch){const gap=q=>Math.min(q-A,B-q),edge=o=>q=>face(q)+dir*o,k=q=>.15+.85*Math.min(1,Math.max(0,gap(q))/2.33);
  for(let u=s,step=gap(s)<4||gap(e)<4?.5:2;u<e-1e-6;u+=step){const m=new T.Mesh(structureGeometry(u,Math.min(u+step,e),[[0,0],[0,.1],[.17,.8],[.2,.83],[.42,.83],[.42,0]].map(([o,h])=>[edge(o),h?q=>base(q)+h*k(q):0])),mats.concrete);m.name='parapet';group.add(m);}
  const ra=Math.max(s,A+3.33),rb=Math.min(e,B-3.33);if(ra>=rb)return;const m=new T.Mesh(structureGeometry(ra,rb,[[.245,1.02],[.345,1.02],[.345,1.1],[.245,1.1]].map(([o,h])=>[edge(o),q=>base(q)+h])),FM.galvanised);m.name='parapet-rail';group.add(m);
  for(const q of rb===B-3.33?[ra,rb]:[ra]){const t=sample(q),o=edge(.295)(q),px=t.x+t.lx*o,pz=t.z+t.lz*o,y=t.y+base(q);box('parapet-post',FM.galvanised,px,y+.925,pz,.08,.19,.08,t.heading,ch);box('parapet-post-plate',FM.galvanised,px,y+.84,pz,.2,.02,.2,t.heading,ch);}}
 yield;
 for(let start=0;start<LENGTH;start+=240){yield;let end=Math.min(start+240,LENGTH),ch=Math.floor(start/240),group=new T.Group();group.userData.s=(start+end)/2;scene.add(group);groups.push(group);
  const ground=new T.Mesh(terrainGeometry?.get(start)??terrainPatch(start,end,grade,terrainGrid,terrainCutouts,extraTerrainCutout),terrainMaterial);ground.userData.cityTerrain=true;ground.receiveShadow=true;scene.add(ground);// not in the group: land reaches 800 m to the side, so hiding it by distance along the line opened holes in plain view
  for(const [left,right,offset,mat,terrain] of [[s=>roadSection(s).left,s=>roadSection(s).right,0,mats.road,false],[s=>roadSection(s).left-3.75,s=>roadSection(s).left-.125,footpathHeight,mats.walk,true],[s=>roadSection(s).right+.125,s=>roadSection(s).right+3.75,footpathHeight,mats.walk,true]]){
   const bank=left(start)>0?1:-1,cut=mat===mats.walk?(s=>groundCrossing(s,bank)||left(DEPOT.s)>0&&inDepot(s)):false;if(mat!==mats.walk){const mesh=new T.Mesh(ribbon(start,end,left,right,offset,terrain,cut),mat);mesh.receiveShadow=true;group.add(mesh);continue;}
   const footwayEnd=Math.min(end,cycleTrackEnd());
   if(start>=footwayEnd)continue;
   // Footpath paving: furniture.json paving runs per side, else the chunk's default colour; one ribbon per stretch.
   const side=left(start)>0?1:-1,fallback=[mats.walk,mats.walkGrey,mats.walkBuff][(ch+(side>0?1:0))%3],cuts=[start,...[...pavingBreaks(furniture),...JUNCTIONS.flatMap(j=>[-1,1].map(d=>crossingGeometry(j).crossS[d]+d*8))].filter(q=>q>start+.01&&q<footwayEnd-.01).sort((a,b)=>a-b),footwayEnd];
   for(let i=1;i<cuts.length;i++){const mid=(cuts[i-1]+cuts[i])/2,pattern=nearCrossing(mid,18,JUNCTIONS)?'red':pavingAt(furniture,mid,side),mesh=new T.Mesh(ribbon(cuts[i-1],cuts[i],left,right,side===1?positiveFootpathHeight:offset,terrain,cut),pattern?PAVING[pattern]:fallback);mesh.userData.corridorPaving=true;mesh.receiveShadow=true;group.add(mesh);}
  }
  for(const edge of [s=>roadSection(s).left,s=>roadSection(s).right]){const line=new T.Mesh(ribbon(start,end,s=>edge(s)-.05,s=>edge(s)+.05,.025,false,inBox),mats.white);group.add(line);}
  // 300 mm concrete channel along each kerb face, with the dark open joint at the kerb seen in the reference photo.
  for(const side of [-1,1]){const edge=q=>side*(roadSection(q).right-.075),cut=q=>inJunction(q,side)||sample(q).elevated||side===1&&inDepot(q);
   const strip=new T.Mesh(ribbon(start,end,q=>Math.min(edge(q),edge(q)-side*.3),q=>Math.max(edge(q),edge(q)-side*.3),.012,false,cut),mats.channel);strip.name='kerb channel';strip.receiveShadow=true;group.add(strip);
   const joint=new T.Mesh(ribbon(start,end,q=>Math.min(edge(q),edge(q)-side*.025),q=>Math.max(edge(q),edge(q)-side*.025),.014,false,cut),mats.kerbJoint);joint.name='kerb joint';group.add(joint);}
  // The solid double line never breaks either: it runs through junctions, and its two halves part around a station crossing's refuge.
  for(const side of [-1,1]){const lat=q=>side*centreLine(q),line=new T.Mesh(ribbon(Math.max(35,start),Math.min(end,extension?LENGTH:CROSSOVER_START-75),q=>lat(q)-.055,q=>lat(q)+.055,.04),mats.white);line.name='Double centre line';if(extension||start<CROSSOVER_START-75)group.add(line);}
  for(let s=extension?end:Math.max(start,CROSSOVER_START-75);s<end;s+=7)group.add(new T.Mesh(ribbon(s,Math.min(s+3,end),-.05,.05,.029),mats.white));
  {const gPos=[],gUv=[],gIdx=[],gDash=[],merged=(q,dir)=>Math.abs(laneOffset(q,dir))<2.45;// The dotted line never breaks: it runs on through crossings and yellow boxes (Gordon, 31 December 2026)
   for(let s=Math.ceil(Math.max(start,35)/1.5)*1.5;s<end;s+=1.5)for(const dir of [-1,1])for(const branch of [0,...(merged(s,dir)?[]:[1])])for(const track of [-.24,.24]){const offset=q=>branch?dir*1.9:dir===-1&&!extension?returnOffset(q):laneOffset(q,dir);const first=gPos.length/3,to=Math.min(s+.55,end);ribbonArrays(s,to,q=>offset(q)+track-.085,q=>offset(q)+track+.085,.044,false,false,sample,gPos,gUv,gIdx);dashAlong(gPos,first,to-s,1.5-.55+to-s,gDash);}
   if(gIdx.length){const guideGeo=new T.BufferGeometry();guideGeo.setAttribute('position',new T.Float32BufferAttribute(gPos,3));guideGeo.setAttribute('uv',new T.Float32BufferAttribute(gUv,2));guideGeo.setAttribute('aDash',new T.Float32BufferAttribute(gDash,1));guideGeo.setIndex(gIdx);guideGeo.computeVertexNormals();const guides=new T.Mesh(guideGeo,mats.dotted);guides.name='ART guidance marks';group.add(guides);}}
  const kerbCuts=[start,end];for(let q=start+2;q<end;q+=2)kerbCuts.push(q);
  for(const j of JUNCTIONS){const g=crossingGeometry(j);for(const q of [...g.gaps[1],...g.gaps[-1]])if(q>start&&q<end)kerbCuts.push(q);}
  for(const span of stationFenceSpans)for(const q of [span.start,span.end])if(q>start&&q<end)kerbCuts.push(q);
  kerbCuts.sort((a,b)=>a-b);
  const kerbPos=[],kerbIdx=[],kerbCol=[],jointPos=[],jointIdx=[],profile=k1Profile();
  const kerbSections={};for(const side of [-1,1])kerbSections[side]={main:profile.map(([d,y])=>[q=>side*(roadSection(q).right+d),q=>y===-.25?-.1:depotKerbHeight(q,side)+y]),joint:profile.map(([d,y])=>[q=>side*(roadSection(q).right+d),q=>y===-.25?-.1:depotKerbHeight(q,side)+y-.003])};
  for(let ki=1;ki<kerbCuts.length;ki++){const s=kerbCuts[ki-1],e=kerbCuts[ki];if(e-s<1e-6)continue;const r=sample((s+e)/2),a=sample(s),b=sample(e);
   for(const side of [-1,1]){if(inJunction((s+e)/2,side)||stationFenceSpans.some(p=>p.side===side&&(s+e)/2>p.start&&(s+e)/2<p.end))continue;const la=side*(roadSection(s).right+(r.elevated?.21:0)),lb=side*(roadSection(e).right+(r.elevated?.21:0)),ax=a.x+a.lx*la,az=a.z+a.lz*la,bx=b.x+b.lx*lb,bz=b.z+b.lz*lb,len=Math.hypot(bx-ax,bz-az)+.03,heading=Math.atan2(ax-bx,az-bz),x=(ax+bx)/2,z=(az+bz)/2,y=(a.y+b.y)/2;
    if(r.elevated){const [A,B]=parapetSpan((s+e)/2),gap=q=>Math.min(q-A,B-q);
     // Inset lamps sit on the battered face at 560 mm; none on the ramped ends.
     if(Math.floor(s/2)%3===0&&gap((s+e)/2)>3.4){box('parapet-light-housing',mats.metal,x-r.lx*side*.133,y+.56,z-r.lz*side*.133,.09,.19,1.35,heading,ch);box('parapet-light',mats.lamp,x-r.lx*side*.193,y+.56,z-r.lz*side*.193,.035,.11,1.15,heading,ch);}if(Math.floor(s)%12<2)lampPositions.push({s,x:x-r.lx*side*1.8,y:y+.6,z:z-r.lz*side*1.8,kind:'deck'});const swept=(name,mat,width,bottom,top)=>{const l=q=>side*(roadSection(q).right+.21),m=new T.Mesh(structureGeometry(s,e,[[q=>l(q)-width/2,bottom],[q=>l(q)+width/2,bottom],[q=>l(q)+width/2,top],[q=>l(q)-width/2,top]]),mat);m.name=name;group.add(m);};
     hydParapet(group,s,e,q=>side*roadSection(q).right,side,()=>0,A,B,ch);
     if(r.structure==='ramp'){const h=Math.max(.2,y-r.groundY);swept('retained-ramp',mats.concrete,.55,q=>sample(q).groundY-sample(q).y,0);}
    }else for(let u=s;u<e-.01;u++){if(WEIRS.some(w=>w.side===side&&Math.abs(w.s-u-.5)<.5))continue;
     // H1104C / K1–K9 precast kerb: 1 m units, open 6 mm joints, 15R arris on the carriageway face; top follows the footway drop at crossings.
     const cut=Math.min(u+.992,e),endU=Math.min(u+1,e);
     appendStructure(kerbPos,kerbIdx,u,cut,kerbSections[side].main,sample,kerbCol,.86+.14*kerbTone(u*7.3+side));
     appendStructure(jointPos,jointIdx,cut,endU,kerbSections[side].joint,sample);}
   }
  }
  if(kerbIdx.length){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(kerbPos,3));g.setAttribute('color',new T.Float32BufferAttribute(kerbCol,3));g.setIndex(kerbIdx);g.computeVertexNormals();const m=new T.Mesh(g,mats.kerb);m.name='continuous-kerb';m.castShadow=false;m.receiveShadow=true;group.add(m);}
  if(jointIdx.length){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(jointPos,3));g.setIndex(jointIdx);g.computeVertexNormals();const m=new T.Mesh(g,mats.kerbJoint);m.name='K1 recessed metre joints';m.castShadow=false;m.receiveShadow=true;group.add(m);}
  for(const name of ['parapet','parapet-rail','retained-ramp']){const list=group.children.filter(m=>m.name===name);if(list.length){const mesh=new T.Mesh(mergeGeometries(list.map(m=>m.geometry)),list[0].material);mesh.name=name;mesh.castShadow=true;mesh.receiveShadow=true;for(const m of list){group.remove(m);m.geometry.dispose();}group.add(mesh);}}
  for(let s=start+5;s<end;s+=11){const r=sample(s);if(nearCrossing(s,12)||crossingGap(s-10,s+10))continue;for(let side of [-1,1]){
   const stationNearby=STOPS.some(st=>Math.abs(st.s-s)<60);
   let lat=side*((side===-1?17:stationNearby?20:18)+rnd()*7),p=at(s,lat),hr=rnd();if(!sceneryClear(p.x,p.z,3))continue;
   // ponytail: draws 97 rnd() per tree like the old 16 leaf cards did, so every later scenery placement (buildings) stays put.
   const kind=treeKinds[Math.floor(rnd()*treeKinds.length)],v=Array.from({length:96},rnd),h=kind.heights[0]+hr*(kind.heights[1]-kind.heights[0]),w=.75+v[1]*.55,tr=kind.trunkRadius*h*w;
   if(!sceneryAllowed(p.x,p.z,h*w*.5)||occupied(p.x,p.z,h*w*.5)||net.blocked(p.x,p.z,h*w*.5))continue;
   trees.push({x:p.x,z:p.z,y:p.y,s,kind:kind.name,radius:Math.max(.3,tr+.1)});
   const pos=new T.Vector3(p.x,p.y+h/2,p.z),scale=new T.Vector3(h*w,h,h*w),rot=new T.Euler(0,v[0]*6.28,0);
   batch('trunk-'+kind.name,kind.barkGeo,trunk,pos,scale,rot,ch);
   if(kind.leaf){batch('foliage-'+kind.name,kind.crown,kind.clumps,pos,scale,rot,ch);}
   // Young trees (under 6.5 m) keep their bamboo tripod; some older ones stand in a green steel guard (site photos). Hash, not rnd(): the scenery sequence stays put.
   {const u=kerbTone(s*3.1+side);if(h<6.5)kit('tree_stakes',p,u*6.28,new T.Vector3(tr/.22,1,tr/.22),ch);else if(u<.2){trees.at(-1).guard=true;kit('tree_guard',p,u*31,new T.Vector3((tr+.18)/.4,1,(tr+.18)/.4),ch);}}
  }}
  const billboards=new T.Group();billboards.name='Building billboards';
  for(let s=start+15;s<end;s+=52){if(nearCrossing(s,25))continue;for(let side of [-1,1]){
    const r=sample(s),lat=side*(48+rnd()*40),p=at(s,lat),zone=r.c<650?'residential':r.c<1250?'logistics':r.c<1900?'tech':r.c<2550?'village':r.c<3200?'boulevard':'construction',h=zone==='village'?6+rnd()*4:zone==='logistics'?8+rnd()*5:zone==='tech'?16+rnd()*18:18+rnd()*66,w=15+rnd()*15,d=16+rnd()*16,k=Math.floor(rnd()*4),radius=Math.hypot(w,d)/2+2;
    if(zone==='village'&&!villageAllowed(p.x,p.z,radius)||!sceneryAllowed(p.x,p.z,radius)||occupied.study?.(p.x,p.z,radius)||occupied(p.x,p.z,radius)||net.buildingBlocked(p.x,p.z,radius)||!sceneryClear(p.x,p.z,radius)||plots.some(q=>Math.hypot(q.x-p.x,q.z-p.z)<q.radius+radius+3))continue;plots.push({x:p.x,z:p.z,radius,zone,w,d,angle:r.heading});
    if(zone==='construction'){
     for(let y=0;y<h;y+=3.2){box('construction-slab',mats.concrete,p.x,p.y+y,p.z,w,.3,d,r.heading,ch);for(const x of [-w/2+1,w/2-1])for(const z of [-d/2+1,d/2-1]){const u=new T.Vector3(x,y+1.6,z).applyAxisAngle(new T.Vector3(0,1,0),r.heading).add(p);box('construction-column',mats.concrete,u.x,u.y,u.z,.6,3.2,.6,r.heading,ch);}}
     box('crane-mast',mats.teal,p.x,p.y+(h+10)/2,p.z,.8,h+10,.8,0,ch);box('crane-jib',mats.teal,p.x,p.y+h+9,p.z,w+10,.65,.8,r.heading,ch);box('crane-counterweight',mats.concrete,p.x,p.y+h+8,p.z,2,2,2,0,ch);
     box('crane-beacon',craneBeacon,p.x,p.y+h+10.2,p.z,.45,.45,.45,0,ch);
     for(const tip of [-(w+10)/2+.3,(w+10)/2-.3]){const b=new T.Vector3(tip,h+9.5,0).applyAxisAngle(new T.Vector3(0,1,0),r.heading).add(p);box('crane-beacon',craneBeacon,b.x,b.y,b.z,.35,.35,.35,r.heading,ch);}
     if(h>=3.2)box('construction-work-light',mats.lamp,p.x,p.y+Math.floor((h-.01)/3.2)*3.2-.22,p.z,w*.5,.12,.35,r.heading,ch);
     continue;
    }
    const model=streetKit.getObjectByName('building_'+(zone==='boulevard'?'residential':zone));
    const [bw,bh,bd]=model.userData.dimensions;model.updateMatrixWorld(true);
    model.traverse(part=>{if(!part.isMesh)return;const geometry=part.userData.worldGeometry||(part.userData.worldGeometry=part.geometry.clone().applyMatrix4(part.matrixWorld));
     batch(part.name,geometry,part.material,p,new T.Vector3(w/bw,h/bh,d/bd),new T.Euler(0,r.heading,0),ch);
     if(part.material.name==='window_lit'&&!windowMats.includes(part.material))windowMats.push(part.material);
    });
    if(zone!=='village'){
     const width=Math.min(24,d*.86,h*1.5),height=width/3,face=p.clone().add(new T.Vector3(-r.lx*side*(w/2+.16),Math.min(h-height/2-.4,Math.max(height/2+2,h*.5)),-r.lz*side*(w/2+.16)));
     const board=plazaAssets.board(billboards,k%3,width,height,face,Math.atan2(-r.lx*side,-r.lz*side),'Building billboard');plazaAssets.lamps(board,width,height);
    }
   }}
  if(billboards.children.length){mergeByMaterial(billboards);group.add(billboards);}
 }
 // Station lamps sit under the canopy (LEDs at 3.2 m), never in or above the roof.
 yield;
 for(const st of STOPS)for(const ds of [-30,0,30])for(const lat of [-9,9]){const p=at(st.s+ds,lat);lampPositions.push({s:st.s+ds,x:p.x,y:sample(st.s+ds).y+3+PLATFORM_RISE,z:p.z});}
 const cycle=new T.Mesh(cycleGeometry(),new T.MeshStandardMaterial({color:0x286e58,roughness:.92,side:T.DoubleSide}));cycle.name='continuous-green-cycleway';cycle.receiveShadow=true;scene.add(cycle);
 yield;
 for(const geometry of cycleAprons){const apron=new T.Mesh(geometry,mats.walk);apron.name="Cycle terminal footway";apron.receiveShadow=true;scene.add(apron);}
 scene.add(buildCycleAids(cycleRibbon,mats.white,mats.metal));
 const smoothFootGeos=[];
 yield;
 for(const st of STOPS)for(const platform of st.platforms)for(const dir of [-1,1]){
  if(st.id==='A1'&&dir===-1)continue;
  const {a,b}=stationAccess(st,platform,dir),g=new T.BufferGeometry(),ai=a[0].clone().lerp(a[1],.125/st.width),bi=b[0].clone().lerp(b[1],.125/3.75);
  g.setAttribute('position',new T.Float32BufferAttribute([...ai.toArray(),...a[1].toArray(),...bi.toArray(),...b[1].toArray()],3));
  g.setAttribute('uv',new T.Float32BufferAttribute([0,0,st.width/5,0,0,2,.75,2],2));
  g.setIndex(platform.side*dir===1?[0,2,1,1,2,3]:[0,1,2,1,3,2]);g.computeVertexNormals();
  smoothFootGeos.push(g);
  const length=a[0].distanceTo(b[0]),point=t=>{const u=t/length,p=a[0].clone().lerp(b[0],u),outer=a[1].clone().lerp(b[1],u).sub(p).setY(0).normalize();return {x:p.x,z:p.z,y:p.y,nx:outer.x,nz:outer.z,base:p.y-.3};};
  sweptKerbs(length,point).forEach((geo,i)=>{const m=new T.Mesh(geo,i?mats.kerbJoint:mats.concrete);m.name='Station transition K1 kerb';scene.add(m);});
 }
 if(smoothFootGeos.length){const smoothMesh=new T.Mesh(mergeGeometries(smoothFootGeos),mats.walk);smoothFootGeos.forEach(g=>g.dispose());smoothMesh.name='Smooth station footpath connection';smoothMesh.receiveShadow=true;scene.add(smoothMesh);}

 // Visible game boundary: stopping bay and barrier, not an invented extra station.
 if(!extension){const terminal=sample(LENGTH-3),endGroup=new T.Group();endGroup.name='northern-route-end';endGroup.position.set(terminal.x,terminal.y,terminal.z);endGroup.rotation.y=terminal.heading;scene.add(endGroup);
 const boardCanvas=document.createElement('canvas');boardCanvas.width=1024;boardCanvas.height=256;const bc=boardCanvas.getContext('2d');bc.fillStyle='#173d35';bc.fillRect(0,0,1024,256);bc.fillStyle='#fff3cd';bc.textAlign='center';bc.font='bold 62px sans-serif';bc.fillText('END OF LINE · 路線終點',512,110);bc.font='36px sans-serif';bc.fillText('Stop here · 請停車',512,185);const board=new T.Mesh(new T.PlaneGeometry(7,1.75),new T.MeshBasicMaterial({map:new T.CanvasTexture(boardCanvas),side:T.DoubleSide}));board.position.set(0,3,0);endGroup.add(board);
 yield;
 for(const x of [-3.4,3.4]){const post=new T.Mesh(new T.BoxGeometry(.15,3.8,.15),mats.metal);post.position.set(x,1.9,0);endGroup.add(post);}for(let x=-3.5;x<3.5;x+=.7){const bar=new T.Mesh(new T.BoxGeometry(.7,.45,.35),new T.MeshStandardMaterial({color:Math.round((x+3.5)/.7)%2?0xf0c55b:0x283a37}));bar.position.set(x+.35,.8,0);endGroup.add(bar);}}
 // Rebuilt corridor junctions and the roads under the viaducts (src/city/crossings.js).
 const refugeRails=[];
 yield;
 buildCrossings(scene,{mats,junctionBox,batch,lampPositions,refugeRails,crossingAllowed});
 // Unsignalised station crossings after the site photo (18.01.42 (2)): no stripes; LOOK RIGHT 望右 / LOOK LEFT 望左 beside each footpath,
 // read from the kerb it faces; dropped kerb with existing footpath paving and yellow blister tactile. HK kit (18 Nov 2026,
 // src/city/unlit-crossing.js): red anti-skid surfacing, kerbed refuges with tactile cut-throughs and approach-facing bollards.
 const crossingPlates=[];
 yield;
 for(const crossing of CROSSINGS){const s=crossing.s,r=sample(s),edge=roadSection(s),ch=Math.max(0,Math.min(groups.length-1,Math.floor(s/240))),g=new T.Group();g.name='unsignalised-crossing-'+crossing.station+'-'+Math.round(s);scene.add(g);
  crossingPlates.push({ch,plates:unlitCrossing(g,crossing,CROSSING_HALF,{sample,roadSection,ribbon,batch,mats,lookMarking})});
  for(const kerb of [-1,1]){const w=kerb>0?edge.right:-edge.left,lat=kerb*(w-1.05),right=[kerb*r.lz,-kerb*r.lx],from=[-kerb*r.tx,-kerb*r.tz];
   g.add(lookMarking(s,lat,kerb,from[0]*right[0]+from[1]*right[1]>0));}
  for(const side of [-1,1]){const w=side>0?edge.right:-edge.left,band=(a,b,mat)=>{const m=new T.Mesh(ribbon(s-CROSSING_HALF,s+CROSSING_HALF,side>0?w+a:-w-b,side>0?w+b:-w-a,footpathHeight(s)+.012,true),mat);m.receiveShadow=true;g.add(m);};
   band(.3,1.2,mats.tactile);}
  mergeByMaterial(g);
 }
 // BW-3301/3302: box-girder silhouette and flared 2.5 x 2.0 m pier shafts.
 const pierCapGeos=[],bridgePipeGeo=new T.CylinderGeometry(.15,.15,1,8);
 yield;
 for(const b of BRIDGES){const ds=fromChainage(b.deckStart),de=fromChainage(b.deckEnd),w=4.76,d=b.depth,soffit=s=>-d-(b.depth>2?.75*Math.max(0,1-Math.min(...b.piers.map(c=>Math.abs(fromChainage(c)-s)))/9):0);
  const deck=new T.Mesh(structureGeometry(ds,de,[[-w,-.08],[w,-.08],[w,-.38],[2.65,-.55],[1.8,soffit],[-1.8,soffit],[-2.65,-.55],[-w,-.38]]),mats.concrete);deck.name=b.id+'-box-girder';deck.castShadow=true;deck.receiveShadow=true;scene.add(deck);
  for(const c of b.piers){const s=fromChainage(c),r=sample(s),h=r.y-r.groundY+soffit(s)-.2,ch=Math.floor(s/240);if(h<=0)continue;
   box(b.id+'-pier',mats.concrete,r.x,r.groundY+h/2,r.z,2.5,h,2,r.heading,ch);
   const geo=new T.BufferGeometry(),v=[];for(const [y,width,depth] of [[r.groundY+Math.max(0,h-2.7),2.5,2],[r.groundY+h,4,2.8]])for(const [x,z] of [[-1,-1],[1,-1],[1,1],[-1,1]])v.push(x*width/2,y,z*depth/2);geo.setAttribute('position',new T.Float32BufferAttribute(v,3));geo.setIndex([0,1,5,0,5,4,1,2,6,1,6,5,2,3,7,2,7,6,3,0,4,3,4,7,4,5,6,4,6,7]);geo.computeVertexNormals();geo.rotateY(r.heading).translate(r.x,0,r.z);pierCapGeos.push(geo);
   box('bearing',mats.metal,r.x,r.y+soffit(s)-.1,r.z,3.4,.2,2.4,r.heading,ch);
   batch('viaduct-drain-pipe',bridgePipeGeo,mats.metal,new T.Vector3(r.x+r.lx*1.4,r.groundY+h/2,r.z+r.lz*1.4),new T.Vector3(1,h,1),new T.Euler(),ch);
  }
  for(const c of [b.deckStart,...(b.id==='VB3'?[]:[b.deckEnd])]){const s=fromChainage(c),r=sample(s),h=r.y-r.groundY,ch=Math.floor(s/240);box(b.id+'-abutment',mats.concrete,r.x,r.groundY+h/2,r.z,9.52,h,1.3,r.heading,ch);box('expansion-joint',mats.metal,r.x,r.y+.015,r.z,9.1,.035,.18,r.heading,ch);}
 }
 if(pierCapGeos.length){const caps=new T.Mesh(mergeGeometries(pierCapGeos),mats.concrete);pierCapGeos.forEach(g=>g.dispose());caps.castShadow=true;caps.receiveShadow=true;caps.name='viaduct-pier-caps';scene.add(caps);}
 yield;
 buildA2River(scene,{ground:renderedGround,mats,time:windTime,network:furniture.network});
 // Water channels are excavated in terrain; the road and cycleway pass over concrete culverts.
 yield;
 for(const c of CHANNELS){const r=sample(c.s),g=new T.Group();g.name=c.name;g.position.set(r.x,r.y,r.z);g.rotation.y=r.heading;scene.add(g);
  const part=(w,h,d,x,y,z,mat)=>{const m=new T.Mesh(new T.BoxGeometry(w,h,d),mat);m.position.set(x,y,z);m.receiveShadow=true;g.add(m);return m;};
  part(c.extent*2,.08,c.width,0,-3.25,0,new T.MeshStandardMaterial({color:0x4f8587,metalness:.35,roughness:.2}));
  for(const side of [-1,1]){const e=roadSection(c.s),a=e.right+3.75,b=-cycleOffset(c.s)+2.5;part(c.extent-a,3.6,.55,-(c.extent+a)/2,-1.8,side*c.width/2,mats.concrete);part(c.extent-b,3.6,.55,(c.extent+b)/2,-1.8,side*c.width/2,mats.concrete);}
  const edge=roadSection(c.s),left=edge.left-3.75-4,right=edge.right+3.75,w=right-left;
  part(w,.5,c.width+1,-(left+right)/2,-1,0,mats.concrete);
  for(const portal of [-right,-left]){for(let z=-c.width/2;z<=c.width/2;z+=c.width/3)part(.7,3.2,.5,portal,-1.85,z,mats.concrete);part(.75,.6,c.width+1,portal,-1,0,mats.concrete);}
 }
 yield;
 for(const c of CHANNELS){const start=c.s-c.width/2-3,end=c.s+c.width/2+3;scene.add(new T.Mesh(ribbon(start,end,q=>roadSection(q).left,q=>roadSection(q).right,.012),mats.road));const g=new T.Group();g.name=c.name+' parapets';scene.add(g);
  // Same HyD parapet as the viaducts on the footpath edge and just outside the 4 m cycle track.
  hydParapet(g,start,end,q=>roadSection(q).right+3.33,1,footpathHeight,start,end,Math.floor(c.s/240));hydParapet(g,start,end,q=>cycleOffset(q)-CYCLE_WIDTH/2,-1,cycleHeight,start,end,Math.floor(c.s/240));
  for(const name of ['parapet','parapet-rail']){const list=g.children.filter(m=>m.name===name),m=new T.Mesh(mergeGeometries(list.map(m=>m.geometry)),list[0].material);m.name=name;m.castShadow=m.receiveShadow=true;list.forEach(m=>{g.remove(m);m.geometry.dispose();});g.add(m);}}
 // Broad paved interchange plaza between A2 and the elevated railway station.
 const a2=STOPS[1],square=new T.Group();square.name='A2 interchange square';
 square.position.set(stationAxis.x,datum,stationAxis.z);square.rotation.y=stationAxis.heading;scene.add(square);
 yield;
 buildSquarePaving(square);
 const plazaMat=square.getObjectByName('Hung Shui Kiu regional plaza').material.clone();plazaMat.vertexColors=false;for(const m of [plazaMat,square.getObjectByName('Hung Shui Kiu regional plaza').material])m.color.setHex(0xc9c3b6);// granite, not white
 yield;
 buildSquareExtension(scene,renderedGround,net,plazaMat,junctions(furniture.network,renderedGround).roads);
 function landmarkBoard(text,p,heading,width=12){const c=document.createElement('canvas');c.width=1024;c.height=160;const x=c.getContext('2d');x.fillStyle='#173d35';x.fillRect(0,0,1024,160);x.fillStyle='#fff3d0';x.textAlign='center';x.font='bold 56px sans-serif';x.fillText(text,512,101);const m=new T.Mesh(new T.PlaneGeometry(width,width/6.4),new T.MeshBasicMaterial({map:new T.CanvasTexture(c),side:T.DoubleSide}));m.position.copy(p);m.rotation.y=heading;scene.add(m);return m;}
 // Running rails follow the surveyed deck; the bridge and its supports come from LandsD.
 const railRings=Array.from({length:Math.ceil(RAILWAY.length/2)+1},(_,i)=>RAILWAY.at(i*2));
 const railVertices=[],railIndices=[];
 yield;
 for(const side of [-1,1])for(const edge of [-1,1]){
  const section=[[.039,RAILWAY.railHeight],[-.039,RAILWAY.railHeight],[-.039,.047],[.039,.047]];
  for(let face=0;face<section.length;face++){
   const start=railVertices.length/3;
   for(const r of railRings){
    const track=trackFrame(r,side);
    for(const [x,y] of [section[face],section[(face+1)%section.length]]){
     const lateral=track.lateral+edge*RAILWAY.gauge/2+x;
     railVertices.push(r.x+r.lx*lateral,track.y+y,r.z+r.lz*lateral);
    }
   }
   for(let i=0;i<railRings.length-1;i++){
    const j=start+i*2;
    railIndices.push(j,j+1,j+2,j+1,j+3,j+2);
   }
  }
 }
 const railGeometry=new T.BufferGeometry();
 railGeometry.setAttribute('position',new T.Float32BufferAttribute(railVertices,3));railGeometry.setIndex(railIndices);railGeometry.computeVertexNormals();
 const railMesh=new T.Mesh(railGeometry,mats.metal);
 railMesh.name='MTR-rail';railMesh.castShadow=railMesh.receiveShadow=true;scene.add(railMesh);
 // Night lighting for the railway station and its entrances: merged fixtures, night-only LED lines and additive light spill.
 const nightParts={fixture:[],led:[],glow:[],post:[]},litBox=(list,object,w,h,d,x,y,z,tilt=0)=>{object.updateMatrixWorld();list.push(new T.BoxGeometry(w,h,d).applyMatrix4(new T.Matrix4().makeRotationX(tilt).setPosition(x,y,z)).applyMatrix4(object.matrixWorld));},glowAt=(object,w,d,x,y,z,upright=false)=>{object.updateMatrixWorld();const g=new T.PlaneGeometry(w,d);if(!upright)g.rotateX(-Math.PI/2);nightParts.glow.push(g.translate(x,y,z).applyMatrix4(object.matrixWorld));},lampAt=(object,x,y,z)=>{object.updateMatrixWorld();const p=object.localToWorld(new T.Vector3(x,y,z));lampPositions.push({s:project(p.x,p.z),x:p.x,y:p.y,z:p.z});};
 const glass=new T.MeshStandardMaterial({color:0x689195,metalness:.16,roughness:.32,transparent:true,opacity:.45,depthWrite:false});
 yield;
 const stationGroup=buildHungShuiKiu(scene,glass,lampAt),h=stationAxis.y-datum,d=platformY(0)-datum;
 yield;
 for(const x of [-13,-7.5,7.5,13])litBox(nightParts.fixture,stationGroup,.3,.06,208,x,h+7.87,0);
 yield;
 for(const x of [-4.2,4.2])litBox(nightParts.led,stationGroup,.1,.02,208,x,d+.03,0);
 yield;
 for(let z=-99;z<=99;z+=12)for(const x of [-10.3,10.3])glowAt(stationGroup,11,14,x,platformY(z)-datum+.03,z);
 yield;
 for(const z of [-35,0,35])lampAt(stationGroup,-20,4.6,z);
 yield;
 const portals=buildWesternRailEntrances(square,glass,lampAt);
 yield;
 for(const entry of portals){
  for(const side of [-1,1])litBox(nightParts.fixture,entry,.12,.07,10.1,side*3.55,4.76,1.6);
  litBox(nightParts.led,entry,8.9,.06,.08,0,5.18,7.72);
 }
 yield;
 for(const x of [-16.8,16.8])litBox(nightParts.led,stationGroup,.08,.075,204,x,d+.11,0);
 // SGMTS depot on lot 41B (src/depot.js, drawing V1038-DP-2003): 30 m entrance throat, paved yard clipped to the
 // corridor reserve, maintenance hall + office, wash shed, plant room, painted stabling bays and floodlight masts.
 const dr=sample(DEPOT.s),depotGroup=new T.Group();depotGroup.name='SGMTS depot';scene.add(depotGroup);const dy=dr.y,dch=Math.floor(DEPOT.s/240);
 // Commercial vehicle park: its own lot (own group, own pavement tone, own fence) — not part of the depot yard.
 const parkGroup=new T.Group();parkGroup.name='Commercial vehicle park';scene.add(parkGroup);
 const parkAsphalt=mats.road.clone();parkAsphalt.color.setHex(0x38393a);
 const paveArea=(name,group,mat,inPark)=>{// Shared 2 m grid pavement builder; inPark selects depot yard vs the fenced park.
  const step=2,xs=DEPOT_SITE.map(p=>p[0]),zs=DEPOT_SITE.map(p=>p[1]),x0=Math.min(...xs),z0=Math.min(...zs),nx=Math.ceil((Math.max(...xs)-x0)/step)+1,nz=Math.ceil((Math.max(...zs)-z0)/step)+1;
  const ok=[],pos=[],uv=[],idx=[];for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){const x=x0+i*step,z=z0+j*step;ok.push(depotPaved(x,z)&&pointInPolygon([x,z],CV_PARK)===inPark);pos.push(x,dy+.05,z);uv.push(x/6,z/6);}
  for(let j=0;j<nz-1;j++)for(let i=0;i<nx-1;i++){const a=j*nx+i,b=a+1,c=a+nx,e=c+1;if(ok[a]&&ok[b]&&ok[c]&&ok[e])idx.push(a,c,b,b,c,e);}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();
  const m=new T.Mesh(g,mat);m.name=name;m.receiveShadow=true;group.add(m);};
 yield;
 paveArea('Depot yard',depotGroup,mats.road,false);
 {const pos=[],uv=[],idx=[],a=DEPOT.gate-DEPOT.opening/2,b=DEPOT.gate+DEPOT.opening/2;
  for(let i=0;i<=60;i++){const s=a+(b-a)*i/60,r=sample(s);for(const d of [0,5,12,24]){pos.push(r.x+r.lx*(roadSection(s).right+d),r.y+.025+(dr.y+.05-r.y-.025)*Math.min(1,d/12),r.z+r.lz*(roadSection(s).right+d));uv.push(d/5,s/5);}}
  for(let i=0;i<60;i++)for(let j=0;j<3;j++){const k=i*4+j;idx.push(k,k+4,k+1,k+1,k+4,k+5);}const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(idx);geo.computeVertexNormals();const m=new T.Mesh(geo,mats.road);m.name='Continuous depot entrance apron';scene.add(m);
 }
 yield;
 paveArea('Vehicle park apron',parkGroup,parkAsphalt,true);
 // Facades after the reference depot photo: pale ribbed cladding, clerestory glazing, tall roller doors, PV roof.
 yield;
 const clad=(()=>{const c=document.createElement('canvas');c.width=c.height=256;const x=c.getContext('2d');x.fillStyle='#dfe3e4';x.fillRect(0,0,256,256);x.fillStyle='#c9cfd2';for(let i=0;i<256;i+=8)x.fillRect(i,0,2,256);x.fillStyle='#8fa4b2';x.fillRect(0,26,256,34);x.fillStyle='#6f7f8a';for(let i=0;i<256;i+=32)x.fillRect(i,26,3,34);const t=new T.CanvasTexture(c);t.wrapS=t.wrapT=T.RepeatWrapping;t.colorSpace=T.SRGBColorSpace;return new T.MeshStandardMaterial({map:t,roughness:.7});})();
 const pvPanel=new T.MeshStandardMaterial({color:0x1f2f4a,roughness:.35,metalness:.4}),lotMats=lotMaterials(),solid=(name,mat,x0,x1,z0,z1,h,y=dy)=>{const m=new T.Mesh(new T.BoxGeometry(x1-x0,h,z1-z0),mat);m.name=name;m.position.set((x0+x1)/2,y+h/2,(z0+z1)/2);m.castShadow=m.receiveShadow=true;depotGroup.add(m);return m;};
 const carwashMat=new T.MeshStandardMaterial({color:0x1f5fa8,roughness:.45,metalness:.3});
 const wrapUV=(m,tile)=>{const g=m.geometry,p=g.attributes.position,n=g.attributes.normal,uv=g.attributes.uv;for(let i=0;i<p.count;i++){const along=Math.abs(n.getX(i))>.5?p.getZ(i)*m.scale.z:p.getX(i)*m.scale.x;uv.setXY(i,(along+(g.parameters.width+g.parameters.depth))/tile[0],(p.getY(i)+g.parameters.height/2)/tile[1]);}uv.needsUpdate=true;};
 yield;
 for(const b of DEPOT_BUILDINGS){const pv=()=>{for(let x=b.x0+3;x<b.x1-6;x+=6.2)for(let z=b.z0+3;z<b.z1-4;z+=4.4)box('depot-pv-panel',pvPanel,x+2.8,dy+b.h+.35,z+2,5.6,.12,3.8,0,dch);};
  // Grounding plinth and roof-edge coping on every building — a lip at the base and one at the roofline, the two
  // cheapest details for reading as a finished building rather than a bare extruded box.
  solid(b.name+' plinth',mats.kerb,b.x0-.18,b.x1+.18,b.z0-.18,b.z1+.18,.32);
  const coping=(inset=.12)=>solid(b.name+' coping',mats.concrete,b.x0-inset,b.x1+inset,b.z0-inset,b.z1+inset,.25,dy+b.h);
  const downpipes=(step=11)=>{for(let z=b.z0+2;z<b.z1;z+=step)for(const x of [b.x0-.09,b.x1+.09])box('depot-downpipe',mats.galvanised,x,dy+.32+b.h/2,z,.14,b.h,.14,0,dch);};
  if(b.kind==='office'){const m=solid(b.name,lotMats.office,b.x0,b.x1,b.z0,b.z1,b.h);wrapUV(m,[12,24]);coping(.2);downpipes(14);
   solid('Office roof plant',mats.concrete,b.x1-18,b.x1-6,b.z0+5,b.z0+12,2.2,dy+b.h+.25);
   for(let x=b.x1-16;x<b.x1-7;x+=4.5)box('office-ac-unit',mats.galvanised,x,dy+b.h+2.8,(b.z0+b.z1)/2,1.5,.7,1.1,0,dch);
   const cz=(b.z0+b.z1)/2;solid('Office canopy',mats.metal,b.x0-1.7,b.x0-.1,cz-4,cz+4,.15,dy+3.6);
   for(const z of [cz-3.8,cz+3.8])box('office-canopy-post',mats.galvanised,b.x0-1.6,dy+1.8,z,.1,3.6,.1,0,dch);}
  else if(b.kind==='hall'||b.kind==='workshop'){const m=solid(b.name,clad,b.x0,b.x1,b.z0,b.z1,b.h);wrapUV(m,[16,b.h]);pv();coping();downpipes();
   for(const z of b.doors||[]){const x=b.face==='e'?b.x1:b.x0,o=b.face==='e'?1:-1;solid('Depot roller door',mats.metal,Math.min(x,x+o*.3),Math.max(x,x+o*.3),z-2.6,z+2.6,Math.min(6.2,b.h-1.2));solid('Door frame',mats.white,Math.min(x,x+o*.4),Math.max(x,x+o*.4),z-2.9,z+2.9,.35,dy+Math.min(6.2,b.h-1.2));
    for(let t=-2.55;t<=2.55;t+=.85)box('door-track',mats.galvanised,x+o*.32,dy+Math.min(6.2,b.h-1.2)/2,z+t,.05,Math.min(6.2,b.h-1.2),.04,0,dch);}
   // 往復式洗車機: a portal gantry parked on rails laid parallel to the wash lane, spanning the vehicle's width.
   if(b.name==='Vehicle Washing')for(const z of b.doors||[]){const runLen=10,cx=b.x0-6;
    for(const zo of [-1.9,1.9])box('carwash-rail',mats.galvanised,cx,dy+.05,z+zo,runLen,.08,.22,0,dch);
    for(const side of [-1,1])box('carwash-leg',carwashMat,cx,dy+2.3,z+side*1.9,.42,4.6,.42,0,dch);
    box('carwash-beam',carwashMat,cx,dy+4.5,z,.5,.6,4.2,0,dch);
    for(let h=.75;h<4;h+=.55)box('carwash-brush',mats.metal,cx,dy+h,z,.5,.1,3.9,0,dch);}}
  else if(b.kind==='shed'){// Covered stabling: clad walls on three sides, open vehicle face with a column line, PV roof.
   solid(b.name+' roof',clad,b.x0,b.x1,b.z0,b.z1,.7,dy+b.h);pv();
   const wall=(x0,x1,z0,z1)=>{const m=solid(b.name+' wall',clad,x0,x1,z0,z1,b.h);wrapUV(m,[16,b.h]);};
   wall(b.x0,b.x1,b.z0,b.z0+.4);wall(b.x0,b.x1,b.z1-.4,b.z1);if(b.open==='w')wall(b.x1-.4,b.x1,b.z0,b.z1);else wall(b.x0,b.x0+.4,b.z0,b.z1);
   const face=b.open==='w'?b.x0:b.x1;for(let z=b.z0+1;z<=b.z1;z+=9.4)box('stabling-column',mats.galvanised,face,dy+b.h/2,z,.5,b.h,.5,0,dch);
   for(let x=b.x0+8;x<b.x1;x+=16)for(let z=b.z0+6;z<b.z1;z+=12)box('stabling-light',mats.lamp,x,dy+b.h-.2,z,.4,.12,6,0,dch);}
  else if(b.kind==='store'){// 物資庫: clad store with a plinth, roof coping and a single roller door.
   const m=solid(b.name,clad,b.x0,b.x1,b.z0,b.z1,b.h);wrapUV(m,[16,b.h]);coping();
   for(const z of b.doors||[]){const x=b.face==='e'?b.x1:b.x0,o=b.face==='e'?1:-1;solid('Depot roller door',mats.metal,Math.min(x,x+o*.3),Math.max(x,x+o*.3),z-2.2,z+2.2,Math.min(4.4,b.h-.8));solid('Door frame',mats.white,Math.min(x,x+o*.4),Math.max(x,x+o*.4),z-2.5,z+2.5,.3,dy+Math.min(4.4,b.h-.8));}}
  else{solid(b.name,mats.concrete,b.x0,b.x1,b.z0,b.z1,b.h);coping();}}
 {const b=DEPOT_BUILDINGS.find(b=>b.kind==='office');landmarkBoard('SGMTS 車廠  DEPOT',new T.Vector3(b.x0-.3,dy+b.h-2.4,(b.z0+b.z1)/2),-Math.PI/2,26);}
 // Commercial vehicle park: open-air asphalt stalls, its own segregated lot, fenced from the depot.
 yield;
 for(const c of CV_STALLS){for(const off of [-c.w/2,c.w/2])box('cv-stall-line',mats.white,c.x+off,dy+.09,c.z,.12,.02,c.d,0,dch);}
 {// Chain-link: crisp double-tone diamond wire mesh on a low concrete plinth with bottom/mid/top rails and posts.
  const c=document.createElement('canvas');c.width=c.height=128;const x=c.getContext('2d');
  x.strokeStyle='#8e989e';x.lineWidth=8;x.beginPath();x.moveTo(0,64);x.lineTo(64,0);x.lineTo(128,64);x.lineTo(64,128);x.closePath();x.stroke();
  x.strokeStyle='#d6dde0';x.lineWidth=4;x.beginPath();x.moveTo(0,64);x.lineTo(64,0);x.lineTo(128,64);x.lineTo(64,128);x.closePath();x.stroke();
  const tex=new T.CanvasTexture(c);tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=8;
  const wire=new T.MeshStandardMaterial({map:tex,alphaTest:.28,side:T.DoubleSide,metalness:.45,roughness:.55});
  const panels=[];for(const run of CV_FENCE)for(let i=1;i<run.length;i++){const [ax,az]=run[i-1],[bx,bz]=run[i],len=Math.hypot(bx-ax,bz-az),heading=Math.atan2(-(bz-az),bx-ax),mx=(ax+bx)/2,mz=(az+bz)/2;
   const g=new T.PlaneGeometry(len,2.22);const uv=g.attributes.uv;for(let k=0;k<uv.count;k++)uv.setXY(k,uv.getX(k)*len/.36,uv.getY(k)*2.22/.36);g.rotateY(heading).translate(mx,dy+1.31,mz);panels.push(g);
   box('chainlink-plinth',mats.concrete,mx,dy+.10,mz,len+.12,.20,.22,heading,dch);
   for(let t=0;t<=len;t+=3){const px=ax+(bx-ax)*t/len,pz=az+(bz-az)*t/len;box('chainlink-post',mats.galvanised,px,dy+1.26,pz,.08,2.52,.08,0,dch);box('chainlink-post-cap',mats.galvanised,px,dy+2.54,pz,.12,.06,.12,0,dch);}
   for(const [ex,ez] of [[ax,az],[bx,bz]])box('chainlink-corner-post',mats.galvanised,ex,dy+1.28,ez,.13,2.56,.13,0,dch);
   for(const ry of [.24,1.30,2.42])box('chainlink-rail',mats.galvanised,mx,dy+ry,mz,len,.05,.05,heading,dch);}
  const fence=new T.Mesh(mergeGeometries(panels),wire);fence.name='Vehicle park chain-link fence';parkGroup.add(fence);}
 const parkingEntrance=buildParkingLotEntrance(parkGroup,{mats,lampPositions});
 // Graded embankments: the platform and the service road fall 1:1.5 to the surrounding ground (the plan's "Slope").
 const bank=mats.grass.clone();bank.side=T.DoubleSide;
 const skirt=(edge,outward,top)=>{const pos=[],idx=[];edge.forEach((p,i)=>{const y=top(p),run=(y+5)*1.5,s=project(p.x,p.z),r=sample(s),dist=Math.hypot(p.x-r.x,p.z-r.z);
  const topY=!r.elevated&&dist<roadSection(s).right+3.75+1.5?Math.min(y-.02,r.y-.30):y-.02;
  pos.push(p.x,topY,p.z,p.x+outward[i].x*run,-5,p.z+outward[i].z*run);if(i){const k=i*2;idx.push(k-2,k,k-1,k-1,k,k+1);}});
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(pos.filter((_,j)=>j%3!==1).map(v=>v/5),2));g.setIndex(idx);g.computeVertexNormals();
  const m=new T.Mesh(g,bank);m.name='Depot embankment';m.receiveShadow=true;depotGroup.add(m);};
 depotWall(depotGroup,{box,mats,fences,chunk:dch,addSlope(ring,normals){
  skirt(ring,normals,()=>dy);
 }});
 {// Service road: full city-road standard with flared D5 junction mouth, raised kerbs on both sides,
  // a 2.5 m red-brick pedestrian footpath on the east/inner side leading to the Ticket Office & lot, street lamps, and clean embankments.
  const frame=CV_FRAME,w=CV_ROAD_WIDTH/2,footW=2.5,kerbW=.20;
  const strip=(o0,o1,yo,mat,name,dash=0,i0=0,i1=frame.length-1,flareStart=0)=>{
   const pos=[],uv=[],idx=[];let run=0;
   for(let i=i0;i<=i1;i++){
    const f=frame[i];if(i>i0)run+=Math.hypot(f.x-frame[i-1].x,f.z-frame[i-1].z);
    const fl=flareStart&&i<6?flareStart*(1-i/6)**2:0;
    const a=typeof o0==='function'?o0(i):o0-fl,b=typeof o1==='function'?o1(i):o1+fl;
    for(const o of [a,b])pos.push(f.x+f.lx*o,f.y+yo,f.z+f.lz*o),uv.push(o/4,run/4);
    if(i>i0&&(!dash||Math.floor(run/dash)%2===0)){const k=(i-i0)*2;idx.push(k-2,k,k-1,k-1,k,k+1);}
   }
   const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();
   const m=new T.Mesh(g,mat);m.name=name;m.receiveShadow=true;depotGroup.add(m);
  };
  const kerbFace=(o,y0,y1,name,i0=2,i1=frame.length-5)=>{
   const pos=[],idx=[];
   for(let i=i0;i<=i1;i++){
    const f=frame[i];
    pos.push(f.x+f.lx*o,f.y+y0,f.z+f.lz*o,f.x+f.lx*o,f.y+y1,f.z+f.lz*o);
    if(i>i0){const k=(i-i0)*2;idx.push(k-2,k,k-1,k-1,k,k+1);}
   }
   const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();
   const m=new T.Mesh(g,mats.kerb);m.name=name;m.receiveShadow=true;depotGroup.add(m);
  };
  // Carriageway + flared bellmouth meeting Road D5 cleanly
  strip(-w,w,.045,mats.road,'Depot service road',0,0,frame.length-1,2.6);
  // Flush apron bridging the 1.2 m back into D5's kerb edge so there is zero gap
  {const f0=frame[0],pos=[],uv=[],idx=[0,2,1,1,2,3];
   for(const along of [-1.4,0.4])for(const o of [-(w+2.8),w+2.8]){
    pos.push(f0.x+f0.tx*along+f0.lx*o,f0.y+(along<0?-.11:.042),f0.z+f0.tz*along+f0.lz*o);uv.push(o/4,along/4);
   }
   const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();
   const m=new T.Mesh(g,mats.road);m.name='Service road D5 apron';m.receiveShadow=true;depotGroup.add(m);
  }
  // White edge lines, dashed centreline, and Give Way bars at D5 mouth
  for(const o of [-w+.28,w-.28])strip(o-.065,o+.065,.072,mats.white,'Service road edge line',0,3,frame.length-5);
  strip(-.065,.065,.072,mats.white,'Service road centre line',3,4,frame.length-6);
  // Give-way double broken line on the outbound (east/-lx) lane approaching D5
  {const f=frame[2],yaw=Math.atan2(-f.tz,f.tx);
   for(const off of [0,.45])for(const lat of [-w+.8,-w+1.9,-w+3.0]){
    box('service-giveway',mats.white,f.x+f.tx*off+f.lx*lat,f.y+.075,f.z+f.tz*off+f.lz*lat,.22,.02,.72,yaw,dch);
   }}
  // Raised concrete kerbs on both sides of the carriageway
  strip(w,w+kerbW,.17,mats.kerb,'Service road west kerb',0,3,frame.length-5);
  kerbFace(w,.04,.17,'Service road west kerb face',3,frame.length-5);
  strip(-w-kerbW,-w,.17,mats.kerb,'Service road east kerb',0,2,frame.length-5);
  kerbFace(-w,.04,.17,'Service road east kerb face',2,frame.length-5);
  // 2.5 m red-brick pedestrian footpath on the east/inner side leading continuously from D5 to the Ticket Office & parking lot
  const walkMat=mats.walkRed??mats.walk;
  strip(-w-kerbW-footW,-w-kerbW,.175,walkMat,'Service road footpath',0,1,frame.length-5);
  kerbFace(-w-kerbW-footW,-.25,.175,'Service road footpath backing kerb',1,frame.length-5);
  // Street lamps along the footpath outer edge
  for(let i=12;i<frame.length-10;i+=16){
   const f=frame[i],lat=-w-kerbW-footW+.35,lx=f.x+f.lx*lat,lz=f.z+f.lz*lat,yaw=Math.atan2(f.lx,f.lz);
   box('service-lamp-post',mats.galvanised,lx,f.y+4.15,lz,.12,8.0,.12,0,dch);
   box('service-lamp-arm',mats.galvanised,lx+f.lx*.75,f.y+8.05,lz+f.lz*.75,.10,.10,1.5,yaw,dch);
   box('service-lamp-head',mats.lamp,lx+f.lx*1.35,f.y+7.98,lz+f.lz*1.35,.32,.10,.75,yaw,dch);
   lampPositions.push({s:DEPOT.s,x:lx+f.lx*1.35,y:f.y+7.9,z:lz+f.lz*1.35,kind:'city',axis:{tx:f.tx,tz:f.tz,lx:f.lx,lz:f.lz}});
  }
  // Clean embankments starting strictly outside the kerb/footpath edge so no grass clips the curve
  const outerFrames=frame.slice(4,-5);
  skirt(outerFrames.map(f=>({x:f.x+f.lx*(w+kerbW+.05),z:f.z+f.lz*(w+kerbW+.05)})),outerFrames.map(f=>({x:f.lx,z:f.lz})),p=>(nearServiceRoad(p.x,p.z,w+2)??dy)-.04);
  const innerFrames=frame.slice(4,-8);
  skirt(innerFrames.map(f=>({x:f.x-f.lx*(w+kerbW+footW+.08),z:f.z-f.lz*(w+kerbW+footW+.08)})),innerFrames.map(f=>({x:-f.lx,z:-f.lz})),p=>(nearServiceRoad(p.x,p.z,w+footW+2)??dy)-.04);
 }
 // Painted stabling bays (no rails: ART runs on tyres). Stop bar at each bay's front end.
 yield;
 for(const b of DEPOT_BAYS){const cx=(b.front.x+b.back.x)/2,len=b.length,w=3.2;for(const off of [-w/2,w/2])box('depot-bay-line',mats.white,cx,dy+.09,b.front.z+off,len,.02,.12,0,dch);
  box('depot-bay-line',mats.white,b.back.x,dy+.09,b.front.z,.12,.02,w,0,dch);box('depot-stop-bar',mats.yellow,b.front.x-b.dir.x*.3,dy+.09,b.front.z,.45,.02,w,0,dch);}
 // Floodlight masts: four heads each; three crossed lamp axes give a round pool on the yard at night.
 const depotPaths=[depotCurve,depotExitCurve(depotCurve.getPointAt(1),1),depotExitCurve(depotCurve.getPointAt(1),-1)].flatMap(c=>c.getSpacedPoints(Math.ceil(c.getLength()/2)));
 const mastClear=(x,z)=>depotPaved(x,z)&&!DEPOT_BUILDINGS.some(b=>x>b.x0-3&&x<b.x1+3&&z>b.z0-3&&z<b.z1+3)&&!CV_STALLS.some(c=>Math.abs(x-c.x)<c.w/2+1&&Math.abs(z-c.z)<c.d/2+1)&&!depotPaths.some(p=>Math.hypot(p.x-x,p.z-z)<6)&&nearServiceRoad(x,z,CV_ROAD_WIDTH/2+3)==null;
 {const xs=DEPOT_SITE.map(p=>p[0]),zs=DEPOT_SITE.map(p=>p[1]);for(let x=Math.min(...xs)+10;x<Math.max(...xs);x+=36)for(let z=Math.min(...zs)+10;z<Math.max(...zs);z+=36){
  let best=null;for(const [ox,oz] of [[0,0],[6,0],[-6,0],[0,6],[0,-6],[9,9],[-9,-9]])if(mastClear(x+ox,z+oz)){best={x:x+ox,z:z+oz};break;}
  if(best&&!MASTS.some(m=>Math.hypot(m.x-best.x,m.z-best.z)<24))MASTS.push(best);}}
 yield;
 for(const m of MASTS.filter(m=>mastClear(m.x,m.z))){box('depot-mast',mats.galvanised,m.x,dy+MAST_HEIGHT/2,m.z,.35,MAST_HEIGHT,.35,0,dch);box('depot-mast-frame',mats.galvanised,m.x,dy+MAST_HEIGHT,m.z,2.4,.15,2.4,0,dch);
  for(const [ox,oz] of [[1,0],[-1,0],[0,1],[0,-1]])box('depot-floodlight',mats.lamp,m.x+ox*1.1,dy+MAST_HEIGHT-.25,m.z+oz*1.1,oz?1.2:.35,.3,ox?1.2:.35,0,dch);
  lampPositions.push({s:DEPOT.s,x:m.x,y:dy+MAST_HEIGHT-.3,z:m.z,kind:'mast'});}
 // Boundary palisade away from the corridor side and the entrance throat.
 yield;
 for(let i=0;i<DEPOT_SITE.length;i++){if(i===7)continue;const [ax,az]=DEPOT_SITE[i],[bx,bz]=DEPOT_SITE[(i+1)%DEPOT_SITE.length],len=Math.hypot(bx-ax,bz-az),heading=Math.atan2(-(bz-az),bx-ax);
  for(let t=1.5;t<len;t+=3){const x=ax+(bx-ax)*t/len,z=az+(bz-az)*t/len,lat=(x-dr.x)*dr.lx+(z-dr.z)*dr.lz,along=(x-dr.x)*dr.tx+(z-dr.z)*dr.tz;
   if(!corridorClear(x,z)||nearServiceRoad(x,z,CV_ROAD_WIDTH/2+2)!=null||Math.abs(along)<22&&lat<70||Math.hypot(x-sample(project(x,z)).x,z-sample(project(x,z)).z)<24)continue;
   box('depot-fence',mats.galvanised,x,dy+1.2,z,3,2.4,.06,heading,dch);box('depot-fence-post',mats.galvanised,x-(bx-ax)/len*1.5,dy+1.25,z-(bz-az)/len*1.5,.12,2.5,.12,0,dch);}}
 // Emergency vehicular access: a 13 m clear ring inside the boundary fence, unmarked (it's just the yard's own
 // asphalt) — the buildings and the fence line all sit well clear of it, so it needs no geometry.
 yield;
 buildSewagePlants(scene,{ground:renderedGround,mats,nightMaterials:windowMats,net,sanWai,buildingAllowed});
 yield;
 const pedestrianLiftPoses=buildPedestrianBridges(scene,mats,lampAt);

 // Plaza fountain: granite basin, 16-jet ring and central plume, GPU-animated water (src/fountain.js).
 const pool=worldCoordinates(-47,-32),fountain=buildFountain(windTime);
 fountain.position.set(pool.x,pavingY(-47,-32)-.34,pool.z);scene.add(fountain);
  const streetKinds=treeKinds.filter(k=>k.name==='broadleaf'||k.name==='upright');
  const plantTree=(p,u,ch)=>{const kind=streetKinds[Math.floor(u*streetKinds.length)],h=6+3*((u*7.31)%1),w=.9,pos=new T.Vector3(p.x,p.y+h/2,p.z),scale=new T.Vector3(h*w,h,h*w),rot=new T.Euler(0,u*40,0);
   trees.push({x:p.x,z:p.z,y:p.y,s:project(p.x,p.z),kind:kind.name,radius:.35,guard:true,street:true});// 'street-' keys: exempt from the keep-off-streets pass below
   batch('street-trunk-'+kind.name,kind.barkGeo,trunk,pos,scale,rot,ch);batch('street-foliage-'+kind.name,kind.crown,kind.clumps,pos,scale,rot,ch);};
 const spray=new T.PlaneGeometry(1,1);
 const kindByName=Object.fromEntries(treeKinds.map(k=>[k.name,k]));
 const gardenTree=(base,u,ch,grounded=true)=>{
  const hPick=treeHash(base.x*.73+u*13,base.z*.73-u*7,1);
  const sp=canopyAssets.species[Math.floor(hPick*canopyAssets.species.length)];
  const hJit=treeHash(base.x,base.z,2),height=sp.gardenHeight[0]+hJit*(sp.gardenHeight[1]-sp.gardenHeight[0]);
  const size=new T.Vector3(height,height,height),yaw=new T.Euler(0,treeHash(base.x,base.z,3)*Math.PI*2,0);
  const tk=kindByName[sp.trunk]||streetKinds[0];
  batch('garden-trunk-'+sp.trunk,tk.barkGeo,trunk,base.clone().add(new T.Vector3(0,height*.5,0)),size,yaw,ch);
  if(grounded)trees.push({x:base.x,y:base.y,z:base.z,s:project(base.x,base.z),radius:.34,kind:tk.name,street:true});
  batch('garden-foliage-'+sp.id,sp.crownGeo,sp.material,base,size,yaw,ch);
 };
 const squareChunk=Math.floor(a2.s/240);
 const shrubById=Object.fromEntries(canopyAssets.species.map(sp=>[sp.id,sp.material]));
 const shrubMats=[shrubById['fig-jade'],shrubById['camphor-olive'],shrubById['banyan-emerald'],shrubById['bauhinia-blossom']];
 const shrub=(p,u,ch)=>{
  const pick=u>.88?3:u>.6?1:u>.3?0:2;
  for(let i=0;i<3;i++)batch('garden-shrub-'+pick,spray,shrubMats[pick],
   p.clone().add(new T.Vector3(0,.49+.16*u,0)),new T.Vector3(2+u,1.3+.45*u,1),new T.Euler(0,i*Math.PI/3+u*6,0),ch);
 };
 streetKit.updateMatrixWorld(true);
 yield;
 const plants=['grass','meadow','fern','shrub','flowering'].map(kind=>{const parts=[];streetKit.getObjectByName('vegetation_'+kind).traverse(n=>{if(n.isMesh)parts.push({geometry:n.geometry.clone().applyMatrix4(n.matrixWorld),material:windMaterial(n.material,windTime),low:streetKit.getObjectByName(n.name+'_lod')?.geometry.clone().applyMatrix4(n.matrixWorld)});});for(const part of parts){
   const height=kind==='grass'?.48:kind==='meadow'?.62:.87;
   part.geometry.scale(1,height,1);
   part.low?.scale(1,height,1);
   part.geometry.userData.low=part.low;
  }return {kind,parts};});
 const gardenKit=(name,pos,rot,scale,ch)=>{
  if(name==='vegetation_flowering'){plants[4].parts.forEach((part,i)=>batch('vegetation_flowering-'+i,part.geometry,part.material,pos,scale||ONE,rot instanceof T.Euler?rot:new T.Euler(0,rot,0),ch));return;}
  kit(name,pos,rot,scale,ch);
 };
 yield;
 buildGardens(square,{tree:gardenTree,kit:gardenKit,shrub,chunk:squareChunk});
 yield;
 buildArcade(square,gardenTree,squareChunk);
 yield;
 const squareLife=buildSquareLife(scene,{batch,mats,lampPositions,trees,parkLamp,project});
 const poseLift=buildIconicBridge(square,lampAt);
 let terminalDirection;
 const chunkAt=(x,z)=>Math.floor(project(x,z)/240);
 yield;
 if(drawFurniture){
  const t=sample(STOPS[0].s),{x,z}=LOOP.center,rad=LOOP.outerRadius+1,ch=chunkAt(x,z);
  dressTerminalIsland(LOOP,t,{batch,chunkAt});
  for(const a of [-2.4,-1.2,1.2,2.4,Math.PI]){
   const nx=t.tx*Math.cos(a)+t.lx*Math.sin(a),nz=t.tz*Math.cos(a)+t.lz*Math.sin(a);
   const px=x+nx*rad,pz=z+nz*rad,y=LOOP.y;
   box('terminal-light-post',mats.galvanised,px,y+4,pz,.13,8,.13,0,ch);
   box('terminal-light-head',mats.lamp,px-nx*.62,y+8,pz-nz*.62,.45,.12,1.55,Math.atan2(nx,nz),ch);
   lampPositions.push({s:0,x:px-nx*1.4,y:y+8,z:pz-nz*1.4,kind:'city',axis:{tx:-nz,tz:nx,lx:nx,lz:nz}});
  }
  // Stand on the outbound footpath link between the flared throat and the island.
  terminalDirection={terminal:true,x:t.x-t.tx*47+t.lx*18.2,y:t.y+.3,z:t.z-t.tz*47+t.lz*18.2,yaw:Math.atan2(-t.tx,-t.tz),
   rows:[{destination:{en:STOPS[1].name,zh:STOPS[1].zh,local:false},turn:'ahead'}]};
 }
 yield;
 if(drawFurniture&&furniture.network){
  const lightRail=buildCastlePeakLightRail(furniture.network);if(lightRail)scene.add(lightRail);
  const streets=yield* networkStages(furniture.network,{mats,ground:renderedGround,continuousKerbs:true,compactKerbs:true});scene.add(streets); streets.userData.terminalDirection=terminalDirection;// Street trees in the city's tree pits: the corridor's evergreen species, 6–9 m, swaying with the wind like the rest.
  for(const island of streets.userData.roundabouts)dressRoundabout(island,{batch,gardenTree,chunkAt});
  for(const island of streets.userData.turningIslands)dressTurningIsland(island,{batch,chunkAt});
  refugeRails.push(...streets.userData.refugeRails);
  for(const b of streets.userData.refugeBollards)keepLeftBollard(batch,b.x,b.y,b.z,b.yaw,chunkAt(b.x,b.z));
  cityDetails(streets,{batch,kitParts,fences,lampPositions,mats,districtAt,plantTree,streetClearance,treeAllowed:(x,z)=>!riverReserve(x,z,2)&&streetClearance(x,z,renderedGround(x,z),3.5)>9.2});
  // City crossroads signals: the corridor's signal kit on world poses (network.js controls); experience.js lights them by stage.
  const items=[];streets.userData.controls.forEach((c,i)=>{if(c.kind!=='signal')return;const at={x:c.x,y:c.y,z:c.z,yaw:c.yaw};
   items.push({id:'city-signal-'+i,type:'traffic_signal',at,params:{axis:c.pedOnly?'pedestrian':'side',...(c.ped&&!c.pedOnly?{pedYaw:(c.ped.yaw-c.yaw)*180/Math.PI}:{})},c,back:false});
   if(c.back)items.push({id:'city-signal-'+i+'-back',type:'traffic_signal',at:{...at,yaw:c.yaw+Math.PI},params:{axis:'side',hand:-1},c,back:true});});
  for(const s of placeFurniture({items},{batch,kitParts,signalLens,signalBody,chunkAt}).signals){const it=items.find(i=>s.id===i.id||s.id===i.id+'-pedestrian'),ped=s.axis==='pedestrian';
   citySignals.push({group:s.group,bulbs:s.bulbs,sharedPole:!!s.sharedPole,ped,midblock:it.c.midblock,node:it.c.node,stage:ped?it.c.ped.stage:it.back?it.c.back:it.c.stage});}}
 yield;
 const furnished=placeFurniture(furniture,{batch:drawFurniture?batch:()=>{},kitParts,...(drawFurniture?{signalLens,signalBody,chunkAt}:{}),railAllowed:(run,a,b)=>run.road!=='corridor'||fenceAllowed(Math.min(a.s,b.s)-.12,Math.max(a.s,b.s)+.12,a.lat>0?1:-1)});lampPositions.push(...furnished.lampPositions);fences.push(...furnished.fences);const bins=furnished.bins;
 const platesByChunk=new Map();for(const {ch,plates} of crossingPlates){if(!platesByChunk.has(ch))platesByChunk.set(ch,[]);platesByChunk.get(ch).push(...plates);}
 yield;
 for(const [ch,plates] of platesByChunk)mountRailingPlates(groups[ch],plates,fences);
 // Station ramp railings follow the station access geometry and stay generated here (HyD Type 2, 1.5 m bays).
 const RAIL=1.5,{railRun}=railingBuilder({batch,kitParts,fences});
 yield;
 for(const points of refugeRails)railRun(points,()=>Math.floor(project(points[0].x,points[0].z)/240),[false,false]);
 // Continue the roadside barrier along each ramp, without fencing across its entrance.
 yield;
 for(const st of STOPS)for(const platform of st.platforms)for(const dir of [-1,1]){
  if(st.id==='A1'&&dir===-1)continue;
  const {a,b,end}=stationAccess(st,platform,dir),inner=a[0].clone().lerp(a[1],.18/st.width),outer=b[0].clone().lerp(b[1],.25/3.75);
  const q=dir===1?Math.ceil((end-35)/RAIL)*RAIL+35:Math.floor((end-35)/RAIL)*RAIL+35;
  const tie=at(q,platform.side*(roadSection(q).right+.25));tie.y+=footpathHeight(q);
  const pts=[...Array.from({length:4},(_,i)=>inner.clone().lerp(outer,.045+.955*i/3)),tie];railRun(pts,()=>Math.floor(st.s/240),[true,false]);
 }

 yield;
 const plazaDecor=plazaAssets.build(scene,{fences,lampPositions,kit,batch,mats});
 // LED strips under the corridor bridges over each underpass road.
 yield;
 for(const j of UNDERPASSES.filter(crossingAllowed)){const g=crossingGeometry(j),{u,n}=g;
  for(const d of [-3.6,3.6])for(const side of [-1,1]){
   const r=sample(j.s+d*g.tan+side*j.halfWidth*.55/g.cos),x=r.x+r.lx*d,z=r.z+r.lz*d,y=r.y-.45;
   box('underbridge-LED',mats.lamp,x,y,z,.35,.12,2,Math.atan2(-n.x,-n.z),Math.floor(j.s/240));
   lampPositions.push({s:j.s,x,y,z,kind:'underbridge',axis:{tx:u.x,tz:u.z,lx:n.x,lz:n.z}});
  }
 }
 // Open verge drainage channels behind the footpath, 10 m on an 18 m rhythm (merged per 240 m chunk).
 const drainWalls=new Map(),drainInverts=new Map();
 yield;
 for(let q=35;q<LENGTH-25;q+=18)for(const side of [-1,1]){
  if(groundCrossing(q-5)||groundCrossing(q)||groundCrossing(q+5)||crossingGap(q-5,q+5)||STOPS.some(st=>Math.abs(st.s-q)<st.footprintLength/2+12)||side===1&&inDepot(q))continue;
  const r=sample(q),edge=roadSection(q).right,ch=Math.floor(q/240);
  if(!r.elevated){const a=q-5,b=q+5,outer=side*(edge+3.95);if(!drainWalls.has(ch))drainWalls.set(ch,[]);if(!drainInverts.has(ch))drainInverts.set(ch,[]);for(const dx of [-.21,.21])drainWalls.get(ch).push(ribbon(a,b,outer+dx-.055,outer+dx+.055,.06,true));drainInverts.get(ch).push(ribbon(a,b,outer-.15,outer+.15,-.06,true));}
 }
 yield;
 for(const [ch,geos] of drainWalls){const m=new T.Mesh(mergeGeometries(geos),mats.concrete);geos.forEach(g=>g.dispose());m.name='Open verge drainage channel';groups[ch].add(m);}
 yield;
 for(const [ch,geos] of drainInverts){const m=new T.Mesh(mergeGeometries(geos),FM.iron);geos.forEach(g=>g.dispose());m.name='Drainage channel invert';groups[ch].add(m);}
 // Gully gratings sit in the channel against the kerb face (+X of the template points into the carriageway).
 yield;
 for(const g of GULLIES){const r=sample(g.s),p=at(g.s,g.side*(roadSection(g.s).right-.075));p.y=r.y+.012;const h=r.heading+(g.side===-1?Math.PI:0),ch=Math.floor(g.s/240);kit('gully_grating',p,h,null,ch);
  if(WEIRS.includes(g)){const k=at(g.s,g.side*roadSection(g.s).right);k.y=r.y;kit('kerb_weir',k,h,null,ch);}}
 // Blender templates share geometry and material in spatially culled instanced beds.
 yield;
 for(const tree of trees){if(tree.guard||plots.some(p=>Math.hypot(p.x-tree.x,p.z-tree.z)<p.radius+3))continue;const plant=plants[3];for(let i=0;i<6;i++){const angle=i*Math.PI/3,p=new T.Vector3(tree.x+Math.cos(angle)*1.05,tree.y-.15,tree.z+Math.sin(angle)*1.05);for(const part of plant.parts)batch('tree-shrub-'+part.material.name+'-cell'+Math.floor(tree.s/120),part.geometry,part.material,p,new T.Vector3(.85,.9,.85),new T.Euler(0,angle,0),Math.floor(tree.s/240));}}
 yield;
 for(let s=8;s<LENGTH-8;s+=1.7)for(const side of [-1,1])for(let row=0;row<3;row++){
  if(nearCrossing(s,35,UNDERPASSES)||crossingGap(s-9,s+9)||channelDepth(at(s,0).x,at(s,0).z)>0)continue;
  const edge=side===-1?-cycleOffset(s)+2:Math.max(roadSection(s).right+3.75,...STOPS.filter(st=>Math.abs(st.s-s)<st.footprintLength/2+8).map(st=>7.05+st.width));
  const lat=side*(edge+1.0+row*.8),p=at(s+(rnd()-.5)*.6,lat),plant=plants[row===0?Math.floor(rnd()*2):2+Math.floor(rnd()*3)],scale=1.3+rnd()*.45;
  if(side===-1){const c=cycleSample(s),offset=-3-row*.8;p.x=c.x+c.lx*offset;p.z=c.z+c.lz*offset;}
  const nearestS=project(p.x,p.z,s),nearest=sample(nearestS);
  if(!sceneryClear(p.x,p.z,.3,true,nearestS)||Math.hypot(p.x-nearest.x,p.z-nearest.z)<roadSection(nearestS).right+4.2||cycleClearance(p.x,p.z)<2.7||channelDepth(p.x,p.z)>0||plots.some(q=>Math.hypot(q.x-p.x,q.z-p.z)<q.radius+.5)||RAILWAY.distance(p.x,p.z)<8||side===1&&Math.abs(s-DEPOT.s)<DEPOT.opening/2+12)continue;
  p.y-=.18;plantings.push({x:p.x,z:p.z,kind:plant.kind,s,lat,heightScale:scale});
  const rotation=new T.Euler(0,rnd()*Math.PI*2,0);
  plant.parts.forEach((part,i)=>batch('vegetation-'+plant.kind+'-'+i+'-cell'+Math.floor(s/120),part.geometry,part.material,p,new T.Vector3(scale*.75,scale,scale*.75),rotation,Math.floor(s/240)));
 }

 yield;
 for(const st of STOPS)for(const platform of st.platforms)for(const dir of [-1,1]){if(st.id==='A1'&&dir===-1)continue;const {a,b}=stationAccess(st,platform,dir);for(const [p0,p1] of [a,b]){const p=p1.clone().addScaledVector(p1.clone().sub(p0).setY(0).normalize(),.35);nightParts.post.push(new T.BoxGeometry(.12,4,.12).translate(p.x,p.y+2,p.z));nightParts.fixture.push(new T.BoxGeometry(.34,.12,.34).translate(p.x,p.y+4.02,p.z));lampPositions.push({s:project(p.x,p.z),x:p.x,y:p.y+4,z:p.z});}}
 // Fill the green strips between footpaths and the cycle track (wide where the track swings out to a bridge) and the
 // corners between main-road and side-road footpaths: dense grass near paving, mixed low planting further out.
 const stationZone=(ps,lat)=>STOPS.some(st=>Math.abs(ps-st.s)<st.footprintLength/2+14&&Math.abs(lat)<st.platformLateral+st.width+3);
 yield;
 for(let s=6;s<LENGTH-6;s+=1.3)for(const side of [-1,1]){
  const walk=roadSection(s).right+3.75+.3,corner=nearCrossing(s,40,JUNCTIONS);
  const far=side===-1?Math.min(45,-(cycleOffset(s)+2)-.35):corner?walk+14:0;
  for(let lat=walk;lat<=Math.max(walk,far);lat+=lat-walk<6?1.1:2.3){const p=at(s+(rnd()-.5)*.8,side*(lat+(rnd()-.5)*.1)),ps=project(p.x,p.z,s),r=sample(ps);
   const out=lat-walk>6,plant=plants[out&&rnd()<.35?2+Math.floor(rnd()*3):Math.floor(rnd()*2)],low=plant.kind==='grass'||plant.kind==='meadow';
   // Low grass may run to 0.25 m of paving and 0.35 m of the cycle track; taller plants keep 0.45 / 0.7 m.
   if(stationZone(ps,side*lat)||crossingGap(s-3,s+3)||!sceneryClear(p.x,p.z,0,true,ps)||Math.hypot(p.x-r.x,p.z-r.z)<roadSection(ps).right+(low?4:4.2)||cycleClearance(p.x,p.z)<(low?2.35:2.7)||plots.some(q=>Math.hypot(q.x-p.x,q.z-p.z)<q.radius+.5))continue;
   const scale=1.3+rnd()*.45;p.y=terrainLevel(p.x,p.z,ps)-.18;
   plantings.push({x:p.x,z:p.z,kind:plant.kind,s,lat:side*lat,heightScale:scale,verge:true});
   const rotation=new T.Euler(0,rnd()*Math.PI*2,0);plant.parts.forEach((part,i)=>batch('vegetation-'+plant.kind+'-'+i+'-cell'+Math.floor(s/120),part.geometry,part.material,p,new T.Vector3(scale*.75,scale,scale*.75),rotation,Math.floor(s/240)));}
 }
 // Narrow strips (0.45–2.4 m) between footpath and cycle track: one continuous row of grass down the centre,
 // squeezed to the strip width so it neither spills onto the paving nor the track.
 yield;
 for(let s=6;s<LENGTH-6;s+=.6){const foot=roadSection(s).right+3.75,track=-(cycleOffset(s)+2),w=track-foot;if(w<.45||w>2.4)continue;
  const lat=-(foot+w/2),p=at(s,lat),ps=project(p.x,p.z,s);if(stationZone(ps,lat)||crossingGap(s-3,s+3)||!sceneryClear(p.x,p.z,0,true,ps)||plots.some(q=>Math.hypot(q.x-p.x,q.z-p.z)<q.radius+.5))continue;
  const plant=plants[rnd()<.7?0:1],scale=1.3+rnd()*.4,squeeze=Math.min(1,w/1.1);p.y=terrainLevel(p.x,p.z,ps)-.15;
  plantings.push({x:p.x,z:p.z,kind:plant.kind,s,lat,heightScale:scale,verge:true,strip:true});
  const rotation=new T.Euler(0,sample(s).heading+(rnd()-.5)*.4,0);plant.parts.forEach((part,i)=>batch('vegetation-'+plant.kind+'-'+i+'-cell'+Math.floor(s/120),part.geometry,part.material,p,new T.Vector3(scale*.75*squeeze,scale,scale*.75),rotation,Math.floor(s/240)));}
 // Night: every plant carries the baked lamp light at its root (see windMaterial), like the pavement overlay.
 const lampCells=new Map(),cellOf=(x,z)=>Math.floor(x/50)+','+Math.floor(z/50);
 yield;
 for(const l of lampPositions){const lamp={...l,axis:l.axis||sample(l.s)};for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){const k=(Math.floor(l.x/50)+i)+','+(Math.floor(l.z/50)+j);if(!lampCells.has(k))lampCells.set(k,[]);lampCells.get(k).push(lamp);}}

 // Furniture footprints (feeder pillars, operator cabins) are kept clear of trees and ground planting.
 const cleared=(x,z,crown=0)=>furnished.clearings.some(c=>{const dx=x-c.x,dz=z-c.z,cs=Math.cos(c.yaw),sn=Math.sin(c.yaw);return Math.abs(dx*cs-dz*sn)<c.hx+crown&&Math.abs(dx*sn+dz*cs)<c.hz+crown;});
 // Keep the A2 stair approaches, platform-side walks and north station forecourt clear.
 const approachClearance=(wx,wz)=>{
  const {x,z}=siteCoordinates(wx,wz);
  return x>=-114&&x<=-16&&z>=-112&&z<=(x< -68?48:-17);
 };
 // Nothing grows on a drawn street or paved area (trunks keep 0.6 m off).
 yield;
 for(const list of [trees,plantings])list.splice(0,list.length,...list.filter(t=>sceneryAllowed(t.x,t.z,t.radius||0)&&!approachClearance(t.x,t.z)&&(t.street||!net.blocked(t.x,t.z,t.radius?.6:0))));
 let batchSeq=0;
 yield;
 for(const [key,b] of Object.entries(instances)){if(b.keyed&&/^(trunk|foliage|tree[-_]|vegetation|street-(trunk|foliage|leaf))/.test(key))
   b.matrices=b.matrices.filter(m=>sceneryAllowed(m.elements[12],m.elements[14])&&!approachClearance(m.elements[12],m.elements[14]));
  if(b.keyed&&/^(trunk|foliage|tree-shrub|tree_stakes|tree_guard|vegetation)-/.test(key)){const r=/^(trunk|foliage|tree_)/.test(key)?.6:0;b.matrices=b.matrices.filter(m=>!net.blocked(m.elements[12],m.elements[14],r));}if(b.keyed&&/^(trunk|foliage|tree-shrub)-/.test(key))b.matrices=b.matrices.filter(m=>plots.every(p=>Math.hypot(m.elements[12]-p.x,m.elements[14]-p.z)>p.radius+2));if(b.keyed&&/^(trunk|foliage|tree-shrub|vegetation)-/.test(key)){const crown=/^(trunk|foliage)-/.test(key)?3:0;b.matrices=b.matrices.filter(m=>!cleared(m.elements[12],m.elements[14],crown));}if(!b.matrices.length)continue;const mesh=new T.InstancedMesh(b.geometry,b.material,b.matrices.length);b.matrices.forEach((m,i)=>mesh.setMatrixAt(i,m));mesh.name=b.keyed?key:(b.multi?(b.soft?'env-soft-LED-':'env-batch-')+b.chunk+'-'+(batchSeq++):b.firstKey+'-'+b.chunk);mesh.receiveShadow=true;mesh.castShadow=b.keyed?!/^(?:foliage-leaf|street-leaf|garden-(?:foliage|shrub)|vegetation[-_]|tree[-_](?:shrub|stakes|guard))/.test(key):(!b.soft&&!b.noShadow);if(b.keyed&&/^(?:(trunk|foliage|vegetation(?:_flowering)?|tree-shrub|street-trunk|street-foliage|street-leaf|garden-trunk)-|garden-trunk$)/.test(key)){const tree=/^(?:(trunk|foliage|street-trunk|street-foliage|street-leaf|garden-trunk)-|garden-trunk$)/.test(key),streetTree=/^(street-|garden-trunk)/.test(key),v=new T.Vector3(),glow=new Float32Array(b.matrices.length);b.matrices.forEach((m,i)=>{v.setFromMatrixPosition(m);
   // ponytail: trees are lit from their base height (canopy sits 4–13 m up, often above the lamp heads).
   const near=lampCells.get(cellOf(v.x,v.z))||[];if(tree){v.y=streetTree?v.y-Math.hypot(m.elements[4],m.elements[5],m.elements[6])*.5+1:Math.min(v.y,terrainLevel(v.x,v.z,project(v.x,v.z))+1);glow[i]=Math.max(treeLight(v,near),pavementLight(v,near));}else glow[i]=pavementLight(v,near)*.22;});const attr=new T.InstancedBufferAttribute(glow,1),low=b.geometry.userData.low?.clone();low?.setAttribute('nightGlow',attr);b.geometry=b.geometry.clone();b.geometry.setAttribute('nightGlow',attr);b.geometry.userData={low};mesh.geometry=b.geometry;}if(b.keyed&&b.geometry.userData.low){mesh.userData.full=b.geometry;mesh.userData.low=b.geometry.userData.low;mesh.userData.s=key.match(/cell(\d+)/)?Number(key.match(/cell(\d+)/)[1])*120+60:b.chunk*240+120;plantMeshes.push(mesh);}else if(b.detail||(b.keyed&&DETAIL_CULL_KEY.test(key))){mesh.userData.s=b.chunk*240+120;detailMeshes.push(mesh);}mesh.computeBoundingSphere();
  if(b.railing){
   mesh.computeBoundingBox();
   const soft=softRailing(mesh,b.railing);railingMeshes.push({mesh,soft,full:mesh.geometry,compact:kitParts(b.railing,true)[0].geometry});
   if(soft.veil){soft.veil.userData.s=mesh.userData.s;groups[Math.min(b.chunk,groups.length-1)]?.add(soft.veil);}
  }
  groups[Math.min(b.chunk,groups.length-1)]?.add(mesh);}
 const sigLensesGroup=new T.Group();sigLensesGroup.name='Signal lenses';scene.add(sigLensesGroup);let lensIdx=0;
 yield;
 for(const b of signalLensBuckets.values()){if(!b.matrices.length)continue;const mesh=new T.InstancedMesh(b.geometry,b.material,b.matrices.length);b.matrices.forEach((m,i)=>{mesh.setMatrixAt(i,m);sigColor.setHex(b.slots[i].lastHex);mesh.setColorAt(i,sigColor);});mesh.instanceMatrix.needsUpdate=true;mesh.instanceColor.needsUpdate=true;mesh.castShadow=false;mesh.receiveShadow=false;mesh.name='signal-lenses-'+(lensIdx++);mesh.computeBoundingSphere();b.mesh=mesh;sigLensesGroup.add(mesh);}
 yield;
 for(const b of signalBodyBuckets.values()){if(!b.items.length)continue;const geos=b.items.map(({geometry,matrix})=>{let g=geometry.clone().applyMatrix4(matrix);if(g.index)g=g.toNonIndexed();if(!g.attributes.normal)g.computeVertexNormals();for(const k of Object.keys(g.attributes))if(!['position','normal','uv'].includes(k))g.deleteAttribute(k);return g;});if(!geos.every(g=>g.attributes.uv))geos.forEach(g=>g.deleteAttribute('uv'));const mesh=new T.Mesh(mergeGeometries(geos),b.material);geos.forEach(g=>g.dispose());mesh.name='signal-bodies-'+b.chunk;mesh.castShadow=false;mesh.receiveShadow=true;groups[b.chunk]?.add(mesh);}
 // The source-dimensioned A1 annular driving area is rendered as well as simulated.
 const ringGeo=new T.RingGeometry(LOOP.innerRadius,LOOP.outerRadius,96);ringGeo.rotateX(-Math.PI/2);const ring=new T.Mesh(ringGeo,mats.road);ring.name='A1 terminal roundabout';ring.position.set(LOOP.center.x,LOOP.y+.02,LOOP.center.z);ring.receiveShadow=true;scene.add(ring);
 const island=new T.Mesh(new T.CylinderGeometry(LOOP.innerRadius-.2,LOOP.innerRadius-.2,.35,64),mats.grass);island.position.set(LOOP.center.x,LOOP.y+.15,LOOP.center.z);island.receiveShadow=true;scene.add(island);
 // Finish the terminal island edge inside the source 13.5 m radius. The paired ART guidance markings follow their own path.
 const rim=new T.Mesh(new T.CylinderGeometry(LOOP.innerRadius,LOOP.innerRadius,.29,96),mats.concrete);
 rim.position.set(LOOP.center.x,LOOP.y+.15,LOOP.center.z);rim.name='A1 island kerb';scene.add(rim);
 const edge=new T.Mesh(new T.RingGeometry(LOOP.innerRadius+.22,LOOP.innerRadius+.37,96).rotateX(-Math.PI/2),mats.white);
 edge.position.set(LOOP.center.x,LOOP.y+.036,LOOP.center.z);edge.name='A1 island edge line';scene.add(edge);
 // GA-1101 station facilities in the island: three concrete hardstandings (long side on the station axis) carrying the
 // feeder pillars placed from furniture.json (seeded by scripts/seed-a1-facilities.mjs from A1_PADS).
 {const t=sample(STOPS[0].s),pad=new T.MeshStandardMaterial({color:0xb4b2a8,roughness:.95});for(const p of A1_PADS){const m=new T.Mesh(new T.BoxGeometry(p.length,.06,4),pad);m.position.set(LOOP.center.x+t.lx*p.lat,LOOP.y+.325,LOOP.center.z+t.lz*p.lat);m.rotation.y=t.heading+Math.PI/2;m.receiveShadow=true;m.name='A1 island hardstanding';scene.add(m);}}
 const st=STOPS[0],r=sample(st.s),throat=new T.Group();throat.name='A1-connected-throat';throat.position.set(r.x,r.y,r.z);throat.rotation.y=r.heading;scene.add(throat);
 const shape=new T.Shape();shape.moveTo(-7.05,25);shape.lineTo(-15.37,44.8);shape.lineTo(-14.28,47.55);shape.lineTo(14.28,47.55);shape.lineTo(15.37,44.8);shape.lineTo(7.05,25);shape.closePath();const tie=new T.ShapeGeometry(shape);tie.rotateX(Math.PI/2);const tieMesh=new T.Mesh(tie,new T.MeshStandardMaterial({map:roadTex,roughness:.91,side:T.DoubleSide}));tieMesh.position.y=.012;throat.add(tieMesh);
 const outerWalk=new T.Mesh(new T.RingGeometry(LOOP.outerRadius,LOOP.outerRadius+3.75,96,1,Math.atan2(-r.tz,r.tx)+Math.PI/3,Math.PI*4/3),mats.walk);outerWalk.name='A1 loop footpath';outerWalk.geometry.rotateX(-Math.PI/2);outerWalk.position.set(LOOP.center.x,LOOP.y+.3,LOOP.center.z);scene.add(outerWalk);
 // Connect both platform access ramps to the loop footpath without crossing its carriageway.
 yield;
 for(const side of [-1,1]){const g=new T.BufferGeometry(),v=[];for(const [x,z,y] of [[15.37,44.8,.30+PLATFORM_RISE],[20.37,44.8,.30+PLATFORM_RISE],[20.568,49.675,.30],[17.321,51.55,.30]])v.push(r.x+r.lx*x*side-r.tx*z,r.y+y,r.z+r.lz*x*side-r.tz*z);g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setIndex(side===1?[0,2,1,0,3,2]:[0,1,2,0,2,3]);g.computeVertexNormals();const m=new T.Mesh(g,new T.MeshStandardMaterial({map:paverTex,roughness:.96,side:T.DoubleSide}));m.name='A1-loop-footpath-link-'+side;scene.add(m);}
 // Distant hills: a continuous ridgeline, well outside the traced corridor.
 const hillMat=new T.MeshStandardMaterial({color:0x65765c,roughness:1});
 // Hills step west (40 m at a time) until the part above ground clears every built OZP lot; green belt and open space may lie under them.
 yield;
 const streetSamples=(furniture.network?.roads||[]).flatMap(r=>frames(r).filter((f,i)=>i%4===0).map(f=>({...f,w:halfWidth(r)+8})));
 const edges=(occupied.builtPolys||[]).flatMap(poly=>poly.flatMap((p,i)=>{const q=poly[(i+1)%poly.length];return [p,[(p[0]+q[0])/2,(p[1]+q[1])/2]];})),onBuilt=h=>{const q0=1-(25/h.ry)**2;return edges.some(([x,z])=>((x-h.x)/h.rx)**2+((z-h.z)/h.rz)**2<q0)||streetSamples.some(p=>((p.x-h.x)/(h.rx+p.w))**2+((p.z-h.z)/(h.rz+p.w))**2<q0);};
 // Default set; a set saved in the map editor (furniture.hills) replaces it. The rnd() draws are unchanged, so later scenery stays put.
 const defaultHills=[];for(let i=0;i<26;i++){const r=sample(LENGTH*i/25),hill={x:r.x-450-rnd()*280,y:r.groundY-25,z:r.z,rx:210+rnd()*160,ry:80+rnd()*130,rz:260,turn:0};for(let k=0;k<12&&onBuilt(hill);k++)hill.x-=40;
  if(!onBuilt(hill)&&sceneryClear(hill.x,hill.z,Math.max(hill.rx,hill.rz)+20))defaultHills.push({id:'hill-'+String(defaultHills.length+1).padStart(3,'0'),...Object.fromEntries(Object.entries(hill).map(([k,v])=>[k,Math.round(v*10)/10]))});}
 yield;
 const hills=drawBackdropHills?(Array.isArray(furniture.hills)?furniture.hills:defaultHills):[];if(drawFurniture&&hills.length){const sampleHill=hillMesh(hills[0],hillMat),hm=new T.InstancedMesh(sampleHill.geometry,hillMat,hills.length);hm.name='Backdrop hills';hm.receiveShadow=true;hills.forEach((h,i)=>{Q.setFromEuler(new T.Euler(0,(h.turn||0)*Math.PI/180,0));M.compose(new T.Vector3(h.x,h.y,h.z),Q,new T.Vector3(h.rx,h.ry,h.rz));hm.setMatrixAt(i,M);});hm.instanceMatrix.needsUpdate=true;hm.computeBoundingSphere();scene.add(hm);}
 const ringCurve=new T.CatmullRomCurve3(Array.from({length:97},(_,i)=>{const p=LOOP.sample(LOOP.length*i/96);return new T.Vector3(p.x,p.y,p.z);}),false,'centripetal');
// Paired guidance dashes along the branches; one merged mesh per curve (hundreds of dashes, one draw call).
for(const curve of [terminalCurve,depotCurve,depotExitCurve(depotCurve.getPointAt(1),1),depotExitCurve(depotCurve.getPointAt(1),-1)]){const dashes=[];for(let d=0;d<curve.getLength();d+=1.5)for(const offset of [-.24,.24])dashes.push(dashGeometry(curveRibbon(curve,offset-.085,offset+.085,.105,d,Math.min(d+.55,curve.getLength())),.55,1.5));const m=new T.Mesh(mergeGeometries(dashes),mats.dotted);dashes.forEach(g=>g.dispose());m.name='ART branch guidance';scene.add(m);}
 // SGMTS ramp ends get slim lamp posts so the ramp paving shows light pools.
 // Night fixtures merge into one mesh per material; LED lines and additive light spill show only at night.
 const spill=document.createElement('canvas');spill.width=spill.height=64;{const x=spill.getContext('2d'),g=x.createRadialGradient(32,32,0,32,32,32);g.addColorStop(0,'rgba(255,228,178,.95)');g.addColorStop(1,'rgba(255,228,178,0)');x.fillStyle=g;x.fillRect(0,0,64,64);}
 const nightMeshes=[[nightParts.fixture,mats.lamp,true],[nightParts.post,mats.metal,true],[nightParts.led,new T.MeshBasicMaterial({color:0xfff2d8}),false],[nightParts.glow,new T.MeshBasicMaterial({map:new T.CanvasTexture(spill),transparent:true,opacity:.42,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide}),false]].map(([list,mat,day])=>{const m=new T.Mesh(mergeGeometries(list),mat);m.name='Station night lighting';m.visible=day;m.userData.nightOnly=!day;m.castShadow=day&&mat===mats.metal;scene.add(m);return m;});
 // ponytail: fixed baked pavement illumination keeps every lamp on without
 // hundreds of realtime lights on mobile; dynamic shadows still come from headlights.
 const tessellate=new TessellateModifier(LITE?6:4,8);
 const plotTessellate=new TessellateModifier(10,4);
 yield;
 scene.updateMatrixWorld(true);scene.traverse(m=>{if(!m.isMesh||m.isInstancedMesh||!m.material?.map||![roadTex,...pavers].includes(m.material.map))return;const p=m.geometry.attributes.position,uv=[];for(let i=0;i<p.count;i++){const v=new T.Vector3().fromBufferAttribute(p,i).applyMatrix4(m.matrixWorld);const scale=pavers.includes(m.material.map)?5:3.2;uv.push(v.x/scale,v.z/scale);}m.geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));});
 const nightSurfaces=[],nightPieces=[];let nightBaked=false,nightTurn=0;
 function ensureNightOverlays(){
  if(nightBaked)return;nightBaked=true;
  scene.updateMatrixWorld(true);scene.traverse(m=>{if(m.isMesh&&!m.isInstancedMesh&&([roadTex,...pavers].includes(m.material?.map)||m===cycle||['Hung Shui Kiu regional plaza','A2 riverside square','Elevated cycle connection','Plot paving','A1 island hardstanding','A2 commercial forecourt'].includes(m.name)||m.material===mats.grass||m.material===terrainMaterial))nightSurfaces.push(m);});// grass verges and corners are lit too
  const lightCells=new Map(),surfaceLampCells=new Map(),resolvedLamps=lampPositions.map(l=>l.axis?l:{...l,axis:sample(l.s)});
  for(const l of resolvedLamps){
   const k50=Math.floor(l.x/50)+','+Math.floor(l.z/50);if(!lightCells.has(k50))lightCells.set(k50,[]);lightCells.get(k50).push(l);
   const cx=Math.floor(l.x/60),cz=Math.floor(l.z/60);
   for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){const k60=(cx+i)+','+(cz+j);if(!surfaceLampCells.has(k60))surfaceLampCells.set(k60,[]);surfaceLampCells.get(k60).push(l);}
  }
  const v=new T.Vector3();
  for(const m of nightSurfaces){
   let surface=m.geometry;
   if(m.userData.cityTerrain){const p=surface.attributes.position,ix=surface.index.array,keep=[];for(let i=0;i<ix.length;i+=3){const x=(p.getX(ix[i])+p.getX(ix[i+1])+p.getX(ix[i+2]))/3,z=(p.getZ(ix[i])+p.getZ(ix[i+1])+p.getZ(ix[i+2]))/3;let lit=false;for(let a=-1;a<=1&&!lit;a++)for(let b=-1;b<=1&&!lit;b++)lit=(lightCells.get((Math.floor(x/50)+a)+','+(Math.floor(z/50)+b))||[]).some(l=>(l.x-x)**2+(l.z-z)**2<45**2);if(lit)keep.push(ix[i],ix[i+1],ix[i+2]);}surface=surface.clone();surface.setIndex(keep);}
   const isPlot=m.name==='Plot paving',isHardstand=isPlot||m.name==='A1 island hardstanding'||m.name==='A2 commercial forecourt';
   // No lamp throws light further than 55 m (pavementLight): ground beyond that is neither cut up nor worked out.
   if(!isHardstand)surface=litPart(surface,m.matrixWorld,lightCells);
   if(!surface)continue;
   const known=new Map();// a corner belongs to some six triangles: work its light out once
   const geo=(isPlot?plotTessellate:tessellate).modify(surface),p=geo.attributes.position,colors=new Float32Array(p.count*3),base=m.material.color;
   for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i).applyMatrix4(m.matrixWorld);const near=surfaceLampCells.get(Math.floor(v.x/60)+','+Math.floor(v.z/60))||[];const at=(Math.round(v.x*16)+2**18)*2**32+(Math.round(v.z*16)+2**18)*2**12+(Math.round(v.y*16)&4095);let glow=known.get(at);if(glow===undefined)known.set(at,glow=pavementLight(v,near));glow*=((m.material===mats.grass||m.material===terrainMaterial)?.34:m.material?.map===roadTex?2.35:pavers.includes(m.material?.map)?1.55:1.35);if(isHardstand)glow=Math.max(glow,isPlot?.08:.1);colors[i*3]=glow*base.r;colors[i*3+1]=glow*base.g*.94;colors[i*3+2]=glow*base.b*.83;}
   geo.setAttribute('color',new T.BufferAttribute(colors,3));
   // Light that adds nothing (under one step of the screen's 255) is not drawn: a third to a half of these triangles.
   {const lit=i=>colors[i*3]>.0008,ix=geo.index?.array,n=ix?ix.length:p.count,keep=[];for(let i=0;i<n;i+=3){const a=ix?ix[i]:i,b=ix?ix[i+1]:i+1,c=ix?ix[i+2]:i+2;if(lit(a)||lit(b)||lit(c))keep.push(a,b,c);}if(!keep.length)continue;geo.setIndex(keep);}
   const material=new T.MeshBasicMaterial({map:m.material.map,vertexColors:true,transparent:true,opacity:.30,blending:T.AdditiveBlending,depthWrite:false,side:m.material.side,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});
   const overlay=new T.Mesh(geo,material);overlay.name='Fixed night illumination';overlay.visible=false;overlay.updateMatrix();overlay.matrixAutoUpdate=false;m.add(overlay);overlay.updateMatrixWorld(true);m.userData.nightOverlay=overlay;
   for(const piece of cutUp(overlay,LITE?120:240)??[overlay]){piece.geometry.boundingSphere??piece.geometry.computeBoundingSphere();nightPieces.push({piece,sphere:piece.geometry.boundingSphere.clone().applyMatrix4(overlay.matrixWorld)});}
  }
 }
 if(!lazyNight)ensureNightOverlays();

 yield;
 scene.traverse(n=>{if(n.isMesh&&!n.isSkinnedMesh){n.updateMatrix();n.matrixAutoUpdate=false;}});
 // Rain: darker, glossier road and paving so sky reflections read as wet surfaces.
 const wetSet=[mats.road,mats.walk,mats.walkGrey,mats.walkBuff].filter(Boolean).map(m=>({m,rough:m.roughness,color:m.color.clone()}));
 return {roadGrade:streetGrade,poseLift(lift,...args){const pose=pedestrianLiftPoses.get(lift);if(pose)pose(...args);else poseLift(lift,...args);},parkingEntrance,hills,plazaDecor,squareLife,groups,plots,fences,trees,lampPositions,plantings,windTime,bins,drivePosts:furnished.drivePosts,network:furniture.network,signals:furnished.signals,citySignals,furnitureErrors:furnished.errors,gullies:GULLIES,weirs:WEIRS,weather(rain){for(const {m,rough,color} of wetSet){m.roughness=rain?rough*.38:rough;m.color.copy(color).multiplyScalar(rain?.72:1);}},setNight(on){if(on)ensureNightOverlays();parkingEntrance.setNight(on);setCanopyTreesNight(on);fountain.userData.setNight(on);poseLift?.setNight?.(on);setHungShuiKiuNight(on);setA2GardensNight(on);setSquareLifeNight(on);setParkLampNight(on);setKitNight(on);plazaAssets.setNight(on);craneBeacon.emissiveIntensity=on?2.5:0;PLANT_NIGHT.value=on?1:0;nightSurfaces.forEach(m=>{if(m.userData.nightOverlay)m.userData.nightOverlay.visible=on;});nightMeshes.forEach(m=>{if(m.userData.nightOnly)m.visible=on;});glass.emissive.set(on?0xffc27a:0);glass.emissiveIntensity=on?.5:0;mats.concrete.emissive.setHex(on?0xb9c9de:0);mats.concrete.emissiveIntensity=on?.14:0;mats.kerb.emissive.setHex(on?0xc8c2b4:0);mats.kerb.emissiveIntensity=on?.16:0;mats.channel.emissive.setHex(on?0x9aa4b2:0);mats.channel.emissiveIntensity=on?.14:0;mats.galvanised.emissive.setHex(on?0xb8cbe0:0);mats.galvanised.emissiveIntensity=on?.18:0;mats.metal.emissive.setHex(on?0x7e92a8:0);mats.metal.emissiveIntensity=on?.18:0;mats.teal.emissive.setHex(on?0x5c8f83:0);mats.teal.emissiveIntensity=on?.18:0;mats.yellow.emissive.set(on?0xffcf22:0);mats.yellow.emissiveIntensity=on?.26:0;mats.tactile.emissive.set(on?0xd9b12a:0);mats.tactile.emissiveMap=mats.tactile.map;mats.tactile.emissiveIntensity=on?.22:0;for(const m of [mats.lookRight,mats.lookLeft]){m.emissive.set(on?0xffffff:0);m.emissiveMap=m.map;m.emissiveIntensity=on?.22:0;}},nightMaterials:[mats.lamp,...windowMats],markingMaterial:mats.white,materials:mats,update(s,time=0,eye){
  plazaDecor.root.visible=Math.abs(STOPS[1].s-s)<650;for(const g of plazaDecor.bannerGroups)g.visible=Math.abs(g.userData.s-s)<650;if(eye)for(let i=nightTurn++%8;i<nightPieces.length;i+=8){const {piece,sphere}=nightPieces[i];piece.layers.mask=sphere.distanceToPoint(eye)<(LITE?420:800)?1:UNSEEN;}windTime.value=time;for(const mesh of plantMeshes){const d=Math.abs(mesh.userData.s-s);mesh.visible=d<(PHONE?190:255)*sceneryScale;const geometry=d<(PHONE?40:55)*sceneryScale&&!(PHONE&&mesh.name.startsWith('vegetation-flowering-1'))?mesh.userData.full:mesh.userData.low;/* 2,000 triangles a clump, a quarter of a million a view */if(mesh.geometry!==geometry){mesh.geometry=geometry;mesh.boundingSphere=null;}}
  // In town a street can be hundreds of metres to the side of the closest
  // guideway point. Respect the existing detail range in world space too.
  const range=(PHONE?180:235)*sceneryScale;
  for(const mesh of detailMeshes){
   const sphere=mesh.boundingSphere;
   mesh.visible=Math.abs(mesh.userData.s-s)<range&&(!eye||!sphere||sphere.center.distanceToSquared(eye)<(sphere.radius+range)**2);
  }
  if(eye)for(const {mesh,soft,full,compact} of railingMeshes){
   const shown=mesh.visible;mesh.visible=soft.see(eye)&&shown;if(soft.veil)soft.veil.visible&&=shown;
   const range=mesh.geometry===full?55:45;
   mesh.geometry=mesh.boundingBox.distanceToPoint(eye)<range?full:compact;
  }
  for(const g of groups)g.visible=Math.abs(g.userData.s-s)<(PHONE?425:505)*sceneryScale;},weather(wet){mats.road.roughness=wet?.32:.91;mats.road.color.set(wet?0x9da8ac:0xffffff);}};
}
// The whole environment at once (map editor); the game itself runs the stages between frames, so its menu stays responsive.
export function buildEnvironment(...options){const stages=environmentStages(...options);let step;while(!(step=stages.next()).done);return step.value;}

export function curveRibbon(curve,left,right,y=0,start=0,end=curve.getLength()){const p=[],uv=[],idx=[],n=Math.max(1,Math.ceil((end-start)/.6)),length=curve.getLength();for(let i=0;i<=n;i++){const d=start+(end-start)*i/n,u=d/length,v=curve.getPointAt(u),t=curve.getTangentAt(u);for(const lat of [left,right]){p.push(v.x+t.z*lat,v.y+y,v.z-t.x*lat);uv.push(lat/5,d/5);}if(i<n){const a=i*2;idx.push(a,a+2,a+1,a+1,a+2,a+3);}}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();return g;}
