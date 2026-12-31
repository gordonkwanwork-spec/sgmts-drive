import {LENGTH as BASE_LENGTH, STOPS as BASE_STOPS, sample as baseSample, roadSection as baseRoad,
 laneOffset as baseLane, project as baseProject, projectFrame as baseProjectFrame, curveRadius as baseRadius,
 returnOffset as baseReturn, END_STOP as BASE_END, laneChange} from './alignment.js';
import {PHASE2_MAIN, PHASE2_BRANCH, PHASE2_JUNCTION, PHASE2_A9_LOOP, PHASE2_STOPS} from './phase2-alignment.js';

const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const frame=(p,tx,tz,grade)=>({...p,tx,tz,lx:tz,lz:-tx,heading:Math.atan2(-tx,-tz),grade});
const reversed=p=>frame(p,-p.tx,-p.tz,-p.grade);
const road=width=>({left:-width,right:width});

// The return leg from A9 turns onto the A10 viaduct on a rounded link inside the junction.
const branchJoin=75, mainJoin=PHASE2_JUNCTION.s+70;
const from=reversed(PHASE2_BRANCH.sample(branchJoin)),to=PHASE2_MAIN.sample(mainJoin);
const control=Math.hypot(to.x-from.x,to.z-from.z)*.45;
const linkPoints=[];
for(let i=0;i<=96;i++){
 const t=i/96,u=1-t;
 const x=(u**3+3*u*u*t)*from.x+(3*u*t*t+t**3)*to.x+3*u*u*t*from.tx*control-3*u*t*t*to.tx*control;
 const z=(u**3+3*u*u*t)*from.z+(3*u*t*t+t**3)*to.z+3*u*u*t*from.tz*control-3*u*t*t*to.tz*control;
 const y=(u**3+3*u*u*t)*from.y+(3*u*t*t+t**3)*to.y+3*u*u*t*from.grade*control-3*u*t*t*to.grade*control;
 const tx=(to.x-from.x)*6*u*t+3*u*(1-3*t)*from.tx*control-3*t*(2-3*t)*to.tx*control;
 const tz=(to.z-from.z)*6*u*t+3*u*(1-3*t)*from.tz*control-3*t*(2-3*t)*to.tz*control;
 const dy=(to.y-from.y)*6*u*t+3*u*(1-3*t)*from.grade*control-3*t*(2-3*t)*to.grade*control;
 const norm=Math.hypot(tx,tz), previous=linkPoints.at(-1);
 linkPoints.push({...frame({x,y,z,groundY:u*from.groundY+t*to.groundY,elevated:true,structure:'deck'},tx/norm,tz/norm,dy/norm),s:previous?previous.s+Math.hypot(x-previous.x,z-previous.z):0});
}
export const phase2ReturnLink={
 length:linkPoints.at(-1).s,
 roadSection(s){
  const start=PHASE2_BRANCH.roadSection(branchJoin).right,end=PHASE2_MAIN.roadSection(mainJoin).right;
  const a=clamp(s/12,0,1),b=clamp((this.length-s)/12,0,1);
  return road(4.55+(start-4.55)*(1-a*a*(3-2*a))+(end-4.55)*(1-b*b*(3-2*b)));
 },
 sample(s){
  const q=clamp(s,0,this.length);let lo=0,hi=linkPoints.length-1;
  while(hi-lo>1){const i=(lo+hi)>>1;if(linkPoints[i].s>q)hi=i;else lo=i;}
  const a=linkPoints[lo],b=linkPoints[hi],t=(q-a.s)/(b.s-a.s),lerp=k=>a[k]+(b[k]-a[k])*t;
  const tx=lerp('tx'),tz=lerp('tz'),norm=Math.hypot(tx,tz);
  return frame({...a,x:lerp('x'),y:lerp('y'),z:lerp('z'),groundY:lerp('groundY')},tx/norm,tz/norm,lerp('grade'));
 },
};

const branchStart=PHASE2_JUNCTION.s, loopStart=branchStart+PHASE2_BRANCH.length;
const outboundStart=loopStart+PHASE2_A9_LOOP.length;
const linkStart=outboundStart+PHASE2_BRANCH.length-branchJoin, mainResume=linkStart+phase2ReturnLink.length;
const mainShift=mainResume-mainJoin;
const length=PHASE2_MAIN.length+mainShift;
const stops=[...BASE_STOPS.map(st=>st.terminus&&st.id!=='A1'?{...st,terminus:false}:st),...PHASE2_STOPS.map(st=>({
 ...st, s:st.id==='A9'?loopStart+st.s:st.id==='A10'?mainShift+st.s:st.s, terminus:st.id==='A10',
}))];
const end=length-14;
export const phase2Block={start:branchStart-28,end:mainResume+28};

// Services in both directions take the same physical lanes through A9.
export function phase2Hold(s,dir,participants,self){
 const {start,end}=phase2Block, entry=dir===1?start:end;
 const distance=(entry-s)*dir;
 if(distance<0||distance>125)return null;
 let ownsBlock=false, opposingDistance=Infinity;
 for(const a of participants){
  if(a===self||!a.active)continue;
  const inside=a.dir===1?a.s>start&&a.s<end+28:a.s<end&&a.s>start-28;
  if(a.dir===dir){ownsBlock||=inside;continue;}
  if(inside)return entry;
  const ahead=(a.s-(a.dir===1?start:end))*a.dir;
  if(ahead<=0&&ahead>=-90)opposingDistance=Math.min(opposingDistance,-ahead);
 }
 // Let a convoy clear together. If both approaches are waiting, release A8 first.
 if(!ownsBlock&&(opposingDistance<distance-.02||(dir===-1&&Math.abs(opposingDistance-distance)<=.02)))return entry;
 return null;
}

function sample(s){
 if(s<=BASE_LENGTH)return baseSample(s);
 if(s<branchStart)return PHASE2_MAIN.sample(s);
 if(s<loopStart)return PHASE2_BRANCH.sample(s-branchStart);
 if(s<outboundStart)return PHASE2_A9_LOOP.sample(s-loopStart);
 if(s<linkStart)return reversed(PHASE2_BRANCH.sample(PHASE2_BRANCH.length-(s-outboundStart)));
 if(s<mainResume)return phase2ReturnLink.sample(s-linkStart);
 return PHASE2_MAIN.sample(s-mainShift);
}
function roadSection(s){
 if(s<=BASE_LENGTH)return baseRoad(s);
 if(s<branchStart)return PHASE2_MAIN.roadSection(s);
 if(s<loopStart)return PHASE2_BRANCH.roadSection(s-branchStart);
 if(s<outboundStart)return PHASE2_A9_LOOP.roadSection(s-loopStart);
 if(s<linkStart)return PHASE2_BRANCH.roadSection(PHASE2_BRANCH.length-(s-outboundStart));
 if(s<mainResume)return phase2ReturnLink.roadSection(s-linkStart);
 return PHASE2_MAIN.roadSection(s-mainShift);
}
function laneOffset(s,dir=1,skip=[]){
 if(s<=BASE_LENGTH)return baseLane(s,dir,skip);
 const shift=s>=mainResume?mainShift:0;
 if(s<branchStart||s>=mainResume)return PHASE2_MAIN.laneOffset(s-shift,dir,skip);
 if(s<loopStart)return PHASE2_BRANCH.laneOffset(s-branchStart,dir,skip);
 if(s<outboundStart)return PHASE2_A9_LOOP.laneOffset(s-loopStart,dir,skip);
 if(s<linkStart&&s>=outboundStart)return -PHASE2_BRANCH.laneOffset(PHASE2_BRANCH.length-(s-outboundStart),-dir,skip);
 return dir*1.9;
}
// Back from the A10 turnback: from the arrival lane straight over to the departure side of the island, in the room there is.
const crossover=end-24, CROSSOVER_LENGTH=60;
export const a10Crossover=mainDistance=>returnOffset(mainDistance+mainShift);
function returnOffset(s){
 return s>crossover-CROSSOVER_LENGTH?1.9-(1.9+stops.at(-1).dockLateral)*laneChange(crossover-s,CROSSOVER_LENGTH,22):laneOffset(s,-1);
}
// Radius of the path a tram really drives, lane changes included.
function laneRadius(s,dir=1){
 const at=q=>{const p=sample(clamp(q,0,length)),l=dir===1?laneOffset(q,1):returnOffset(q);return {x:p.x+p.lx*l,z:p.z+p.lz*l};};
 const a=at(s-5),b=at(s),c=at(s+5),turn=Math.atan2(b.x-a.x,b.z-a.z)-Math.atan2(c.x-b.x,c.z-b.z);
 const angle=Math.abs(Math.atan2(Math.sin(turn),Math.cos(turn)));
 return angle>1e-6?5/angle:Infinity;
}
function curveRadius(s){
 const a=sample(s-4),b=sample(s+4),turn=Math.abs(Math.atan2(Math.sin(b.heading-a.heading),Math.cos(b.heading-a.heading)));
 return turn>1e-6?8/turn:Infinity;
}
// Project relative to the previous route position, since the A9 branch is traversed twice.
const extensionPoints=Array.from({length:Math.ceil((length-BASE_LENGTH)/4)+1},(_,i)=>{
 const s=Math.min(length,BASE_LENGTH+i*4);return {...sample(s),s};
});
function project(x,z,guess){
 let best=baseProject(x,z,guess!==undefined&&guess<BASE_LENGTH-100?guess:undefined);
 const near=baseSample(best);
 let distance=(x-near.x)**2+(z-near.z)**2;
 const min=Number.isFinite(guess)?Math.max(0,Math.floor((guess-BASE_LENGTH)/4)-26):0;
 const max=Number.isFinite(guess)?Math.min(extensionPoints.length-1,Math.ceil((guess-BASE_LENGTH)/4)+26):extensionPoints.length-1;
 for(let i=min;i<max;i++){
  const a=extensionPoints[i],b=extensionPoints[i+1],dx=b.x-a.x,dz=b.z-a.z;
  const t=clamp(((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz),0,1);
  const d=(x-a.x-t*dx)**2+(z-a.z-t*dz)**2;
  const s=a.s+t*(b.s-a.s);
  // Prefer the current leg at shared pavement and inside the junction.
  if(d<distance-1e-6||(Math.abs(d-distance)<1e-6&&Math.abs(s-guess)<Math.abs(best-guess))){distance=d;best=s;}
 }
 return best;
}
function projectFrame(x,z,guess){
 if(guess<BASE_LENGTH-8)return baseProjectFrame(x,z,guess);
 let s=guess;
 for(let i=0;i<3;i++){
  const p=sample(s);
  s=clamp(s+(x-p.x)*p.tx+(z-p.z)*p.tz,0,length);
 }
 return s;
}

export function serviceRoute(extended){
 if(extended)return {length,stops,sample,roadSection,laneOffset,returnOffset,curveRadius,laneRadius,project,projectFrame,end};
 return {length:BASE_LENGTH,stops:BASE_STOPS,sample:baseSample,roadSection:baseRoad,laneOffset:baseLane,returnOffset:baseReturn,laneRadius,
  curveRadius:baseRadius,project:baseProject,projectFrame:baseProjectFrame,end:BASE_END};
}
