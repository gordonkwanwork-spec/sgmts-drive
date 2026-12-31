// Clip the game footprint to the LandsD feature's plan bounds.
export function clipFootprint(poly,minX,minZ,maxX,maxZ){
 let points=poly;
 for(const [axis,line,sign] of [[0,minX,1],[0,maxX,-1],[1,minZ,1],[1,maxZ,-1]]){
  const clipped=[];
  for(let i=0;i<points.length;i++){
   const a=points[i],b=points[(i+1)%points.length],insideA=(a[axis]-line)*sign>=0,insideB=(b[axis]-line)*sign>=0;
   if(insideA)clipped.push(a);
   if(insideA!==insideB){
    const t=(line-a[axis])/(b[axis]-a[axis]);
    clipped.push([a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])]);
   }
  }
  points=clipped;
 }
 return points;
}

function polygonArea(points){
 return Math.abs(points.reduce((sum,a,i)=>{
  const b=points[(i+1)%points.length];
  return sum+a[0]*b[1]-b[0]*a[1];
 },0))/2;
}

export function overlapArea(poly,minX,minZ,maxX,maxZ){
 return polygonArea(clipFootprint(poly,minX,minZ,maxX,maxZ));
}

const cellSize=100,cell=(i,j)=>i+','+j;
export function indexFootprints(footprints){
 const bins=new Map();
 for(const footprint of footprints){
  const x=footprint.poly.map(p=>p[0]),z=footprint.poly.map(p=>p[1]);
  for(let i=Math.floor(Math.min(...x)/cellSize);i<=Math.floor(Math.max(...x)/cellSize);i++)
   for(let j=Math.floor(Math.min(...z)/cellSize);j<=Math.floor(Math.max(...z)/cellSize);j++){
    const key=cell(i,j);
    if(!bins.has(key))bins.set(key,[]);
    bins.get(key).push(footprint);
   }
 }
 return ([x,y,z,X,Y,Z])=>{
  const seen=new Set(),regions=[];
  let best=null;
  for(let i=Math.floor(x/cellSize);i<=Math.floor(X/cellSize);i++)
   for(let j=Math.floor(z/cellSize);j<=Math.floor(Z/cellSize);j++)
    for(const footprint of bins.get(cell(i,j))??[]){
     if(seen.has(footprint))continue;
     seen.add(footprint);
     if(footprint.y1!=null&&(y>=footprint.y1-.5||Y<=footprint.y0+.5))continue;
     const polygon=clipFootprint(footprint.poly,x,z,X,Z),area=polygonArea(polygon);
     if(area<4)continue;
     regions.push({id:footprint.id,area,polygon});
     if(!best||area>best.area)best={id:footprint.id,area};
    }
  return best&&{...best,regions};
 };
}
