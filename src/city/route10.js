import * as T from 'three';
import {surfaceSampler} from '../street/network.js';

// West/east carriageway centres and survey deck levels along the retained
// Hung Shui Kiu viaduct. The edges stay inside the original parapets.
const sections=[
 [346,-73.5,-53.1,27.5,27.3,5.25], [285,-118.5,-81.5,26.6,26.1,6.2],
 [220,-152,-122,25.9,25.45,6.6], [146,-194,-170.8,25.0,24.85,6.6],
 [45,-250,-226,24.1,24.05,6.55], [-40,-296,-271,23.4,23.45,6.6],
 [-140,-346,-325,23.2,22.75,6.6], [-240,-389,-369,22.8,22.2,6.4],
 [-342,-420,-402,23.45,22.9,6.35], [-440,-437,-417,24.1,23.45,6.35],
 [-540,-443,-426,24.85,24.35,6.35], [-650,-436,-419,25.55,25.0,6.35],
 [-735,-421,-403,26.15,25.55,6.4], [-783,-410,-393,26.45,25.9,6.3],
 [-819,-404,-372.5,24.55,26.35,5.0], [-875,-381,-357,24.8,26.6,4.6],
 [-942,-350,-326,25.15,25.0,4.3], [-1030,-303,-280,25.35,25.95,4.2],
 [-1115,-263,-241,25.65,26.2,4.15], [-1195,-232,-210,25.2,25.7,4.15],
 [-1238,-213,-197,26.9,27.25,6], [-1335,-187,-168.5,25.35,25.8,6.55],
 [-1465,-161,-144.5,22.35,22.65,6.45], [-1600,-136,-120,19.4,19.4,6.4],
 [-1650,-135.2,-119.8,18.95,18.95,6.3], [-1740,-117,-102,18.3,18.3,6.3],
 [-1850,-100,-84.3,17.81,17.81,6.35], [-1930,-113,-97,16.96,16.96,6.35],
 [-2000,-134,-117,16.79,16.79,6.35], [-2100,-176,-159,17.5,17.5,6.4],
 [-2150,-203,-184,18.05,18.48,6.4], [-2240,-260,-241,18.7,19.1,6.45],
 [-2350,-344,-323,19.6,20.05,6.5], [-2440,-444,-414,20.6,20.9,6.5],
 [-2510,-504,-475,22.75,22.65,6.5], [-2550,-558,-536,24.55,24.55,6.5],
 [-2590,-640,-607,26.95,27.15,6.5], [-2635,-782,-736,30.95,30.3,6.5],
 [-2690,-890,-860,31.95,30.7,6.5], [-2750,-959,-938,32.28,31.2,6.5]
];
const paths=[1,2].map(side=>{
 const path=new T.CatmullRomCurve3(sections.map(row=>new T.Vector3(row[side],row[side+2],row[0])));
 path.arcLengthDivisions=1600;
 return path;
});
const mix=T.MathUtils.lerp;
const laneOffsets=[-2/3,0,2/3];
export const route10Spawn=paths[0].getPointAt(.52);

export function buildRoute10Carriageways(infrastructure,materials){
 const deck=[];
 for(const mesh of infrastructure.children){
  if(mesh.userData.category!=='highway')continue;
  const g=mesh.geometry,p=g.attributes.position,ix=g.index,indices=[];
  const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3();
  for(let i=0;i<ix.count;i+=3){
   const j=ix.getX(i),k=ix.getX(i+1),l=ix.getX(i+2);
   a.fromBufferAttribute(p,j);b.fromBufferAttribute(p,k).sub(a);c.fromBufferAttribute(p,l).sub(a);
   b.cross(c);
   if(Math.abs(b.y)>.85*b.length())indices.push(j,k,l);
  }
  deck.push({geometry:new T.BufferGeometry().setAttribute('position',p).setIndex(indices)});
 }
 const survey=surfaceSampler(deck),root=new T.Group();
 root.name='Route 10 · playable carriageways';
 const roadMeshes=[],roadLanes=[];
 for(const [side,path] of paths.entries()){
  const length=path.getLength(),count=Math.ceil(length/3);
  const rows=Array.from({length:count+1},(_,i)=>{
   const p=path.getPointAt(i/count),t=path.getTangentAt(i/count),index=sections.findIndex(row=>row[0]<=p.z);
   const j=Math.max(1,index<0?sections.length-1:index),a=sections[j-1],b=sections[j];
   const half=mix(a[5],b[5],T.MathUtils.clamp((a[0]-p.z)/(a[0]-b[0]),0,1));
   const lx=t.z/Math.hypot(t.x,t.z),lz=-t.x/Math.hypot(t.x,t.z);
   const height=lat=>{
    const hit=survey(p.x+lx*lat,p.z+lz*lat);
    return hit!==null&&Math.abs(hit-p.y)<.55?hit+.07:p.y+.16;
   };
   const measured=[height(-half*.82),height(0),height(half*.82)];
   return {p,lx,lz,half,measured};
  });
  const sample=(i,lat)=>{
   const {p,lx,lz,half}=rows[i];
   const y=rows.slice(Math.max(0,i-2),i+3).reduce((sum,row,_,window)=>{
    const [left,centre,right]=row.measured,edge=lat<0?left:right;
    return sum+(mix(centre,edge,Math.abs(lat))-row.p.y)/window.length;
   },p.y);
   return {x:p.x+lx*lat*half,y,z:p.z+lz*lat*half};
  };
  function strip(geometry,left,right,start,end,lift){
   for(let i=start;i<end;i++){
    const quad=[sample(i,left),sample(i,right),sample(i+1,left),sample(i+1,right)];
    for(const k of [0,2,1,1,2,3]){
     const {x,y,z}=quad[k];geometry.pos.push(x,y+lift,z);geometry.uv.push(x/5,z/5);
    }
   }
  }
  function mesh(name,geometry,material){
   const g=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(geometry.pos,3));
   g.setAttribute('uv',new T.Float32BufferAttribute(geometry.uv,2));g.computeVertexNormals();
   const surface=new T.Mesh(g,material);surface.name=name;surface.receiveShadow=true;root.add(surface);
   return surface;
  }
  for(let i=0;i<count;i+=100){
   const end=Math.min(count,i+100),road={pos:[],uv:[]},markings={pos:[],uv:[]};
   strip(road,-1,1,i,end,0);
   for(const lat of [-.955,.955])strip(markings,lat-.009,lat+.009,i,end,.018);
   for(const lat of [-1/3,1/3])for(let d=i+(4-i%4)%4;d<end;d+=4)
    strip(markings,lat-.009,lat+.009,d,Math.min(end,d+1),.02);
   roadMeshes.push(mesh('Route 10 carriageway',road,materials.road));
   mesh('Route 10 lane lines',markings,materials.white);
  }
  for(const lat of laneOffsets){
   const pts=rows.map((_,i)=>sample(i,lat));
   roadLanes.push({kind:'lane',pts:side?pts.reverse():pts});
  }
 }
 return {root,height:surfaceSampler(roadMeshes),roadLanes};
}

export function seatRoute10Piers(infrastructure,groundHeight){
 let adjusted=0;
 for(const mesh of infrastructure.children){
  if(mesh.userData.category!=='highway'||mesh.geometry.hasAttribute('uv'))continue;
  const g=mesh.geometry,p=g.attributes.position,ix=g.index;
  // Weld coincident vertices for component bounds without changing the survey indices.
  const keys=new Map(),parent=[],vertices=[];
  function group(i){
   while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}
   return i;
  }
  for(let i=0;i<p.count;i++){
   const key=[p.getX(i),p.getY(i),p.getZ(i)].map(v=>Math.round(v*100)).join(',');
   if(!keys.has(key)){keys.set(key,parent.length);parent.push(parent.length);}
   vertices.push(keys.get(key));
  }
  for(let i=0;i<ix.count;i+=3){
   const first=group(vertices[ix.getX(i)]);
   for(let k=1;k<=2;k++)parent[group(vertices[ix.getX(i+k)])]=first;
  }
  const components=new Map();
  for(let i=0;i<p.count;i++){
   const id=group(vertices[i]);
   if(!components.has(id))components.set(id,{box:new T.Box3(),vertices:[]});
   const part=components.get(id);
   part.vertices.push(i);part.box.expandByPoint(new T.Vector3().fromBufferAttribute(p,i));
  }
  let changed=false;
  for(const {box:{min,max},vertices:part} of components.values()){
   const dx=max.x-min.x,dz=max.z-min.z;
   if(dx<1.3||dz<1.3||dx>7.5||dz>7.5||max.y-min.y<2.5)continue;
   const x=(min.x+max.x)/2,z=(min.z+max.z)/2;
   const base=groundHeight(x,z);
   if(!Number.isFinite(base)||min.y<base+.12)continue;
   for(const i of part){
    const fraction=1-T.MathUtils.smoothstep(p.getY(i),min.y,min.y+.75);
    p.setY(i,p.getY(i)+(base-.25-min.y)*fraction);
   }
   adjusted++;changed=true;
  }
  if(changed){p.needsUpdate=true;g.computeBoundingBox();g.computeBoundingSphere();}
 }
 return adjusted;
}
