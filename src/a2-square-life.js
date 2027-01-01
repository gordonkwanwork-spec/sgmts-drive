// The A2 station square, laid out like Hong Kong's own station squares (Kai Tak Station Square above all): lawns behind granite edging,
// layered planting, lines of trees, covered walkways on round columns, a weekend market of container shops and canopies, a still pool with a
// timber deck, a playground, a ball court and fitness frames. Station-local metres (a2-site.js): x from the tram towards the railway, z south.
// Trees and shrubs are only listed here (`planting`); experience.js hands them to the line's own leaf trees.
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {worldCoordinates,siteCoordinates,pavingY,frontage,portalX,portalZ,rail,zMin,zMax} from './a2-site.js';
import {riversideSquareFloor} from './a2-square-extension.js';
import {speciesOf as TREE} from './street/leaf-trees.js';

const LIME=3,RED=4,HEDGE=5,BLOSSOM=1,LOOSE=2;
const hash=(x,z)=>{const v=Math.sin(x*127.1+z*311.7)*43758.5453;return v-Math.floor(v);};
const rect=(x0,z0,x1,z1)=>[[x0,z0],[x1,z0],[x1,z1],[x0,z1]];
// Rounded corners, as the lawns' granite edging has them.
const soft=(x0,z0,x1,z1,r=3)=>[[x1-r,z1-r,0],[x0+r,z1-r,1],[x0+r,z0+r,2],[x1-r,z0+r,3]].flatMap(([x,z,q])=>[0,1,2,3].map(i=>{const a=(q+i/3)*Math.PI/2;return [x+Math.cos(a)*r,z+Math.sin(a)*r];}));
const disc=(x,z,r,n=28)=>Array.from({length:n},(_,i)=>{const a=i/n*2*Math.PI;return [x+Math.cos(a)*r,z+Math.sin(a)*r];});
// The square's western edge south of the forecourt, along the cycle track's planting.
export const southEdge=z=>Math.max(frontage(z).x,-119+(z-zMax)*.48);

// ---- The plan. Everything that stands on the square is listed here, so that the checks can hold it against the routes and the railway.
export const WALKWAYS=[
 {name:'Tram crossing to the station',from:[-113,118],to:[-20,118]},
 {name:'Tram platform to the station',from:[-119,43],to:[-21,43]},
 {name:'South walk',from:[-13,121],to:[-13,238]},
 {name:'East walk',from:[25,40],to:[147,40]},
 {name:'East road walk',from:[25,112],to:[79,112]}];
export const SHOPS=[];
{// Two rows across a seven-metre aisle; containers and canopies mixed as a weekend market has them.
 const kinds='CTTCTCTTCTC',row=(z,facing,from,turn)=>{let x=from;[...kinds].forEach((_,i)=>{const kind=kinds[(i+turn)%kinds.length],w=kind==='C'?6.1:3.1;SHOPS.push({x:x+w/2,z,facing,kind,name:SHOPS.length});x+=w+1.05;});};
 row(127.6,1,-94,0);row(138.6,-1,-91,4);
 // Smaller stands by the station's two other doors.
 for(const [i,z] of [62,66.2,70.4,74.6].entries())SHOPS.push({x:27.5,z,facing:0,turn:Math.PI/2,kind:'T',name:22+i});
 for(const [i,x] of [-106,-98.6].entries())SHOPS.push({x,z:54,facing:-1,kind:'C',name:26+i});
}
export const AISLE={x0:-94,x1:-37,z:133.1};
export const POOL={x0:-37,x1:-25,z0:153,z1:197};
export const PLAY={x:-42,z:216,r:10.5};
export const COURT={x0:33,x1:61,z0:124,z1:139};
export const LAWNS=[
 [-103,-22,-77,4,'camphor'],[-103,11,-77,35,'bauhinia'],
 [34,-104,84,-36,'camphor'],[95,-98,146,-36,'flame tree'],[34,-26,84,32,'golden trumpet'],[95,-26,150,32,'camphor'],[34,49,84,103,'paperbark'],[95,49,141,98,'bauhinia'],
 [33,150,98,203,'camphor'],
 [34,-196,88,-138,'bauhinia'],[34,-262,86,-206,'camphor'],[34,-330,84,-272,'flame tree'],
 [-76,-196,-16,-138,'camphor'],[-72,-262,-16,-206,'golden trumpet']
].map(([x0,z0,x1,z1,tree])=>({x0,z0,x1,z1,tree,poly:soft(x0,z0,x1,z1)}));
const meadow=[[-86,151],[-46,151],[-46,198],[-67,198]];// beside the pool, its west side following the square's edge
export const COLUMN_LAMPS=[];
for(let z=-96;z<=200;z+=24){if(Math.abs(z-40)>6&&Math.abs(z-112)>6)COLUMN_LAMPS.push([89.5,z>104&&z<146?NaN:z]);}
for(let z=150;z<=200;z+=16)COLUMN_LAMPS.push([-20.5,z]);
for(let z=-10;z<=106;z+=29)COLUMN_LAMPS.push([-105.5,z]);
for(let x=-96;x<=-46;x+=25)COLUMN_LAMPS.push([x,147.5]);
for(let z=-256;z<=-130;z+=21)COLUMN_LAMPS.push([28,z],[-11.5,z]);
COLUMN_LAMPS.splice(0,COLUMN_LAMPS.length,...COLUMN_LAMPS.filter(p=>!Number.isNaN(p[1])));

const NAMES=[['港式奶茶','MILK TEA'],['雞蛋仔','EGG WAFFLES'],['手工皮具','LEATHER CRAFT'],['魚蛋燒賣','FISH BALLS & SIU MAI'],['本地農產','LOCAL FARM'],['咖啡小站','COFFEE'],['花檔','FLOWERS'],['涼茶','HERBAL TEA'],['舊書攤','SECOND-HAND BOOKS'],['陶藝','POTTERY'],['格仔餅','HONG KONG WAFFLES'],['揮春','FAI CHUN'],['年桔盆栽','KUMQUAT TREES'],['香薰蠟燭','CANDLES']];
const SIGNS=[['#8f2f2a','#fff2d8'],['#1f5a4c','#fbf3dd'],['#e0a63a','#3a2715'],['#26415f','#f5efe0'],['#f2ead9','#7a2a25'],['#c8553d','#fff3e0'],['#3f6b3a','#fbf5df']];
const CONTAINERS=[0x2f6f73,0xc9573a,0xd9a53c,0x3c5876,0xe4ddcc,0x7c9a5e],CANOPIES=[0xf1ece0,0xb8342f,0x2f6b8f,0xf1ece0,0xd8a437,0x3f7d5c];

// ---- Materials, shared by the whole square: a handful of draw calls.
let M=null;
function plankTexture(){// slim dark granite planks, as the promenades at Kai Tak are laid
 const c=document.createElement('canvas');c.width=c.height=512;const g=c.getContext('2d');g.fillStyle='#6d6f70';g.fillRect(0,0,512,512);
 for(let row=0;row<16;row++)for(let i=-1;i<4;i++){const v=112+hash(row*3.1,i%3*7.7+row)*40|0;g.fillStyle=`rgb(${v},${v+1},${v+1})`;g.fillRect(i*171+(row*67)%171+1,row*32+1,169,30);}
 const t=new T.CanvasTexture(c);t.wrapS=t.wrapT=T.RepeatWrapping;t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;return t;
}
function signTexture(){
 const c=document.createElement('canvas');c.width=1024;c.height=1024;const g=c.getContext('2d');g.textAlign='center';
 NAMES.forEach(([zh,en],i)=>{const x=(i%2)*512,y=(i>>1)*128,[back,ink]=SIGNS[i%SIGNS.length];g.fillStyle=back;g.fillRect(x,y,512,128);g.fillStyle=ink;g.font='700 66px "PingFang HK","Noto Sans HK",sans-serif';g.fillText(zh,x+256,y+70,470);g.font='600 27px Arial,sans-serif';g.fillText(en,x+256,y+109,470);});
 // The last eighth: the market's own sign.
 g.fillStyle='#173d35';g.fillRect(0,896,1024,128);g.fillStyle='#ffe9b8';g.font='700 74px "PingFang HK","Noto Sans HK",sans-serif';g.fillText('洪水橋市集',300,985,520);g.font='600 46px Arial,sans-serif';g.fillText('HSK MARKET',775,978,420);
 const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;return t;
}
function materials(grass){
 const std=(name,o)=>{const m=new T.MeshStandardMaterial({roughness:.85,...o});m.name=name;return m;};
 // By lamplight a surface shines in its own colour, not in the lamp's.
 const own=m=>{m.onBeforeCompile=s=>{T.Material.prototype.onBeforeCompile.call(m,s);s.fragmentShader=s.fragmentShader.replace('#include <emissivemap_fragment>','totalEmissiveRadiance*=diffuseColor.rgb;');};m.customProgramCacheKey=()=>'square-own-glow';return m;};
 const signs=signTexture(),over={polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1};
 return M={
  paint:own(std('square paint',{vertexColors:true})),ground:own(std('square ground',{vertexColors:true,roughness:.95,...over})),
  plank:own(std('square planks',{map:plankTexture(),vertexColors:true,roughness:.88,...over})),turf:std('square turf',{map:grass?.map??null,roughness:1,...over}),
  water:std('square pool water',{color:0x1b2a2c,roughness:.07,metalness:.05,envMapIntensity:1.5}),
  glow:std('square lights',{color:0xfff0d2,emissive:0xffdfae,emissiveIntensity:.12}),sign:std('square signs',{map:signs,emissiveMap:signs,emissive:0xffffff,emissiveIntensity:0,roughness:.7})};
}
export function setSquareLifeNight(on){
 if(!M)return;
 M.glow.emissiveIntensity=on?2.1:.12;M.sign.emissiveIntensity=on?.85:0;
 for(const [m,k] of [[M.paint,.62],[M.plank,.34],[M.ground,.34]]){m.emissive.setHex(on?0xffdfb4:0);m.emissiveIntensity=on?k:0;}
 M.turf.emissive.setHex(on?0x8ea67c:0);M.turf.emissiveIntensity=on?.05:0;
}

// ---- Drawing. Shapes gather in one list per material and quarter of the square.
const UNIT={box:new T.BoxGeometry(1,1,1),post:new T.CylinderGeometry(1,1,1,10),ball:new T.IcosahedronGeometry(1,1),roof:new T.ConeGeometry(Math.SQRT1_2,1,4,1,true).rotateY(Math.PI/4)};
for(const g of Object.values(UNIT))g.deleteAttribute('uv');

export function buildSquareLife(scene,{batch,mats,lampPositions,trees,parkLamp,project}){
 const m=materials(mats.grass),root=new T.Group(),lists=new Map(),planting=[],seats=[];root.name='A2 square life';scene.add(root);
 const level=(x,z)=>{const w=worldCoordinates(x,z),y=riversideSquareFloor(w.x,w.z);return y??(z>=zMin&&z<=zMax&&x<=-17&&x>=frontage(z).x?pavingY(x,z):null);};
 const zone=(x,z)=>(x<0?'west':'east')+(z<-118?0:z<46?1:z<146?2:3);
 const gather=(mat,x,z,g)=>{const k=mat.name+'|'+zone(x,z);(lists.get(k)??lists.set(k,{mat,list:[]}).get(k)).list.push(g);};
 const X=new T.Matrix4(),q=new T.Quaternion(),e=new T.Euler(),col=new T.Color();
 // A unit shape in station-local metres, height measured from `base`.
 const put=(shape,colour,x,y,z,w,h,d,turn=0,{mat=m.paint,tilt=0,roll=0}={})=>{
  const g=UNIT[shape].index?UNIT[shape].toNonIndexed():UNIT[shape].clone();g.applyMatrix4(X.compose(new T.Vector3(x,y,z),q.setFromEuler(e.set(tilt,turn,roll,'YXZ')),new T.Vector3(w,h,d)));
  if(mat.vertexColors){col.setHex(colour);const n=g.attributes.position.count,a=new Float32Array(n*3);for(let i=0;i<n;i++)col.toArray(a,i*3);g.setAttribute('color',new T.BufferAttribute(a,3));}
  gather(mat,x,z,g);
 };
 const surface=(mat,x,z,pos,uv,colour)=>{if(!pos.length)return;const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));if(mat.map)g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  if(mat.vertexColors){col.setHex(colour);const a=new Float32Array(pos.length);for(let i=0;i<pos.length;i+=3)col.toArray(a,i);g.setAttribute('color',new T.BufferAttribute(a,3));}g.computeVertexNormals();gather(mat,x,z,g);};
 // A convex outline laid on the paving as it lies, in three-metre squares.
 function drape(poly,mat,colour,lift,{cell=3,scale=4,turn=false}={}){
  const xs=poly.map(p=>p[0]),zs=poly.map(p=>p[1]),pos=[],uv=[];let area=0;poly.forEach((p,i)=>{const r=poly[(i+1)%poly.length];area+=p[0]*r[1]-r[0]*p[1];});const way=Math.sign(area);
  for(let x=Math.floor(Math.min(...xs)/cell)*cell;x<Math.max(...xs);x+=cell)for(let z=Math.floor(Math.min(...zs)/cell)*cell;z<Math.max(...zs);z+=cell){
   let part=rect(x,z,x+cell,z+cell);
   for(let i=0;i<poly.length&&part.length;i++){const a=poly[i],b=poly[(i+1)%poly.length],side=p=>way*((b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0])),next=[];
    part.forEach((p,k)=>{const r=part[(k+1)%part.length],s=side(p),t=side(r);if(s>=0)next.push(p);if(s>=0!==t>=0)next.push([p[0]+(r[0]-p[0])*s/(s-t),p[1]+(r[1]-p[1])*s/(s-t)]);});part=next;}
   const y=part.map(([u,v])=>level(u,v));if(part.length<3||y.some(v=>v===null))continue;
   for(let i=1;i+1<part.length;i++)for(const k of [0,i+1,i]){pos.push(part[k][0],y[k]+lift,part[k][1]);uv.push(...(turn?[part[k][1]/scale,part[k][0]/scale]:[part[k][0]/scale,part[k][1]/scale]));}
  }
  surface(mat,xs.reduce((a,b)=>a+b)/xs.length,zs.reduce((a,b)=>a+b)/zs.length,pos,uv,colour);
 }
 // Edging along an outline: outer face, top and inner face, following the ground.
 function rim(poly,w,h,colour,{closed=true,base=null}={}){
  const pts=[];poly.forEach((p,i)=>{if(!closed&&i===poly.length-1)return pts.push(p);const r=poly[(i+1)%poly.length],n=Math.max(1,Math.ceil(Math.hypot(r[0]-p[0],r[1]-p[1])/3));for(let k=0;k<n;k++)pts.push([p[0]+(r[0]-p[0])*k/n,p[1]+(r[1]-p[1])*k/n]);});
  const count=pts.length,cx=pts.reduce((a,p)=>a+p[0],0)/count,cz=pts.reduce((a,p)=>a+p[1],0)/count,rings=pts.map((p,i)=>{
   const a=pts[closed?(i+count-1)%count:Math.max(0,i-1)],b=pts[closed?(i+1)%count:Math.min(count-1,i+1)],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1;let nx=(b[1]-a[1])/l,nz=-(b[0]-a[0])/l;if(closed&&nx*(p[0]-cx)+nz*(p[1]-cz)<0){nx=-nx;nz=-nz;}
   const y=level(...p);return y===null?null:[[p[0]+nx*w,y-.05,p[1]+nz*w],[p[0]+nx*w,(base??y)+h,p[1]+nz*w],[p[0],(base??y)+h,p[1]],[p[0],y-.05,p[1]]];});
  const pos=[];for(let i=0;i<count-(closed?0:1);i++){const a=rings[i],b=rings[(i+1)%count];if(!a||!b)continue;
   for(let k=0;k<3;k++){const quad=[a[k],a[k+1],b[k],b[k],a[k+1],b[k+1]],out=k===0?1:k===1?0:-1,ux=quad[1].map((v,j)=>v-quad[0][j]),vx=quad[2].map((v,j)=>v-quad[0][j]);
    const n=[ux[1]*vx[2]-ux[2]*vx[1],ux[2]*vx[0]-ux[0]*vx[2],ux[0]*vx[1]-ux[1]*vx[0]],want=k===1?[0,1,0]:[out*(a[0][0]-a[3][0]),0,out*(a[0][2]-a[3][2])],good=n[0]*want[0]+n[1]*want[1]+n[2]*want[2]>0;
    for(const j of good?[0,1,2,3,4,5]:[0,2,1,3,5,4])pos.push(...quad[j]);}}
  surface(m.paint,cx,cz,pos,null,colour);
 }
 const GRANITE=0xb9b5aa,DARK=0x3a3f42,STEEL=0x8d9496,TIMBER=0x8c6a49,SOIL=0x4a3b2a,STONE=0xcfcabd;

 // ---- Planting
 const clear=(x,z,r)=>level(x,z)!==null&&!WALKWAYS.some(({from:a,to:b})=>{const l=Math.hypot(b[0]-a[0],b[1]-a[1]),t=Math.min(l,Math.max(0,((x-a[0])*(b[0]-a[0])+(z-a[1])*(b[1]-a[1]))/l))/l;return Math.hypot(x-a[0]-(b[0]-a[0])*t,z-a[1]-(b[1]-a[1])*t)<2.7+r;})&&!portalZ.some(c=>Math.abs(x-portalX)<6+r&&Math.abs(z-c)<16+r)&&Math.abs(x)>7+r;
 const shrub=(x,z,kind,h,lift=.05)=>{const y=level(x,z);if(y===null)return;const w=worldCoordinates(x,z);planting.push({x:w.x,y:y+lift,z:w.z,h,r:.64+.2*hash(z,x),kind,shrub:true});};
 const tree=(x,z,id,size=.5,lift=.05)=>{if(!clear(x,z,.6))return false;const sp=SIZES[id]??[6,9,.4],h=sp[0]+(sp[1]-sp[0])*size,w=worldCoordinates(x,z),y=level(x,z)+lift;
  planting.push({x:w.x,y:y-.05,z:w.z,h,r:h*sp[2],kind:TREE[id]});trees.push({x:w.x,y,z:w.z,s:project(w.x,w.z),radius:.3,kind:'square',street:true});return true;};
 // A bed between two outlines' sides: lime in front, a dark hedge, then a band of red or blossom, as along the line.
 function bed(poly,depthAt,{edge=true,seed=0}={}){
  drape(poly,m.ground,SOIL,.10);if(edge)rim(poly,.22,.36,GRANITE);
  const xs=poly.map(p=>p[0]),zs=poly.map(p=>p[1]);
  for(let x=Math.min(...xs)+.5;x<Math.max(...xs);x+=.98)for(let z=Math.min(...zs)+.5;z<Math.max(...zs);z+=.98){
   const u=x+(hash(x,z)-.5)*.4,v=z+(hash(z,x)-.5)*.4,inside=poly.every((p,i)=>{const r=poly[(i+1)%poly.length],l=Math.hypot(r[0]-p[0],r[1]-p[1]);return Math.abs(((r[0]-p[0])*(v-p[1])-(r[1]-p[1])*(u-p[0]))/l)>.42&&within(poly,u,v);});if(!inside)continue;
   const back=depthAt(u,v),run=hash(Math.floor((u+v*.3)/7)+seed,Math.floor((v-u*.2)/7)),kind=back<1.1?(run>.25?LIME:HEDGE):back<2.3?(run<.7?HEDGE:LIME):run>.58?RED:run>.34?HEDGE:run>.16?BLOSSOM:LOOSE;
   shrub(u,v,kind,{[LIME]:.5,[HEDGE]:.82,[RED]:.95,[BLOSSOM]:.9,[LOOSE]:1}[kind]*(.84+.32*hash(u,v)),.1);}
 }
 const pit=(x,z)=>{const y=level(x,z);if(y===null||!clear(x,z,.9))return false;drape(rect(x-.8,z-.8,x+.8,z+.8),m.ground,SOIL,.035);rim(rect(x-.8,z-.8,x+.8,z+.8),.12,.07,DARK);return true;};
 const stakes=(x,z)=>{const y=level(x,z);for(let i=0;i<3;i++){const a=i*2.09+.4;put('post',0xc2a468,x+Math.cos(a)*.42,y+.85,z+Math.sin(a)*.42,.035,1.9,.035,-a,{roll:.42});}};
 const lineOfTrees=(x0,z0,x1,z1,id,gap=8,staked=false)=>{const l=Math.hypot(x1-x0,z1-z0),n=Math.max(1,Math.round(l/gap));for(let i=0;i<=n;i++){const x=x0+(x1-x0)*i/n,z=z0+(z1-z0)*i/n;if(pit(x,z)){tree(x,z,id,.15+.6*hash(x,z));if(staked)stakes(x,z);}}};

 // Seats. A bench as the parks have them: timber slats, cast ends, arm rests.
 const bench=(x,z,turn=0)=>{const y=level(x,z);if(y===null)return;const c=Math.cos(turn),s=Math.sin(turn),at=(u,v)=>[x+u*c+v*s,z-u*s+v*c];
  for(const u of [-.45,.45]){const [a,b]=at(u,-.02);seats.push({x:a,z:b,y,turn});}
  for(const v of [-.19,0,.19]){const [a,b]=at(0,v);put('box',TIMBER,a,y+.45,b,1.9,.05,.16,turn);}for(const [h,v] of [[.66,.33],[.84,.37]]){const [a,b]=at(0,v);put('box',TIMBER,a,y+h,b,1.9,.13,.04,turn,{tilt:.16});}
  for(const u of [-.86,0,.86]){const [a,b]=at(u,.04);put('box',DARK,a,y+.22,b,.07,.44,.5,turn);const [c2,d2]=at(u,.06);put('box',DARK,c2,y+.64,d2,.05,.04,.46,turn);}};
 const bins=(x,z,turn=0)=>{const y=level(x,z);if(y===null)return;[0x2c62a8,0xd9b32c,0x8a5a2b].forEach((c,i)=>{const u=(i-1)*.52;put('box',c,x+u*Math.cos(turn),y+.55,z-u*Math.sin(turn),.46,1.02,.46,turn);put('box',DARK,x+u*Math.cos(turn),y+.84,z-u*Math.sin(turn),.3,.12,.48,turn);});};
 const pot=(x,z,flower)=>{const y=level(x,z);if(y===null)return;put('box',0x55595b,x,y+.3,z,.72,.6,.72);shrub(x,z,flower?LIME:RED,.55,.5);if(flower)for(let i=0;i<7;i++)put('ball',0xf0b91e,x+(hash(i,x)-.5)*.6,y+.92+.12*hash(z,i),z+(hash(x,i+3)-.5)*.6,.08,.07,.08);};

 // ---- Lawns with their trees, a planted border and seats round them
 LAWNS.forEach(({x0,z0,x1,z1,tree:id,poly},n)=>{
  if(poly.every(([x,z])=>level(x,z)===null))return;
  const small=x1-x0<30;drape(poly,m.turf,0xffffff,.09,{scale:5,cell:4});rim(poly,.3,.15,GRANITE);
  // A planked walk round the lawn, and the border on its two long sides.
  const B=small?2.6:3.8,mid=(z0+z1)/2;
  for(const [a,b] of [[z0+5,mid-4],[mid+4,z1-5]])for(const side of small?[1]:[0,1]){const u=side?x1-B-.6:x0+.6;bed(soft(u,a,u+B,b,1),(x)=>side?u+B-x:x-u,{seed:n*3+side,edge:false});}
  for(let z=z0+7;z<z1-4;z+=9.5)for(const side of [0,1])tree(side?x1-B-2.6:x0+B+2.6+(small?-2.6:0),z+hash(z,n)*1.5,id,.2+.7*hash(n,z),.1);
  if(!small){const cx=(x0+x1)/2,cz=mid;for(let i=0;i<5;i++){const a=i*1.257+n,r=5+4*hash(i,n);tree(cx+Math.cos(a)*r,cz+Math.sin(a)*r*1.3,i%3?id:['royal palm','acacia','chinese banyan'][n%3],.3+.6*hash(n,i),.1);}}
  for(let z=z0+12;z<z1-6;z+=small?12:21){bench(x1+1.5,z,-Math.PI/2);if(!small)bench(x0-1.5,z,Math.PI/2);}
  if(!small)bins(x1+1.6,mid,Math.PI/2);
 });
 {const poly=meadow;drape(poly,m.turf,0xffffff,.09,{scale:5,cell:4});rim(poly,.3,.15,GRANITE);
  for(const [x,z,id] of [[-76,157,'camphor'],[-66,160,'flame tree'],[-70,170,'camphor'],[-61,168,'bauhinia'],[-66,181,'camphor'],[-58,190,'flame tree'],[-63,193,'camphor']])tree(x,z,id,.3+.5*hash(x,z),.1);
  lineOfTrees(-49.5,155,-49.5,195,'camphor',8,true);}
 // The western border: one deep bed from the crossing to the playground, where the square meets the cycle track's planting.
 for(let z=124;z<246;z+=6){const a=z+.0,b=z+6.02,w0=southEdge(a)+1.2,w1=southEdge(b)+1.2,deep=5.2;const poly=[[w0,a],[w0+deep,a],[w1+deep,b],[w1,b]];if(a===124||b>245)rim([poly[a===124?0:3],poly[a===124?1:2]],.22,.36,GRANITE,{closed:false});
  rim([poly[1],poly[2]],.22,.36,GRANITE,{closed:false});bed(poly,(x,v)=>southEdge(v)+1.2+deep-x,{edge:false,seed:Math.floor(z/18)});tree((w0+w1)/2+2.2,a+2,['camphor','bauhinia','paperbark'][Math.floor(z/30)%3],.3+.5*hash(z,1),.1);}
 // Hedges and trees between the tram platform and the lawns, open where people walk through.
 for(const [a,b] of [[-13,5],[12,36],[50,64],[71,89],[95,111]]){bed(soft(-114,a,-110.4,b,1),x=>x+114,{seed:a});for(let z=a+3;z<b-1;z+=7)tree(-112.2,z,'bauhinia',.3+.5*hash(z,a),.1);}
 lineOfTrees(-78,-98,-46,-98,'camphor',8);lineOfTrees(-78,-110,-38,-110,'camphor',8);lineOfTrees(-74,106,-34,110,'bauhinia',10);
 lineOfTrees(-89,146,-43,146,'golden trumpet',9,true);lineOfTrees(28.5,-100,28.5,30,'royal palm',9);lineOfTrees(28.5,-330,28.5,-134,'royal palm',9);
 lineOfTrees(28.5,148,28.5,204,'paperbark',7);lineOfTrees(89.5,-90,89.5,30,'flame tree',12);lineOfTrees(89.5,52,89.5,100,'flame tree',12);
 lineOfTrees(-81.5,52,-81.5,110,'bauhinia',8.5);lineOfTrees(-104.5,97,-84,97,'golden trumpet',7);
 // Hedges between the south walk and the railway, and round the playground.
 for(let z=124;z<234;z+=17)bed(soft(-10.4,z,-7.9,z+13,.8),x=>x+10.4,{seed:z});
 for(const [a,b,c,d] of [[-27.5,206,-24.6,227],[-60,204.4,-46,207],[-36,204.4,-27.5,207]])if(a>southEdge(d)+7)bed(soft(a,b,c,d,.8),(x,z)=>Math.min(x-a,z-b),{seed:a});
 for(let i=0;i<9;i++){const a=i*.7+.35,x=PLAY.x+Math.cos(a)*(PLAY.r+4.2),z=PLAY.z+Math.sin(a)*(PLAY.r+4.2);if(x>southEdge(z)+8&&x<-29&&z>209&&pit(x,z))tree(x,z,i%3?'camphor':'flame tree',.2+.5*hash(i,x));}
 for(const z of [207,213,219]){const x0=20,x1=Math.min(86,86-(z-207)*3.4);lineOfTrees(x0,z,x1,z,'camphor',9);}
 for(const [a,b,c,d] of [[-88,140.9+2.2,-62,144.9],[-58,143.1,-41,144.9]])bed(soft(a,b,c,d,.7),(x,z)=>z-b,{seed:a});
 // The grove at the southern tip: trees in round seats.
 for(const [x,z] of [[-38,234],[-28,232],[-34,243],[-24,243],[-29,252]]){if(!clear(x,z,2))continue;const y=level(x,z);rim(disc(x,z,1.3,20),.5,.46,STONE);drape(disc(x,z,1.35,20),m.ground,SOIL,.34);tree(x,z,'camphor',.35+.5*hash(x,z),.34);for(let i=0;i<7;i++){const a=i*.9;shrub(x+Math.cos(a)*.95,z+Math.sin(a)*.95,i%2?LIME:HEDGE,.45,.32);}}

 // ---- Paving: planked walks and dark bands give the ground its scale
 const walk=(x0,z0,x1,z1,turn=false)=>drape(rect(x0,z0,x1,z1),m.plank,0xffffff,.03,{turn});
 walk(-23.5,150,-16.5,232);walk(-96,130.2,-37,136);walk(24,104,31,-104,true);walk(87,-104,92,104);walk(-76,-26,-71,38);
 for(let z=-320;z<=200;z+=14){drape(rect(20,z,156,z+.5),m.ground,0x8f8d86,.022);if(z<-124||z>120)drape(rect(-118,z,-8,z+.5),m.ground,0x8f8d86,.022);}
 // Warning and guide tiles, as at every Hong Kong station: along the covered walks to the doors.
 for(const w of WALKWAYS){const [a,b]=[w.from,w.to],along=a[1]===b[1];for(const k of [1]){const o=.0;drape(along?rect(Math.min(a[0],b[0]),a[1]+o-.15,Math.max(a[0],b[0]),a[1]+o+.15):rect(a[0]+o-.15,Math.min(a[1],b[1]),a[0]+o+.15,Math.max(a[1],b[1])),m.ground,0xd2a92c,.05*k);}}

 // ---- Covered walkways: round columns in pairs, a deep dark fascia, planted roof, a light line beneath
 for(const {from:a,to:b} of WALKWAYS){
  const l=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.round(l/6),ux=(b[0]-a[0])/l,uz=(b[1]-a[1])/l,turn=Math.atan2(-uz,ux),at=(d,o)=>[a[0]+ux*d-uz*o,a[1]+uz*d+ux*o];
  drape([at(0,-2.3),at(l,-2.3),at(l,2.3),at(0,2.3)],m.plank,0xe9e6de,.035,{turn:Math.abs(uz)>.5});
  const tops=Array.from({length:n+1},(_,i)=>level(...at(l*i/n,0))??level(...at(l*i/n+(i?-.6:.6),0)));
  for(let i=0;i<=n;i++){const d=Math.min(l-.5,Math.max(.5,l*i/n));
   for(const o of [-1.75,1.75]){const [x,z]=at(d,o),y=level(x,z)??tops[i];put('post',0xb7b4aa,x,y+1.58,z,.17,3.2,.17);}
   if(i===n)break;
   const [x,z]=at(l*(i+.5)/n,0),run=l/n,y=(tops[i]+tops[i+1])/2+3.3,tilt=Math.atan2(tops[i+1]-tops[i],run),say={roll:tilt};
   put('box',0xd9d6cc,x,y,z,run+.04,.16,4.5,turn,say);
   for(const o of [-2.32,2.32]){const [u,v]=at(l*(i+.5)/n,o);put('box',DARK,u,y+.06,v,run+.04,.42,.16,turn,say);}
   put('box',0x6f8048,x,y+.17,z,run+.04,.18,4.3,turn,say);
   put('box',0xffffff,x,y-.095,z,run*.62,.035,.13,turn,{mat:m.glow,...say});
   if(i%3===1){const [u,v]=at(l*(i+.5)/n,1.45);bench(u,v,turn);}
   if(i%3===0){const w=worldCoordinates(x,z);lampPositions.push({s:project(w.x,w.z),x:w.x,y:y-.1,z:w.z});}
  }
  for(const d of [0,l]){const [x,z]=at(d,0);put('box',DARK,x,(d?tops[n]:tops[0])+3.36,z,.16,.42,4.8,turn);}
 }

 // ---- The market
 const sign=(i,w,h,x,y,z,turn)=>{const g=new T.PlaneGeometry(w,h).toNonIndexed(),uv=g.attributes.uv,big=i<0,u0=big?0:(i%2)*.5,v0=big?0:1-((i>>1)+1)*.125,uw=big?1:.5;for(let k=0;k<uv.count;k++)uv.setXY(k,u0+uv.getX(k)*uw,v0+uv.getY(k)*.125);g.applyMatrix4(X.compose(new T.Vector3(x,y,z),q.setFromEuler(e.set(0,turn,0)),new T.Vector3(1,1,1)));gather(m.sign,x,z,g);};
 const goods=(at,y,n,seed)=>{for(let i=0;i<n;i++){const [x,z]=at(-1.05+2.1*i/(n-1),.1*(i%2)),c=[0xc9402c,0xe0a42f,0x6f9a3c,0xe8dcc0,0x3f6f9e,0xb56b3a][Math.floor(hash(seed,i)*6)];put('box',c,x,y+.12,z,.26,.16+.16*hash(i,seed),.34);}};
 for(const s of SHOPS){
  const turn=s.turn??(s.facing>0?0:Math.PI),y=level(s.x,s.z);if(y===null)continue;
  const c=Math.cos(turn),k=Math.sin(turn),at=(u,v)=>[s.x+u*c+v*k,s.z-u*k+v*c],b=(colour,u,h,v,w,t,d,o)=>{const [x,z]=at(u,v);put('box',colour,x,y+h,z,w,t,d,turn,o);};
  const label=s.name%NAMES.length;
  if(s.kind==='C'){// a twenty-foot container with its long side opened
   const paint=CONTAINERS[s.name%CONTAINERS.length],trim=new T.Color(paint).multiplyScalar(.72).getHex();
   b(paint,0,1.42,-1.14,6,2.5,.1);b(paint,0,2.66,0,6.06,.1,2.44);b(DARK,0,.1,0,6,.2,2.4);for(const u of [-2.96,2.96])b(paint,u,1.42,0,.12,2.5,2.4);
   for(let u=-2.7;u<=2.7;u+=.45)b(trim,u,1.42,-1.21,.16,2.3,.05);for(const u of [-3.04,3.04])for(const v of [-.8,-.4,0,.4,.8])b(trim,u,1.42,v,.05,2.3,.14);
   b(paint,-2.2,1.42,1.16,1.5,2.5,.08);b(0xe9dfc9,.75,1.5,-1.05,4.2,2.1,.06);for(const h of [1.35,1.8])b(TIMBER,.75,h,-.9,4,.05,.3);
   b(TIMBER,.75,.62,.98,4.3,.84,.42);b(0xd8d2c4,.75,1.07,1.02,4.5,.06,.62);{const [x,z]=at(.7,.85);goods((u,v)=>at(.75+u*1.7,1+v),y+1.08,8,s.name);put('box',0xffffff,x,y+2.5,z,3.8,.05,.1,turn,{mat:m.glow});}
   for(let i=0;i<9;i++)b(i%2?0xf3eee2:new T.Color(paint).getHex(),-1.35+i*.525,2.42,1.85,.525,.05,1.5,{tilt:.3});
   {const [x,z]=at(.6,1.28);put('box',DARK,x,y+3.08,z,4.1,.86,.1,turn);const [u,v]=at(.6,1.35);sign(label,3.9,.74,u,y+3.08,v,turn);}
   b(0x23282a,-2.2,1.5,1.215,1.0,1.3,.03);// a chalk board by the hatch
   for(const u of [-.6,1.7]){const [x,z]=at(u,3.0);put('post',STEEL,x,y+.36,z,.035,.72,.035);put('post',0xe8e2d4,x,y+.74,z,.38,.04,.38);for(const o of [-.62,.62]){const [p,r]=at(u+o,3.0);put('post',paint,p,y+.24,r,.16,.46,.16);}}
  }else{// a three-metre canopy with a table of goods
   const cloth=CANOPIES[s.name%CANOPIES.length];for(const u of [-1.45,1.45])for(const v of [-1.45,1.45]){const [x,z]=at(u,v);put('post',0xd9dcdc,x,y+1.2,z,.03,2.4,.03);put('box',0x6d7072,x,y+.07,z,.3,.14,.3,turn);}
   {const [x,z]=at(0,0);put('roof',cloth,x,y+2.95,z,3.15,.95,3.15,turn);}
   for(const [u,v,w,d] of [[0,1.52,3.1,.03],[0,-1.52,3.1,.03],[1.52,0,.03,3.1],[-1.52,0,.03,3.1]])b(cloth,u,2.34,v,w,.3,d);
   {const [x,z]=at(0,1.56);sign(label,2.1,.42,x,y+2.33,z,turn);}
   b([0x7c2d28,0x28566b,0xe6ddc8,0x3c6446][s.name%4],0,.4,.75,2.5,.8,.7);b(0xe9e4d6,0,.82,.75,2.6,.05,.8);goods((u,v)=>at(u,.75+v),y+.84,7,s.name);b(0x9b7b52,-.8,.2,-.7,.6,.4,.5);b(0xa98a5e,.5,.25,-.9,.7,.5,.5);b(0x7d8a8c,0,1.5,-1.3,2.4,1.1,.04);
   {const [x,z]=at(0,0);put('ball',0xffffff,x,y+2.35,z,.1,.1,.1,0,{mat:m.glow});}
  }
  // Solid to walk round: the collision pass reads the shapes themselves.
 }
 // Strings of lamps across the aisle, and the market's gates.
 {const {x0,x1,z}=AISLE,poles=[];for(let x=x0-2;x<=x1+4;x+=9.6)poles.push(x);
  for(const x of poles)for(const o of [-3.3,3.3]){const y=level(x,z+o);if(y!==null)put('post',DARK,x,y+2.1,z+o,.05,4.2,.05);}
  for(let i=0;i<poles.length;i++)for(const [a,b] of [[[poles[i],-3.3],[poles[i],3.3]],...(i+1<poles.length?[[[poles[i],-3.3],[poles[i+1],3.3]],[[poles[i],3.3],[poles[i+1],-3.3]]]:[])]){
   const n=Math.round(Math.hypot(b[0]-a[0],b[1]-a[1])/.95),pt=t=>{const x=a[0]+(b[0]-a[0])*t,v=z+a[1]+(b[1]-a[1])*t;return [x,(level(x,v)??0)+4.15-.55*4*t*(1-t),v];};
   for(let j=0;j<n;j++){const p=pt(j/n),r=pt((j+1)/n),l=Math.hypot(r[0]-p[0],r[1]-p[1],r[2]-p[2]);put('box',0x2a2d2e,(p[0]+r[0])/2,(p[1]+r[1])/2,(p[2]+r[2])/2,l,.018,.018,Math.atan2(-(r[2]-p[2]),r[0]-p[0]),{roll:Math.atan2(r[1]-p[1],Math.hypot(r[0]-p[0],r[2]-p[2]))});if(j)put('ball',0xffffff,p[0],p[1]-.09,p[2],.065,.08,.065,0,{mat:m.glow});}}
  for(let x=x0+4;x<x1;x+=16){const w=worldCoordinates(x,z);lampPositions.push({s:project(w.x,w.z),x:w.x,y:level(x,z)+4,z:w.z});}
  for(const [x,turn] of [[x0-4.5,-Math.PI/2],[x1+5.5,Math.PI/2]]){const y=level(x,z);for(const o of [-3.2,3.2])put('box',0x7a2a25,x,y+2.3,z+o,.3,4.6,.3);put('box',0x7a2a25,x,y+4.55,z,.34,.3,7.2);put('box',DARK,x,y+3.85,z,.12,.98,6.3);for(const s of [-1,1])sign(-1,6.1,.77,x+s*.08,y+3.85,z,s*Math.PI/2);}
  for(const [x,o] of [[-88.2,-3.3],[-67.4,3.3],[-48.2,-3.3]])bins(x,z+o,0);
 }

 // ---- Pool, deck and flowers
 {const {x0,x1,z0,z1}=POOL,poly=rect(x0,z0,x1,z1),y=Math.max(...[...poly,[x0,(z0+z1)/2],[x1,(z0+z1)/2],[(x0+x1)/2,(z0+z1)/2]].map(p=>level(...p)));
  const g=new T.PlaneGeometry(x1-x0,z1-z0).rotateX(-Math.PI/2).translate((x0+x1)/2,y+.17,(z0+z1)/2).toNonIndexed();g.deleteAttribute('uv');gather(m.water,x0,z0,g);
  rim(poly,.35,.24,0x2c3031,{base:y});drape(rect(x0-6.4,z0-3,x0-.35,z1+3),m.plank,0xc19a70,.04,{turn:true});drape(rect(x1+.35,z0-3,x1+2.2,z1+3),m.plank,0xffffff,.04);
  for(let z=z0+2;z<z1;z+=4.5)pot(x1+1.3,z,true);for(let z=z0+4;z<z1;z+=10)bench(x0-2.2,z,-Math.PI/2);
  // Two flat islands in the water, each with a low seat.
  for(const z of [z0+11,z1-11]){put('box',0x8b8d8d,(x0+x1)/2,y+.16,z,5.2,.2,5.2);put('box',0x6a6d6e,(x0+x1)/2,y+.45,z,1.8,.4,.6);}
 }

 // ---- Playground on soft flooring
 {const {x,z,r}=PLAY,y=level(x,z);drape(disc(x,z,r),m.ground,0xd9a247,.045);drape(disc(x+1.5,z-1,r*.62),m.ground,0xc9673a,.06);drape(disc(x-4,z+4,2.6),m.ground,0x3f8a8c,.07);rim(disc(x,z,r),.2,.1,GRANITE);
  const G=0x4b5053,O=0xd9652b,A=0xb9bec0;// swing, tower with slide, climbing net, spring riders
  for(const u of [-2.3,2.3])for(const s of [-1,1])put('post',G,x-5+u,y+1.15,z-4+s*.62,.06,2.45,.06,0,{tilt:-s*.5});put('post',O,x-5,y+2.22,z-4,.06,4.7,.06,0,{roll:Math.PI/2});
  for(const u of [-1,1]){for(const o of [-.22,.22])put('box',A,x-5+u+o,y+1.38,z-4,.02,1.7,.02);put('box',0x24282a,x-5+u,y+.54,z-4,.52,.05,.22);}
  for(const [u,v] of [[2,-1.5],[5.4,1.6]]){for(const a of [-.75,.75])for(const b of [-.75,.75])put('post',G,x+u+a,y+1.75,z+v+b,.05,3.5,.05);put('box',0x9aa0a2,x+u,y+1.5,z+v,1.5,.08,1.5);put('box',O,x+u,y+1.95,z+v+.76,1.4,.8,.05);put('box',0x8b9194,x+u+.76,y+.85,z+v,.05,1.2,1.4);for(const a of [-.75,.75])put('box',G,x+u,y+3.45,z+v+a,1.55,.07,.07);}
  put('post',A,x+3.7,y+2.0,z+.05,.48,3.5,.48,-.74,{roll:Math.PI/2});put('box',A,x+.3,y+.85,z-1.5,2.7,.06,.6,0,{roll:.56});for(const s of [-.32,.32])put('box',O,x+.3,y+.98,z-1.5+s,2.7,.22,.05,0,{roll:.56});
  for(const [u,v,c] of [[-4.6,4.6,O],[-3.2,3.3,0x2f7f9b]]){put('post',G,x+u,y+.25,z+v,.07,.5,.07);put('box',c,x+u,y+.66,z+v,.95,.36,.28,.6);put('ball',c,x+u+.42,y+.96,z+v-.28,.18,.2,.16);}
  for(const a of [.3,1.2,2.3,3.4,4.6,5.5]){const u=x+Math.cos(a)*(r+1.6),v=z+Math.sin(a)*(r+1.6);if(clear(u,v,1))bench(u,v,Math.atan2(-Math.cos(a),-Math.sin(a))+Math.PI);}
 }
 // ---- Ball court in the parks' red and green, fenced, and fitness frames beside it
 {const {x0,x1,z0,z1}=COURT,y=(a,b)=>level(a,b),cx=(x0+x1)/2,cz=(z0+z1)/2,line=(a,b,c,d)=>drape(rect(Math.min(a,c)-.03,Math.min(b,d)-.03,Math.max(a,c)+.03,Math.max(b,d)+.03),m.ground,0xf1eee4,.07);
  drape(rect(x0-2,z0-2,x1+2,z1+2),m.ground,0x8e3f34,.045);drape(rect(x0,z0,x1,z1),m.ground,0x3b6f52,.055);
  for(const [a,b,c,d] of [[x0,z0,x1,z0],[x0,z1,x1,z1],[x0,z0,x0,z1],[x1,z0,x1,z1],[cx,z0,cx,z1],[x0,cz-2.45,x0+5.8,cz-2.45],[x0,cz+2.45,x0+5.8,cz+2.45],[x0+5.8,cz-2.45,x0+5.8,cz+2.45],[x1,cz-2.45,x1-5.8,cz-2.45],[x1,cz+2.45,x1-5.8,cz+2.45],[x1-5.8,cz-2.45,x1-5.8,cz+2.45]])line(a,b,c,d);
  for(const s of [-1,1]){const x=s<0?x0:x1,h=y(x,cz);put('post',0x2f6b8f,x+s*.9,h+1.6,cz,.09,3.3,.09);put('box',0x2f6b8f,x+s*.3,h+3.2,cz,1.3,.1,.1);put('box',0xf3f1ea,x-s*.35,h+3.45,cz,.05,1.05,1.8);put('box',0xd4552c,x-s*.62,h+3.02,cz,.46,.03,.46);}
  const fence=(a,b,c,d)=>{const l=Math.hypot(c-a,d-b),n=Math.round(l/3),t=Math.atan2(-(d-b),c-a);for(let i=0;i<=n;i++){const u=a+(c-a)*i/n,v=b+(d-b)*i/n;put('post',0x3d6b57,u,y(u,v)+1.5,v,.04,3,.04);if(i<n)for(const h of [.1,1,2,2.95]){const p=a+(c-a)*(i+.5)/n,r=b+(d-b)*(i+.5)/n;put('box',0x3d6b57,p,y(p,r)+h,r,l/n,.035,.035,t);}}};
  fence(x0-2,z0-2,x1+2,z0-2);fence(x0-2,z1+2,x1+2,z1+2);fence(x0-2,z0-2,x0-2,z1+2);fence(x1+2,z0-2,x1+2,cz-2);fence(x1+2,cz+2,x1+2,z1+2);
  drape(soft(66,126,78,146,2),m.ground,0x4f7f86,.045);// clear of the turning circle
  for(const [i,z] of [129,133.5,138,142.5].entries()){const h=y(72,z);for(const u of [-1,1])put('post',0x4b5053,72+u,h+(i%2?1.2:.6),z,.05,i%2?2.4:1.2,.05);put('post',0xd9652b,72,h+(i%2?2.35:1.15),z,.035,2,.035,0,{roll:Math.PI/2});put('box',0xd9a247,72,h+.45,z+.6,1.3,.07,.36);}
 }
 for(const [x,z] of COLUMN_LAMPS){const y=level(x,z);if(y===null||!clear(x,z,.1))continue;const w=worldCoordinates(x,z),s=project(w.x,w.z),head=parkLamp(batch,new T.Vector3(w.x,y,w.z),5,mats.lamp,Math.floor(s/240));lampPositions.push({s,x:head.x,y:head.y,z:head.z});}
 // Way-finding columns where the walks meet the doors and the crossing.
 for(const [x,z,t] of [[-109,121.5,.3],[-26,122,0],[-117,46.5,.2],[28,45,0],[27,116,0]]){const y=level(x,z);if(y===null)continue;put('box',0x1d2f3a,x,y+1.25,z,.62,2.5,.14,t);put('box',0xa62944,x,y+2.3,z,.64,.34,.16,t);put('box',0xe9e6dc,x,y+1.35,z,.5,1.2,.17,t);}

 root.position.set(rail.x,0,rail.z);root.rotation.y=Math.atan2(rail.tx,rail.tz)+Math.PI;root.updateMatrixWorld(true);
 // worldCoordinates and this frame must agree to the centimetre: everything above was measured in the one and is drawn in the other.
 const probe=new T.Vector3(40,0,90).applyMatrix4(root.matrixWorld),want=worldCoordinates(40,90);if(Math.hypot(probe.x-want.x,probe.z-want.z)>.01)throw Error('A2 square is turned the wrong way');
 for(const [key,{mat,list}] of lists){const mesh=new T.Mesh(mergeGeometries(list),mat);list.forEach(g=>g.dispose());mesh.name='A2 square '+key;mesh.receiveShadow=true;mesh.castShadow=mat===m.paint;root.add(mesh);}
 return {root,planting,seats,level,turf:m.turf};
}
const SIZES={'camphor':[7,10.5,.36],'bauhinia':[4.6,6.6,.42],'flame tree':[6,8.6,.6],'golden trumpet':[4.4,6.2,.36],'paperbark':[8,11.5,.17],'royal palm':[8,11,.24],'acacia':[6.5,9,.46],'chinese banyan':[8,10.5,.6]};
function within(poly,x,z){let odd=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const [ax,az]=poly[i],[bx,bz]=poly[j];if(az>z!==bz>z&&x<(bx-ax)*(z-az)/(bz-az)+ax)odd=!odd;}return odd;}
