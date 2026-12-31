// Recover the marked infrastructure and track seats from indexed LandsD review meshes.
import {readFile,writeFile,rename} from 'node:fs/promises';
import {join} from 'node:path';
import {Document,NodeIO,VertexLayout} from '@gltf-transform/core';
import {ALL_EXTENSIONS,EXTMeshoptCompression} from '@gltf-transform/extensions';
import {MeshoptDecoder,MeshoptEncoder} from 'meshoptimizer';
import sharp from 'sharp';
import {BoxGeometry} from 'three';
import {DATUM,HK1980} from '../src/alignment.js';
import {naiWaiTrackFrame} from '../src/city/castle-peak-light-rail.js';

const review=process.argv.slice(2).find(arg=>!arg.startsWith('--'))??'../landsd-pilot/review';
const railIds=new Set([
 'I159123053805063C0','I159873062305063C0','I162733120505063C0','I165543178505063C0',
 'I168203238905063C0','I170883299705063C0','I172413329105063C0','I174883356805063C0',
 'I174933356205063C0','I179363381805063C0','I180173385705063C0'
]);
const highwayIds=new Set([
 'I140693634402063C0','I144353583702063C0','I147303531402063C0','I150063502102063C0',
 'I151993477302063C0','I153803460502063C0','I159783428102063C0','I160123417106063C0',
 'I156953375906063C0','I159983413706063C0','I162603243107063C0','I164613287807063C0',
 'I162203180007063C0','I162473234306063C0','I162973145407063C0','I165003118007063C0',
 'I171963119807063C0','I176353159006063C0','I165003066507063C0','I166803096407063C0',
 'I167443096707063C0','I172473088307063C0','I161113059807063C0','I179483281007063C0',
 'I182413269006063C0','I186223273706063C0','I183383262106063C0','I194873282506063C0'
]);
const naiWai='I166703159503063C0';
const kindOf=id=>railIds.has(id)?'rail':highwayIds.has(id)?'highway':id===naiWai?'footbridge':null;
await Promise.all([MeshoptEncoder.ready,MeshoptDecoder.ready]);
const io=new NodeIO().setVertexLayout(VertexLayout.SEPARATE).registerExtensions(ALL_EXTENSIONS)
 .registerDependencies({'meshopt.encoder':MeshoptEncoder,'meshopt.decoder':MeshoptDecoder});
const tiles=JSON.parse(await readFile(join(review,'index.json'))).tiles;
const source=new Map();

function geometry(node,feature,tile){
 const primitive=node.getMesh().listPrimitives()[0];
 const pos=primitive.getAttribute('POSITION').getArray(),normal=primitive.getAttribute('NORMAL').getArray(),index=primitive.getIndices().getArray();
 const dx=tile.e+375-HK1980.E,dz=HK1980.N-tile.north+300,dy=6-DATUM;
 const mapped=new Map(),xyz=[],normals=[],indices=[];
 for(let i=feature.first;i<feature.first+feature.count;i++){
  const vertex=index[i],offset=3*vertex;
  if(!mapped.has(vertex)){
   mapped.set(vertex,xyz.length/3);
   xyz.push(pos[offset]+dx,pos[offset+1]+dy,pos[offset+2]+dz);
   normals.push(normal[offset],normal[offset+1],normal[offset+2]);
  }
  indices.push(mapped.get(vertex));
 }
 return {xyz,normals,indices,sheet:tile.id};
}

for(const tile of tiles){
 const doc=await io.read(join(review,tile.id.toLowerCase()+'.glb'));
 for(const node of doc.getRoot().listNodes()){
  const category=node.getExtras().category;
  if(!['rail','bridge','footbridge'].includes(category))continue;
  for(const feature of node.getExtras().features??[]){
   const kind=kindOf(feature.id);
   if(kind&&!source.has(feature.id))source.set(feature.id,{kind,...geometry(node,feature,tile)});
  }
 }
}
for(const id of [...railIds,...highwayIds,naiWai])if(!source.has(id))throw Error('Missing LandsD feature '+id);

// The annotated cut south of Hung Shui Kiu leaves the western Route 10
// approach in play. The rest of the interchange and eastern highway is reference.
const omittedHighwayIds=[
 'I171963119807063C0','I176353159006063C0','I161113059807063C0','I165003066507063C0',
 'I166803096407063C0','I167443096707063C0','I172473088307063C0','I179483281007063C0',
 'I182413269006063C0','I186223273706063C0','I183383262106063C0','I194873282506063C0'
];
for(const id of omittedHighwayIds)source.delete(id);
const cutId='I165003118007063C0';
const cutModel=source.get(cutId);
const cut={...cutModel,xyz:[],normals:[],indices:[]};
const vertexMap=new Map();
const distance=i=>cutModel.xyz[i*3]+.845*cutModel.xyz[i*3+2]-247;
function cutVertex(a,b=a){
 const key=a<b?a+':'+b:b+':'+a;
 if(vertexMap.has(key))return vertexMap.get(key);
 const u=a===b?0:distance(a)/(distance(a)-distance(b));
 const index=cut.xyz.length/3;
 for(let j=0;j<3;j++){
  const lerp=values=>values[a*3+j]*(1-u)+values[b*3+j]*u;
  cut.xyz.push(lerp(cutModel.xyz));cut.normals.push(lerp(cutModel.normals));
 }
 vertexMap.set(key,index);
 return index;
}
for(let i=0;i<cutModel.indices.length;i+=3){
 const triangle=cutModel.indices.slice(i,i+3),polygon=[];
 for(let j=0;j<3;j++){
  const a=triangle[j],b=triangle[(j+1)%3],inside=distance(a)<=0;
  if(inside)polygon.push(cutVertex(a));
  if(inside!==(distance(b)<=0))polygon.push(cutVertex(a,b));
 }
 for(let j=2;j<polygon.length;j++)cut.indices.push(polygon[0],polygon[j-1],polygon[j]);
}
source.set(cutId,cut);


const mix=(a,b,t)=>a+(b-a)*t,round=n=>Math.round(n*1000)/1000;
// Expected route profile only disambiguates deck seats from lights, parapets and pier caps.
const profile=[
 [830547,6.6],[830620,11.1],[831000,19.55],[831050,20.6],[831100,21.3],[831165,21.64],
 [831220,21.48],[831275,20.83],[831320,19.97],[831500,17.25],
 [831787,18.16],[832000,19],[832370,20.2],[832500,20.15],[832940,18.17],
 [833300,16.1],[833512,18.6],[833680,21],[833794,22],[833850,22.3],[834112,23.65]
];
function interpolate(rows,key){
 const i=rows.findIndex(row=>row[0]>=key);
 if(i===0)return rows[0][1];
 if(i===-1)return rows.at(-1)[1];
 const [a,b]=rows.slice(i-1,i+1);
 return mix(a[1],b[1],(key-a[0])/(b[0]-a[0]));
}

const northStart=830633,northEnd=834111,step=2,sections=Array.from({length:Math.floor((northEnd-northStart)/step)+1},()=>[]);
for(const [id,feature] of source){
 // The low parallel west branch beside Siu Hong is not the running viaduct.
 if(feature.kind!=='rail'||id==='I159123053805063C0')continue;
 const {xyz,indices}=feature;
 for(let i=0;i<indices.length;i+=3){
  const tri=indices.slice(i,i+3).map(j=>xyz.slice(j*3,j*3+3));
  const [a,b,c]=tri,d=b.map((v,j)=>v-a[j]),e=c.map((v,j)=>v-a[j]);
  const cross=[d[1]*e[2]-d[2]*e[1],d[2]*e[0]-d[0]*e[2],d[0]*e[1]-d[1]*e[0]];
  if(cross[1]<.68*Math.hypot(...cross)||cross[1]<=0)continue;
  const north=tri.map(p=>HK1980.N-p[2]);
  const lo=Math.max(0,Math.ceil((Math.min(...north)-northStart)/step));
  const hi=Math.min(sections.length-1,Math.floor((Math.max(...north)-northStart)/step));
  for(let k=lo;k<=hi;k++){
   const z=HK1980.N-northStart-k*step,hits=[];
   for(let j=0;j<3;j++){
    const a=tri[j],b=tri[(j+1)%3];
    if((a[2]<z)===(b[2]<z))continue;
    const t=(z-a[2])/(b[2]-a[2]);
    hits.push([mix(a[0],b[0],t),mix(a[1],b[1],t)]);
   }
   if(hits.length!==2)continue;
   hits.sort((a,b)=>a[0]-b[0]);
   if(hits[1][0]-hits[0][0]>.0001)sections[k].push(hits.flat());
  }
 }
}
function deckSeats(section,north){
 const target=interpolate(profile,north)-DATUM;
 const patches=[];
 for(const [x0,y0,x1,y1] of section.sort((a,b)=>a[0]-b[0])){
  if(Math.abs((y0+y1)/2-target)>2.2)continue;
  const patch=patches.find(p=>Math.abs(p[2]-x0)<.065&&Math.abs(p[3]-y0)<.065);
  if(patch){patch[2]=x1;patch[3]=y1;}
  else patches.push([x0,y0,x1,y1]);
 }
 const possible=patches.filter(p=>p[2]-p[0]>1.5&&Math.abs((p[3]+p[1])/2-target)<1.6);
 let seats,best=-Infinity;
 for(const a of possible)for(const b of possible){
  const xA=(a[0]+a[2])/2,xB=(b[0]+b[2])/2,yA=(a[1]+a[3])/2,yB=(b[1]+b[3])/2;
  const distance=xB-xA;
  if(a[2]>b[0]||distance<3||distance>29||Math.abs(yA-yB)>.6)continue;
  const width=Math.min(7,a[2]-a[0])+Math.min(7,b[2]-b[0]);
  const heightPenalty=3*(Math.abs(yA-target)+Math.abs(yB-target));
  const score=width-heightPenalty;
  if(score>best){best=score;seats=[xA,yA,xB,yB];}
 }
 return seats;
}
function median(values){
 const a=values.slice().sort((x,y)=>x-y);
 return a[Math.floor(a.length/2)];
}
const sampled=sections.map((segments,i)=>deckSeats(segments,northStart+i*step));
for(let i=0;i<sampled.length;i++){
 const window=sampled.slice(Math.max(0,i-4),i+5).filter(Boolean);
 if(window.length<4)continue;
 const west=median(window.map(row=>row[0])),east=median(window.map(row=>row[2]));
 // A broken seam or a local maintenance siding can momentarily outrank the running track.
 if(sampled[i]&&(Math.abs(west-sampled[i][0])>6||Math.abs(east-sampled[i][2])>6))sampled[i]=undefined;
}
const windowed=sampled.reduce((rows,seat,i)=>{
 if(seat)rows.push([i,...seat]);return rows;
},[]);
const first=windowed[0][0],last=windowed.at(-1)[0];
const rows=Array.from({length:last-first+1},(_,j)=>{
 const i=first+j,track=sampled[i]??[1,2,3,4].map(k=>interpolate(windowed.map(row=>[row[0],row[k]]),i));
 return [(track[0]+track[2])/2,(track[1]+track[3])/2,HK1980.N-northStart-i*step,...track];
});
function smoothTrack(points,radius){
 function fitting(i,quality){
  let w=0,x=0,xx=0,y=0,xy=0;
  for(let j=Math.max(0,i-radius);j<Math.min(points.length,i+radius+1);j++){
   const a=j-i,weight=(1-(Math.abs(a)/(radius+1))**3)**3*(quality?.[j]??1);
   w+=weight;x+=weight*a;xx+=weight*a*a;y+=weight*points[j];xy+=weight*a*points[j];
  }
  return (xx*y-x*xy)/(w*xx-x*x);
 }
 const residuals=points.map((p,i)=>Math.abs(p-fitting(i)));
 const quality=residuals.map((value,i)=>{
  const mad=median(residuals.slice(Math.max(0,i-radius),i+radius+1))+.05;
  return 1/(1+(value/(3*mad))**4);
 });
 return points.map((_,i)=>fitting(i,quality));
}
const east=smoothTrack(rows.map(row=>row[5]),14),west=smoothTrack(rows.map(row=>row[3]),14);
const eastY=smoothTrack(rows.map(row=>row[6]),12),westY=smoothTrack(rows.map(row=>row[4]),12);
const center=west.map((x,i)=>(x+east[i])/2);
// Running tracks pass west of the raised ribs on the two Tin Shui Wai approach decks.
function transition(north,start,plateauStart,plateauEnd,end){
 const t=Math.max(0,Math.min(1,(north-start)/(plateauStart-start),(end-north)/(end-plateauEnd)));
 return t*t*(3-2*t);
}
const railPath=rows.map((row,i)=>{
 const a=Math.max(0,i-3),b=Math.min(rows.length-1,i+3),dz=rows[b][2]-rows[a][2];
 const normal=Math.abs(dz)/Math.hypot(center[b]-center[a],dz);
 const offset=(east[i]-west[i])/2*normal;
 const n=HK1980.N-row[2];
 const westClearance=1.65*transition(n,834002,834035,834066,834094);
 const eastClearance=1.85*transition(n,833833,833878,833893,833940);
 return [center[i],(westY[i]+eastY[i])/2,row[2],offset+westClearance,-offset+eastClearance,westY[i],eastY[i]].map(round);
});
await writeFile('src/landsd-rail-path.json',JSON.stringify(railPath)+'\n');
console.log('Rail samples',railPath.length,'direct',windowed.length,railPath[0],railPath.at(-1));
if(process.argv.includes('--path'))process.exit();

function meshBounds(xyz){
 const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
 for(let i=0;i<xyz.length;i++){
  const axis=i%3;min[axis]=Math.min(min[axis],xyz[i]);max[axis]=Math.max(max[axis],xyz[i]);
 }
 return [...min,...max].map(round);
}

// Remove the upper parts of the outside parapets where the station side platforms meet the deck.
const stationRow=railPath.reduce((a,b)=>Math.abs(b[2]+723.142)<Math.abs(a[2]+723.142)?b:a);
const stationX=stationRow[0],stationZ=stationRow[2],stationY=stationRow[1];
const eastPerNorth=.4407,axisLength=Math.hypot(1,eastPerNorth);
const longitudinal=(x,z)=>((x-stationX)*eastPerNorth-(z-stationZ))/axisLength;
const lateral=(x,z)=>((x-stationX)+(z-stationZ)*eastPerNorth)/axisLength;
function split(polygon,distance){
 const inside=[],outside=[];
 for(let i=0;i<polygon.length;i++){
  const a=polygon[i],b=polygon[(i+1)%polygon.length],da=distance(a),db=distance(b);
  (da>=0?inside:outside).push(a);
  if((da>=0)===(db>=0))continue;
  const cross=a.map((v,k)=>mix(v,b[k],da/(da-db)));
  inside.push(cross);outside.push(cross);
 }
 return [inside,outside];
}
function trimStation(feature){
 const bounds=meshBounds(feature.xyz);
 if(bounds[2]>stationZ+130||bounds[5]<stationZ-130)return;
 const {xyz,normals,indices}=feature,result=[];
 const cut=side=>[
  ([,y])=>y-stationY-1.08,
  ([x,,z])=>side*lateral(x,z)-3.53,
  ([x,,z])=>longitudinal(x,z)+104,
  ([x,,z])=>104-longitudinal(x,z)
 ];
 const cuts=[cut(1),cut(-1)];
 for(let i=0;i<indices.length;i+=3){
  const face=indices.slice(i,i+3);
  const triangle=face.map(v=>[...xyz.slice(v*3,v*3+3),...normals.slice(v*3,v*3+3)]);
  const cutter=cuts.find(planes=>planes.every(plane=>triangle.some(vertex=>plane(vertex)>0)));
  if(!cutter){result.push(...face);continue;}
  let rest=triangle;
  for(const plane of cutter){
   if(rest.length<3)break;
   const [inside,outside]=split(rest,plane);
   if(outside.length>=3){
    const begin=xyz.length/3;
    for(const v of outside){
     const len=Math.hypot(...v.slice(3));
     xyz.push(...v.slice(0,3));normals.push(...v.slice(3).map(x=>x/len));
    }
    for(let j=1;j+1<outside.length;j++)result.push(begin,begin+j,begin+j+1);
   }
   rest=inside;
  }
 }
 feature.indices=result;
}
for(const feature of source.values())if(feature.kind==='rail')trimStation(feature);

// These Route 10 sections sit at grade and are represented by the ortho terrain in LandsD.
const groundRoutes=[
 {id:'Route 10 · hillside at grade',points:[[815606,834625],[815631,834586],[815658,834541],[815683,834499],[815710,834445]],width:30},
 {id:'Route 10 · northern bend at grade',points:[[816550,833255],[816567,833350],[816584,833437],[816593,833503],
  [816583,833568],[816565,833630],[816541,833697],[816505,833776]],width:31},
];
const terrain=new Map();
async function terrainAt(e,n){
 const sheet=tiles.find(t=>e>=t.e&&e<=t.e+750&&n<=t.north&&n>=t.north-600);
 if(!sheet)throw Error('No survey ground under Route 10 at '+e+','+n);
 if(!terrain.has(sheet.id)){
  const doc=await io.read(join(review,sheet.id.toLowerCase()+'.glb'));
  const prim=doc.getRoot().listNodes().find(node=>node.getExtras().category==='terrain').getMesh().listPrimitives()[0];
  terrain.set(sheet.id,[prim.getAttribute('POSITION').getArray(),prim.getIndices().getArray()]);
 }
 const [positions,indices]=terrain.get(sheet.id),x=e-sheet.e-375,z=sheet.north-300-n;
 for(let i=0;i<indices.length;i+=3){
  const a=3*indices[i],b=3*indices[i+1],c=3*indices[i+2];
  const ax=positions[a],az=positions[a+2],bx=positions[b]-ax,bz=positions[b+2]-az,cx=positions[c]-ax,cz=positions[c+2]-az;
  const det=bx*cz-bz*cx;
  if(Math.abs(det)<1e-6)continue;
  const u=((x-ax)*cz-(z-az)*cx)/det,v=(bx*(z-az)-bz*(x-ax))/det;
  if(u>=-.0001&&v>=-.0001&&u+v<=1.0001)return positions[a+1]+u*(positions[b+1]-positions[a+1])+v*(positions[c+1]-positions[a+1])+6-DATUM;
 }
 throw Error('Terrain mesh hole at '+e+','+n);
}
function highwayDeckAt(e,n,ground){
 const x=e-HK1980.E,z=HK1980.N-n;
 let highest=null;
 for(const feature of source.values()){
  if(feature.kind!=='highway'||feature.uv)continue;
  const [x0,,z0,x1,,z1]=meshBounds(feature.xyz);
  if(x<x0||x>x1||z<z0||z>z1)continue;
  const {xyz,normals,indices}=feature;
  for(let i=0;i<indices.length;i+=3){
   const [a,b,c]=indices.slice(i,i+3).map(v=>v*3);
   if(normals[a+1]<.85||normals[b+1]<.85||normals[c+1]<.85)continue;
   const ax=xyz[a],az=xyz[a+2],bx=xyz[b]-ax,bz=xyz[b+2]-az,cx=xyz[c]-ax,cz=xyz[c+2]-az;
   const det=bx*cz-bz*cx;
   if(Math.abs(det)<1e-6)continue;
   const u=((x-ax)*cz-(z-az)*cx)/det,v=(bx*(z-az)-bz*(x-ax))/det;
   if(u<0||v<0||u+v>1)continue;
   const y=xyz[a+1]+u*(xyz[b+1]-xyz[a+1])+v*(xyz[c+1]-xyz[a+1]);
   if(y>=ground-.65&&y<ground+9)highest=Math.max(highest??-Infinity,y);
  }
 }
 return highest;
}
function roadPath(controls){
 const samples=[];
 for(let i=0;i<controls.length-1;i++){
  const p=controls[i],q=controls[i+1],before=controls[Math.max(0,i-1)],after=controls[Math.min(controls.length-1,i+2)];
  const sections=Math.ceil(Math.hypot(q[0]-p[0],q[1]-p[1])/4);
  for(let j=0;j<sections;j++){
   const t=j/sections,t2=t*t,t3=t2*t;
   samples.push(p.map((v,k)=>{
    const a=(q[k]-before[k])*(i===0?1:.5),b=(after[k]-v)*(i===controls.length-2?1:.5);
    return (2*t3-3*t2+1)*v+(t3-2*t2+t)*a+(-2*t3+3*t2)*q[k]+(t3-t2)*b;
   }));
  }
 }
 samples.push(controls.at(-1));
 return samples;
}
for(const {id,points,width} of groundRoutes){
 const path=roadPath(points),xyz=[],normals=[],uv=[],indices=[];
 let distance=0;
 const levels=[];
 for(const [e,n] of path)levels.push(await terrainAt(e,n)+.21);
 const cap=13;
 for(const [start,dir] of [[0,1],[path.length-1,-1]]){
  const shelf=highwayDeckAt(...path[start],levels[start]);
  if(shelf===null)continue;
  const change=shelf+.035-levels[start];
  for(let j=0;j<cap;j++){
   const fade=1-j/cap;
   levels[start+j*dir]+=change*fade*fade*(3-2*fade);
  }
 }
 for(let i=0;i<path.length;i++){
  const [e,n]=path[i],[ae,an]=path[Math.max(0,i-1)],[be,bn]=path[Math.min(path.length-1,i+1)];
  if(i)distance+=Math.hypot(e-ae,n-an);
  const len=Math.hypot(be-ae,bn-an),dx=(bn-an)/len,dn=(ae-be)/len;
  const ground=levels.slice(Math.max(0,i-2),i+3),level=ground.reduce((sum,y)=>sum+y/ground.length,0);
  for(let lane=0;lane<=4;lane++){
   const t=lane/4,offset=(t-.5)*width;
   xyz.push(e+dx*offset-HK1980.E,level-.20*Math.abs(2*t-1),HK1980.N-n-dn*offset);
   normals.push(0,1,0);uv.push(t,distance/12);
   if(i&&lane){
    const b=i*5+lane,a=b-5;
    indices.push(a-1,a,b-1,a,b,b-1);
   }
  }
 }
 source.set(id,{kind:'highway',sheet:'Route 10 at grade',xyz,normals,uv,indices});
}

// The Nai Wai tile encodes the footbridge. Model the two adjoining platforms
// here, with the continuous running track built by the game.
{
 const sheet='Nai Wai · Light Rail platforms',xyz=[],normals=[],colors=[],indices=[];
 function box(offset,height,along,width,depth,length,color,tilt=0){
  const mesh=new BoxGeometry(width,depth,length),p=mesh.attributes.position,n=mesh.attributes.normal;
  const base=xyz.length/3;
  const cos=Math.cos(tilt),sin=Math.sin(tilt);
  for(let i=0;i<p.count;i++){
   const x=offset+p.getX(i)*cos-p.getY(i)*sin,ny=n.getX(i)*sin+n.getY(i)*cos,nx=n.getX(i)*cos-n.getY(i)*sin;
   const f=naiWaiTrackFrame(along+p.getZ(i));
   xyz.push(f.x+f.lx*x,f.y+height+p.getX(i)*sin+p.getY(i)*cos,f.z+f.lz*x);
   normals.push(f.lx*nx+f.tx*n.getZ(i),ny,f.lz*nx+f.tz*n.getZ(i));
   colors.push(...color);
  }
  for(const i of mesh.index.array)indices.push(base+i);
  mesh.dispose();
 }
 const base=[.45,.44,.41],floor=[.52,.51,.46],tactile=[.97,.70,.12],post=[.21,.26,.20],roof=[.61,.63,.51],trim=[.43,.16,.04];
 for(const [side,along] of [[1,12],[-1,-18]]){
  const h=0,x=side*5.04;
  box(x,h+.42,along,3.75,.84,47,base);
  box(x,h+.86,along,3.77,.10,47,floor);
  box(side*3.45,h+.92,along,.25,.025,46.8,tactile);
  box(side*3.73,h+.915,along,.10,.019,46.8,[.72,.73,.67]);
  for(const dz of [-17,-9,0,9,17]){
   box(side*6.10,h+2.31,along+dz,.14,2.83,.15,post);
   box(side*3.90,h+2.31,along+dz,.14,2.83,.15,post);
   box(x,h+3.68,along+dz,3.4,.13,.14,post);
  }
  box(x-.97,h+3.83,along,2.04,.112,39,roof,.065);
  box(x+.97,h+3.83,along,2.04,.112,39,roof,-.065);
  for(const sideOfRoof of [-1,1]){
   box(x+sideOfRoof*1.99,h+3.71,along,.10,.19,39,trim);
   box(x+sideOfRoof*1.70,h+3.19,along,.07,.35,4.55,post);
  }
  for(const dz of [-11,12]){
   box(side*5.80,h+1.28,along+dz,.5,.08,2.6,[.75,.70,.58]);
   for(const leg of [-1.1,1.1])box(side*5.8,h+1.06,along+dz+leg,.07,.32,.08,post);
  }
 }
 source.set('Nai Wai · platforms and track',{kind:'footbridge',sheet,xyz,normals,colors,indices});
}

// Use a coarse spatial grid over surveyed plan triangles to avoid pruning whole bounding boxes around bends.
const cellSize=4,active=new Map();
function markCell(x,z){
 if(!active.has(z))active.set(z,new Set());
 active.get(z).add(x);
}
function triangleTouchesCell(x,z,ps){
 const x0=x*cellSize,z0=z*cellSize,corners=[[x0,z0],[x0+cellSize,z0],[x0+cellSize,z0+cellSize],[x0,z0+cellSize]];
 const opposite=(a,b,p)=>(b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0]);
 return ps.every((a,i)=>{
  const b=ps[(i+1)%3],c=ps[(i+2)%3],dir=opposite(a,b,c);
  return corners.some(p=>dir*opposite(a,b,p)>=-1e-8);
 });
}
for(const {kind,xyz,indices} of source.values()){
 if(kind==='footbridge')continue;
 for(let i=0;i<indices.length;i+=3){
  const ps=indices.slice(i,i+3).map(v=>[xyz[v*3],xyz[v*3+2]]);
  const xs=ps.map(p=>p[0]),zs=ps.map(p=>p[1]);
  for(let z=Math.floor(Math.min(...zs)/cellSize);z<=Math.floor(Math.max(...zs)/cellSize);z++){
   for(let x=Math.floor(Math.min(...xs)/cellSize);x<=Math.floor(Math.max(...xs)/cellSize);x++){
    if(triangleTouchesCell(x,z,ps))markCell(x,z);
   }
  }
 }
}
const occupiedRows=[...active.entries()].sort(([a],[b])=>a-b).map(([row,cols])=>{
 const runs=[];
 for(const x of [...cols].sort((a,b)=>a-b)){
  const last=runs.at(-1);
  if(last&&last[1]+1===x)last[1]=x;
  else runs.push([x,x]);
 }
 return [row,runs];
});
// Western side of Castle Peak Road, traced on the LandsD orthophotos along the two Light Rail tracks.
const lightRail=[
 [815975,830656],[816200,830910],[816297,831118],[816431,831307],[816545,831450],
 [816692,831635],[816844,831820],[817009,832020],[817225,832274],[817350,832401],
 [817460,832450],[817657,832600],[817831,832750],[818006,832900],[818209,833050],
 [818400,833200],[818605,833350]
].map(([e,n])=>[round(e-HK1980.E),round(HK1980.N-n)]);
function keepEast(x,z){
 const i=lightRail.findIndex(p=>p[1]<=z);
 if(i<=0)return x>lightRail[i===0?0:lightRail.length-1][0];
 const [a,b]=[lightRail[i-1],lightRail[i]];
 return x>mix(a[0],b[0],(z-a[1])/(b[1]-a[1]));
}
const retained=new Set(),removed=new Set();
for(const tile of tiles){
 const doc=await io.read(join(review,tile.id.toLowerCase()+'.glb'));
 const dx=tile.e+375-HK1980.E,dz=HK1980.N-tile.north+300;
 for(const node of doc.getRoot().listNodes()){
  const {category,features}=node.getExtras();
  if(!['tower','podium','midrise','lowrise'].includes(category))continue;
  for(const feature of features??[]){
   const {id,bounds:[west,,north,east,,south]}=feature;
   const x=dx+(west+east)/2,z=dz+(north+south)/2;
   if(keepEast(x,z)){
    // Carry the visible Nai Wai village fringe into the City, with its exact LandsD model IDs.
    if(x<780&&z>-850&&z<420&&!retained.has(id)){
     retained.add(id);source.set(id,{kind:'building',...geometry(node,feature,tile)});
    }
   }else{
    let conflict=false;
    for(let r=Math.floor((north+dz)/cellSize);r<=Math.floor((south+dz)/cellSize)&&!conflict;r++){
     const cols=active.get(r);
     if(cols)for(let c=Math.floor((west+dx)/cellSize);c<=Math.floor((east+dx)/cellSize)&&!conflict;c++)conflict=cols.has(c);
    }
    if(conflict)removed.add(id);
   }
  }
 }
}
const infrastructureIds=[...source].filter(([,value])=>value.kind!=='building').map(([id])=>id);
const data={cellSize,lightRail,occupiedRows,infrastructureIds,omittedHighwayIds,retainedBuildingIds:[...retained].sort(),removedBuildingIds:[...removed].sort()};
await writeFile('src/landsd-infrastructure-data.json',JSON.stringify(data)+'\n');

const document=new Document(),buffer=document.createBuffer(),scene=document.createScene('LandsD · Route 10, Tuen Ma Line and Nai Wai');
document.getRoot().setDefaultScene(scene);
scene.setExtras({credit:'Contains 3D spatial data and imagery © Lands Department, HKSAR Government'});
const mats=new Map([
 ['rail',[.58,.57,.54]],['highway',[.59,.59,.565]],['road',[.28,.29,.305]],
 ['footbridge',[.71,.72,.70]],['station',[1,1,1]],['building',[.72,.70,.65]]
].map(([name,color])=>[name,document.createMaterial(name).setBaseColorFactor([...color,1]).setMetallicFactor(0).setRoughnessFactor(.93).setDoubleSided(true)]));
async function surfaceTexture(name,value,material){
 const side=128,data=Buffer.alloc(side*side*3);
 let seed=1943;
 for(let y=0;y<side;y++)for(let x=0;x<side;x++){
  seed=(Math.imul(seed,1664525)+1013904223)>>>0;
  const c=value(x/side,y/side,(seed>>>24)/255);
  data.fill(c,(y*side+x)*3,(y*side+x)*3+3);
 }
 const image=await sharp(data,{raw:{width:side,height:side,channels:3}}).png().toBuffer();
 const texture=document.createTexture(name).setImage(image).setMimeType('image/png');
 material.setBaseColorFactor([1,1,1,1]).setBaseColorTexture(texture);
 const info=material.getBaseColorTextureInfo();
 info.setWrapS(10497).setWrapT(10497);
}
await surfaceTexture('Tuen Ma viaduct concrete',(u,v,noise)=>180+24*noise-7*(Math.sin(u*2*Math.PI)+Math.sin(v*2*Math.PI)),mats.get('rail'));
await surfaceTexture('Route 10 asphalt and lane markings',(u,v,noise)=>{
 const edge=[.042,.474,.526,.958].some(line=>Math.abs(u-line)<.0049);
 const dash=[.184,.330,.670,.816].some(line=>Math.abs(u-line)<.0049)&&v<.54;
 if(edge||dash)return 202+12*noise;
 return (Math.abs(u-.5)<.02?102:74)+12*noise;
},mats.get('road'));
const batches=new Map();
for(const [id,model] of source){
 const {kind,sheet,xyz,normals,colors,uv,indices}=model,key=kind+':'+sheet;
 if(!batches.has(key))batches.set(key,{kind,sheet,xyz:[],normals:[],colors:[],uv:[],indices:[],features:[]});
 const batch=batches.get(key),vertex=batch.xyz.length/3,first=batch.indices.length;
 for(const v of xyz)batch.xyz.push(v);
 for(const v of normals)batch.normals.push(v);
 for(const v of colors??[])batch.colors.push(v);
 if(uv)for(const v of uv)batch.uv.push(v);
 else if(kind==='rail')for(let i=0;i<xyz.length;i+=3){
  const [x,y,z]=xyz.slice(i,i+3).map(c=>c/4);
  const nx=Math.abs(normals[i]),ny=Math.abs(normals[i+1]),nz=Math.abs(normals[i+2]);
  if(ny>=nx&&ny>=nz)batch.uv.push(x,z);
  else if(nx>=nz)batch.uv.push(z,y);
  else batch.uv.push(x,y);
 }
 for(const i of indices)batch.indices.push(vertex+i);
 batch.features.push({id,first,count:indices.length,bounds:meshBounds(xyz)});
}
for(const [key,{kind,sheet,xyz,normals,colors,uv,indices,features}] of batches){
 const attribute=(type,array)=>document.createAccessor().setType(type).setBuffer(buffer).setArray(array);
 const primitive=document.createPrimitive().setMaterial(mats.get(colors.length?'station':kind==='highway'&&uv.length?'road':kind))
  .setAttribute('POSITION',attribute('VEC3',Float32Array.from(xyz)))
  .setAttribute('NORMAL',attribute('VEC3',Float32Array.from(normals)))
  .setIndices(attribute('SCALAR',(xyz.length/3>65535?Uint32Array:Uint16Array).from(indices)));
 if(colors.length)primitive.setAttribute('COLOR_0',attribute('VEC3',Float32Array.from(colors)));
 if(uv.length)primitive.setAttribute('TEXCOORD_0',attribute('VEC2',Float32Array.from(uv)));
 const node=document.createNode(key).setMesh(document.createMesh(key).addPrimitive(primitive)).setExtras({category:kind,sheet,features});
 scene.addChild(node);
}
document.createExtension(EXTMeshoptCompression).setRequired(true)
 .setEncoderOptions({method:EXTMeshoptCompression.EncoderMethod.FILTER});
const target='public/assets/landsd-infrastructure.glb';
await io.write(target+'.partial.glb',document);
await rename(target+'.partial.glb',target);
console.log('LandsD',railIds.size,'rail models,',highwayIds.size,'highway models,',retained.size,'retained village buildings,',removed.size,'west-side building conflicts.');
