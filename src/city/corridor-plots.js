// The tram corridor as a street: plots along both sides of the line, cut by the same rules and kit as every other street
// (blocks.js frontagePlots). Each side is a virtual kerb line that clears the footway, cycle track, platforms or viaduct.
// The zoning plan picks the building types. Parks, logistics lots, the depot and rivers stay as they are.
import {serviceRoute,phase2Block} from '../phase2-service.js';
import {CYCLE_WIDTH,cycleOffset,cycleTrackEnd} from '../alignment.js';
import {networkMask} from '../street/network.js';
import {renderedGround,sceneryClear} from '../environment.js';
import {phase2Clear} from '../phase2-world.js';
import {landsdInfrastructureClear,conflictsWithLandsDInfrastructure} from '../landsd-infrastructure.js';
import {circleIntersects} from '../lots/geometry.js';
import {frontagePlots,zoneRule} from './blocks.js';
import {dataDigest} from './plots-headless.js';
import cache from './city-plots-cache.json' with {type:'json'};

const VERGE=2.6;// planted strip between the footway or cycle track and the forecourt paving
// Space between neighbours and depth of the paved forecourt, by group (m).
const SPACING={residential:[9,6],commercial:[4,5],mixed:[5,5],enterprise:[7,6],industry:[7,6],civic:[9,7],village:[4,5]};
const RAIL=['mixed',['podium-estate','office-grade-a','private-glass','office-classic']];
export function corridorRule(zone){
 if(zone==null||/^O|^GB|Logistics|Depot with|Cooling|Port|Refuse/.test(zone)&&!/^OU\((Mixed|Ent|Ind|Railway Station with)/.test(zone))return null;
 const base=/Railway Station with/.test(zone)?[null,...RAIL,0,0,true]:zoneRule(zone);
 const spacing=base&&SPACING[base[1]];
 return spacing?[base[0],base[1],base[2],...spacing,base[5]]:null;
}

export function corridorEdges(route=serviceRoute(true)){
 const {sample,roadSection,stops,length}=route,out=[];
 const clear=(s,side)=>{
  const p=sample(s);let h=roadSection(s).right+3.75;
  if(p.elevated)h=roadSection(s).right+9;
  if(side<0&&s<cycleTrackEnd()&&!p.elevated)h=Math.max(h,Math.abs(cycleOffset(s))+CYCLE_WIDTH/2);
  for(const st of stops)if(Math.abs(s-st.s)<st.footprintLength/2+16)h=Math.max(h,(st.platformEdge??7.05)+(st.width??5)+2.5);
  return h+VERGE;
 };
 for(const [from,to] of [[0,phase2Block.start+20],[phase2Block.end-20,length]])for(const side of [1,-1]){
  const S=[];for(let s=from;s<=to;s+=2)S.push(clear(s,side));
  // Widest need within 24 m, then a moving average, so a frontage never steps at a platform end.
  const near=(i,n,f)=>f(S.slice(Math.max(0,i-n),i+n+1));
  const wide=S.map((_,i)=>near(i,12,a=>Math.max(...a)));
  const F=[];let d=0;
  for(let i=0;i<S.length;i++){
   const a=wide.slice(Math.max(0,i-12),i+13),h=Math.max(S[i],a.reduce((x,y)=>x+y,0)/a.length),p=sample(from+i*2);
   const x=p.x+p.lx*side*h,z=p.z+p.lz*side*h,q=F.at(-1);
   if(q){const step=(x-q.x)*p.tx+(z-q.z)*p.tz;if(step<.4)continue;d+=Math.hypot(x-q.x,z-q.z);}// inside of a tight bend
   F.push({d,x,z,tx:p.tx,tz:p.tz,lx:p.lx,lz:p.lz,y:p.elevated?renderedGround(x,z):p.y,s:from+i*2,elevated:!!p.elevated});
  }
  const r={id:`corridor-${side>0?'L':'R'}${from?2:1}`,carriageway:.02,footpath:.02,sides:[side],probes:[16,30,46,62]};
  out.push({r,F,P:{carriageway:.02,footpath:.02,median:0}});
 }
 return out;
}

// Authored residential towers (lots.json blocks [x,z,w,d,turn,h]) keep their footprints and become kit towers on a paved plinth.
const TOWERS=['private-cross','private-glass','prh-harmony'];
export const authoredTowers=l=>/^R\(/.test(l.zone)&&!!l.model?.blocks;
export function towerPlots(lots,mask){
 return lots.filter(authoredTowers).flatMap(l=>l.model.blocks.map(([x,z,w,d,turn],i)=>{
  const a=turn*Math.PI/180,u=[Math.cos(a),Math.sin(a)],v=[-Math.sin(a),Math.cos(a)],c=[x,z];
  const corner=(p,q)=>[x+u[0]*p+v[0]*q,z+u[1]*p+v[1]*q];
  return {id:`${l.id}:T${i}`,type:TOWERS[(i+l.model.blocks.length)%TOWERS.length],group:'residential',zone:l.zone,lot:l.id,row:3,road:null,side:1,c,u,v,w,d,y:renderedGround(x,z)+.18,gap:12,
   rect:{c,u,hw:w/2,hd:d/2},yaw:Math.atan2(-v[0],-v[1]),poly:[corner(-w/2,-d/2),corner(w/2,-d/2),corner(w/2,d/2),corner(-w/2,d/2)],roles:['front','front','front','front'],seed:9001+i*77};
 })).filter(p=>!mask.reachesStreet(p.poly,2));// a tower on a gazette street comes down
}

export function computeCorridorPlots(network,lots,roads,existing,edges,taken=()=>false){
 const mask=networkMask(network,renderedGround,roads);
 // The logistics buildings stay. Village houses fill in behind the plots.
 const reserved=lots.filter(l=>l.model?.type==='massing'&&!corridorRule(l.zone)&&!/^(O|GB)/.test(l.zone.replace(/^OU.*/,'U'))).map(l=>l.poly);
 const boxes=reserved.map(poly=>({poly,x0:Math.min(...poly.map(p=>p[0])),x1:Math.max(...poly.map(p=>p[0])),z0:Math.min(...poly.map(p=>p[1])),z1:Math.max(...poly.map(p=>p[1]))}));
 const clear=(x,z,r)=>!taken(x,z)&&sceneryClear(x,z,r)&&phase2Clear(x,z,r)&&landsdInfrastructureClear(x,z,r)&&!mask.buildingBlocked(x,z,r)&&
  !boxes.some(b=>x>b.x0-r&&x<b.x1+r&&z>b.z0-r&&z<b.z1+r&&circleIntersects(x,z,r,b.poly));
 const rules=new Map(),ruleFor=l=>{const k=l?.zone??null;if(!rules.has(k))rules.set(k,corridorRule(k));return rules.get(k);};
 const open=lots.map(l=>authoredTowers(l)?{...l,model:{type:'massing'}}:l);
 return frontagePlots(edges,open,{clear,onStreet:mask.onStreet,overlapsStreet:mask.overlapsStreet,kept:existing.map(p=>p.poly),ruleFor})
  .filter(p=>!conflictsWithLandsDInfrastructure(p.poly)&&!mask.overlapsCarriageway(p.poly));
}

export function corridorPlots(network,lots,roads,existing){
 const edges=corridorEdges(),towers=towerPlots(lots,networkMask(network,renderedGround,roads)),saved=cache.corridor;
 const plots=saved?.hash===dataDigest(network,lots)?structuredClone(saved.plots):computeCorridorPlots(network,lots,roads,[...existing,...towers],edges);
 return {plots:[...plots,...towers],edges};
}
