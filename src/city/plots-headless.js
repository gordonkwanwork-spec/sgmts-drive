// The city's plots from data alone (no scene): shared by the game, the overlay tool and the tests, so all three see the same city.
import {junctions,networkMask} from '../street/network.js';
import {renderedGround,sceneryClear} from '../environment.js';
import {PATH,PROFILE,project,sample} from '../alignment.js';
import {frontagePlots} from './blocks.js';
import cachedPlots from './city-plots-cache.json' with {type:'json'};

export function dataDigest(network,lots){
 // Node and Chrome can round the last bits of generated curves differently.
 const str=JSON.stringify({network:network||null,lots:lots||[],alignment:PATH,profile:PROFILE},
  (_,value)=>typeof value==='number'&&!Number.isInteger(value)?Number(value.toFixed(6)):value);
 let h1=0x811c9dc5,h2=0x9e3779b9;
 for(let i=0;i<str.length;i++){
  const c=str.charCodeAt(i);
  h1=Math.imul(h1^c,0x01000193)>>>0;
  h2=Math.imul(h2^(c+(i&255)),0x85ebca6b)>>>0;
 }
 return h1.toString(16).padStart(8,'0')+h2.toString(16).padStart(8,'0')+':'+str.length;
}

// taken(x,z): gazetted road or cycle track land without a street in the network (scripts/gazette-land.json, build time only).
export function computeCityPlots(network,lots,taken=()=>false){
 const roads=junctions(network,renderedGround).roads,mask=networkMask(network,renderedGround,roads);
 // within the terrain: the ground eases down to the backdrop beyond 600 m from the corridor
 const reach=(x,z)=>{const c=sample(project(x,z));return Math.hypot(x-c.x,z-c.z)<590;};
 // Game-only village extents add infill without redefining street frontage.
 const frontageLots=lots.filter(lot=>lot.frontage!==false);
 return Object.assign(frontagePlots(roads,frontageLots,{clear:(x,z,r)=>!taken(x,z)&&sceneryClear(x,z,r),onStreet:mask.onStreet,overlapsStreet:mask.overlapsStreet,reach}),{roads});
}

export function cityPlots(network,lots){
 const hash=dataDigest(network,lots);
 const cached=[cachedPlots,cachedPlots.phase2].find(entry=>entry?.hash===hash);
 if(cached){
  const roads=junctions(network,renderedGround).roads;
  return Object.assign(cached.plots.map(p=>({...p,c:[...p.c],u:[...p.u],v:[...p.v],poly:p.poly.map(q=>[...q]),roles:[...p.roles]})),{roads});
 }
 return computeCityPlots(network,lots);
}
