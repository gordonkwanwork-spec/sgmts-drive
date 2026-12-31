import {fromHK} from '../alignment.js';
import {CHUNG_FU_CHANNEL} from '../chung-fu-tile.js';
import {PHASE2_A9_LOOP,PHASE2_A9_FOOTPRINT,PHASE2_BRANCH,PHASE2_MAIN,PHASE2_STOPS} from '../phase2-alignment.js';

export function landUse(zone){
 if(/^R\(/.test(zone))return 'Residential';
 if(/^C\(/.test(zone))return 'Commercial';
 if(/^G\/IC/.test(zone))return 'Community';
 if(/^V/.test(zone))return 'Village';
 if(/Logistics/.test(zone))return 'Logistics';
 if(/Enterprise/.test(zone))return 'Enterprise';
 if(/Mixed Use/.test(zone))return 'Mixed use';
 if(zone==='I'||/Industry Park/.test(zone))return 'Industrial';
 if(zone==='GB')return 'Green belt';
 if(/^O($|\()/.test(zone))return 'Open space';
 if(/depot/i.test(zone))return 'Depot';
 return 'Other designated use';
}
const reviewUses=new Set(['Residential','Commercial','Mixed use','Village','Industrial','Enterprise','Logistics','Community']);
export function loadImage(src){
 return new Promise((resolve,reject)=>{const i=new Image();i.onload=()=>resolve(i);i.onerror=()=>reject(Error('A comparison layer could not be loaded.'));i.src=src;});
}
function surface(w,h){
 const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;return canvas.getContext('2d',{willReadFrequently:true});
}
function nearestStreet(x,z,streets){
 let best=null;
 for(const street of streets){const p=street.points;for(let i=1;i<p.length;i++){
  const [ax,az]=p[i-1],[bx,bz]=p[i],dx=bx-ax,dz=bz-az;
  const t=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz||1)));
  const distance=Math.max(0,Math.hypot(x-ax-t*dx,z-az-t*dz)-street.width/2);
  if(!best||distance<best.distance)best={name:street.name,distance};
 }}
 return best;
}
export async function loadPlans(url){
 const response=await fetch(url+'index.json');
 if(!response.ok)throw Error('TPB basemap index is unavailable.');
 return Object.fromEntries(await Promise.all(Object.entries(await response.json()).map(async ([id,plan])=>{
  const image=await loadImage(url+id+'.webp');
  const origin=fromHK(plan.west,plan.north);
  return [id,{...plan,image,origin}];
 })));
}
export async function analyse(data,basemaps){
 const {cal}=data,{width:w,height:h,metresPerPixel:m}=cal;
 const [built,used]=await Promise.all([data.built,data.used].map(loadImage));
 if([built,used].some(img=>img.width!==w||img.height!==h))throw Error('Game capture dimensions do not match the parcel grid.');
 const pixels=p=>[(p[0]-cal.originX)/m,(p[1]-cal.originZ)/m];
 const plans=Object.fromEntries(Object.entries(basemaps).map(([id,plan])=>{
  const [x,y]=pixels([plan.origin.x,plan.origin.z]);
  return [id,{...plan,box:[x,y,x+plan.image.width*plan.mx/m,y+plan.image.height*plan.mz/m]}];
 }));
 const read=img=>{const ctx=surface(w,h);ctx.drawImage(img,0,0);return ctx.getImageData(0,0,w,h).data;};
 const buildings=read(built),infra=read(used),openCtx=surface(w,h),openMap=openCtx.createImageData(w,h);
 const lots=data.lots.map(lot=>{
  const points=lot.poly.map(pixels),xs=points.map(p=>p[0]),ys=points.map(p=>p[1]);
  const box=[Math.floor(Math.min(...xs)),Math.floor(Math.min(...ys)),Math.ceil(Math.max(...xs)),Math.ceil(Math.max(...ys))];
  const [x0,y0,x1,y1]=[Math.max(0,box[0]),Math.max(0,box[1]),Math.min(w,box[2]),Math.min(h,box[3])];
  const path=new Path2D();
  points.forEach(([x,y],i)=>i?path.lineTo(x,y):path.moveTo(x,y));path.closePath();
  const use=landUse(lot.zone),review=reviewUses.has(use);
  let total=0,b=0,u=0,side=0,square=null;
  if(x1>x0&&y1>y0){
   const c=surface(x1-x0,y1-y0);c.translate(-x0,-y0);c.fill(path);
   const inside=c.getImageData(0,0,x1-x0,y1-y0).data;
   // Largest axis-aligned square of adjacent open cells, bounded by the traced parcel.
   const above=new Uint16Array(x1-x0+1);
   for(let y=y0;y<y1;y++){let diagonal=0;for(let x=x0;x<x1;x++){
    const col=x-x0+1,previous=above[col];above[col]=0;
    const offset=4*(y*w+x),a=inside[4*((y-y0)*(x1-x0)+x-x0)+3];if(a<128){diagonal=previous;continue;}
    total++;
    if(buildings[offset+3]>=128)b++;else if(infra[offset+3]>=128)u++;
    else{
     const size=1+Math.min(above[col-1],previous,diagonal);above[col]=size;
     if(size>side){side=size;square=[x-size+1,y-size+1,size];}
     if(review){openMap.data[offset]=237;openMap.data[offset+1]=160;openMap.data[offset+2]=62;openMap.data[offset+3]=172;}
    }
    diagonal=previous;
   }}
  }
  const ha=m*m/10000;
  const street=square&&nearestStreet(cal.originX+(square[0]+side/2)*m,cal.originZ+(square[1]+side/2)*m,data.streets||[]);
  const clipped=box[0]<0||box[1]<0||box[2]>w||box[3]>h;
  return {...lot,use,review,path,box,square,street,clipped,span:side*m,total:total*ha,built:b*ha,used:u*ha,open:(total-b-u)*ha,coverage:total?b/total:0};
 });
 openCtx.putImageData(openMap,0,0);
 const stops=data.stops.map(s=>({...s,point:pixels(s.point)})),route=data.route.map(pixels);
 const northRoads=(data.streets||[]).filter(street=>street.points.some(p=>{const [x,y]=pixels(p);return x<0||x>w||y<0||y>h;}))
  .map(street=>({width:street.width/m,points:street.points.map(pixels)}));
 const planPoint=({x,z})=>pixels([x,z]);
 const lines=[PHASE2_MAIN,PHASE2_BRANCH,PHASE2_A9_LOOP].map(path=>{
  const count=Math.ceil((path.length-path.start)/6);
  return Array.from({length:count+1},(_,i)=>planPoint(path.sample(path.start+(path.length-path.start)*i/count)));
 });
 lines[0].unshift(route.at(-1));
 const river=CHUNG_FU_CHANNEL.map(planPoint);
 const extensionStops=PHASE2_STOPS.map(st=>({id:st.id,name:st.name,point:planPoint((st.id==='A9'?PHASE2_A9_LOOP:PHASE2_MAIN).sample(st.s)),extension:true}));
 const extension=lines.flat(),overview=[...extension,...river];
 const north=Math.min(...overview.map(p=>p[1]));
 const east=Math.max(...overview.map(p=>p[0]));
 const boxes=Object.values(plans).map(p=>p.box);
 const bounds=[Math.min(0,...boxes.map(b=>b[0])),Math.min(north-50,...boxes.map(b=>b[1])),
  Math.max(w,east+40,...boxes.map(b=>b[2])),Math.max(h,...boxes.map(b=>b[3]))];
 const focusPoints=[...extension,...stops.slice(-2).map(stop=>stop.point)];
 const focus=[Math.min(...focusPoints.map(p=>p[0]))-28,Math.min(...focusPoints.map(p=>p[1]))-25,
  Math.max(...focusPoints.map(p=>p[0]))+90,Math.max(...focusPoints.map(p=>p[1]))+28];
 return {data,cal,lots,built,used,plans,northRoads,open:openCtx.canvas,stops:[...stops,...extensionStops],route,
  phase2:{lines,river,a9Podium:PHASE2_A9_FOOTPRINT.map(planPoint)},bounds,focus};
}
