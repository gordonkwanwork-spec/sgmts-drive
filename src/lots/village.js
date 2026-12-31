import {boundaryDistance,circleIntersects,edges,polygonContains,rectangle,segmentsCross} from './geometry.js';
import {pointInPolygon,polygonArea} from './wand.js';
import {LENGTH,project,roadSection,sample} from '../alignment.js';
import {frameAt} from '../street/network.js';
import {treeHash} from '../street/canopy-trees.js';

// Three compact lane plans, in local metres. Offsets, short runs and pinch points follow
// the Yick Yuen Tsuen reference. Block entries are x, z, width, depth, turn (degrees), height.
const clusters=[
 {
  lanes:[
   [3.2,[[-32,4],[-18,3],[-8,-2],[4,-1],[12,4],[21,7],[32,6]]],
   [2.1,[[-8,-2],[-10,-12],[-7,-22],[-1,-30]]],
   [2.4,[[12,4],[13,15],[20,21],[29,22]]],
  ],
  blocks:[
   [-25,-4,9,8,-12,9],[-26,-14,10,8,4,6],[-22,-22,6,5,-6,3.2],[-16,-9,6,6,-18,9],
   [0,-9,8,9,8,9],[0,-20,7,8,18,6],[8,-25,8,10,5,8.4],[15,-11,9,8,-14,9],
   [25,-4,10,12,10,9],[25,-15,6,6,2,4],[-27,11,8,7,6,9],[-18,13,6,9,14,6],
   [-24,23,10,8,11,8.6],[-10,7,7,8,-10,9],[-9,17,7,6,7,6],[2,8,8,9,-10,9],
   [4,18,8,7,9,9],[8,27,7,8,-20,6],[18,30,9,7,11,9],[27,30,7,7,-6,6],
   [21,13,8,5,3,9],[30,14,7,7,17,6],
  ],
  banks:[[2,-23,16,15,2.8],[-18,20,17,13,1.9]],
  platforms:[
   [[[-4,-28],[13,-31],[16,-21],[12,-14],[-3,-14]],.95],
   [[[-30,17],[-17,17],[-14,27],[-29,31]],.65],
  ],
  groves:[[-29,-20,9],[-16,29,10],[23,-24,10],[31,30,9]],
 },
 {
  lanes:[
   [3.0,[[-26,-16],[-12,-13],[-7,-4],[-9,5],[0,12],[12,11],[25,14]]],
   [2.2,[[-7,-4],[5,-7],[16,-4],[24,-6]]],
   [1.9,[[0,12],[-2,25]]],
  ],
  blocks:[
   [-18,-22,9,7,-6,9],[-8,-22,7,7,-12,6],[1,-18,9,10,18,9],[12,-15,8,8,16,9],
   [22,-14,8,7,-1,6],[-21,-8,9,8,14,8.8],[-18,2,9,8,18,9],[-19,12,8,8,10,6],
   [-12,20,8,9,-16,9],[-10,27,6,4,-8,3.2],[4,2,9,6,12,9],[15,3,9,7,-7,9],
   [24,4,8,8,-12,6],[7,20,8,8,-8,9],[18,22,9,8,10,9],[27,24,6,5,8,3],
  ],
  banks:[[12,-17,19,13,2.5],[-15,20,13,12,1.6]],
  platforms:[[[[-4,-25],[16,-24],[26,-19],[24,-10],[5,-11]],1.05]],
  groves:[[-26,-3,8],[21,-24,9],[29,5,9],[-19,26,9]],
 },
 {
  lanes:[
   [2.9,[[-21,5],[-12,6],[-5,1],[2,3],[8,8],[9,17]]],
   [1.95,[[-5,1],[-6,-8],[-1,-18]]],
  ],
  blocks:[
   [-17,-4,8,8,6,9],[-17,-14,7,6,17,6],[-12,-21,6,6,13,3.2],[3,-7,8,8,12,9],
   [8,-17,9,6,-8,8.8],[15,-3,9,12,13,9],[18,9,8,6,0,6],[-18,14,8,7,-7,9],
   [-8,13,8,9,-17,9],[-1,21,6,7,-4,6],[0,10,5,4,15,3],[19,17,8,7,-13,8.5],
  ],
  banks:[[11,-11,14,16,2.1]],
  platforms:[[[[1,-22],[17,-21],[21,-12],[19,-3],[8,-3],[1,-10]],.9]],
  groves:[[-21,-18,8],[-13,20,8],[19,-15,8],[19,23,6]],
 },
];

// Denser village groups from the wider Yick Yuen Tsuen reference. Each has
// a clear central lawn and most frontages stand on the outer sides of its lanes.
const infillPlans=[
 {
  lanes:[
   [3.25,[[-30,-7],[-18,-6],[-7,-9],[6,-7],[17,-10],[29,-7],[34,-5]]],
   [2.45,[[-18,-6],[-19,7],[-13,17],[-4,23],[8,22],[18,15],[20,3],[17,-10]]],
   [2.05,[[8,22],[15,28],[26,30]]],
  ],
  lawn:[[-14,-3],[-7,-5],[4,-3],[14,-6],[16,1],[15,10],[9,16],[0,18],[-9,15],[-14,7]],
  blocks:[
   [-27,-15,8,8,-7,9],[-16,-15,8,7,8,9],[-6,-18,8,9,9,8.4],[5,-15,8,7,-8,6],
   [15,-19,8,8,13,9],[25,-16,9,8,19,9],[-27,2,8,7,-6,6],[-27,12,9,9,12,9],
   [-21,21,9,8,19,9],[-13,27,9,8,-12,9],[-3,31,8,9,9,8.4],[7,31,8,8,3,6],
   [20,22,8,7,16,8.4],[28,18,8,8,-8,9],[27,7,8,9,-12,9],[28,-2,5,5,18,3.2],
   [34,8,6,8,-11,6],[-34,-1,6,5,6,3.2],
  ],
  groves:[[-10,-.5,4],[12,7,4],[-1,14,3.8],[-30,24,7],[30,25,6]],
  bank:[25,24,13,10,1.45],
 },
 {
  lanes:[
   [3.4,[[-27,3],[-17,-1],[-7,-6],[6,-8],[18,-5],[29,-10]]],
   [2.25,[[6,-8],[5,3],[12,10],[10,20],[16,26]]],
   [2.05,[[-17,-1],[-20,10],[-14,19],[-6,22],[2,21],[10,20]]],
  ],
  lawn:[[-14,2],[-7,-1],[0,-3],[1,4],[7,12],[6,16],[-2,18],[-10,15],[-15,10]],
  blocks:[
   [-23,-7,8,7,12,6],[-15,-12,8,8,-16,9],[-4,-15,9,8,-3,9],[6,-16,8,7,8,9],
   [15,-13,8,7,-6,6],[24,-18,8,8,19,9],[25,-2,9,7,17,8.6],[17,4,8,8,-14,9],
   [20,14,9,8,-13,9],[23,24,8,8,17,6],[6,27,7,6,-9,9],[-5,29,8,8,-8,9],
   [-15,27,8,7,10,6],[-23,19,8,8,-6,9],[-27,10,8,7,-12,9],[-31,-1,6,6,-2,3.2],
  ],
  groves:[[-12,7,4.2],[3,11,3.5],[-2,15,3],[17,29,5.4],[-29,23,6.5]],
  bank:[23,23,12,13,1.55],
 },
 {
  lanes:[
   [2.8,[[-18,-5],[-8,-6],[1,-3],[10,-5],[19,0]]],
   [2.15,[[10,-5],[11,4],[7,10],[1,14],[-8,14]]],
  ],
  lawn:[[-11,0],[-6,-2],[0,1],[6,0],[7,4],[3,8],[-4,11],[-10,9]],
  blocks:[
   [-15,-13,8,8,-4,9],[-5,-14,8,7,-9,6],[5,-13,8,8,8,9],[15,-11,7,7,9,9],
   [19,5,8,8,-10,9],[16,15,8,8,8,6],[6,20,8,7,-13,9],[-4,22,8,7,-8,8.4],
   [-14,16,8,7,6,6],[-18,7,8,7,-11,9],[-19,19,5,5,9,3.2],
  ],
  groves:[[-7,2,3.2],[-2,7,3.1],[16,22,5],[-18,22,5]],
  bank:[13,16,8,11,1.20],
 },
];

const mid=(a,b)=>[(a[0]+b[0])/2,(a[1]+b[1])/2];
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);

// City road-front plots already have a forecourt and rear apron. Match the
// existing reservation in experience.js so village infill stays outside them.
export function villageFrontageClear(plots){
 const cells=new Map(),size=64,key=(i,j)=>i+':'+j;
 for(const {c,u,v,w,d,gap} of plots){
  const hw=w/2+gap/2+1,hd=d/2+6,plot={c,u,v,hw,hd};
  const cx=c[0]-2*v[0],cz=c[1]-2*v[1],rx=Math.abs(u[0])*hw+Math.abs(v[0])*hd,rz=Math.abs(u[1])*hw+Math.abs(v[1])*hd;
  for(let i=Math.floor((cx-rx)/size);i<=Math.floor((cx+rx)/size);i++)
   for(let j=Math.floor((cz-rz)/size);j<=Math.floor((cz+rz)/size);j++){
    const id=key(i,j);
    if(!cells.has(id))cells.set(id,[]);
    cells.get(id).push(plot);
   }
 }
 return (x,z,radius)=>{
  for(let i=Math.floor((x-radius)/size);i<=Math.floor((x+radius)/size);i++)
   for(let j=Math.floor((z-radius)/size);j<=Math.floor((z+radius)/size);j++)
    for(const {c,u,v,hw,hd} of cells.get(key(i,j))||[]){
     const dx=x-c[0],dz=z-c[1],a=Math.max(0,Math.abs(dx*u[0]+dz*u[1])-hw),b=Math.max(0,Math.abs(dx*v[0]+dz*v[1]+2)-hd);
     if(a*a+b*b<=radius*radius)return false;
    }
  return true;
 };
}

export function villageRoadLayout(roads,streetMask){
 const plans=[];
 const sweep=(length,at,edge)=>{
  for(let d=7;d<length-3;){
   const f=at(d),j=treeHash(f.x,f.z,9);
   d+=10+j*5;
   if(j<.12)continue;
   plans.push({f,edge:edge(f),j});
  }
 };
 for(const {F,P} of roads)if(F.length>1)sweep(F.at(-1).d,d=>frameAt(F,d),()=>P.carriageway/2+P.footpath);
 sweep(LENGTH,sample,f=>roadSection(project(f.x,f.z)).right+3.75);
 const detailed=(x,z)=>{
  const s=project(x,z),f=sample(s);
  return Math.hypot(x-f.x,z-f.z)<=roadSection(s).right+36||streetMask.onStreet(x,z,30);
 };
 function frontage(polygon,allowed){
  const houses=[],xs=polygon.map(p=>p[0]),zs=polygon.map(p=>p[1]);
  const x0=Math.min(...xs)-45,x1=Math.max(...xs)+45,z0=Math.min(...zs)-45,z1=Math.max(...zs)+45;
  for(const {f,edge,j} of plans){
   if(f.x<x0||f.x>x1||f.z<z0||f.z>z1)continue;
   for(const side of [-1,1]){
    const w=6.8+2.5*treeHash(f.x,f.z,side),d=7.5+1.8*j,h=j<.24?6:9;
    const angle=Math.atan2(-f.tz,f.tx)+(side<0?Math.PI:0)+(j-.5)*.24,reach=Math.hypot(w,d)/2+.6;
    for(const setback of [2.8,5.8,10,16,22]){
     const offset=side*(edge+d/2+setback),x=f.x+f.lx*offset,z=f.z+f.lz*offset;
     if(!pointInPolygon([x,z],polygon)||!allowed(x,z,reach))continue;
     const house={x,z,w,d,h,angle,street:true},margin=rectangle(house,.65);
     if(!polygonContains(polygon,margin,.3)||houses.some(p=>distance([x,z],[p.x,p.z])<15&&villageOverlap(margin,p.shape)))continue;
     houses.push({...house,shape:rectangle(house)});
     break;
    }
   }
  }
  return houses;
 }
 return {detailed,frontage};
}

export function villageOverlap(a,b){
 return a.some(p=>pointInPolygon(p,b))||b.some(p=>pointInPolygon(p,a))||
  edges(a).some(([u,v])=>edges(b).some(([x,y])=>segmentsCross(u,v,x,y)));
}

function laneOutline(points,width){
 const sides=[[],[]],half=width/2;
 const normal=(a,b)=>{const d=distance(a,b);return [(b[1]-a[1])/d,(a[0]-b[0])/d];};
 for(const [i,p] of points.entries()){
  const a=i?normal(points[i-1],p):normal(p,points[i+1]);
  const b=i<points.length-1?normal(p,points[i+1]):a;
  const m=half/(1+a[0]*b[0]+a[1]*b[1]);
  for(const [k,sign] of [[0,1],[1,-1]])sides[k].push([p[0]+sign*m*(a[0]+b[0]),p[1]+sign*m*(a[1]+b[1])]);
 }
 return [...sides[0],...sides[1].reverse()];
}

function ellipse([x,z],rx,rz,angle){
 const c=Math.cos(angle),s=Math.sin(angle);
 return Array.from({length:24},(_,i)=>{
  const a=i*Math.PI/12,u=rx*Math.cos(a),v=rz*Math.sin(a);
  return [x+u*c+v*s,z-u*s+v*c];
 });
}

export function villageBlockout(lot,anchors,frontDistance,ctx,rnd,fronts=[]){
 const polygon=lot.poly,groups=[],blocks=fronts.slice(),lanes=[],platforms=[],banks=[],groves=[];
 const allowed=ctx.allowed||(()=>true);
 const settlement=lot.model?.layout==='settlement',area=polygonArea(polygon);
 const target=settlement?Math.ceil(area/16500):Math.min(3,Math.max(1,Math.round(area/26000)));
 const sites=anchors.map(p=>({...p,rank:frontDistance(p.x,p.z)+rnd()*24})).sort((a,b)=>a.rank-b.rank);
 const typeOffset=Math.floor(rnd()*clusters.length);
 const isClear=(shape,center,radius,margin=.3)=>allowed(...center,radius)&&polygonContains(polygon,shape,margin);
 const laneInside=(shape,line,width)=>polygonContains(polygon,shape,.4)&&line.slice(1).every((p,i)=>{
  const a=line[i],n=Math.ceil(distance(a,p)/3);
  return Array.from({length:n+1},(_,k)=>k/n).every(t=>allowed(a[0]+(p[0]-a[0])*t,a[1]+(p[1]-a[1])*t,width*.75+.4));
 });

 function fit(cluster,anchor,angle,mirror){
  const c=Math.cos(angle),s=Math.sin(angle);
  const world=([x,z])=>[anchor.x+x*c+z*mirror*s,anchor.z-x*s+z*mirror*c];
  const roads=[];
  for(const [width,track] of cluster.lanes){
   const line=track.map(world),shape=laneOutline(line,width);
   const clear=laneInside(shape,line,width)&&![...lanes,...platforms,...blocks].some(other=>villageOverlap(shape,other.shape));
   if(clear)roads.push({shape,line,width});
   else if(!roads.length)return null;
  }
  const homes=[];
  for(const [u,v,w,d,turn,h] of cluster.blocks){
   const [x,z]=world([u,v]),house={x,z,w,d,angle:angle+turn*Math.PI/180*mirror,h};
   const shape=rectangle(house),margin=rectangle(house,.45);
   if(!isClear(margin,[x,z],Math.hypot(w,d)/2+.45)
       ||[...lanes,...roads,...blocks,...homes].some(other=>villageOverlap(margin,other.shape)))continue;
   homes.push({...house,shape});
  }
  const benches=cluster.platforms.flatMap(([points,rise])=>{
   const shape=points.map(world),center=world(mid(points[0],points[2]));
   const radius=Math.max(...shape.map(p=>distance(center,p)));
   if(!isClear(shape,center,radius)||[...lanes,...roads,...platforms].some(other=>villageOverlap(shape,other.shape)))return [];
   return [{shape,rise}];
  });
  if(!benches.length)return null;
  const hills=cluster.banks.flatMap(([u,v,rx,rz,rise])=>{
   const center=world([u,v]);
   const scale=[1,.75,.55].find(k=>isClear(ellipse(center,rx*k,rz*k,angle),center,Math.max(rx,rz)*k));
   return scale?[{x:center[0],z:center[1],rx:rx*scale,rz:rz*scale,angle,rise:rise*scale}]:[];
  });
  if(!hills.length)return null;
  return {homes,roads,benches,hills,planting:cluster.groves.map(([u,v,radius])=>({center:world([u,v]),radius}))};
 }

 for(let group=0;group<target;group++){
  let best=null;
  const eligible=sites.filter(p=>groups.every(q=>Math.hypot(p.x-q.x,p.z-q.z)>(settlement?50:61)));
  const order=area<16000?[2,1,0]:[(typeOffset+group)%3,(typeOffset+group+1)%3,(typeOffset+group+2)%3];
  const mirror=rnd()<.5?-1:1,jitter=(rnd()-.5)*.42;
  scan: for(const anchor of eligible.slice(0,85)){
   for(const type of order)for(const turn of [jitter,jitter+Math.PI,jitter+Math.PI/2,jitter-Math.PI/2]){
    const attempt=fit(clusters[type],anchor,anchor.angle+turn,mirror);
    if(!attempt)continue;
    if(!best||attempt.homes.length>best.layout.homes.length)best={anchor,layout:attempt};
    if(attempt.homes.length>=Math.min(13,clusters[type].blocks.length-1))break scan;
   }
  }
  if(!best||best.layout.homes.length<5)break;
  const {homes,roads,benches,hills,planting}=best.layout;
  groups.push({...best.anchor,roads});
  blocks.push(...homes);lanes.push(...roads);platforms.push(...benches);banks.push(...hills);groves.push(...planting);
 }

 // Join adjacent compounds where an alley can pass through the space between them.
 const ends=group=>group.roads.flatMap(({line})=>[line[0],line.at(-1)]);
 for(const [i,group] of groups.entries()){
  const pairs=ends(group).flatMap(a=>groups.slice(0,i).flatMap(previous=>ends(previous).map(b=>[a,b,distance(a,b)])));
  for(const [a,b,run] of pairs.filter(p=>p[2]>4&&p[2]<59).sort((p,q)=>p[2]-q[2])){
   const [mx,mz]=mid(a,b),offset=Math.min(run*.11,4),nx=(b[1]-a[1])/run,nz=(a[0]-b[0])/run,width=2.1;
   const link=[offset,-offset,0].map(k=>[a,[mx+nx*k,mz+nz*k],b]).find(line=>{
    const shape=laneOutline(line,width);
    return laneInside(shape,line,width)&&![...blocks,...platforms].some(other=>villageOverlap(shape,other.shape));
   });
   if(link){lanes.push({shape:laneOutline(link,width),line:link,width});break;}
  }
 }

 // Short ramps use a clear edge of a terrace and the closest reachable lane.
 const ramps=[];
 for(const platform of platforms){
  const candidates=[];
  for(const [a,b] of edges(platform.shape))for(const fraction of [.24,.5,.76]){
   const end=[a[0]+(b[0]-a[0])*fraction,a[1]+(b[1]-a[1])*fraction];
   for(const lane of lanes)for(let k=1;k<lane.line.length;k++){
    const u=lane.line[k-1],v=lane.line[k],dx=v[0]-u[0],dz=v[1]-u[1],span=dx*dx+dz*dz;
    const t=Math.max(0,Math.min(1,((end[0]-u[0])*dx+(end[1]-u[1])*dz)/span));
    const start=[u[0]+t*dx,u[1]+t*dz],run=distance(start,end);
    if(run>=4.5&&run<=20)candidates.push({end,start,run});
   }
  }
  for(const {start,end} of candidates.sort((a,b)=>a.run-b.run)){
   const outside=mid(start,end),shape=laneOutline([start,end],1.45);
   if(pointInPolygon(outside,platform.shape)||!isClear(shape,outside,distance(start,end)/2+1)
       ||[...blocks,...platforms.filter(p=>p!==platform)].some(other=>villageOverlap(shape,other.shape)))continue;
   ramps.push({shape,start,end,platform});
   break;
  }
 }

 const trees=[],low=ctx.allowedLow||allowed;
 for(const shrub of [false,true])for(const {center,radius} of groves)for(let i=0;i<25;i++){
  const angle=rnd()*Math.PI*2,r=Math.sqrt(rnd())*radius*1.17;
  const x=center[0]+Math.cos(angle)*r,z=center[1]+Math.sin(angle)*r;
  const s=shrub?.3+rnd()*.36:.72+rnd()*.9,crown=s*2.6+.5;
  if(!low(x,z,crown)||!pointInPolygon([x,z],polygon)||boundaryDistance([x,z],polygon)<crown
       ||trees.some(t=>Math.hypot(t.x-x,t.z-z)<(t.s+s)*(t.shrub===shrub?2.05:1.18))
       ||[...lanes,...platforms,...ramps].some(({shape})=>pointInPolygon([x,z],shape)||boundaryDistance([x,z],shape)<=crown)
       ||blocks.some(({shape})=>pointInPolygon([x,z],shape)||boundaryDistance([x,z],shape)<=crown+1))continue;
  trees.push({x,z,s,shrub});
 }
 return {blocks,lanes,platforms,banks,ramps,trees};
}

// Keep the original compound pass intact, then settle the larger green gaps around it.
export function villageInfill(lot,original,anchors,ctx,rnd){
 const polygon=lot.poly,blocks=[],lanes=[],banks=[],lawns=[],trees=[];
 const settlement=lot.model?.layout==='settlement';
 const allowed=ctx.allowed||(()=>true),low=ctx.allowedLow||allowed;
 const reserved=[...original.blocks,...original.lanes,...original.platforms,...original.ramps].map(o=>o.shape);
 const bounds=new WeakMap();
 const extent=shape=>{
  if(!bounds.has(shape))bounds.set(shape,[
   Math.min(...shape.map(p=>p[0])),Math.min(...shape.map(p=>p[1])),
   Math.max(...shape.map(p=>p[0])),Math.max(...shape.map(p=>p[1])),
  ]);
  return bounds.get(shape);
 };
 const intersects=(a,b)=>{
  const [l,t,r,d]=extent(a),[x,z,u,v]=extent(b);
  return l<u&&r>x&&t<v&&d>z&&villageOverlap(a,b);
 };
 const cutsTrees=(shape,cushion=0)=>original.trees.some(t=>{
  const [x,z,u,v]=extent(shape),r=t.s*2.6+.5+cushion;
  return t.x+r>x&&t.x-r<u&&t.z+r>z&&t.z-r<v&&circleIntersects(t.x,t.z,r,shape);
 });
 const clearRoad=(shape,line,width)=>polygonContains(polygon,shape,.4)&&line.slice(1).every((end,i)=>{
  const start=line[i],steps=Math.ceil(distance(start,end)/3);
  for(let k=0;k<=steps;k++){
   const t=k/steps;
   if(!allowed(start[0]+(end[0]-start[0])*t,start[1]+(end[1]-start[1])*t,width*.75+.4))return false;
  }
  return true;
 });

 function fit(template,anchor,angle,mirror,scale){
  const c=Math.cos(angle),s=Math.sin(angle);
  const world=([x,z])=>[anchor.x+scale*(x*c+z*mirror*s),anchor.z+scale*(-x*s+z*mirror*c)];
  const lawn=template.lawn.map(world);
  if(reserved.some(b=>intersects(lawn,b))||!polygonContains(polygon,lawn,.55))return null;
  const reach=Math.max(...lawn.map(p=>distance([anchor.x,anchor.z],p)));
  if(!allowed(anchor.x,anchor.z,reach))return null;

  const roads=[];
  for(const [width,points] of template.lanes){
   const line=points.map(world),shape=laneOutline(line,width);
   if(reserved.some(b=>intersects(shape,b))||cutsTrees(shape)||intersects(shape,lawn)||!clearRoad(shape,line,width)){
    if(!roads.length)return null;
   }else roads.push({shape,line,width});
  }
  if(roads.length<2)return null;

  const homes=[],closed=[lawn,...reserved,...roads.map(r=>r.shape)];
  for(const [u,v,width,depth,turn,h] of template.blocks){
   const [x,z]=world([u,v]),w=width*scale,d=depth*scale;
   const house={x,z,w,d,angle:angle+turn*Math.PI/180*mirror,h},shape=rectangle(house),margin=rectangle(house,.4);
   if(closed.some(b=>intersects(b,margin))||cutsTrees(margin,1)||!polygonContains(polygon,margin,.25)
      ||!allowed(x,z,Math.hypot(w,d)/2+.45))continue;
   homes.push({...house,shape});closed.push(shape);
  }

  const [bu,bv,rx,rz,rise]=template.bank,center=world([bu,bv]);
  const bankShape=ellipse(center,rx*scale,rz*scale,angle);
  const bank=polygonContains(polygon,bankShape,.3)&&!reserved.some(b=>intersects(b,bankShape))&&!cutsTrees(bankShape)&&
   allowed(...center,Math.max(rx,rz)*scale)?{x:center[0],z:center[1],rx:rx*scale,rz:rz*scale,angle,rise}:null;

  return {lawn,homes,roads,bank,groves:template.groves.map(([x,z,r])=>({center:world([x,z]),radius:r*scale}))};
 }

 const originalHomes=original.blocks.map(b=>[b.x,b.z]),area=polygonArea(polygon);
 const target=settlement?Math.ceil(area/4900):Math.min(5,Math.max(1,Math.round(area/18500))),groups=[];
 const sites=anchors.map(p=>({...p,noise:rnd()*17}));
 for(let i=0;i<target;i++){
  const occupied=[...originalHomes,...blocks.map(b=>[b.x,b.z])];
  const options=sites.flatMap(site=>{
   const p=[site.x,site.z],gap=Math.min(...occupied.map(q=>distance(p,q)));
   if(gap<=(settlement?18:24)||groups.some(q=>distance(p,q.center)<=(settlement?32:45)))return [];
   const rank=settlement?-Math.min(gap,90)+site.noise*.65:Math.abs(gap-47)+site.noise;
   return [{site,rank}];
  }).sort((a,b)=>a.rank-b.rank);
  const mirror=rnd()<.5?-1:1,jitter=(rnd()-.5)*.49;
  const order=area<16000?[2,1,0]:i%2?[1,0,2]:[0,1,2];
  let best;
  scan:for(const {site} of options.slice(0,settlement?120:54)){
   for(const k of order)for(const turn of [0,Math.PI,Math.PI/2,-Math.PI/2]){
    const trial=fit(infillPlans[k],site,site.angle+turn+jitter,mirror,settlement||area<16000?.87:1);
    if(!trial)continue;
    const score=trial.homes.length+(trial.bank ? .4 : 0);
    if(!best||score>best.score)best={trial,site,score};
    if(trial.homes.length>=(area<16000?7:11))break scan;
   }
  }
  if(!best||best.trial.homes.length<4)break;
  const {trial,site}=best;
  blocks.push(...trial.homes);lanes.push(...trial.roads);
  lawns.push(trial.lawn);
  if(trial.bank)banks.push(trial.bank);
  reserved.push(trial.lawn,...[...trial.homes,...trial.roads].map(o=>o.shape));
  groups.push({center:[site.x,site.z],...trial});
 }

 // Put a lane through the gap between compounds where a short approach fits.
 const ends=roads=>roads.flatMap(({line})=>[line[0],line.at(-1)]);
 const connected=[...original.lanes];
 for(const group of groups){
  const pairs=ends(group.roads).flatMap(a=>ends(connected).map(b=>({a,b,run:distance(a,b)})));
  for(const {a,b,run} of pairs.filter(p=>p.run>=3&&p.run<=(settlement?72:52)).sort((p,q)=>p.run-q.run)){
   const m=mid(a,b),offset=Math.min(run*.1,3),nx=(b[1]-a[1])/run,nz=(a[0]-b[0])/run;
   const width=2.1;
   const shapes=[offset,-offset,0].map(k=>{
    const line=[a,[m[0]+nx*k,m[1]+nz*k],b];return {line,shape:laneOutline(line,width),width};
   });
   const link=shapes.find(({shape,line})=>!cutsTrees(shape)&&clearRoad(shape,line,width)&&
    ![...original.blocks,...original.platforms,...original.ramps,...blocks].some(o=>intersects(o.shape,shape))&&
    !lawns.some(lawn=>intersects(lawn,shape)));
   if(link){lanes.push(link);connected.push(link);break;}
  }
  connected.push(...group.roads);
 }

 const hard=[...original.lanes,...original.platforms,...original.ramps,...lanes].map(o=>o.shape);
 const homes=[...original.blocks,...blocks].map(o=>o.shape);
 // Favour trees along the lawn edges and leave a grass opening through the middle.
 for(const group of groups)for(const shrub of [false,true]){
  for(const {center,radius} of group.groves)for(let i=0;i<16;i++){
   const a=rnd()*Math.PI*2,r=radius*Math.sqrt(rnd()),x=center[0]+Math.cos(a)*r,z=center[1]+Math.sin(a)*r;
   const s=shrub?.33+rnd()*.30:.78+rnd()*.70,crown=s*2.6+.5;
   if(!pointInPolygon([x,z],polygon)||boundaryDistance([x,z],polygon)<crown||
    [...original.trees,...trees].some(t=>Math.hypot(t.x-x,t.z-z)<(t.s+s)*(t.shrub===shrub?2.0:1.16))||
    hard.some(shape=>circleIntersects(x,z,crown,shape))||homes.some(shape=>circleIntersects(x,z,crown+1,shape))||
    !low(x,z,crown))continue;
   trees.push({x,z,s,shrub});
  }
 }
 return {blocks,lanes,banks,lawns,trees};
}
