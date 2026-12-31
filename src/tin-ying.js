import * as T from 'three';
import {fromHK} from './alignment.js';
import {PHASE2_MAIN,PHASE2_STOPS} from './phase2-alignment.js';

const clamp=T.MathUtils.clamp, mix=T.MathUtils.lerp;
const point=(e,n)=>{const {x,z}=fromHK(e,n);return new T.Vector3(x,0,z);};
const vector=({x,z})=>new T.Vector3(x,0,z);
const along=(p,axis,d)=>p.clone().addScaledVector(axis,d);
const smooth=t=>t*t*(3-2*t);
const frame=(x,z,tx,tz)=>({x,z,tx,tz,lx:tz,lz:-tx,heading:Math.atan2(-tx,-tz)});

// LandsD Road Centreline, features 12869 and 15225, HK1980 grid. The south end
// stops at the edge of the loaded terrain. The plan follows the existing bend.
const centreline=[
 [817934.7,834452.8],[817891.4,834531.3],[817819.4,834665.6],[817742.6,834804.2],
 [817687.6,834896.5],[817563.6,835104.4],[817475.8,835251],[817449.9,835299.2],
 [817423.6,835356.3],[817401.6,835414.2],[817384.1,835479.1],[817373.6,835531.8],
 [817365.7,835595.9],[817362.1,835631.9],[817360.4,835685.4],[817364.8,835774.2],
 [817373.3,835828.5],[817374.4,835849.1],[817379.4,835875.8],[817388.3,835909.7],
 [817397.1,835940.5],[817413,835986.3],[817436.7,836045.9],[817459.3,836096],
 [817494,836172.9],[817598,836406.5]
];
export const TIN_YING_MEDIAN=2.65, TIN_YING_ASPHALT=11.85, TIN_YING_EDGE=13.9;
const tinYingJunction=point(817373.3,835828.5);
export const TIN_WAH_ROAD_LEVEL=.72;
const highway=new T.CatmullRomCurve3(centreline.map(([e,n])=>point(e,n)));
highway.arcLengthDivisions=2000;

function planSampler(path){
 const length=path.getLength();
 return {length,sample(s){
  const u=clamp(s/length,0,1);
  const p=path.getPointAt(u),t=path.getTangentAt(u).normalize();
  return frame(p.x,p.z,t.x,t.z);
 }};
}
const tinYingPlan=planSampler(highway);
let lo=0,hi=tinYingPlan.length;
for(let i=0;i<36;i++){
 const s=(lo+hi)/2;
 if(tinYingPlan.sample(s).z>tinYingJunction.z)lo=s;else hi=s;
}
export const TIN_YING_UNDERPASS={centre:(lo+hi)/2,flatHalfLength:34,halfLength:202,y:-5.85};
export const TIN_YING_PLAN_POINTS=Array.from({length:Math.ceil(tinYingPlan.length/8)+1},(_,i)=>tinYingPlan.sample(i*8));

export function tinYingRoad(landHeight){
 const {length}=tinYingPlan, count=Math.ceil(length/6);
 const heights=Array.from({length:count+1},(_,i)=>{
  const p=tinYingPlan.sample(i*length/count);
  const measured=[-9,-6,-3,0,3,6,9].map(d=>landHeight(p.x+p.lx*d,p.z+p.lz*d))
   .filter(Number.isFinite).sort((a,b)=>a-b);
  return (measured[Math.floor(measured.length*.72)]??.5)+.16;
 });
 const grade=heights.map((_,i)=>{
  let sum=0,weight=0;
  for(let j=Math.max(0,i-5);j<=Math.min(count,i+5);j++){
   const w=6-Math.abs(i-j);sum+=heights[j]*w;weight+=w;
  }
  return sum/weight;
 });
 const maxRise=length/count*.048;
 for(let i=1;i<=count;i++)grade[i]=clamp(grade[i],grade[i-1]-maxRise,grade[i-1]+maxRise);
 for(let i=count-1;i>=0;i--)grade[i]=clamp(grade[i],grade[i+1]-maxRise,grade[i+1]+maxRise);
 return {length,sample(s){
  const u=clamp(s/length,0,1)*count,i=Math.min(count-1,Math.floor(u));
  const baseY=mix(grade[i],grade[i+1],u-i);
  const {centre,flatHalfLength,halfLength,y}=TIN_YING_UNDERPASS;
  const blend=smooth(clamp((halfLength-Math.abs(centre-s))/(halfLength-flatHalfLength),0,1));
  return {...tinYingPlan.sample(s),y:mix(baseY,Math.min(y,baseY),blend),baseY};
 }};
}

export const TIN_YING_RAMP_HALF=3.8;
// Keep the ramp tied to Tin Ying Road when the alignment west of A10 changes.
const joinX=point(817223,0).x;
let joinLow=PHASE2_STOPS[2].s-500,joinHigh=PHASE2_STOPS[2].s;
for(let i=0;i<35;i++){
 const s=(joinLow+joinHigh)/2;
 if(PHASE2_MAIN.sample(s).x<joinX)joinLow=s;else joinHigh=s;
}
export const TIN_YING_RAMP_JOIN=(joinLow+joinHigh)/2;
const main=PHASE2_MAIN.sample(TIN_YING_RAMP_JOIN);
const start=vector(main), axis=new T.Vector3(main.tx,0,main.tz);
const bendEnd=point(817330,835701), south=new T.Vector3(-.012,0,1).normalize();
const bend=(a,u,b,v,da,db)=>new T.CubicBezierCurve3(a,along(a,u,da),along(b,v,-db),b);
// The guideway follows the west bank and crosses the tributary beside the road bridge.
const bank=[
 [817334,835555,.45],[817343,835500,-1.7],[817374,835416,-1.8],
 [817393,835360,.95],[817414,835307,3.45],[817523,835128,1.35],
 [817620,834955,1.05],[817662,834892,2.6],[817703,834822,2.5],[817736,834767,.7]
];
const bankPoints=bank.map(([e,n])=>point(e,n));
const bankAxis=i=>bankPoints[Math.min(i+1,bankPoints.length-1)].clone()
 .sub(bankPoints[Math.max(0,i-1)]).normalize();
const rampPath=new T.CurvePath();
rampPath.add(bend(start,axis,bendEnd,south,72,55));
rampPath.add(bend(bendEnd,south,bankPoints[0],bankAxis(0),49,49));
const flatStart=rampPath.getLength();
const bankLevels=[{s:flatStart,y:bank[0][2]}];
for(let i=1;i<bank.length;i++){
 const a=bankPoints[i-1],b=bankPoints[i],handle=a.distanceTo(b)/3;
 rampPath.add(bend(a,bankAxis(i-1),b,bankAxis(i),handle,handle));
 bankLevels.push({s:rampPath.getLength(),y:bank[i][2]});
}
// CurvePath already parameterizes its segments by arc length.
const rampLength=rampPath.getLength();
const at=s=>rampPath.getPoint(clamp(s/rampLength,0,1));
const descentStart=25,easing=18;
const downhill=(bank[0][2]-main.y)/(flatStart-descentStart-easing);
export const TIN_YING_RAMP={
 start:0,length:rampLength,flatStart,turnbackStart:rampLength-37,
 bridgeStart:bankLevels.at(-3).s,bridgeEnd:bankLevels.at(-2).s,
 roadSection:()=>({left:-TIN_YING_RAMP_HALF,right:TIN_YING_RAMP_HALF}),
 sample(s){
  const q=at(s),t=at(s+.025).clone().sub(at(s-.025)).normalize();
  const pose=frame(q.x,q.z,t.x,t.z);
  if(s>flatStart){
   const index=bankLevels.findIndex(b=>b.s>=Math.min(s,rampLength)),a=bankLevels[index-1],b=bankLevels[index];
   const u=clamp((s-a.s)/(b.s-a.s),0,1);
   return {...pose,y:mix(a.y,b.y,smooth(u)),grade:(b.y-a.y)*6*u*(1-u)/(b.s-a.s)};
  }
  const d=clamp(s-descentStart,0,flatStart-descentStart);
  const startEase=Math.max(0,easing-d),endEase=Math.max(0,d-flatStart+descentStart+easing);
  const y=main.y+downhill*(d-easing/2+(startEase*startEase-endEase*endEase)/(2*easing));
  return {...pose,y,grade:downhill*clamp(Math.min(d,flatStart-descentStart-d)/easing,0,1)};
 }
};

// Each direction departs from its own carriageway, tangent to Tin Wah Road.
// The ends land a short way onto the corresponding LandsD bridge surface.
const bridgeAxis=new T.Vector3(.945,0,-.327).normalize();
const approach=point(817373.3,835828.5),leftward=new T.Vector3(bridgeAxis.z,0,-bridgeAxis.x);
const bridgeDirections=[
 {side:1,end:[817444,835844.875],deckY:.999,grade:.049,tangent:directionOf(1,.025),guide:[817400.5,835844]},
 {side:-1,end:[817440,835822.06],deckY:.972,grade:.046,tangent:directionOf(1,-.012),guide:[817402,835821.6]}
];
function directionOf(x,z){return new T.Vector3(x,0,z).normalize();}
export const TIN_WAH_LINKS=bridgeDirections.map(({side,end,deckY,grade,tangent,guide})=>{
 const a=along(approach,leftward,5.3*side),b=point(...guide),c=point(...end);
 const axis=directionOf(1,side===1?-.085:.078);
 const path=new T.CurvePath();
 path.add(bend(a,bridgeAxis,b,axis,12,8));
 path.add(bend(b,axis,c,tangent,13,12));
 const length=path.getLength();
 return {length,deckY,grade,sample(s){
  const at=s=>s>=length?c:path.getPoint(clamp(s/length,0,1));
  const p=at(s),t=at(s+.02).clone().sub(at(s-.02)).normalize();
  return frame(p.x,p.z,t.x,t.z);
 }};
});

export function roadEarthworks(route,half,verge,start=0,finish=route.length,{slope,widerFillOnRight=0}={}){
 const step=3,size=24,bins=new Map(),reachLimit=verge+widerFillOnRight,binKey=(x,z)=>x*65536+z;
 for(let s=start;s<finish;s+=step){
  const end=Math.min(s+step,finish);
  const a={...route.sample(s),s},b={...route.sample(end),s:end};
  const x0=Math.min(a.x,b.x)-half-reachLimit,x1=Math.max(a.x,b.x)+half+reachLimit;
  const z0=Math.min(a.z,b.z)-half-reachLimit,z1=Math.max(a.z,b.z)+half+reachLimit;
  for(let x=Math.floor(x0/size);x<=Math.floor(x1/size);x++)for(let z=Math.floor(z0/size);z<=Math.floor(z1/size);z++){
   const key=binKey(x,z);
   if(!bins.has(key))bins.set(key,[]);
   bins.get(key).push({a,b});
  }
 }
 function project(x,z){
  let best=null,distance=half+reachLimit;
  const near=bins.get(binKey(Math.floor(x/size),Math.floor(z/size)));
  if(!near)return null;
  for(const {a,b} of near){
   const dx=b.x-a.x,dz=b.z-a.z,t=clamp(((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz),0,1);
   const ex=x-a.x-t*dx,ez=z-a.z-t*dz;
   if(ex*ex+ez*ez>distance*distance*1.0001)continue;
   const d=Math.hypot(ex,ez);
   if(d>=distance)continue;
   distance=d;best={d,y:mix(a.y,b.y,t),s:mix(a.s,b.s,t),lateral:((x-a.x)*dz-(z-a.z)*dx)/Math.hypot(dx,dz)};
  }
  return best;
 }
 return {project,grade(x,z,y){
  const p=project(x,z);
  if(!p)return y;
  const endBlend=Math.min(1,(p.s-start)/9,(finish-p.s)/9);
  const target=p.y-.12,edge=Math.max(0,p.d-half);
  const sideVerge=verge+(p.lateral<0&&target>y?widerFillOnRight:0);
  const reach=slope?Math.min(sideVerge,Math.max(.25,Math.abs(y-target)/slope)):sideVerge;
  const blend=(slope?clamp(1-edge/reach,0,1):smooth(clamp(1-edge/reach,0,1)))*smooth(clamp(endBlend,0,1));
  return mix(y,target,blend);
 }};
}
