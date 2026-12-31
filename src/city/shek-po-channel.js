import * as T from 'three';
import {pointInPolygon} from '../lots/wand.js';
import survey from './marked-road-survey.json' with {type:'json'};

export const shekPoChannel=survey.channel;
const points=shekPoChannel.flat();
export const SHEK_PO_BOUNDS=new T.Box3(
 new T.Vector3(Math.min(...points.map(([x])=>x)),-Infinity,Math.min(...points.map(([,z])=>z))),
 new T.Vector3(Math.max(...points.map(([x])=>x)),Infinity,Math.max(...points.map(([,z])=>z)))
);
export function inShekPoChannel(x,z){
 const {min,max}=SHEK_PO_BOUNDS;
 return x>=min.x&&x<=max.x&&z>=min.z&&z<=max.z&&shekPoChannel.some(ring=>pointInPolygon([x,z],ring));
}
const waterLevel=z=>-6.24+(z+3240)*.00067;
export function shekPoExcavation(x,z,y){
 return inShekPoChannel(x,z)?Math.min(y,waterLevel(z)-1.3):y;
}

export function buildShekPoChannel(roads,materials){
 const root=new T.Group();
 root.name='Shek Po Channel';
 const water=new T.MeshStandardMaterial({color:0x427d86,roughness:.32,side:T.DoubleSide});
 for(const ring of shekPoChannel){
  const contour=ring.map(([x,z])=>new T.Vector2(x,z));
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(ring.flatMap(([x,z])=>[x,waterLevel(z),z]),3));
  geo.setIndex(T.ShapeUtils.triangulateShape(contour,[]).flatMap(([a,b,c])=>[a,c,b]));
  geo.computeVertexNormals();
  const mesh=new T.Mesh(geo,water);
  mesh.name='Shek Po Channel water';
  root.add(mesh);
 }
 const crossing=roads.find(({r})=>r.id==='city-d2-link');
 if(crossing){
  const {F,P}=crossing,wet=F.findIndex(f=>inShekPoChannel(f.x,f.z));
  if(wet>=0){
   let bank=wet+1;
   while(bank<F.length&&inShekPoChannel(F[bank].x,F[bank].z))bank++;
   const run=F.slice(Math.max(0,wet-3),bank+3),width=P.carriageway*.5+P.footpath+.18;
   for(const side of [-1,1]){
    const xyz=[];
    for(const [i,a] of run.slice(0,-1).entries()){
     const b=run[i+1];
     const edge=(f,offset,y)=>[f.x+f.lx*(side*width+offset),f.y+y,f.z+f.lz*(side*width+offset)];
     const quad=(a,b,c,d)=>xyz.push(...a,...b,...c,...a,...c,...d);
     quad(edge(a,0,-.95),edge(b,0,-.95),edge(b,0,1.03),edge(a,0,1.03));
     quad(edge(a,-side*.26,.17),edge(b,-side*.26,.17),edge(b,-side*.26,1.03),edge(a,-side*.26,1.03));
     quad(edge(a,0,1.03),edge(b,0,1.03),edge(b,-side*.26,1.03),edge(a,-side*.26,1.03));
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
    geo.computeVertexNormals();
    const concrete=materials.concrete.clone();
    concrete.side=T.DoubleSide;
    const mesh=new T.Mesh(geo,concrete);
    mesh.name='Ping Ha Road bridge parapet';
    root.add(mesh);
   }
  }
 }
 return root;
}
