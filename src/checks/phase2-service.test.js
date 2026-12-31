import assert from 'node:assert/strict';
import {LENGTH, STOPS, sample} from '../alignment.js';
import {PHASE2_A9_LOOP, PHASE2_BRANCH, PHASE2_JUNCTION, PHASE2_MAIN} from '../phase2-alignment.js';
import {serviceRoute, phase2ReturnLink, phase2Hold, phase2Block} from '../phase2-service.js';
import {phase2ParapetSegments} from '../phase2-world.js';
import {stationStopTarget} from '../service.js';
import {arrivalRows} from '../passenger.js';

const original=serviceRoute(false),route=serviceRoute(true);
assert.equal(original.length,LENGTH);
assert.equal(original.stops,STOPS);
assert.equal(original.sample,sample);
assert.deepEqual(route.stops.map(st=>st.id),['A1','A2','A3','A4','A5','A6','A7','A8','A9','A10']);
assert.deepEqual(route.stops.filter(st=>st.terminus).map(st=>st.id),['A1','A10']);
assert.equal(STOPS.at(-1).terminus,true);

const loop=PHASE2_JUNCTION.s+PHASE2_BRANCH.length;
for(const joint of [LENGTH,PHASE2_JUNCTION.s,loop,loop+PHASE2_A9_LOOP.length]){
 const a=route.sample(joint-.01),b=route.sample(joint+.01);
 assert(Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)<.03,'continuous deck through each tie-in');
 assert(a.tx*b.tx+a.tz*b.tz>.999,'matching tangents at tie-ins');
}
for(let s=LENGTH;s<route.length;s+=2){
 const p=route.sample(s),half=route.roadSection(s).right;
 assert(Math.abs(route.projectFrame(p.x,p.z,s-.4)-s)<.08,'projection follows the correct leg through A9');
 for(const dir of [-1,1])assert(Math.abs(route.laneOffset(s,dir))+1.35<=half,'lane fits ART width');
}
assert(phase2ReturnLink.length>30);
const boundaries=phase2ParapetSegments([PHASE2_MAIN,PHASE2_BRANCH,PHASE2_A9_LOOP,phase2ReturnLink]);
const junctionEnds=boundaries.flatMap((segments,routeIndex)=>[-1,1].flatMap(side=>{
 const edge=segments.filter(segment=>segment.side===side);
 return edge.flatMap((segment,i)=>{
  const ends=[];
  if(edge[i-1]?.end!==segment.start)ends.push(segment.a);
  if(edge[i+1]?.start!==segment.end)ends.push(segment.b);
  return ends.map(p=>({p,routeIndex}));
 });
})).filter(({p})=>p.y>3.9&&Math.hypot(p.x-PHASE2_JUNCTION.x,p.z-PHASE2_JUNCTION.z)<110);
assert(junctionEnds.length>=10,'the outer edges and the inner junction barrier are retained');
for(const {p,routeIndex} of junctionEnds){
 assert(junctionEnds.some(({p:q,routeIndex:other})=>other!==routeIndex&&Math.hypot(p.x-q.x,p.y-q.y,p.z-q.z)<1e-6),
  'each elevated parapet endpoint meets an adjacent deck edge');
}
const {start,end}=phase2Block, north={s:start,dir:1,active:true},south={s:end,dir:-1,active:true};
assert.equal(phase2Hold(start,1,[south]),null);
assert.equal(phase2Hold(end,-1,[north]),end);
north.s=start+1;
assert.equal(phase2Hold(end,-1,[north]),end);
north.s=end+30;
assert.equal(phase2Hold(end,-1,[north]),null);
south.s=end-.015;
assert.equal(phase2Hold(start,1,[south]),start);
const [a8,a9,a10]=route.stops.slice(-3);
for(const st of [a8,a9,a10])for(const dir of [-1,1]){
 const lane=Math.abs(route.laneOffset(stationStopTarget(st,dir),dir));
 const doorEdge=lane+(st.island?-1.65:1.65);
 assert(Math.abs(doorEdge-st.platformEdge)<.01,'boarding door is aligned with the platform');
}
assert(route.sample(a8.s).elevated);
assert(route.sample(a9.s).covered&&!route.sample(a9.s).elevated);
assert(route.sample(a10.s).elevated&&a10.island);
assert.equal(arrivalRows(a8,1,[{s:a8.s-50,dir:1}],4,route.stops)[0].dest,a10.name);
console.log('Phase 2 service: legacy mode, through route, tie-ins, branch projection, platform docking and destination boards passed.');
