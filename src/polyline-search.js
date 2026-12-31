// A balanced index over the ordered route. Shared endpoints belong to both leaf bounds.
export function segmentBlocks(points){
 function build(start,end){
  if(end-start<=12){
   let minX=Infinity,maxX=-Infinity,minZ=Infinity,maxZ=-Infinity;
   for(let i=start;i<=end;i++){
    const {x,z}=points[i];
    minX=Math.min(minX,x);maxX=Math.max(maxX,x);
    minZ=Math.min(minZ,z);maxZ=Math.max(maxZ,z);
   }
   return {start,end,minX,maxX,minZ,maxZ,left:null,right:null};
  }
  const middle=(start+end)>>1,left=build(start,middle),right=build(middle,end);
  return {start,end,left,right,minX:Math.min(left.minX,right.minX),maxX:Math.max(left.maxX,right.maxX),
   minZ:Math.min(left.minZ,right.minZ),maxZ:Math.max(left.maxZ,right.maxZ)};
 }
 return points.length>1?build(0,points.length-1):null;
}

function distanceToBounds(node,x,z){
 const dx=Math.max(node.minX-x,0,x-node.maxX),dz=Math.max(node.minZ-z,0,z-node.maxZ);
 return dx*dx+dz*dz;
}

function visit(node,lower,points,x,z,minS,maxS,hit){
 if(lower>hit.distanceSq+1e-9||points[node.end].s<minS||points[node.start].s>maxS)return;
 const {left,right}=node;
 if(left){
  const a=distanceToBounds(left,x,z),b=distanceToBounds(right,x,z);
  if(a<=b){visit(left,a,points,x,z,minS,maxS,hit);visit(right,b,points,x,z,minS,maxS,hit);}
  else{visit(right,b,points,x,z,minS,maxS,hit);visit(left,a,points,x,z,minS,maxS,hit);}
  return;
 }
 for(let i=node.start;i<node.end;i++){
  const a=points[i],b=points[i+1];
  if(b.s<minS||a.s>maxS)continue;
  const dx=b.x-a.x,dz=b.z-a.z;
  const t=Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz||1)));
  const rx=x-a.x-t*dx,rz=z-a.z-t*dz,d=rx*rx+rz*rz;
  if(d<hit.distanceSq||d===hit.distanceSq&&i<hit.index){
   hit.distanceSq=d;hit.index=i;hit.fraction=t;
  }
 }
}

export function nearestSegment(points,tree,x,z,sGuess){
 const hit={index:-1,fraction:0,distanceSq:Infinity};
 const hinted=Number.isFinite(sGuess);
 if(tree)visit(tree,0,points,x,z,hinted?sGuess-100:-Infinity,hinted?sGuess+100:Infinity,hit);
 return hit;
}
