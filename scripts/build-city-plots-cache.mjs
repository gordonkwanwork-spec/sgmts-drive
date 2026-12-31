import fs from 'node:fs';
import {computeCityPlots,dataDigest} from '../src/city/plots-headless.js';
import {withoutLandsDRoads,A8_CYCLE_END} from '../src/landsd-districts.js';
import {networkMask} from '../src/street/network.js';
import {renderedGround} from '../src/environment.js';
import {phase2Clear} from '../src/phase2-world.js';
import {setCycleTrackEnd} from '../src/alignment.js';
import {computeCorridorPlots,corridorEdges,towerPlots} from '../src/city/corridor-plots.js';

const furniture=JSON.parse(fs.readFileSync(new URL('../public/street/furniture.json',import.meta.url),'utf8'));
const lots=JSON.parse(fs.readFileSync(new URL('../public/lots/lots.json',import.meta.url),'utf8')).lots;
const t0=performance.now();
const land=JSON.parse(fs.readFileSync(new URL('gazette-land.json',import.meta.url),'utf8')),landRows=new Map(land.rows);
// Nothing within reach of the A8 to A10 viaducts and platforms either.
const taken=(x,z)=>!phase2Clear(x,z,2)||!!landRows.get(Math.floor(z/land.cell))?.some(([a,b])=>x>=a*land.cell&&x<(b+1)*land.cell);
function cache(network){
 return {hash:dataDigest(network,lots),plots:[...computeCityPlots(network,lots,taken)]};
}
const original=cache(furniture.network),phase2=cache(withoutLandsDRoads(furniture).network);
// The corridor's own frontage, planned after every other street (src/city/corridor-plots.js).
setCycleTrackEnd(A8_CYCLE_END);
const network=withoutLandsDRoads(furniture).network,streets=computeCityPlots(network,lots,taken);
const corridor={hash:phase2.hash,plots:computeCorridorPlots(network,lots,streets.roads,[...streets,...towerPlots(lots,networkMask(network,renderedGround,streets.roads))],corridorEdges(),taken)};
const dt=performance.now()-t0;
const out=new URL('../src/city/city-plots-cache.json',import.meta.url);
const temporary=new URL('../src/city/city-plots-cache.json.partial',import.meta.url);
fs.writeFileSync(temporary,JSON.stringify({...original,phase2,corridor}));
fs.renameSync(temporary,out);
console.log(`Built city-plots-cache.json (original ${original.plots.length}, Phase 2 ${phase2.plots.length}, corridor ${corridor.plots.length}) in ${dt.toFixed(1)} ms`);
