import data from './landsd-infrastructure-data.json' with {type:'json'};
import {pointInPolygon} from './lots/wand.js';

export const LANDSD_INFRASTRUCTURE_ASSET='landsd-infrastructure.glb';
export const landsdInfrastructureIds=new Set(data.infrastructureIds);
export const landsdOmittedHighwayIds=new Set(data.omittedHighwayIds);
export const landsdRemovedBuildingIds=new Set(data.removedBuildingIds);
export const landsdRetainedBuildingIds=new Set(data.retainedBuildingIds);
const {cellSize,lightRail}=data;
const occupiedRows=new Map(data.occupiedRows);

export function eastOfLightRail(x,z){
 const i=lightRail.findIndex(([,north])=>north<=z);
 if(i<=0)return x>lightRail[i===0?0:lightRail.length-1][0];
 const [ax,az]=lightRail[i-1],[bx,bz]=lightRail[i];
 return x>ax+(bx-ax)*(z-az)/(bz-az);
}

export function landsdInfrastructureClear(x,z,radius=0){
 if(eastOfLightRail(x,z))return true;
 for(let row=Math.floor((z-radius)/cellSize);row<=Math.floor((z+radius)/cellSize);row++){
  const closestZ=Math.max(row*cellSize,Math.min((row+1)*cellSize,z));
  for(const [first,last] of occupiedRows.get(row)??[]){
   const closestX=Math.max(first*cellSize,Math.min((last+1)*cellSize,x));
   if((closestX-x)**2+(closestZ-z)**2<=radius**2)return false;
  }
 }
 return true;
}

const rect=(x0,x1,z0,z1)=>[[x0,z0],[x1,z0],[x1,z1],[x0,z1]];
function intersects(polygon,x0,x1,z0,z1){
 if(polygon.some(([x,z])=>x>=x0&&x<=x1&&z>=z0&&z<=z1))return true;
 const corners=rect(x0,x1,z0,z1);
 if(corners.some(p=>pointInPolygon(p,polygon)))return true;
 for(let i=0;i<polygon.length;i++){
  const [ax,az]=polygon[i],[bx,bz]=polygon[(i+1)%polygon.length],dx=bx-ax,dz=bz-az;
  if(dx)for(const edge of [x0,x1]){
   const t=(edge-ax)/dx,z=az+t*dz;
   if(t>=0&&t<=1&&z>=z0&&z<=z1)return true;
  }
  if(dz)for(const edge of [z0,z1]){
   const t=(edge-az)/dz,x=ax+t*dx;
   if(t>=0&&t<=1&&x>=x0&&x<=x1)return true;
  }
 }
 return false;
}

export function conflictsWithLandsDInfrastructure(footprint){
 const polygon=Array.isArray(footprint)?footprint:rect(footprint.x0,footprint.x1,footprint.z0,footprint.z1);
 if(polygon.length<3)return false;
 const xs=polygon.map(([x])=>x),zs=polygon.map(([,z])=>z);
 const x0=Math.min(...xs),x1=Math.max(...xs),z0=Math.min(...zs),z1=Math.max(...zs);
 if(eastOfLightRail((x0+x1)/2,(z0+z1)/2))return false;
 for(let row=Math.floor(z0/cellSize);row<=Math.floor(z1/cellSize);row++){
  for(const [first,last] of occupiedRows.get(row)??[]){
   const west=first*cellSize,east=(last+1)*cellSize;
   if(west<=x1&&east>=x0&&intersects(polygon,west,east,row*cellSize,(row+1)*cellSize))return true;
  }
 }
 return false;
}
