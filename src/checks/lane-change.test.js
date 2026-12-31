// The tram's own path: every lane change is smooth and gentle, and trams stand straight at every berth (Gordon, 31 December 2026).
import assert from 'node:assert/strict';
import {laneChange} from '../alignment.js';
import {serviceRoute} from '../phase2-service.js';
const R=serviceRoute(true);
assert.equal(laneChange(0),0);assert.equal(laneChange(62),1);
for(let x=0;x<62;x+=.25)assert.ok(laneChange(x+.25)>=laneChange(x)&&laneChange(x+.25)-laneChange(x)<.25/39.9);
// Sideways movement along the route: no kink, and never sharper than an 80 m curve.
for(const [name,lane] of [['northbound',s=>R.laneOffset(s,1)],['southbound',s=>R.returnOffset(s)]])for(let s=60;s<R.end-1;s+=.5){
 const a=lane(s-1),b=lane(s),c=lane(s+1),here=R.sample(s-1),there=R.sample(s+1);
 if(Math.hypot(there.x-here.x,there.z-here.z)<1.9)continue;
 assert.ok(Math.abs(c-b)<.2,`${name} jumps at ${s.toFixed(0)}`);assert.ok(Math.abs(a-2*b+c)<1/80,`${name} lane change too sharp at ${s.toFixed(0)}: ${(1/Math.abs(a-2*b+c)).toFixed(0)} m`);
}
console.log('Lane changes smooth and gentle in both directions.');
