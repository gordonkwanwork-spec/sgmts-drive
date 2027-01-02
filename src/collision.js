import * as T from 'three';
import {computeBoundsTree,acceleratedRaycast} from 'three-mesh-bvh';

// Real-geometry collision for the walking driver and third-person cameras: BVH raycasts against solid meshes.
T.BufferGeometry.prototype.computeBoundsTree=computeBoundsTree;T.Mesh.prototype.raycast=acceleratedRaycast;
const SOFT=/vegetation|foliage|leaf|grass|meadow|fern|shrub|flower|illumination|spill|LED|guidance|marking|zebra|contact shadow|ramp trucks|hk-modern-detail/i;
const ray=new T.Raycaster(),sphere=new T.Sphere(),matrix=new T.Matrix4();ray.firstHitOnly=true;ray.layers.enableAll();// what a phone leaves undrawn is still solid
let moving=new Map();const grid=new Map(),CELL=40,key=(i,j)=>i*100003+j;

const shown=o=>{for(;o;o=o.parent)if(!o.visible)return false;return true;};
function worldSphere(m){
 const s=m.isInstancedMesh?(m.boundingSphere||(m.computeBoundingSphere(),m.boundingSphere)):(m.geometry.boundingSphere||(m.geometry.computeBoundingSphere(),m.geometry.boundingSphere));
 return sphere.copy(s).applyMatrix4(m.matrixWorld);
}

// Everything under `skip` (people, bikes, sky) is walk-through; so is planting and ground paint.
export function collectSolids(scene,skip){
 const soft=new Set();for(const root of skip)root?.traverse(n=>soft.add(n));
 moving.clear();grid.clear();const geometries=new Set();
 for(const top of scene.children)addSolidRoot(top,soft,geometries);
 // Build acceleration trees in idle time; a query builds any tree it still needs.
 // Touch devices keep acceleration trees for queried streets only. Without an idle
 // scheduler, nearby() also builds them when a real walking or camera query needs one.
 if(globalThis.matchMedia?.('(pointer:coarse)').matches||!window.requestIdleCallback)return geometries.size;
 // A single large survey mesh can overrun an idle slot. Prepare only small
 // meshes ahead of time and let nearby() build the larger ones when needed.
 const queue=[...geometries].filter(g=>(g.index?.count??g.attributes.position.count)<=12000);
 const work=deadline=>{
  const end=performance.now()+2;
  while(queue.length&&deadline.timeRemaining()>2&&performance.now()<end){
   const geometry=queue.pop();
   if(!geometry.boundsTree)geometry.computeBoundsTree();
  }
  if(queue.length)window.requestIdleCallback(work);
 };
 if(queue.length)window.requestIdleCallback(work);
 return geometries.size;
}

export function addSolidRoot(top,soft,geometries){
 top.traverse(m=>{
  if(!m.isMesh||m.userData.tramAdvertFilm||soft?.has(m)||SOFT.test(m.name)||SOFT.test(m.parent?.name||''))return;
  m.userData.owner=top;geometries?.add(m.geometry);
  // Static meshes go in a 40 m grid by world sphere; moving vehicles are tested every query.
  m.updateWorldMatrix(true,false);
  if(m.matrixAutoUpdate){if(!moving.has(top))moving.set(top,{meshes:[],local:null,inverse:top.matrixWorld.clone().invert()});const v=moving.get(top),local=worldSphere(m).clone().applyMatrix4(v.inverse);v.meshes.push(m);v.local=v.local?v.local.union(local):local;return;}
  const s=m.userData.sphere=worldSphere(m).clone();
  for(let i=Math.floor((s.center.x-s.radius)/CELL);i<=Math.floor((s.center.x+s.radius)/CELL);i++)for(let j=Math.floor((s.center.z-s.radius)/CELL);j<=Math.floor((s.center.z+s.radius)/CELL);j++){const k=key(i,j);if(!grid.has(k))grid.set(k,[]);grid.get(k).push(m);}
 });
}

// Solid meshes whose bounds reach within `radius` of `centre`; `ignore` holds top-level groups to pass through.
export function nearby(centre,radius,ignore=[]){
 const found=new Set();
 for(let i=Math.floor((centre.x-radius)/CELL);i<=Math.floor((centre.x+radius)/CELL);i++)for(let j=Math.floor((centre.z-radius)/CELL);j<=Math.floor((centre.z+radius)/CELL);j++)for(const m of grid.get(key(i,j))||[])if(m.userData.sphere.distanceToPoint(centre)<radius)found.add(m);
 // Moving groups (vehicles, trains) are culled by one sphere each before testing their meshes.
 for(const [top,v] of moving)if(sphere.copy(v.local).applyMatrix4(top.matrixWorld).distanceToPoint(centre)<radius)for(const m of v.meshes)if(worldSphere(m).distanceToPoint(centre)<radius)found.add(m);
 const list=[...found].filter(m=>!ignore.includes(m.userData.owner)&&shown(m));
 for(const m of list)if(!m.geometry.boundsTree)m.geometry.computeBoundsTree();
 return list;
}

// A mesh is searched through a tree, and building one takes up to a few hundredths of a second: met unprepared, each is a hitch on the move. Builds
// those round `centre` before the camera or a walker gets there, the smallest first: one a call, or all of them behind a loading screen.
export function prepareNear(centre,radius,all=false){
 const todo=new Set();
 for(let i=Math.floor((centre.x-radius)/CELL);i<=Math.floor((centre.x+radius)/CELL);i++)for(let j=Math.floor((centre.z-radius)/CELL);j<=Math.floor((centre.z+radius)/CELL);j++)for(const m of grid.get(key(i,j))||[])if(!m.geometry.boundsTree&&m.userData.sphere.distanceToPoint(centre)<radius)todo.add(m.geometry);
 const size=g=>(g.index??g.attributes.position).count,list=[...todo].sort((a,b)=>size(a)-size(b));
 for(const g of all?list:list.slice(0,1))g.computeBoundsTree();return list.length;
}

// A fence or a row of lamps is one mesh of up to 1,200 copies, and three tests every copy: half the frame on a phone, for the chase camera alone.
// Only the copies whose sphere the ray passes through are worth it. The answer is the same.
const copy=new T.Mesh(),copies=new WeakMap();
function spheresOf(m){
 let c=copies.get(m);if(c&&c.version===m.instanceMatrix.version&&c.count===m.count)return c.at;
 if(!m.geometry.boundingSphere)m.geometry.computeBoundingSphere();
 const at=new Float32Array(m.count*4);
 for(let i=0;i<m.count;i++){m.getMatrixAt(i,matrix);sphere.copy(m.geometry.boundingSphere).applyMatrix4(matrix.premultiply(m.matrixWorld));at.set([sphere.center.x,sphere.center.y,sphere.center.z,sphere.radius+.01],i*4);}
 copies.set(m,{version:m.instanceMatrix.version,count:m.count,at});return at;
}
export function castAll(list){
 const hits=[],{origin:o,direction:d}=ray.ray;
 for(const m of list){
  if(!m.isInstancedMesh||m.matrixAutoUpdate){ray.intersectObject(m,false,hits);continue;}
  const at=spheresOf(m);
  for(let i=0;i<at.length;i+=4){
   const x=at[i]-o.x,y=at[i+1]-o.y,z=at[i+2]-o.z,r=at[i+3],t=Math.max(0,Math.min(ray.far,x*d.x+y*d.y+z*d.z));
   if((x-t*d.x)**2+(y-t*d.y)**2+(z-t*d.z)**2>r*r)continue;
   copy.geometry=m.geometry;copy.material=m.material;m.getMatrixAt(i/4,matrix);copy.matrixWorld.multiplyMatrices(m.matrixWorld,matrix);
   const n=hits.length;ray.intersectObject(copy,false,hits);for(let k=n;k<hits.length;k++){hits[k].instanceId=i/4;hits[k].object=m;}
  }
 }
 return hits;
}

// Nearest solid hit along a ray: {distance, normal (world)} or null.
export function castSolid(origin,dir,far,ignore=[],candidates=nearby(origin,far,ignore)){
 ray.set(origin,dir);ray.far=far;
 const hit=castAll(candidates).sort((a,b)=>a.distance-b.distance)[0];
 if(!hit)return null;
 const normal=hit.face?hit.face.normal.clone():dir.clone().negate();
 if(hit.instanceId!==undefined){hit.object.getMatrixAt(hit.instanceId,matrix);normal.transformDirection(matrix);}
 return {distance:hit.distance,normal:normal.transformDirection(hit.object.matrixWorld),object:hit.object};
}

// Walking move against walls: cast at shin, waist and head height; slide along the wall instead of stopping dead.
const HEIGHTS=[.45,1.1,1.65],RADIUS=.35;
export function wallSlide(p,dx,dz){
 for(let attempt=0;attempt<2;attempt++){
  const len=Math.hypot(dx,dz);if(len<1e-6)return {x:0,z:0,hit:attempt>0};
  const dir=new T.Vector3(dx/len,0,dz/len),near=nearby(new T.Vector3(p.x,p.y+1,p.z),len+RADIUS+1);let hit=null;
  for(const h of HEIGHTS){const r=castSolid(new T.Vector3(p.x,p.y+h,p.z),dir,len+RADIUS,[],near);if(r&&(!hit||r.distance<hit.distance))hit=r;}
  if(!hit)return {x:dx,z:dz,hit:attempt>0};
  const n=hit.normal.setY(0);if(n.lengthSq()<1e-4)return {x:0,z:0,hit:true};n.normalize();if(n.dot(dir)>0)n.negate();
  const into=dx*n.x+dz*n.z;dx-=n.x*into;dz-=n.z*into;
 }
 return {x:0,z:0,hit:true};
}

// Third-person camera: never behind a wall. `ahead` is where a vehicle will be in a moment: the camera starts easing in for what is in the way there,
// instead of snapping when it arrives (under the viaduct after A1 it dropped 2.6 m in one frame, which felt like a bump). Eases back out.
let reach=Infinity,pull=0,here=0,later=0,looked=0;
export function clearView(focus,camera,ignore,dt,ahead=null){
 const offset=camera.clone().sub(focus),len=offset.length();if(len<.01)return camera;
 const dir=offset.divideScalar(len),free=from=>{const hit=castSolid(from,dir,len+.35,ignore);return hit?Math.max(.5,hit.distance-.35):len;};
 // One look every second frame, in turns; the spring hides the wait.
 const both=!ahead||!Number.isFinite(reach)||dt>.07;looked=dt>.02?looked&2?0:2:(looked+1)%4;/* a slow phone takes turns as well, or it would be slower still */if(both||looked===0)here=free(focus);if(ahead&&(both||looked===2))later=free(focus.clone().add(ahead));
 const allowed=Math.min(len,here),goal=ahead?Math.min(allowed,later):allowed;
 if(!Number.isFinite(reach)){reach=goal;pull=0;}
 // A spring without overshoot: starts and stops gently.
 const step=Math.min(dt,.1);pull+=(9*(goal-reach)-6*pull)*step;reach+=pull*step;if(reach>allowed){reach=allowed;pull=Math.min(0,pull);}
 return focus.clone().addScaledVector(dir,Math.min(len,reach));
}
export const resetView=()=>{reach=Infinity;};
