// Platform crowds (src/station-crowd.js): everybody walks, nobody jumps, people get aboard within an ordinary stop, and the platform fills again.
import assert from 'node:assert/strict';import {createPlatformCrowd,WALK} from '../station-crowd.js';
let seed=5;const random=()=>(seed=seed*16807%2147483647)/2147483647;
const doors=[-20,-17,-9,1,4],line=(q,lane)=>({x:8.35+lane*.8,y:.4,z:q});
const tram=(open,left)=>({open,left,doors:doors.map(q=>({x:6.9,y:.4,z:q,q,inside:{x:5.6,y:.4,z:q}}))});
const crowd=createPlatformCrowd(10,{line,ends:[-32,32],doors},random),{people}=crowd;
const waiting=()=>people.filter(p=>p.state==='waiting').length;assert.ok(waiting()>=7);
const spots=people.map(p=>p.q).sort((a,b)=>a-b);assert.ok(spots.every((q,i)=>!i||q-spots[i-1]>.8),'nobody stands in anybody');
let fastest=0,boarded=0;
function run(seconds,t,seen){for(let k=0;k<seconds*20;k++){const was=people.map(p=>[p.x,p.z,crowd.shown(p),p.state]);if(t)t.left-=.05;crowd.step(.05,t,seen);
 people.forEach((p,i)=>{const [x,z,shown,state]=was[i],d=Math.hypot(p.x-x,p.z-z);if(shown&&crowd.shown(p)){fastest=Math.max(fastest,d/.05);assert.ok(d<.1,`${state} → ${p.state} jumps ${d.toFixed(2)} m`);}if(state==='boarding'&&p.state==='away')boarded++;});}}
run(20,null);const before=waiting();assert.ok(before>=7);
run(9,tram(true,9));assert.ok(boarded>=before-2,`${boarded} of ${before} aboard within 9 s`);
run(1,tram(false,0));assert.ok(!people.some(p=>p.state==='boarding'));
run(90,null);assert.ok(waiting()>=7,'the platform fills again');assert.ok(fastest<WALK*1.01,`fastest ${fastest.toFixed(2)} m/s`);
// Doors that close early leave people on the platform, walking back to their places.
run(2.2,tram(true,60));run(.1,tram(false,0));assert.ok(people.filter(p=>['arriving','waiting'].includes(p.state)).length>=5);run(8,null);
// A stop too short to walk to is let go.
const late=createPlatformCrowd(5,{line,ends:[-32,32],doors},random);late.step(.05,tram(true,1));assert.ok(!late.people.some(p=>p.state==='boarding'));
// Under the player's eyes nobody appears or vanishes.
const watched=createPlatformCrowd(10,{line,ends:[-32,32],doors},random);for(let k=0;k<1200;k++){const n=watched.people.filter(watched.shown).length;watched.step(.05,null,()=>true);assert.equal(watched.people.filter(watched.shown).length,n);}
// Those who got off reach the end of the platform with the player still looking: they stand there, then go once nobody looks.
const stay=createPlatformCrowd(10,{line,ends:[-32,32],doors},random);for(let k=0;k<1400;k++)stay.step(.05,k<200?tram(true,9):null,()=>true);assert.ok(stay.people.some(p=>p.state==='leaving'&&!p.path.length));stay.step(.05,null);assert.ok(!stay.people.some(p=>p.state==='leaving'&&!p.path.length));
console.log(`Station crowd: ${boarded} walked aboard, fastest ${fastest.toFixed(2)} m/s`);
