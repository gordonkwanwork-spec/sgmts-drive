import {fromHK} from './alignment.js';
import {circleIntersects} from './lots/geometry.js';
import {buildLandsDDistrict,settleLand,groundLandsDNeighbourhood,removeLandsDFeatures} from './landsd-districts.js';
import {freezeStatic} from './scene-freeze.js';
import sourceIds from './landsd-hsk-villages.json' with {type:'json'};

export const WEST_ROUTE10_TERRAIN_ASSET='western-terrain/overview.glb';
export const HSK_VILLAGES_ASSET='landsd-hsk-villages.glb';
// Georeferenced west edges of surveyed and terrain-following Route 10 sections,
// sampled every 25 m of HK1980 northing from the installed LandsD infrastructure.
const route10WestEdge=[
 816680,816660,816639,816619,816599,816581,816563,816547,816531,816516,816502,816488,
 816475,816461,816447,816434,816420,816406,816392,816378,816362,816345,816329,816312,
 816297,816286,816280,816279,816278,816269,816260,816253,816247,816242,816237,816234,
 816231,816228,816225,816223,816233,816234,816236,816237,816240,816244,816248,816253,
 816259,816265,816262,816273,816284,816295,816306,816319,816332,816346,816359,816372,
 816385,816397,816408,816419,816429,816439,816448,816456,816465,816472,816480,816486,
 816493,816499,816505,816510,816514,816518,816523,816527,816531,816535,816540,816538,
 816542,816547,816551,816556,816561,816566,816571,816575,816577,816576,816571,816565,
 816558,816550,816542,816533,816523,816512,816500,816486,816470,816455,816439,816423,
 816407,816390,816371,816350,816328,816302,816273,816243,816211,816176,816141,816109,
 816075,816034,815993,815910,815841,815795,815760,815734,815712,815698,815691,815679,
 815665,815650,815635,815620,815604,815591,815528,815496,815466,815435,815405,815379,
 815356,815335,815316,815298,815281,815265,815248,815231,815214,815195,815180,815162,
 815145,815128,815111,815094,815078,815062,815046,815030,815015,815000,814985,814970,
 814955
];
const south=831200,north=835400,interval=25,west=fromHK(814250,0).x;
const zSouth=fromHK(0,south).z,zNorth=fromHK(0,north).z;
const samples=route10WestEdge.map((e,i)=>fromHK(e-4,south+i*interval));
export const WEST_ROUTE10_TERRAIN_SLICES=samples.slice(1).map((a,i)=>{
 const b=samples[i];
 return {x0:west,x1:Math.max(a.x,b.x),z0:a.z,z1:b.z,east0:a.x,east1:b.x};
});
// Coarse rectangles for the flat distant backdrop. The city terrain uses the exact edge.
const bands=[831200,831500,831800,832400,832650,832900,833200,833600,833950,834200,834450,834800,835400];
export const WEST_ROUTE10_TERRAIN_BOUNDS=bands.slice(1).map((end,i)=>{
 const start=bands[i],a=samples[(start-south)/interval],b=samples[(end-south)/interval];
 const edge=Math.min(...samples.slice((start-south)/interval,(end-south)/interval+1).map(p=>p.x));
 return {x0:west,x1:edge,z0:b.z,z1:a.z};
});
function eastEdge(z){
 const i=Math.max(0,Math.min(samples.length-2,Math.floor((zSouth-z)/interval)));
 const a=samples[i],b=samples[i+1],t=Math.max(0,Math.min(1,(a.z-z)/interval));
 return a.x+(b.x-a.x)*t;
}
export function inWestRoute10Terrain(x,z,pad=0){
 return z>=zNorth-pad&&z<=zSouth+pad&&x>=west-pad&&x<=eastEdge(z)+pad;
}
export function buildWestRoute10Terrain(source,anisotropy,{load,register}={}){
 const district=buildLandsDDistrict(source,WEST_ROUTE10_TERRAIN_BOUNDS,anisotropy,'Route 10 western hills · LandsD terrain');
 const blend=(x,z,y)=>{
  if(!inWestRoute10Terrain(x,z,30))return y;
  if(inWestRoute10Terrain(x,z)){
   const level=district.height(x,z);
   return level===null?y:Math.min(y,level-.18);
  }
  const nz=Math.max(zNorth+.4,Math.min(zSouth-.4,z));
  const nx=Math.max(west+.4,Math.min(eastEdge(nz)-.4,x));
  const t=Math.max(0,1-Math.hypot(x-nx,z-nz)/30),level=district.height(nx,nz);
  return level===null?y:y+(level-.18-y)*t*t*(3-2*t);
 };
 const terrainGrades=[];
 const tiles=source.children.filter(mesh=>mesh.userData.sheet).map(mesh=>({
  mesh,sheet:mesh.userData.sheet,bounds:mesh.geometry.boundingBox,sample:null,pending:null,retryAt:0
 }));
 function distance({bounds:{min,max}},x,z){
  return Math.hypot(Math.max(min.x-x,0,x-max.x),Math.max(min.z-z,0,z-max.z));
 }
 let active=0,lastUpdate=-Infinity;
 // Three thousandths of a second a frame while the game runs; straight through while a loading screen is up.
 const settle=async(steps,atOnce)=>{for(;;){if(!atOnce)await new Promise(requestAnimationFrame);const until=performance.now()+3;do if(steps.next().done)return;while(atOnce||performance.now()<until);}};
 function detail(tile,atOnce=false){
  if(!load||tile.sample)return;
  if(tile.pending)return tile.pending;
  if(performance.now()<tile.retryAt)return;
  active++;
  tile.pending=load('western-terrain/'+tile.sheet.toLowerCase()+'.glb').then(async({scene:detailRoot})=>{
   await settle(settleLand(detailRoot,terrainGrades),atOnce);
   const full=buildLandsDDistrict(detailRoot,[],anisotropy,tile.sheet+' · LandsD terrain detail');
   if(!detailRoot.children.some(mesh=>mesh.userData.sheet===tile.sheet))throw Error('Wrong terrain for '+tile.sheet);
   tile.gradeLand=full.gradeLand;
   source.add(detailRoot);
   freezeStatic(detailRoot);
   register?.(detailRoot);
   tile.sample=full.height;
   tile.mesh.visible=false;
  }).catch(error=>{
   tile.retryAt=performance.now()+20000;
   console.warn('Keeping the western terrain overview for '+tile.sheet,error);
  }).finally(()=>{active--;tile.pending=null;});
  return tile.pending;
 }
 return {...district,contains:inWestRoute10Terrain,blend,
  gradeLand(grade){
   terrainGrades.push(grade);district.gradeLand(grade);
   for(const tile of tiles)tile.gradeLand?.(grade);
  },
  height(x,z){
   let height=null;
   for(const tile of tiles){
    if(!tile.sample||distance(tile,x,z)>0)continue;
    const y=tile.sample(x,z);
    if(y!==null)height=height===null?y:Math.max(height,y);
   }
   return height??district.height(x,z);
  },
  prepare(x,z){return Promise.all(tiles.filter(tile=>distance(tile,x,z)<100).map(tile=>detail(tile,true)));},
  update(x,z,now){
   if(now-lastUpdate<250||active>=2)return;
   lastUpdate=now;
   const nearest=tiles.filter(tile=>!tile.sample&&!tile.pending&&tile.retryAt<=now)
    .map(tile=>({tile,d:distance(tile,x,z)})).filter(({d})=>d<520).sort((a,b)=>a.d-b.d);
   for(const {tile} of nearest.slice(0,2-active))detail(tile);
  }
 };
}

// Georeferenced centreline of Gordon's orange stroke, registered to LandsD orthophotos.
const villagePatch=[
 [688,-895],[528,-956],[317,-1000],[301,-1024],[311,-1104],[424,-1301],[512,-1569],
 [557,-1622],[601,-1620],[647,-1579],[707,-1476],[796,-1201],[777,-1028],[723,-914]
];
export const LANDSD_VILLAGE_PARCELS=new Set(['V-50','47-38','V-29']);
export function hskVillageReplacement(lots){
 const areas=[villagePatch,...lots.filter(lot=>LANDSD_VILLAGE_PARCELS.has(lot.id)).map(lot=>lot.poly)];
 const bounds=areas.map(poly=>({
  poly,x0:Math.min(...poly.map(([x])=>x)),x1:Math.max(...poly.map(([x])=>x)),
  z0:Math.min(...poly.map(([,z])=>z)),z1:Math.max(...poly.map(([,z])=>z))
 }));
 const overlaps=(a,x0,z0,x1,z1)=>x0<=a.x1&&x1>=a.x0&&z0<=a.z1&&z1>=a.z0;
 return {
  contains:(x,z,pad=0)=>bounds.some(area=>overlaps(area,x-pad,z-pad,x+pad,z+pad)&&circleIntersects(x,z,pad,area.poly)),
  overlapsTile:(nw,se)=>bounds.some(area=>overlaps(area,nw.x,nw.z,se.x,se.z))
 };
}
export const hskVillageRoadConflictIds=new Set(sourceIds.roadConflictIds);
export const hskVillageSourceIds=new Set(sourceIds.keptIds);

export function hskVillageStreetConflict(feature,streetMask){
 if(!streetMask)return false;
 const {roadRect,footprint}=feature;
 if(streetMask.overlapsStreet(roadRect))return true;
 // Paved turning and pedestrian spaces are stored independently from the swept street network.
 for(let i=0;i<footprint.length;i++){
  const [x,z]=footprint[i],[X,Z]=footprint[(i+1)%footprint.length];
  const n=Math.max(1,Math.ceil(Math.hypot(X-x,Z-z)));
  for(let k=0;k<n;k++)if(streetMask.onPaving(x+(X-x)*k/n,z+(Z-z)*k/n,.2))return true;
 }
 return streetMask.onPaving(...roadRect.c,.2);
}

export function buildHskVillages(root,{streetMask,ground}){
 const blocked=new Set(),ids=new Set();
 root.name='Hung Shui Kiu and Tin Sam · LandsD village houses';
 root.traverse(mesh=>{
  if(!mesh.isMesh)return;
  mesh.castShadow=true;mesh.receiveShadow=true;
  for(const feature of mesh.userData.features??[]){
   if(hskVillageStreetConflict(feature,streetMask))blocked.add(feature.id);
   else ids.add(feature.id);
  }
 });
 removeLandsDFeatures(root,blocked);
 groundLandsDNeighbourhood(root,ground);
 return {root,ids,blocked};
}
