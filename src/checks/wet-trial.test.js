// The A2 water trial (src/wet-trial.js) and the rainy night.
import assert from 'node:assert/strict';import fs from 'node:fs';
import {raining,dark} from '../simulation.js';import {LOOKS} from '../atmosphere.js';import {sample} from '../alignment.js';
import {WET,WET_EFFECTS,WET_FROM,WET_TO,WET_CENTRE,streetPair,placeWetTrial,setWetEffects,setWetWeather,waveSlopes} from '../wet-trial.js';import {FX_RELIEF} from '../look-trial.js';
import {riverFrames} from '../a2-river-alignment.js';

assert.deepEqual(['morning','sunset','rain','night','nightrain'].map(c=>[raining(c),dark(c)].map(Number).join('')),['00','00','10','01','11']);assert.ok(LOOKS.nightrain.sunI<LOOKS.rain.sunI);
// No code may ask for the weather by one name only: a rainy night would be missed.
for(const f of ['experience','atmosphere','bubbles','onfoot','music-catalog'])assert.doesNotMatch(fs.readFileSync(new URL(`../${f}.js`,import.meta.url),'utf8'),/condition[!=]=='(rain|night)'/,f);

// The trial takes in the river crossing, and the street pictures lie either side of the tram all the way.
placeWetTrial(sample);const c=WET.uWetAt.value,crossing=sample(1200);assert.ok(Math.min(...riverFrames.map(f=>Math.hypot(f.x-crossing.x,f.z-crossing.z)))<25);
for(const s of [850,WET_CENTRE,1200,1290]){const p=sample(s);assert.ok(Math.hypot(p.x-c.x,p.z-c.y)<c.z,`${s} m is inside the trial`);}
const n=WET.uStreetAt.value.length;for(let s=WET_FROM-200;s<WET_TO+200;s+=7){const [a,b]=streetPair(s);assert.ok(a>=0&&b<n&&b-a<=1&&b>=a);}
assert.ok(WET.uStreetAt.value.every(p=>p.w===0),'no street picture counts before it is taken');

setWetEffects({wet:true,water:false,grain:true});setWetWeather('nightrain',true,true);assert.deepEqual(WET.uWetOn.value.toArray(),[1,0,1,1]);assert.equal(WET.uDark.value,1);assert.equal(WET_EFFECTS.length,3);
// The wave picture meets itself at its edges and leans no way on average.
const d=waveSlopes(64).image.data;let x=0,z=0,step=0,seam=0;for(let j=0;j<64;j++){for(let i=0;i<64;i++){x+=d[(j*64+i)*4]-128;z+=d[(j*64+i)*4+1]-128;if(i)step=Math.max(step,Math.abs(d[(j*64+i)*4]-d[(j*64+i-1)*4]));}seam=Math.max(seam,Math.abs(d[j*256]-d[(j*64+63)*4]));}
assert.ok(Math.abs(x/4096)<1&&Math.abs(z/4096)<1&&seam<=step);
assert.match(FX_RELIEF,/if\(!\(l<1e6\)\)return n;/);// else one pixel can turn the whole Cinematic screen black
// A tram hidden with its lamps would have every material built again on the move.
assert.doesNotMatch(fs.readFileSync(new URL('../wet-trial.js',import.meta.url),'utf8'),/o\.visible=false/);
console.log('A2 water trial: weather names, extent, street pictures, waves');
