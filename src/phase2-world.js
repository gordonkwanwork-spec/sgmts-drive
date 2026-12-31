import {baked} from './baked.js';
import {inTerrainBounds} from './landsd-districts.js';
import * as T from 'three';
import {dashGeometry,dashMaterial} from './soft-lines.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {fromHK, project, sample as phase1Sample} from './alignment.js';
import {CITY_TERRAIN_RADIUS, renderedGround, structureGeometry} from './environment.js';
import {surfaceSampler,frameAt} from './street/network.js';
import {circleIntersects} from './lots/geometry.js';
import {PHASE2_MAIN, PHASE2_BRANCH, PHASE2_A9_LOOP, PHASE2_A9_PODIUM, PHASE2_JUNCTION} from './phase2-alignment.js';
import {A10_DECK_OPENINGS, CHUNG_FU_FOOTBRIDGE, inTinShuiWaiStrip} from './chung-fu-tile.js';
import {phase2ReturnLink,a10Crossover} from './phase2-service.js';
import {TIN_YING_RAMP,TIN_YING_PLAN_POINTS,TIN_YING_MEDIAN,TIN_YING_ASPHALT,TIN_YING_EDGE,TIN_YING_UNDERPASS,TIN_WAH_LINKS,TIN_WAH_ROAD_LEVEL,tinYingRoad,roadEarthworks} from './tin-ying.js';

const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
const mix=(a,b,t)=>a+(b-a)*t;
const smooth=t=>t*t*(3-2*t);
const routes=[PHASE2_MAIN,PHASE2_BRANCH,PHASE2_A9_LOOP];
const sideEdge=(route,s,side)=>side>0?route.roadSection(s).right:route.roadSection(s).left;
const offset=(p,d)=>({x:p.x+p.lx*d,z:p.z+p.lz*d});
const routePoints=route=>{
 const start=route.start??0,count=Math.ceil((route.length-start)/5);
 return Array.from({length:count+1},(_,i)=>{
  const s=mix(start,route.length,i/count),p=route.sample(s);
  return {...p,s,w:Math.max(...[-1,1].map(side=>Math.abs(sideEdge(route,s,side))))};
 });
};
const lines=routes.map(routePoints);
const a9Lines=lines.slice(1).map(line=>line.filter(p=>Number.isFinite(p.groundY)&&p.y-p.groundY<4));

const rampLine=routePoints(TIN_YING_RAMP),rampBounds=bounds(rampLine,8);
const roadCorridors=[...lines,rampLine,TIN_YING_PLAN_POINTS.map(p=>({...p,w:TIN_YING_EDGE}))].map(points=>({
 points,bounds:bounds(points,16)
}));
export function phase2RoadClash(footprint){
 const [x0,x1,z0,z1]=bounds(footprint.map(([x,z])=>({x,z})),0);
 return roadCorridors.some(({points,bounds:[a,b,c,d]})=>x0<=b&&x1>=a&&z0<=d&&z1>=c&&points.some(p=>{
  const radius=p.w+2.25;
  return p.x>=x0-radius&&p.x<=x1+radius&&p.z>=z0-radius&&p.z<=z1+radius&&circleIntersects(p.x,p.z,radius,footprint);
 }));
}

function bounds(points,pad){
 return [Math.min(...points.map(p=>p.x))-pad,Math.max(...points.map(p=>p.x))+pad,
  Math.min(...points.map(p=>p.z))-pad,Math.max(...points.map(p=>p.z))+pad];
}
const within=(x,z,[x0,x1,z0,z1],r=0)=>x>=x0-r&&x<=x1+r&&z>=z0-r&&z<=z1+r;
const routeBounds=bounds(lines.flat(),50),a9Bounds=bounds(a9Lines.flat(),64);
const a9Frame=PHASE2_A9_LOOP.sample(PHASE2_A9_LOOP.stops[0].s);
const overheadDecks=[...lines.slice(0,2),routePoints(phase2ReturnLink)];

function nearest(line,x,z){
 let d2=Infinity,best=null;
 for(let i=1;i<line.length;i++){
  const a=line[i-1],b=line[i],dx=b.x-a.x,dz=b.z-a.z;
  const t=clamp(((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz||1),0,1);
  const qx=x-a.x-dx*t,qz=z-a.z-dz*t,k=qx*qx+qz*qz;
  if(k<d2){d2=k;best={a,b,t};}
 }
 return best?{...best,d:Math.sqrt(d2),y:mix(best.a.y,best.b.y,best.t),
  ground:mix(best.a.groundY,best.b.groundY,best.t),w:mix(best.a.w,best.b.w,best.t)}:{d:Infinity};
}

export function phase2StreetClearance(x,z,groundY,radius=1){
 if(!within(x,z,routeBounds,radius))return Infinity;
 let clearance=Infinity;
 for(const deck of overheadDecks){
  const p=nearest(deck,x,z);
  if(p.d<=p.w+radius&&p.y-groundY>2.5)clearance=Math.min(clearance,p.y-groundY-.95);
 }
 return clearance;
}

export function phase2Clear(x,z,radius=0){
 if(within(x,z,a9Bounds,radius)){
  const dx=x-a9Frame.x,dz=z-a9Frame.z,u=-dx*a9Frame.lx-dz*a9Frame.lz,v=-dx*a9Frame.tx-dz*a9Frame.tz;
  const {left,right,south,north}=PHASE2_A9_PODIUM;
  if(u>=left-radius&&u<=right+radius&&v>=south-radius&&v<=north+radius)return false;
 }
 if(inTinShuiWaiStrip(x,z,radius)||within(x,z,rampBounds,radius)&&nearest(rampLine,x,z).d<8+radius)return false;
 return !within(x,z,routeBounds,radius)||lines.every(line=>{
  const p=nearest(line,x,z);
  const stationClearance=p.a?.covered||p.b?.covered?21:p.w+8;
  return p.d>stationClearance+radius;
 });
}

export function phase2GroundGrade(x,z,baseY){
 let y=baseY;
 if(within(x,z,a9Bounds))for(const line of a9Lines){
  const p=nearest(line,x,z),u=1-smooth(clamp((p.d-12)/45,0,1));
  if(u)y=mix(y,Math.min(p.y-.24,p.ground-.24),u);
 }
 return y;
}

// The ground A9 stands on. The survey tile was shaped for an older layout on the other side of the line: this lays a level site under the
// station that is there now, an embankment under the ramp up to it, 1 in 2 slopes down to the fields, and takes the old mound away.
export function a9Site(x,z,y){
 const dx=x-a9Frame.x,dz=z-a9Frame.z,l=dx*a9Frame.lx+dz*a9Frame.lz,a=dx*a9Frame.tx+dz*a9Frame.tz;
 if(l<-130||l>95||a<-160||a>330)return y;
 const {left,right,south,north}=PHASE2_A9_PODIUM,out=(v,lo,hi)=>Math.max(lo-v,0,v-hi);
 const pad=a9Frame.y-.42,field=a9Frame.y-4.85,away=Math.hypot(out(l,-right-2.5,-left+2.5),out(a,-north-2.5,-south+2.5));
 const mound=l>-left&&l<62&&a>-100&&a<84||l>-14&&l<40&&a>=84&&a<150;
 let ground=mound?Math.min(y,Math.max(field,y-(y-field)*smooth(clamp(Math.min(62-l,a+100,150-a)/14,0,1)))):y;
 ground=away?Math.max(ground,pad-.5*away):pad;
 const p=nearest(lines[1],x,z);
 // The bank under the ramp starts at the station's edge, never over its paving; walls carry the road across the gap.
 if(p.d<40&&p.y-p.ground<3.2)ground=mix(ground,Math.max(ground,p.ground-.36-.5*Math.max(0,p.d-p.w-3)),smooth(clamp((away-5)/14,0,1)));
 return ground;
}

const rect=(l,r,lo,hi)=>[[l,lo],[r,lo],[r,hi],[l,hi]];
const value=(v,s)=>typeof v==='function'?v(s):v;
function strip(start,end,sampler,left,right,y,skip=()=>false,step=2){
 const pos=[],uv=[],idx=[],n=Math.max(1,Math.ceil((end-start)/step));
 for(let i=0;i<=n;i++){
  const s=mix(start,end,i/n),f=sampler(s);
  for(const edge of [left,right]){
   const p=offset(f,value(edge,s));
   pos.push(p.x,f.y+value(y,s),p.z);uv.push(p.x/5,p.z/5);
  }
  if(i&&!skip(mix(start,end,(i-.5)/n))){
   const k=i*2;
   idx.push(k-2,k,k-1,k-1,k,k+1);
  }
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 g.setIndex(idx);g.computeVertexNormals();
 return g;
}
const terrainStep=8,terrainEnvelope=350;
function localGround(x,z,streetAt,roadGrade,chungFu){
 const s=project(x,z),r=phase1Sample(s);
 const distanceToCity=Math.hypot(x-r.x,z-r.z),existing=distanceToCity<=CITY_TERRAIN_RADIUS;
 const d=Math.min(...lines.map(line=>nearest(line,x,z).d));
 const {x0,x1,z0,z1}=chungFu?.bounds??{x0:-Infinity,x1:Infinity,z0:-Infinity,z1:Infinity};
 const seamX=clamp(x,x0+.04,x1-.04),seamZ=clamp(z,z0+.04,z1-.04);
 const seam=Math.hypot(seamX-x,seamZ-z),blend=chungFu?1-smooth(clamp(seam/48,0,1)):0;
 const fade=smooth(clamp((d-155)/(terrainEnvelope-155),0,1));
 const nearStreet=streetAt(x,z,8);
 const transition=nearStreet?0:smooth(clamp((distanceToCity-CITY_TERRAIN_RADIUS)/72,0,1));
 const base=mix(renderedGround(x,z,s)-.24,mix(-.74,-5.04,fade),transition);
 const y=roadGrade(x,z,phase2GroundGrade(x,z,base));
 const edgeY=blend?chungFu.landHeight(seamX,seamZ):null;
 return {y:edgeY==null?y:mix(y,edgeY,blend),existing:existing&&!blend,usable:d<terrainEnvelope||nearStreet||blend>0};
}
function terrain(...args){
 const {pos,uv,normal,idx}=baked('phase 2 terrain',()=>{const g=buildTerrain(...args),a=g.attributes;return {pos:a.position.array,uv:a.uv.array,normal:a.normal.array,idx:g.index.array};});
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.BufferAttribute(pos,3));g.setAttribute('uv',new T.BufferAttribute(uv,2));g.setAttribute('normal',new T.BufferAttribute(normal,3));
 g.setIndex(new T.BufferAttribute(idx,1));
 return g;
}
function buildTerrain(ground,chungFu,districts){
 const {x0,x1,z0,z1}=chungFu?.bounds??{x0:-Infinity,x1:Infinity,z0:-Infinity,z1:Infinity};
 const tile=chungFu?[{x:x0,z:z0},{x:x1,z:z1}]:[];
 const [loX,hiX,loZ,hiZ]=bounds([...lines.flat(),...tile],terrainEnvelope);
 const axis=(lo,hi,edges)=>{
  const begin=Math.floor(lo/terrainStep)*terrainStep;
  const grid=Array.from({length:Math.ceil((hi-begin)/terrainStep)+1},(_,i)=>begin+i*terrainStep);
  return [...new Set([...grid,...edges])].sort((a,b)=>a-b);
 };
 const edges=districts.flatMap(district=>district.bounds);
 const extra=(axis,lo,hi)=>edges.flatMap(box=>[box[axis+'0'],box[axis+'1']]).filter(v=>v>lo&&v<hi);
 const xs=axis(loX,hiX,[...(chungFu?[x0,x1]:[]),...extra('x',loX,hiX)]);
 const zs=axis(loZ,hiZ,[...(chungFu?[z0,z1]:[]),...extra('z',loZ,hiZ)]);
 const nx=xs.length,nz=zs.length;
 const pos=[],uv=[],idx=[],usable=[],old=[];
 for(let iz=0;iz<nz;iz++)for(let ix=0;ix<nx;ix++){
  const x=xs[ix],z=zs[iz];
  const p=(chungFu?.contains(x,z,-.01)||edges.some(box=>inTerrainBounds(box,x,z,-.01)))?{y:0,usable:false,existing:false}:ground(x,z);
  pos.push(x,p.y,z);uv.push(x/5,z/5);usable.push(p.usable);old.push(p.existing);
 }
 for(let iz=0;iz<nz-1;iz++)for(let ix=0;ix<nx-1;ix++){
  const x=(xs[ix]+xs[ix+1])/2,z=(zs[iz]+zs[iz+1])/2;
  if(chungFu?.contains(x,z)||edges.some(box=>inTerrainBounds(box,x,z)))continue;
  const a=iz*nx+ix,b=a+1,c=a+nx,d=c+1,corners=[a,b,c,d];
  if(corners.every(i=>usable[i])&&!corners.every(i=>old[i]))idx.push(a,c,b,b,c,d);
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 g.setIndex(idx);g.computeVertexNormals();
 return g;
}

const material=(color,roughness=.9)=>new T.MeshStandardMaterial({color,roughness});

// Use the same two-metre cross-sections as the carriageway mesh. A nearest-
// centreline test treats the end of each deck as a semicircle and cuts gaps in its neighbours.
function deckPanels(route){
 const panels=[];
 for(let start=route.start??0;start<route.length;start+=180){
  const end=Math.min(start+180,route.length),count=Math.ceil((end-start)/2);
  const stations=Array.from({length:count+1},(_,i)=>{
   const s=mix(start,end,i/count),f=route.sample(s);
   return {s,f,left:offset(f,sideEdge(route,s,-1)),right:offset(f,sideEdge(route,s,1))};
  });
  for(let i=1;i<stations.length;i++){
   const a=stations[i-1],b=stations[i],corners=[a.left,a.right,b.right,b.left];
   panels.push({a,b,corners,bounds:bounds(corners,0),cell:start});
  }
 }
 return panels;
}

const orient=(a,b,p)=>(b.x-a.x)*(p.z-a.z)-(b.z-a.z)*(p.x-a.x);
function deckOverlap(p,q,ya,yb,{corners,bounds:[x0,x1,z0,z1],a,b}){
 if(Math.max(p.x,q.x)<x0||Math.min(p.x,q.x)>x1||Math.max(p.z,q.z)<z0||Math.min(p.z,q.z)>z1)return null;
 let from=0,to=1;
 const clip=(lo,hi)=>{
  if(lo<0&&hi<0)return false;
  if(lo<0)from=Math.max(from,lo/(lo-hi));
  if(hi<0)to=Math.min(to,lo/(lo-hi));
  return to>from;
 };
 const sign=Math.sign(orient(corners[0],corners[1],corners[2]));
 for(let i=0;i<corners.length;i++){
  const u=corners[i],v=corners[(i+1)%corners.length];
  if(!clip(sign*orient(u,v,p),sign*orient(u,v,q)))return null;
 }
 const dx=b.f.x-a.f.x,dz=b.f.z-a.f.z,length2=dx*dx+dz*dz;
 const height=point=>mix(a.f.y,b.f.y,((point.x-a.f.x)*dx+(point.z-a.f.z)*dz)/length2);
 const h0=ya-height(p),h1=yb-height(q);
 return clip(1.4+h0,1.4+h1)&&clip(1.4-h0,1.4-h1)?[from,to]:null;
}

export function phase2ParapetSegments(allRoutes, edgePaint=false){
 const decks=allRoutes.map(deckPanels);
 const byRoute=decks.map((panels,index)=>{
  const route=allRoutes[index],segments=[];
  const others=decks.flatMap((panels,i)=>i===index?[]:panels.map(panel=>({panel,bias:i<index?-.001:.001})));
  for(const {a,b,cell} of panels){
   const dy0=a.f.y-a.f.groundY-1.7,dy1=b.f.y-b.f.groundY-1.7;
   if(!edgePaint&&dy0<=0&&dy1<=0)continue;
   const start=!edgePaint&&dy0<0?dy0/(dy0-dy1):0,stop=!edgePaint&&dy1<0?dy0/(dy0-dy1):1;
   const stationCuts=(route.stops||[]).filter(st=>!edgePaint&&st.id!=='A10').map(st=>{
    const half=st.footprintLength/2;
    return [(st.s-half-a.s)/(b.s-a.s),(st.s+half-a.s)/(b.s-a.s)];
   });
   for(const side of [-1,1]){
    const key=side<0?'left':'right',p=a[key],q=b[key];
    // Break ties between coincident edges by favouring the earlier route.
    const at=(point,f,d)=>({x:point.x+side*f.lx*d,z:point.z+side*f.lz*d});
    const cuts=[...stationCuts];
    for(const bias of [-.001,.001]){
     const aEdge=at(p,a.f,bias),bEdge=at(q,b.f,bias);
     for(const {panel,bias:otherBias} of others){
      if(otherBias!==bias)continue;
      const cut=deckOverlap(aEdge,bEdge,a.f.y,b.f.y,panel);
      if(cut)cuts.push(cut);
     }
    }
    const point=t=>({x:mix(p.x,q.x,t),z:mix(p.z,q.z,t),y:mix(a.f.y,b.f.y,t),
     lx:mix(a.f.lx,b.f.lx,t),lz:mix(a.f.lz,b.f.lz,t)});
    let from=start;
    for(const [lo,hi] of [...cuts,[stop,stop]].sort((a,b)=>a[0]-b[0])){
     const to=Math.min(lo,stop);
     if(to-from>1e-4)segments.push({side,cell,start:mix(a.s,b.s,from),end:mix(a.s,b.s,to),a:point(from),b:point(to)});
     from=Math.max(from,hi);
     if(from>=stop)break;
    }
   }
  }
  return segments;
 });
 if(edgePaint)return byRoute;
 // The deck heights can differ at a junction edge. Give both rail sweeps
 // one cross-section at the meeting point so the metal rail joins as well.
 const ends=byRoute.flatMap((spans,route)=>[-1,1].flatMap(side=>{
  const path=spans.filter(s=>s.side===side);
  return path.flatMap((span,i)=>{
   const ends=[];
   if(path[i-1]?.end!==span.start)ends.push({p:span.a,side,route});
   if(path[i+1]?.start!==span.end)ends.push({p:span.b,side,route});
   return ends;
  });
 }));
 for(const [i,{p,side,route}] of ends.entries()){
  const match=ends.slice(i+1).find(({p:q,route:other})=>other!==route&&Math.hypot(p.x-q.x,p.z-q.z)<.02&&Math.abs(p.y-q.y)<.45);
  if(!match)continue;
  const q=match.p,x=(p.x+q.x)/2,y=(p.y+q.y)/2,z=(p.z+q.z)/2;
  const nx=p.lx*side+q.lx*match.side,nz=p.lz*side+q.lz*match.side,length=Math.hypot(nx,nz);
  if(length>.04){
   Object.assign(p,{lx:nx/length*side,lz:nz/length*side});
   Object.assign(q,{lx:nx/length*match.side,lz:nz/length*match.side});
  }
  Object.assign(p,{x,y,z});Object.assign(q,{x,y,z});
 }
 return byRoute;
}

function palmFronds(){
 const vertices=[],indices=[];
 for(let blade=0;blade<8;blade++){
  const a=blade*Math.PI/4,dx=Math.cos(a),dz=Math.sin(a),length=2.3+.37*Math.cos(blade*5);
  for(let j=0;j<=8;j++){
   const t=j/8,w=(.05+.4*Math.sin(Math.PI*t))*(1-.55*t),y=.94*Math.sin(Math.PI*t)-.62*t*t;
   const x=dx*length*t,z=dz*length*t;
   const next=vertices.length/3;
   vertices.push(x-dz*w,y-.16*w,z+dx*w,x,y,z,x+dz*w,y-.16*w,z-dx*w);
   if(j)indices.push(next-3,next,next-2,next,next+1,next-2,next-2,next+1,next-1,next+1,next+2,next-1);
  }
 }
 const geometry=new T.BufferGeometry();
 geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));geometry.setIndex(indices);geometry.computeVertexNormals();
 return geometry;
}

function buildTinYingRoad(chungFu,M,collect,box,tinWahRoad,districts){
 const road=tinYingRoad(chungFu.landHeight),sample=s=>road.sample(s),drive=[],walk=[];
 const grade=roadEarthworks(road,TIN_YING_EDGE+3,11);
 const tinWahDrive=[],{centre,halfLength}=TIN_YING_UNDERPASS;
 const asphaltOffset=.045,startY=TIN_WAH_ROAD_LEVEL+.016+asphaltOffset;
 const links=TIN_WAH_LINKS.map(plan=>{
  const riseLength=2*(plan.deckY-startY)/plan.grade;
  return {...plan,sample(s){
   const p=plan.sample(s),t=clamp(1-(plan.length-s)/riseLength,0,1);
   return {...p,y:mix(startY,plan.deckY,t*t)-asphaltOffset};
  }};
 });
 const rampGrade=roadEarthworks(TIN_YING_RAMP,10,14,TIN_YING_RAMP.flatStart-85,TIN_YING_RAMP.length,
  {widerFillOnRight:4});
 const {bridgeStart,bridgeEnd}=TIN_YING_RAMP;

 const junctionZ=sample(centre).z;
 const earth=(x,z,y)=>{
  let roadLevel=grade.grade(x,z,y);
  // Survey triangles span the retaining wall. Give their outside vertices
  // room to descend so no wedge cuts through the two lower lanes.
  if(Math.abs(z-junctionZ)<65){
   const p=grade.project(x,z);
   if(p&&p.d<TIN_YING_EDGE+11)roadLevel=Math.min(roadLevel,p.y-.4);
  }
  const branch=rampGrade.project(x,z);
  if(!branch||(grade.project(x,z)?.d??Infinity)<=TIN_YING_EDGE)return roadLevel;
  // Feather the fill to both abutments and leave the channel bed open.
  const gap=Math.max(bridgeStart-branch.s,branch.s-bridgeEnd);
  return mix(roadLevel,rampGrade.grade(x,z,roadLevel),smooth(clamp(gap/8,0,1)));
 };
 chungFu.gradeLand(earth);
 for(const district of districts)district.gradeLand?.(earth);
 const from=centre-halfLength,to=centre+halfLength;
 const cutCount=Math.ceil((to-from)/3);
 const cut=Array.from({length:cutCount+1},(_,i)=>{
  const {x,y,z}=sample(mix(from,to,i/cutCount));return [x,y,z];
 });
 const grass=new T.MeshStandardMaterial({color:0x6a873d,roughness:.98});
 const trunks=new T.MeshStandardMaterial({color:0x8f8571,roughness:1});
 const leaves=new T.MeshStandardMaterial({color:0x3b6126,roughness:.94,side:T.DoubleSide});
 const crown=palmFronds();
 const tunnel=s=>Math.abs(s-centre)<41;
 const wallTop=s=>{
  const f=sample(s),cap=mix(-.5,f.baseY+.03,smooth(clamp((Math.abs(s-centre)-22)/10,0,1)));
  return Math.max(.27,cap-f.y);
 };
 for(const side of [-1,1]){
  const limits=(a,b)=>[Math.min(a*side,b*side),Math.max(a*side,b*side)];
  for(let start=0;start<road.length;start+=180){
   const end=Math.min(road.length,start+180),cell='tin-ying-'+start;
   collect('Tin Ying Road carriageway',strip(start,end,sample,...limits(TIN_YING_MEDIAN,TIN_YING_ASPHALT),.018),M.road,cell,drive);
   collect('Tin Ying Road raised footpath',strip(start,end,sample,...limits(TIN_YING_ASPHALT,TIN_YING_EDGE),.16),M.walk,cell,walk);
   for(const [lat,w] of [[2.95,.10],[9.75,.11]])collect('Tin Ying Road white edge lines',
    strip(start,end,sample,side*lat-w/2,side*lat+w/2,.045),M.white,cell);
   for(let s=Math.ceil(start/9)*9;s<end;s+=9){
    collect('Tin Ying Road dashed lane lines',strip(s,Math.min(end,s+3),sample,side*6.42-.065,side*6.42+.065,.048),M.white,cell);
   }
   for(let s=start;s<end;s+=6){
    const b=Math.min(s+6,end),q=(s+b)/2;
    collect('Tin Ying Road concrete median kerb',structureGeometry(s,b,
     [[side*2.62,-.10],[side*2.62,.02],[side*2.38,.47],[side*2.14,.47],[side*2.14,-.10]],sample),M.concrete,cell);
    if(q<from||q>to)collect('Tin Ying Road outer barrier',structureGeometry(s,b,
     [[side*11.97,-.10],[side*11.97,.10],[side*12.20,.52],[side*12.46,.52],[side*12.53,-.10]],sample),M.concrete,cell);
   }
  }
 }
 for(const side of [-1,1]){
  const inner=side*(TIN_YING_EDGE+.01),outer=side*(TIN_YING_EDGE+.39);
  collect('Tin Ying Road underpass retaining wall',structureGeometry(from,to,
   [[inner,-.17],[inner,wallTop],[outer,wallTop],[outer,-.17]],sample),M.concrete,'',undefined,true);
 }
 collect('Tin Ying Road planted median',strip(0,road.length,sample,-TIN_YING_MEDIAN,TIN_YING_MEDIAN,.17),grass,'',walk);
 const roadBridgeProfile=(f,start,end,edge,side,label)=>{
  const face=o=>s=>edge(s)+side*o;
  collect(label+' concrete parapet',structureGeometry(start,end,[
   [face(0),-.035],[face(0),.10],[face(.16),.80],[face(.22),.83],[face(.42),.83],[face(.42),-.035]
  ],f),M.concrete,'',undefined,true);
  collect(label+' galvanised rail',structureGeometry(start,end,[
   [face(.23),1],[face(.34),1],[face(.34),1.09],[face(.23),1.09]
  ],f),M.rail);
 };
 if(tinWahRoad){
  const {F,P}=tinWahRoad,end=F.at(-1).d,start=end-116,f=s=>frameAt(F,s);
  const edge=P.carriageway/2+P.footpath;
  collect('Tin Wah Road west approach deck',structureGeometry(start,end,[
   [-edge,-.02],[edge,-.02],[edge,-.32],[edge*.65,-.78],[-edge*.65,-.78],[-edge,-.32]
  ],f),M.concrete,'',undefined,true);
  for(const side of [-1,1])roadBridgeProfile(f,start,end,()=>side*edge,side,'Tin Wah Road west approach');
  for(const d of [end-107,end-77,end-48]){
   const p=f(d),base=chungFu.landHeight(p.x,p.z);
   const h=p.y-.78-base;
   if(Number.isFinite(h)&&h>.6&&!tunnel(grade.project(p.x,p.z)?.s??Infinity))
    box('Tin Wah Road approach pier',{...p,y:base+h/2-.12},2.2,h+.24,2.5,M.concrete);
  }
 }
 const bridgeLanes=[];
 // Build the lane surface, paint and recovery routes from the same sections.
 // The survey mesh also contains raised kerbs, rail caps and vertical faces.
 // Fit the running surface from the lane interiors, never those outer edges.
 function asphaltOnDeck(id,name,length,half,at,expected,dir=0){
  const count=Math.ceil(length),mid=at(length/2);
  if(!Number.isFinite(chungFu.deckHeight?.(id,mid.x,mid.z)))return;
  const rows=baked('deck heights',()=>Array.from({length:count+1},(_,i)=>{
   const d=i*length/count,f=at(d);
   const probe=l=>{
    const p=offset(f,l),y=chungFu.deckHeight(id,p.x,p.z);
    return Number.isFinite(y)?y:expected(d);
   };
   const y=probe(0),bank=clamp((probe(1.5)-probe(-1.5))/3,-.026,.026);
   return {y,bank};
  }));
  // Symmetric filtering preserves the approach grade. The southern decks
  // have higher footway lips and need a little more cover over the survey.
  const profile=rows.map((_,i)=>{
   const radius=Math.min(i,count-i,3),window=rows.slice(i-radius,i+radius+1);
   return {y:window.reduce((a,b)=>a+b.y,0)/window.length+(dir?.072:.29),
    bank:window.reduce((a,b)=>a+b.bank,0)/window.length*smooth(Math.min(1,i/9,(count-i)/9))};
  });
  const level=(d,l)=>{
   const u=clamp(d/length,0,1)*count,i=Math.min(count-1,Math.floor(u));
   const row=j=>profile[j].y+l*profile[j].bank;
   return mix(row(i),row(i+1),u-i);
  };
  const pos=[],uv=[],ix=[];
  function paint(left,right,start,end,lift,name,mat,registry){
   pos.length=uv.length=ix.length=0;
   const n=Math.max(1,Math.ceil(end-start));
   for(let i=0;i<=n;i++){
    const d=mix(start,end,i/n),f=at(d);
    for(const l of [left,right]){
     const p=offset(f,l);
     pos.push(p.x,level(d,l)+lift,p.z);uv.push(p.x/5,p.z/5);
    }
    if(i){const k=i*2;ix.push(k-2,k,k-1,k-1,k,k+1);}
   }
   const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
   geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(ix);geo.computeVertexNormals();
   collect(name,geo,mat,id,registry);
  }
  paint(-half,half,0,length,0,name+' carriageway',M.road,tinWahDrive);
  for(const l of [-half+.17,half-.17])paint(l-.075,l+.075,0,length,.018,name+' markings',M.white);
  for(let s=1;s<length;s+=8)paint(-.075,.075,s,Math.min(length,s+3),.018,name+' markings',M.white);
  // Continue each bridge onto land. At Chung Fu the two one-way roads
  // flank the median piers and run past the existing A10 stairs and lifts.
  const ends=dir?[1]:[-1,1];
  const approaches=ends.map(sign=>{
   const d=sign>0?length:0,f=at(d),run=dir?125:18;
   const y=level(d,0),grade=clamp((y-level(d-sign*4,0))/4,-.065,.065);
   const target=chungFu.landHeight(f.x+sign*run*f.tx,f.z+sign*run*f.tz)??y;
   const finish=dir?(dir===1?-1.75:-.85):clamp(target+.2,y-.85,y+.85);
   const sample=s=>{
    const t=s/run,dx=sign*s;
    return {...f,x:f.x+dx*f.tx,z:f.z+dx*f.tz,
     y:mix(y,finish,smooth(t))+grade*s*(1-t)**2};
   };
   // Do not let a bank triangle cover the abutment or the run-out.
   if(!dir)chungFu.gradeLand((x,z,ground)=>{
    const dx=x-f.x,dz=z-f.z,d=sign*(dx*f.tx+dz*f.tz);
    if(d< -5||d>run+7||Math.abs(dx*f.lx+dz*f.lz)>half+6)return ground;
    return Math.min(ground,sample(clamp(d,0,run)).y-.45);
   });
   const limits=(a,b)=>[Math.min(a,b),Math.max(a,b)];
   collect(name+' carriageway',strip(0,run,sample,-sign*half,sign*half,0),M.road,id,tinWahDrive);
   for(const l of [-half+.17,half-.17])collect(name+' markings',strip(0,run,sample,l-sign*.075,l+sign*.075,.018),M.white,id);
   for(let s=2;s<run;s+=8)collect(name+' markings',strip(s,Math.min(run,s+3),sample,-sign*.075,sign*.075,.018),M.white,id);
   // Close exposed faces over the survey abutments.
   collect(name+' abutment',structureGeometry(0,run,[[-half,-.025],[half,-.025],[half,-1.3],[-half,-1.3]],sample),M.concrete,id);
   if(dir){
    const outer=s=>dir*(half+4+smooth(clamp(s/30,0,1))*(dir===1?13:7));
    const orderedWalk=limits(dir*half,dir*(half+3.5));
    const apron=dir>0?[half+3.5,outer]:[outer,-half-3.5];
    collect(name+' footway',strip(0,run,sample,...orderedWalk,.15),M.walk,id,walk);
    collect(name+' station paving',strip(0,run,sample,...apron,.15),M.walkGrey,id,walk);
    collect(name+' kerb',structureGeometry(0,run,rect(...limits(dir*half,dir*(half+.18)),-.30,.16),sample),M.concrete,id);
    roadBridgeProfile(sample,3,run,()=>-dir*half,-dir,name+' median');
   }
   return {sign,run,sample};
  });
  for(const l of [-half/2,half/2]){
   const pts=Array.from({length:count+1},(_,i)=>{
    const d=i*length/count;
    return {...offset(at(d),l),y:level(d,l)};
   });
   for(const {sign,run,sample} of approaches)for(let d=1;d<=run;d++){
    const f=sample(d),p={...offset(f,l),y:f.y};
    if(sign===1)pts.push(p);else pts.unshift(p);
   }
   bridgeLanes.push({kind:'lane',pts:(dir||Math.sign(l))>0?pts:pts.reverse()});
  }
 }
 for(const [i,link] of links.entries()){
  const side=i===0?1:-1,half=i===0?3.9:4.1;
  // Start on the centre of the two D3 lanes. Diverge inside the existing
  // structural envelope and meet the narrower surveyed carriageway flush.
  const blend=s=>smooth(clamp(s/link.length,0,1));
  const width=s=>mix(3.65,half,blend(s));
  const f=s=>{
   const p=link.sample(s),shift=side*1.05*(1-blend(s));
   return {...p,...offset(p,shift)};
  };
  const outside=s=>side*width(s),inside=s=>-outside(s)-side*2.15*(1-blend(s));
  const edge=s=>outside(s)+side*mix(3.75,3.25,blend(s));
  const ordered=(a,b)=>side>0?[a,b]:[b,a];

  collect('Tin Wah Road link carriageway',strip(0,link.length,f,...ordered(inside,outside),asphaltOffset),M.road,'',tinWahDrive);
  collect('Tin Wah Road link footway',strip(0,link.length,f,...ordered(outside,edge),asphaltOffset+.15),M.walk,'',walk);
  const structureEnd=link.length-.6;
  collect('Tin Wah Road link box girder',structureGeometry(0,structureEnd,[
   [inside,.02],[edge,.02],[edge,-.25],[()=>side*3.1,-.78],[()=>-side*3.1,-.78],[inside,-.25]
  ],f),M.concrete,'',undefined,true);
  collect('Tin Wah Road link kerb',structureGeometry(0,structureEnd,[
   [outside,0],[outside,.20],[s=>outside(s)+side*.16,.20],[s=>outside(s)+side*.16,0]
  ],f),M.concrete);
  const line=(a,b,l)=>collect('Tin Wah Road lane markings',strip(a,b,f,s=>l(s)-.075,s=>l(s)+.075,.064),M.white);
  for(let s=link.length-7;s>0;s-=8)line(s,s+3,()=>0);
  for(const sign of [-1,1])line(0,link.length,s=>sign*(width(s)-.17));
  roadBridgeProfile(f,0,structureEnd,edge,side,'Tin Wah Road link');
  roadBridgeProfile(f,0,structureEnd,inside,-side,'Tin Wah Road link');
  for(const sign of [-1,1]){
   const pts=Array.from({length:41},(_,j)=>{
    const s=link.length*j/40,p=f(s);
    return {...offset(p,sign*width(s)/2),y:p.y+asphaltOffset};
   });
   bridgeLanes.push({kind:'lane',pts:side>0?pts:pts.reverse()});
  }
 }
 for(const [i,link] of links.entries()){
  const end=link.sample(link.length),id=['I174363583902063C0','I174323580802063C0'][i];
  const at=d=>{
   const drift=i===0?.044*d:0,x=end.x+end.tx*d+end.lx*drift,z=end.z+end.tz*d+end.lz*drift;
   return {...end,x,z};
  };
  asphaltOnDeck(id,'Tin Wah Road bridge',80,i===0?3.9:4.1,at,d=>.88+1.03*Math.sin(Math.PI*d/85),i===0?1:-1);
 }
 const southCrossings=[
  ['I174893530602063C0',[817493.8,835312.9],[817563.4,835347.8],2.9,.13,.39],
  ['I177343490502063C0',[817738.9,834912.4],[817791,834943.2],2.9,-.47,-.62],
  ['I178533468802063C0',[817857.7,834697.2],[817902.4,834748.5],2.9,-.71,-.67]
 ];
 for(const [id,a,b,half,y0,y1] of southCrossings){
  const p=fromHK(...a),q=fromHK(...b),length=Math.hypot(q.x-p.x,q.z-p.z),tx=(q.x-p.x)/length,tz=(q.z-p.z)/length;
  const at=d=>({x:p.x+tx*d,z:p.z+tz*d,tx,tz,lx:tz,lz:-tx});
  chungFu.setBackSigns?.(id,at(0),half);
  asphaltOnDeck(id,'LandsD road bridge',length,half,at,d=>mix(y0,y1,d/length)+1.42*Math.sin(Math.PI*d/length));
 }
 for(let s=20;s<road.length-10;s+=22){
  if(tunnel(s))continue;
  const p=sample(s),height=6.7+1.8*Math.sin(s*.19)**2;
  const trunk=new T.CylinderGeometry(.12,.22,height,7);
  collect('Tin Ying Road palm trunks',trunk.translate(p.x,p.y+height/2,p.z),trunks);
  collect('Tin Ying Road palm fronds',crown.clone().rotateY(s*.7).translate(p.x,p.y+height,p.z),leaves);
  if(s%44!==20)continue;
  const head={...p,y:p.y+8.8};
  box('Tin Ying Road lamp columns',{...p,y:p.y+4.45},.17,8.9,.17,M.rail,'',false);
  box('Tin Ying Road lamp arms',head,8.9,.13,.15,M.rail,'',false);
  for(const side of [-1,1])box('Tin Ying Road lamps',{...offset(head,side*4.45),heading:p.heading,y:head.y-.08},.80,.13,.34,M.lamp,'',false);
 }
 crown.dispose();
 const roadLanes=[-1,1].flatMap(dir=>[4.6,8.28].map(lane=>({
  kind:'lane',pts:Array.from({length:Math.ceil(road.length/8)+1},(_,i)=>{
   const p=sample(dir===1?i*8:road.length-i*8);
   return {...offset(p,dir*lane),y:p.y+.018};
  })
 })));
 return {drive,walk,tinWahDrive,cut,earth,roadLanes:[...roadLanes,...bridgeLanes]};
}

export function buildPhase2World(scene,{chungFu,districts=[],materials={},returnLink,tinWahRoad,streetAt=()=>false,roadGrade=(x,z,y)=>y}={}){
 const root=new T.Group();root.name='Phase 2 extension';
 const M={
  road:materials.road||material(0x4b4f4d),
  white:materials.white||material(0xece8d3),dotted:materials.dotted||dashMaterial(materials.white||material(0xece8d3),.55/1.5),
  grass:materials.grass||material(0x586844,1),
  walk:materials.walk||material(0x9c7769),
  walkGrey:materials.walkGrey||material(0x9d9c96),
  concrete:materials.concrete||new T.MeshStandardMaterial({color:0xc6c2ac,side:T.DoubleSide}),
  rail:materials.galvanised||material(0x697779,.5),
  safety:material(0xdab348),
  lamp:new T.MeshStandardMaterial({color:0xded9ca,emissive:0xffdfac,emissiveIntensity:.02})
 };
 const drive=[],walk=[],ground=[],batches=new Map();
 function collect(name,geo,mat,cell='',surfaces,cast=false){
  if(!geo.index.count){geo.dispose();return;}
  const key=[name,cell].join(':');
  if(!batches.has(key))batches.set(key,{name,mat,geos:[],surfaces,cast});
  batches.get(key).geos.push(geo);
 }
 function box(name,p,w,h,d,mat,cell='',shadow=true){
  const g=new T.BoxGeometry(w,h,d);
  g.rotateY(p.heading??0);g.translate(p.x,p.y,p.z);
  collect(name,g,mat,cell,undefined,shadow);
 }
 const worldGround=(x,z)=>{
  const point=localGround(x,z,streetAt,roadGrade,chungFu);
  for(const district of districts)point.y=district.blend(x,z,point.y);
  if(tinYing)point.y=tinYing.earth(x,z,point.y);
  return point;
 };
 const tinYing=chungFu?.gradeLand?buildTinYingRoad(chungFu,M,collect,box,tinWahRoad,districts):null;
 const ramp={
  ...TIN_YING_RAMP,
  sample(s){
   const p=TIN_YING_RAMP.sample(s),land=chungFu?.landHeight(p.x,p.z);
   const bridge=s>=TIN_YING_RAMP.bridgeStart&&s<=TIN_YING_RAMP.bridgeEnd;
   const groundY=bridge?Math.min(p.y-2.35,land??-2):
    Math.min(p.y-.12,tinYing?.earth(p.x,p.z,land??renderedGround(p.x,p.z))??land??renderedGround(p.x,p.z));
   return {...p,groundY,elevated:bridge||p.y-groundY>1.7,structure:p.y-groundY>1.7?'deck':null};
  }
 };
 const besideTinYing=(x,z,pad)=>nearest(TIN_YING_PLAN_POINTS,x,z).d<=TIN_YING_EDGE+pad;
 if(chungFu)root.add(chungFu.root);
 collect('Phase 2 terrain',terrain(worldGround,chungFu,districts),M.grass,'',ground);
 if(chungFu)for(const e of [817299,817341,817407,817444,817520,817548,817583,817610,817642,817665,817707]){
  const {x}=fromHK(e,835834.5);
  // The first three spans are still on the approach curve.
  let low=PHASE2_JUNCTION.s,high=PHASE2_MAIN.length;
  for(let i=0;i<25;i++){const mid=(low+high)/2;if(PHASE2_MAIN.sample(mid).x<x)low=mid;else high=mid;}
  const deck=PHASE2_MAIN.sample((low+high)/2);
  const soffit=deck.y-2.3,portal=e>=817583&&e<=817665;
  for(const lateral of portal?[-3.72,3.72]:[0]){
   const p={...deck,...offset(deck,lateral)},base=chungFu.landHeight(p.x,p.z);
   if(base==null)continue;
   const height=soffit-base;
   box('Chung Fu viaduct pier',{...p,y:base+height/2},portal?1.06:2.15,height+.18,2.4,M.concrete);
  }
  box('Chung Fu bearing head',{...deck,y:soffit-.13},portal?8.55:4.65,.44,2.7,M.concrete);
  if(portal)box('Chung Fu concourse crosshead',{...deck,y:CHUNG_FU_FOOTBRIDGE.y-.54},8.1,.35,1.32,M.concrete);
 }
 const turnMark=PHASE2_MAIN.length-18,crossover=PHASE2_MAIN.length-38;
 const allRoutes=returnLink?[...routes,returnLink,ramp]:[...routes,ramp];
 const footprints=returnLink?[...lines,routePoints(returnLink),routePoints(ramp)]:[...lines,routePoints(ramp)];
 const parapets=baked('parapets',()=>phase2ParapetSegments(allRoutes));
 const edgePaint=baked('deck edges',()=>phase2ParapetSegments(allRoutes,true));
 const a10=PHASE2_MAIN.stops.at(-1),islandHalf=a10.footprintLength/2;
 // The solid double line follows every road the trams drive, end to end. (Between the fork and the return link nobody uses the main deck.)
 // At A10 its two halves part around the island platform and close again.
 const mainCentre=[[PHASE2_MAIN.start,PHASE2_JUNCTION.s+2],[PHASE2_JUNCTION.s+68,PHASE2_MAIN.length-1]];
 const centreLine=s=>.14+(s>a10.s-140?Math.max(0,PHASE2_MAIN.laneOffset(s,1)-1.9)*3.2/2.9:0);
 function conflicts(routeIndex,s,lat,width=0){
  const route=allRoutes[routeIndex],r=route.sample(s),p=offset(r,lat);
  return footprints.some((line,i)=>{
   if(i===routeIndex)return false;
   const n=nearest(line,p.x,p.z);
   return n.d<n.w+width&&Math.abs(r.y-n.y)<1.4;
  });
 }
 // Where two routes share the road only one set of dashes is painted: a dash gives way to one already there.
 const dashed=new Map(),dashCell=(x,z)=>Math.floor(x)+','+Math.floor(z);
 function firstDash({x,y,z}){
  for(let i=-1;i<2;i++)for(let j=-1;j<2;j++)for(const q of dashed.get(dashCell(x+i,z+j))??[])if(Math.hypot(q.x-x,q.z-z)<.8&&Math.abs(q.y-y)<1)return false;
  const k=dashCell(x,z);dashed.set(k,[...(dashed.get(k)??[]),{x,y,z}]);return true;
 }
 for(const [i,route] of allRoutes.entries()){
  const start=route.start??0,end=route.length,loop=route===PHASE2_A9_LOOP,link=route===returnLink,access=route===ramp;
  const label=access?'Tin Ying SGMTS ramp':loop?'A9 covered terminal':i===1?'A9 branch':link?'Return junction':'Phase 2 viaduct';
  const r=(s,side)=>sideEdge(route,s,side);
  const structural=s=>{const p=route.sample(s);return Boolean(p.structure==='deck'||p.y-p.groundY>1.7);};
  const pavementY=i*.008;
  for(let a=start;a<end;a+=180){
   const b=Math.min(a+180,end),cell=i+'-'+a;
   const sampler=s=>route.sample(s);
   const sections=[];
   let begin=a;
   for(const {near,far,half} of i===0?A10_DECK_OPENINGS.slice().reverse():[]){
    const lo=Math.max(a,a10.s-far),hi=Math.min(b,a10.s-near);
    if(hi<=lo)continue;
    if(lo>begin)sections.push([begin,lo,false]);
    sections.push([lo,hi,half]);begin=hi;
   }
   if(b>begin)sections.push([begin,b,false]);
   for(const [lo,hi,opening] of sections){
    const left=s=>r(s,-1),right=s=>r(s,1);
    const lanes=opening?[[left,-opening],[opening,right]]:[[left,right]];
    for(const [l,r] of lanes)collect(label+' carriageway',strip(lo,hi,sampler,l,r,pavementY,
      s=>access&&s<1.5),M.road,cell,drive);
   }
   for(const [start,stop] of i===0?mainCentre:[[0,end]]){
    const lo=Math.max(a,start),hi=Math.min(b,stop),half=i===0?centreLine:()=>.14;
    if(hi>lo)for(const side of [-1,1])collect(label+' double centre line',strip(lo,hi,sampler,q=>side*half(q)-.055,q=>side*half(q)+.055,.07,
     s=>access&&s<40&&conflicts(i,s,0,-.4)),M.white,cell);
   }
   if(loop||i===1&&b>end-30){// where the road climbs to the entrance it stands on walls
    const floorY=a9Frame.y,walk=loop?0:1.9;
    for(let s=loop?a:Math.max(a,end-30);s<b;s+=2){const e=Math.min(s+2,b),rise=q=>sampler(q).y-floorY;
     if(Math.max(rise(s),rise(e))>.08)collect(label+' ramp wall',structureGeometry(s,e,rect(q=>r(q,-1)-walk,q=>r(q,1)+walk,q=>-rise(q)-.3,-.012),sampler),M.concrete,cell,undefined,true);}
   }
   if(!loop){
    const depth=s=>{
     const p=route.sample(s);
     return clamp(p.y-p.groundY+.4,.27,streetAt(p.x,p.z,9)?.95:2.3);
    };
    const left=s=>r(s,-1),right=s=>r(s,1),il=s=>left(s)*.58,ir=s=>right(s)*.58,bottom=s=>-depth(s);
    for(const [lo,hi,opening] of sections){
     const girder=opening?[
      [[left,-.055],[-opening,-.055],[-opening,bottom],[il,bottom],[left,-.36]],
      [[opening,-.055],[right,-.055],[right,-.36],[ir,bottom],[opening,bottom]]
     ]:[[[left,-.055],[right,-.055],[right,-.36],[ir,bottom],[il,bottom],[left,-.36]]];
     for(const section of girder)collect(label+' box girder',structureGeometry(lo,hi,section,sampler),M.concrete,cell,undefined,true);
    }
   }
   for(const side of [-1,1]){
    const edge=s=>r(s,side),atPlatform=s=>route.stops?.some(st=>st.id!=='A10'&&Math.abs(s-st.s)<st.footprintLength/2+1);
    const blocked=s=>conflicts(i,s,edge(s),.25);
    if(loop)continue;
    const canWalk=s=>!link&&!structural(s)&&!blocked(s)&&!atPlatform(s);
    const width=1.9;
    collect(label+' raised footpath',strip(a,b,sampler,s=>Math.min(edge(s),edge(s)+side*width),
     s=>Math.max(edge(s),edge(s)+side*width),.18,s=>!canWalk(s)),M.walk,cell,walk);
    for(let s=a;s<b;s+=2){
     const e=Math.min(s+2,b),q=(s+e)/2;
     if(canWalk(q)){
      collect(label+' footpath kerb',structureGeometry(s,e,rect(t=>edge(t)-.065,t=>edge(t)+.065,-.12,.18),sampler),M.concrete,cell);
     }
    }
   }
   for(let s=Math.ceil(a/1.5)*1.5;s<b;s+=1.5)for(const dir of [-1,1]){
    const center=q=>loop?route.boardingOffset(q,dir):i===0&&dir===-1&&q>crossover-60?a10Crossover(q):route.laneOffset?.(q,dir)??dir*1.9;
    if(i===0&&dir===-1&&s>=crossover)continue;// past here the tram coming back is still in the lane it arrived in
    const bypass=(loop||i===0&&s<a10.s-islandHalf-22)&&Math.abs(center(s)-dir*1.9)>.55;
    for(const lane of bypass?[center,()=>dir*1.9]:[center]){
     const m=Math.min(s+.275,end),f=sampler(m);
     if(!firstDash({...offset(f,lane(m)),y:f.y}))continue;
     for(const track of [-.24,.24])
     collect(lane===center?label+' guidance marks':`${loop?'A9':'A8'} bypass guidance marks`,dashGeometry(strip(s,Math.min(s+.55,end),sampler,
      q=>lane(q)+track-.085,q=>lane(q)+track+.085,.08),.55,1.5),M.dotted,cell);// above every overlapping deck, so that it shows through the forks too
    }
   }
   if(access&&a<=TIN_YING_RAMP.bridgeStart&&b>TIN_YING_RAMP.bridgeStart){
    for(const d of [TIN_YING_RAMP.bridgeStart+3,TIN_YING_RAMP.bridgeEnd-3]){
     const p=sampler(d),base=chungFu?.landHeight(p.x,p.z)??p.groundY;
     const h=p.y-base-.9;
     if(h>0)box(label+' bridge abutment',{...p,y:base+h/2-.16},8.15,h+.32,2.2,M.concrete,cell);
    }
   }
   if(!link&&!loop)for(let s=start+28+Math.max(0,Math.ceil((a-start-28)/30))*30;s<b;s+=30){
    const p=sampler(s),height=p.y-p.groundY-2.3;
    if(access&&s>=TIN_YING_RAMP.bridgeStart-6&&s<=TIN_YING_RAMP.bridgeEnd+6)continue;
    if(height<1.8||streetAt(p.x,p.z,3)||besideTinYing(p.x,p.z,3)||(!access&&chungFu?.contains(p.x,p.z,2))||conflicts(i,s,0,1))continue;
    box(label+' pier', {...p,y:p.groundY+height/2-.18},2.15,height+.36,2.4,M.concrete,cell);
    box(label+' bearing head',{...p,y:p.groundY+height-.13},4.65,.44,2.7,M.concrete,cell);
    box(label+' deck joint',{...p,y:p.y+.009},r(s,1)-r(s,-1),.021,.105,M.rail,cell,false);
   }
  }
  for(const {side,cell,a,b} of edgePaint[i]){
   const frame=t=>({x:mix(a.x,b.x,t),y:mix(a.y,b.y,t),z:mix(a.z,b.z,t),lx:mix(a.lx,b.lx,t),lz:mix(a.lz,b.lz,t)});
   collect(label+' edge markings',strip(0,1,frame,-side*.08-.055,-side*.08+.055,pavementY+.024),M.white,i+'-'+cell);
  }
  for(const {side,cell,a,b} of parapets[i]){
   const frame=t=>({x:mix(a.x,b.x,t),y:mix(a.y,b.y,t),z:mix(a.z,b.z,t),lx:mix(a.lx,b.lx,t),lz:mix(a.lz,b.lz,t)});
   const face=o=>side*(.04+o);
   collect(label+' concrete parapet',structureGeometry(0,1,[
    [face(0),-.06],[face(0),.12],[face(.15),.8],[face(.20),.83],[face(.42),.83],[face(.42),-.06]
   ],frame),M.concrete,i+'-'+cell,undefined,true);
   const rail1=face(.23),rail2=face(.34);
   collect(label+' galvanised rail',structureGeometry(0,1,
    rect(Math.min(rail1,rail2),Math.max(rail1,rail2),1.005,1.09),frame),M.rail,i+'-'+cell);
  }
 }

 const end=PHASE2_MAIN.length,last=PHASE2_MAIN.sample(end),section=PHASE2_MAIN.roadSection(end);
 const cabStop=turnMark+5.65;
 collect('A10 cab change stop line',strip(cabStop-.19,cabStop+.19,s=>PHASE2_MAIN.sample(s),.38,3.42,.041),M.white);
 box('A10 end parapet',{...last,y:last.y+.43},section.right-section.left+.65,.86,.44,M.concrete);
 for(let d=section.left+.55;d<section.right;d+=1.35){
  const p=offset(last,d);
  box('A10 parapet reflectors',{...p,heading:last.heading,y:last.y+.52},.33,.22,.48,M.safety);
 }
 for(const [i,route] of routes.slice(0,2).entries())for(let s=route.start+12;s<route.length-5;s+=18){
  const p=route.sample(s);
  for(const side of [-1,1]){
   const e=sideEdge(route,s,side);
   if(!parapets[i].some(span=>span.side===side&&s>=span.start&&s<=span.end))continue;
   box('Viaduct parapet marker lights',{...offset(p,e+side*.065),heading:p.heading,y:p.y+.44},.13,.17,.57,M.lamp);
  }
 }

 for(const {name,mat,geos,surfaces,cast} of batches.values()){
  const geometry=geos.length===1?geos[0]:mergeGeometries(geos);
  if(geos.length>1)geos.forEach(g=>g.dispose());
  const m=new T.Mesh(geometry,mat);m.name=name;m.castShadow=cast;m.receiveShadow=true;
  surfaces?.push(m);root.add(m);
 }
 scene.add(root);
 const deckHeight=surfaceSampler([...drive,...walk]),groundHeight=surfaceSampler(ground);
 const lowRoad=surfaceSampler(tinYing?.drive??[]),upperRoad=surfaceSampler(tinYing?.tinWahDrive??[]);
 const roadWalkHeight=surfaceSampler(tinYing?.walk??[]);
 function roadHeight(x,z,guessY){
  const low=lowRoad(x,z),high=upperRoad(x,z);
  if(low===null||high===null)return low??high;
  return Number.isFinite(guessY)&&Math.abs(guessY-low)<Math.abs(guessY-high)?low:high;
 }
 const surfaceInReview=(x,y,z)=>{
  if(inTinShuiWaiStrip(x,z)&&y<=3.3)return true;
  if(within(x,z,rampBounds,8)){const p=nearest(footprints.at(-1),x,z);if(p.d<9&&Math.abs(y-p.y)<1)return p.y-p.ground<1.8;}
  if(within(x,z,a9Bounds,5)&&a9Lines.some(line=>{const p=nearest(line,x,z);return p.d<16&&y-p.ground<2;}))return true;
  return lines.slice(0,2).some(line=>{const p=nearest(line,x,z);return p.d<14&&y-p.ground<1.8;});
 };
 return {root,roadHeight,surfaceInReview,tinYingCut:tinYing?.cut,roadLanes:tinYing?.roadLanes??[],night(enabled){M.lamp.emissiveIntensity=enabled?2:.02;},groundAt(x,z,guessY){
  const deck=deckHeight(x,z);
  if(deck!==null&&(guessY==null||deck-guessY<1.2))return deck;
  const street=roadHeight(x,z,guessY)??roadWalkHeight(x,z);
  if(street!==null)return street;
  if(chungFu?.contains(x,z)){
   const land=chungFu.groundAt(x,z,guessY);
   if(land!==null)return land;
  }
  for(const district of districts)if(district.contains(x,z)){
   const height=district.height(x,z);
   if(height!==null)return height;
  }
  const base=groundHeight(x,z);
  if(base!==null)return base;
  if(!within(x,z,routeBounds)&&nearest(rampLine,x,z).d>15)return null;
  const a=renderedGround(x,z)-.24,b=phase2GroundGrade(x,z,a);
  return Math.abs(b-a)>1e-4?b:null;
 }};
}
