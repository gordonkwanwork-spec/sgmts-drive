// The depot's retaining wall and the level verge behind it stay off Road D3 and its footways, and the land is never hidden with the line's details.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {crest} from '../depot-retaining-wall.js';
import {SITE} from '../depot.js';
import {UNDERPASSES,crossingGeometry} from '../alignment.js';
const road=UNDERPASSES.find(r=>r.c===3400),{C,n}=crossingGeometry(road),setback=(x,z)=>(x-C.x)*n.x+(z-C.z)*n.z;
const side=Math.sign(setback(...SITE[8])),edge=road.halfWidth+road.footway;
for(let i=1;i<crest.length;i++){
 const [ax,az]=crest[i-1],[bx,bz]=crest[i],len=Math.hypot(bx-ax,bz-az),nx=(bz-az)/len,nz=-(bx-ax)/len;
 for(let t=0;t<=1;t+=.05)for(const back of [0,-17]){
  const d=side*setback(ax+(bx-ax)*t+nx*back,az+(bz-az)*t+nz*back);
  assert(d>=edge+1,`Depot wall or verge is ${d.toFixed(1)} m from the centre of Road D3; the footway ends at ${edge} m`);
 }
}
assert.match(readFileSync(new URL('../environment.js',import.meta.url),'utf8'),/cityTerrain=true;ground\.receiveShadow=true;scene\.add\(ground\)/,'Land must not be hidden by distance along the line');
console.log('Depot wall clears Road D3');
