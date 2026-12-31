// Planting seen from the tram: a tree line along both verges, hedges at its foot, and groves over the road reserve, the open-space
// and green-belt zones and any land left between the plots. blocked(x,z,r) covers streets, buildings, water, railways and the line.
import {circleIntersects} from '../lots/geometry.js';
import {SPECIES,speciesOf as K} from '../street/leaf-trees.js';
// One species to a stretch of verge, as avenues are planted; woodland mixes a few around whichever leads the patch.
const AVENUES=['camphor','paperbark','bauhinia','flame tree','royal palm','golden trumpet','camphor','paperbark'].map(n=>K[n]);
const WOODS=[['acacia','macaranga','chinese banyan'],['chinese banyan','camphor','macaranga'],['paperbark','acacia','camphor'],['hoop pine','acacia','camphor'],['macaranga','bauhinia','acacia'],['flame tree','camphor','macaranga']].map(l=>l.map(n=>K[n]));
const noise=(x,z)=>{const v=Math.sin(x*127.1+z*311.7)*43758.5453;return v-Math.floor(v);};
export function corridorPlanting({edges,line,stations,footprints,blocked,ground}){
 const items=[],cells=new Map(),key=(x,z)=>Math.floor(x/6)+':'+Math.floor(z/6);
 const boxes=new Map();for(const poly of footprints){const xs=poly.map(p=>p[0]),zs=poly.map(p=>p[1]);for(let i=Math.floor((Math.min(...xs)-6)/40);i<=Math.floor((Math.max(...xs)+6)/40);i++)for(let j=Math.floor((Math.min(...zs)-6)/40);j<=Math.floor((Math.max(...zs)+6)/40);j++){const k=i+':'+j;(boxes.get(k)||boxes.set(k,[]).get(k)).push(poly);}}
 const built=(x,z,r)=>(boxes.get(Math.floor(x/40)+':'+Math.floor(z/40))||[]).some(poly=>circleIntersects(x,z,r,poly));
 const crowded=(x,z,gap)=>{for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)for(const t of cells.get(key(x+i*6,z+j*6))||[])if(Math.hypot(t.x-x,t.z-z)<gap)return true;return false;};
 const plant=(x,z,kind,size,gap,most=9,trunk=1.2)=>{const sp=SPECIES[kind],h=sp.h[0]+(sp.h[1]-sp.h[0])*size,r=Math.min(most,h*sp.r*(.86+.3*noise(z,x)));trunk=Math.max(trunk,r-3.2);if(crowded(x,z,gap)||blocked(x,z,trunk)||built(x,z,Math.min(3,r*.6)))return false;const y=ground(x,z);if(!Number.isFinite(y))return false;const t={x,y:y-.05,z,h,r,kind};items.push(t);const k=key(x,z);(cells.get(k)||cells.set(k,[]).get(k)).push(t);return true;};
 for(const {r:{sides:[side]},F} of edges){let next=6;
  for(const f of F){if(f.d<next)continue;const stretch=Math.floor(f.d/150+side*.3),kind=AVENUES[Math.floor(noise(stretch*3.7+side,F[0].x*.01)*AVENUES.length)],slim=SPECIES[kind].r<.3;next=f.d+(slim?6.2:8.4)+noise(f.x,f.z)*2.4;
   if(noise(f.z,f.x+7)<.07)continue;// a gap where one died or a pole stands
   const guest=noise(f.x+3,f.z)<.09?K['bauhinia']:kind;const near=stations.some(s=>Math.abs(s-f.s)<52);
   if(!near)plant(f.x-f.lx*side*(1.2+noise(f.x,2)*.7),f.z-f.lz*side*(1.2+noise(f.x,2)*.7),guest,noise(f.z,f.x)*.8,slim?4.6:6,4);
   for(let k=0;k<3;k++){const a=k*2.2-2,x=f.x+f.tx*a-f.lx*side*.5,z=f.z+f.tz*a-f.lz*side*.5;if(noise(x,z)>.3&&!blocked(x,z,.5)&&!built(x,z,.6))items.push({x,y:ground(x,z)-.05,z,h:.9+noise(z,x)*.6,r:.8+noise(x,z)*.5,shrub:true});}}}
 // Groves on a jittered grid, thick in clumps and open between them.
 const done=new Set();
 for(const c of line)for(let i=-12;i<=12;i++)for(let j=-12;j<=12;j++){
  const gx=Math.round(c.x/8)+i,gz=Math.round(c.z/8)+j,k=gx+':'+gz;if(done.has(k))continue;done.add(k);
  const x=(gx+noise(gx,gz)*.8)*8,z=(gz+noise(gz,gx)*.8)*8,clump=noise(Math.floor(gx/4),Math.floor(gz/4))*.6+noise(Math.floor((gx+2)/7),Math.floor((gz+3)/7))*.6;
  if(noise(gx*3.1,gz*1.7)>.10+clump*.52)continue;
  const n=noise(gx*1.3,gz*2.9);
  const wood=WOODS[Math.floor(noise(Math.floor(x/70),Math.floor(z/70))*WOODS.length)],pick=noise(gz*2.3,gx*4.1),kind=pick<.05?K['hoop pine']:wood[pick<.55?0:pick<.82?1:2],age=n<.22?-.38:n*n;// saplings among grown trees
  if(plant(x,z,kind,age,3.2+5.2*SPECIES[kind].r)&&n>.45)for(const a of [.7,2.9,5.1]){const u=x+Math.cos(a+n*6)*(2.4+n),v=z+Math.sin(a+n*6)*(2.4+n);if(!blocked(u,v,.7)&&!built(u,v,.8))items.push({x:u,y:ground(u,v)-.05,z:v,h:.8+n*.7,r:.9+n*.6,shrub:true});}
 }
 return items;
}
