// The A2 square's plan: everything stands on the square, clear of the railway, the underground entrances, the turning circles and each other.
import assert from 'node:assert/strict';
import {WALKWAYS,SHOPS,LAWNS,POOL,PLAY,COURT,AISLE,southEdge} from '../a2-square-life.js';
import {worldCoordinates,portalX,portalZ,zMin,zMax,frontage} from '../a2-site.js';
import {inSquareExtension} from '../a2-square-extension.js';
const on=(x,z)=>{const w=worldCoordinates(x,z);return inSquareExtension(w.x,w.z)||z>=zMin&&z<=zMax&&x<=-17&&x>=frontage(z).x;};
const box=(x0,z0,x1,z1,name)=>({x0,z0,x1,z1,name}),hit=(a,b)=>a.x0<b.x1&&a.x1>b.x0&&a.z0<b.z1&&a.z1>b.z0;
const walks=WALKWAYS.map(({from:a,to:b,name})=>{assert(a[0]===b[0]||a[1]===b[1]);const r=2.4,along=a[1]===b[1];return box(Math.min(a[0],b[0])-(along?0:r),Math.min(a[1],b[1])-(along?r:0),Math.max(a[0],b[0])+(along?0:r),Math.max(a[1],b[1])+(along?r:0),name);});
const shops=SHOPS.map((s,i)=>{const w=s.kind==='C'?3.05:1.55,d=s.kind==='C'?1.25:1.55;return s.turn?box(s.x-d,s.z-w,s.x+d,s.z+w,'shop '+i):box(s.x-w,s.z-d,s.x+w,s.z+d,'shop '+i);});
const lawns=LAWNS.map(l=>box(l.x0,l.z0,l.x1,l.z1,'lawn '+l.x0+','+l.z0)),places=[box(POOL.x0-6.4,POOL.z0-3,POOL.x1+2.2,POOL.z1+3,'pool'),box(PLAY.x-PLAY.r,PLAY.z-PLAY.r,PLAY.x+PLAY.r,PLAY.z+PLAY.r,'playground'),box(COURT.x0-2,COURT.z0-2,COURT.x1+2,COURT.z1+2,'court')];
const all=[...walks,...shops,...lawns,...places],entrances=portalZ.map(z=>box(portalX-5,z-11,portalX+5,z+11,'underground entrance')),railway=box(-6,zMax,6,260,'railway'),station=box(-18,-110,18,110,'station');
for(const [i,a] of all.entries()){
 for(const b of [...entrances,railway,station])assert(!hit(a,b),a.name+' stands in the '+b.name);
 for(const b of all.slice(i+1))assert(!hit(a,b),a.name+' runs into '+b.name);
}
for(const a of [...walks,...shops,...places])for(const [x,z] of [[a.x0,a.z0],[a.x1,a.z0],[a.x1,a.z1],[a.x0,a.z1]])assert(on(x,z),`${a.name} leaves the square at ${x}, ${z}`);
// The aisle stays open for the crowd, and the stalls face it.
const aisle=box(AISLE.x0,AISLE.z-3.2,AISLE.x1,AISLE.z+3.2,'aisle');for(const s of shops)assert(!hit(s,aisle),s.name+' stands in the market aisle');
for(const s of SHOPS.filter(s=>s.z>120))assert.equal(Math.sign(AISLE.z-s.z),s.facing,'Stalls face the aisle');
assert(SHOPS.length>=24&&WALKWAYS.reduce((a,w)=>a+Math.hypot(w.to[0]-w.from[0],w.to[1]-w.from[1]),0)>450);
assert(southEdge(200)<-60);
console.log(`${SHOPS.length} shops, ${WALKWAYS.length} covered walkways and ${LAWNS.length} lawns stand clear of one another`);
