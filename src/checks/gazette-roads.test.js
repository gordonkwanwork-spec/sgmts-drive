// The streets seen from the tram: drawn from the gazette (scripts/gazette-roads.mjs), joined square, clear of the line and of each other.
import assert from 'node:assert/strict';
import fs from 'node:fs';
const ctx2d=new Proxy({},{get:(_,k)=>k==='measureText'?()=>({width:0}):k==='createLinearGradient'?()=>({addColorStop(){}}):()=>{},set:()=>true});
globalThis.document??={createElement:()=>({getContext:()=>ctx2d,width:0,height:0})};
const {junctions,nearestOn,halfWidth}=await import('../street/network.js'),{renderedGround}=await import('../environment.js');
const {CYCLE_WIDTH,cycleOffset,project,sample,roadSection,setCycleTrackEnd,LENGTH}=await import('../alignment.js'),{withoutLandsDRoads,A8_CYCLE_END}=await import('../landsd-districts.js');
setCycleTrackEnd(A8_CYCLE_END);
const network=withoutLandsDRoads(JSON.parse(fs.readFileSync(new URL('../../public/street/furniture.json',import.meta.url)))).network;
const {roads,joins}=junctions(network,renderedGround),problems=[];
const check=(ok,text)=>{if(!ok)problems.push(text);};
for(const j of joins){const cos=Math.abs(j.a[0]*j.at.tx+j.a[1]*j.at.tz),angle=Math.acos(Math.min(1,cos))*180/Math.PI;check(angle>=69.5,`${j.A.r.id} meets ${j.B.r.id} at ${angle.toFixed(0)}°`);}
const linked=(A,B,x,z,reach)=>joins.some(j=>(j.A===A&&j.B===B||j.A===B&&j.B===A||(j.A===A||j.A===B)&&joins.some(k=>k!==j&&k.B===j.B&&(k.A===A||k.A===B)&&Math.hypot(k.at.x-j.at.x,k.at.z-j.at.z)<70))&&Math.hypot(j.at.x-x,j.at.z-z)<reach);
const seen=new Set();
for(let i=0;i<roads.length;i++)for(let k=i+1;k<roads.length;k++){const A=roads[i],B=roads[k],reach=(A.P.carriageway+B.P.carriageway)/2;
 for(const f of A.F){if(Math.round(f.d)%3)continue;const n=nearestOn(B.F,f.x,f.z);if(n.dist<reach&&!linked(A,B,f.x,f.z,reach+30)&&!seen.has(i+'/'+k)){seen.add(i+'/'+k);check(false,`${A.r.id} overlaps ${B.r.id} at ${f.x.toFixed(0)},${f.z.toFixed(0)}`);}}}
for(const {r,F,P} of roads){let turn=0,at=0;for(let i=6;i<F.length-6;i++){const a=F[i-6],b=F[i+6],t=Math.abs(a.tx*b.tz-a.tz*b.tx);if(t>turn){turn=t;at=i;}}
 if(!r.loop){const R=(F[at+6].d-F[at-6].d)/Math.asin(Math.min(1,turn||1e-9));check(R>13,`${r.id} bends at ${R.toFixed(0)} m radius at ${F[at].x.toFixed(0)},${F[at].z.toFixed(0)}`);}
 for(const f of F){if(r.tie&&f.d<14||r.phase2Plan&&f.z<-3151||Math.round(f.d)%2)continue;const s=project(f.x,f.z);if(s<2||s>=LENGTH-3)continue;const p=sample(s),lat=(f.x-p.x)*p.lx+(f.z-p.z)*p.lz;
  if(p.elevated&&Math.abs(p.y-f.y)>4.5)continue;const need=(lat<0?Math.max(Math.abs(cycleOffset(s))+CYCLE_WIDTH/2,roadSection(s).right+3.75):roadSection(s).right+3.75)+halfWidth(r);
  if(Math.abs(lat)<need){check(false,`${r.id} is ${(need-Math.abs(lat)).toFixed(1)} m inside the tram corridor at ${f.x.toFixed(0)},${f.z.toFixed(0)} (s ${s.toFixed(0)})`);break;}}}
if(problems.length){console.log(problems.join('\n'));process.exitCode=1;}
else console.log(`gazette-roads checks passed: ${roads.length} streets, ${(roads.reduce((s,o)=>s+o.F.at(-1).d,0)/1000).toFixed(1)} km, ${joins.length} junction arms`);
assert.ok(roads.length>30);
