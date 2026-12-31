import {nearestSegment,segmentBlocks} from './polyline-search.js';

export function surveyedRailway(rows,stationZ){
 const points=rows.map(([x,y,z,west,east,westY,eastY])=>({x,y,z,west,east,westY,eastY,s:0}));
 for(let i=1;i<points.length;i++){
  const a=points[i-1],b=points[i];
  b.s=a.s+Math.hypot(b.x-a.x,b.z-a.z);
 }
 const length=points.at(-1).s;
 const blocks=segmentBlocks(points);
 function atDistance(u){
  u=Math.max(0,Math.min(u,length));
  let lo=0,hi=points.length-1;
  while(hi-lo>1){
   const mid=(lo+hi)>>1;
   if(points[mid].s<=u)lo=mid;
   else hi=mid;
  }
  const a=points[lo],b=points[hi],f=(u-a.s)/(b.s-a.s);
  const value=key=>a[key]+f*(b[key]-a[key]);
  return {u,x:value('x'),y:value('y'),z:value('z'),west:value('west'),east:value('east'),westY:value('westY'),eastY:value('eastY')};
 }
 function at(u){
  const p=atDistance(u),a=atDistance(p.u-5),b=atDistance(p.u+5);
  const dx=b.x-a.x,dz=b.z-a.z,span=Math.hypot(dx,dz),tx=dx/span,tz=dz/span;
  return {...p,tx,tz,lx:tz,lz:-tx,heading:Math.atan2(-tx,-tz),grade:(b.y-a.y)/span,
   westGrade:(b.westY-a.westY)/span,eastGrade:(b.eastY-a.eastY)/span};
 }
 const i=points.findIndex(p=>p.z<=stationZ);
 const a=points[i-1],b=points[i];
 const stationU=a.s+(b.s-a.s)*(stationZ-a.z)/(b.z-a.z);
 return {length,stationU,at,gauge:1.435,railHeight:.15,
  distance:(x,z)=>Math.sqrt(nearestSegment(points,blocks,x,z).distanceSq),
  bounds:Object.fromEntries(['x','z'].flatMap(key=>[
   ['min'+key.toUpperCase(),Math.min(...points.map(p=>p[key]))],
   ['max'+key.toUpperCase(),Math.max(...points.map(p=>p[key]))]
  ]))};
}
export function trackFrame(frame,side){
 return side>0?{lateral:frame.west,y:frame.westY,grade:frame.westGrade}
  :{lateral:frame.east,y:frame.eastY,grade:frame.eastGrade};
}
