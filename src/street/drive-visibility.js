import * as T from 'three';
import {removeLandsDFeatures} from '../landsd-districts.js';

// Distance to the entire operational centreline, including both legs through A9.
// Use a conservative radius for lots, so a corner close to the line still gets detail.
export function routeDistance(sample,length){
 const points=[];
 for(let s=0;s<length;s+=12)points.push(sample(s));
 points.push(sample(length));
 return (x,z,r=0)=>{
  let best=Infinity;
  for(const p of points){
   const dx=p.x-x,dz=p.z-z;
   best=Math.min(best,dx*dx+dz*dz);
  }
  return Math.max(0,Math.sqrt(best)-r-6);
 };
}

// Drop distant survey buildings before the first draw and collision build.
// Keep all track, bridges, terrain and water, and a deep horizon for towers.
export function trimSurvey(root,distance){
 const drop=new Set(),keep=new Set(),box=new T.Box3();
 root.updateWorldMatrix(true,true);
 root.traverse(o=>{
  if(!o.isMesh||!['building','tower','midrise','lowrise','podium'].includes(o.userData.category))return;
  for(const f of o.userData.features??[]){
   if(!f.bounds||!f.id)continue;
   box.min.fromArray(f.bounds);box.max.fromArray(f.bounds,3);box.applyMatrix4(o.matrixWorld);
   const {min:a,max:b}=box;
   const d=distance((a.x+b.x)/2,(a.z+b.z)/2,Math.hypot(b.x-a.x,b.z-a.z)/2);
   (d>Math.min(1150,395+10*(b.y-a.y))?drop:keep).add(f.id);
  }
 });
 for(const id of keep)drop.delete(id);
 if(drop.size)removeLandsDFeatures(root,drop);
 return drop.size;
}
