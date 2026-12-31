import * as T from 'three';
import {fromHK, DATUM} from './alignment.js';
import {surfaceSampler} from './street/network.js';
import {gradeLandsDMeshes} from './landsd-districts.js';

const boundsFor=(north,south)=>{
 const nw=fromHK(817250,north),se=fromHK(818000,south);
 return {x0:nw.x,x1:se.x,z0:nw.z,z1:se.z};
};
const core={sheet:'6-NW-2B',asset:'chung-fu.glb',north:835700};
export const TSW_NEIGHBOURS=[
 {sheet:'2-SW-22D',asset:'tsw-2-sw-22d.glb',north:836300},
 {sheet:'6-NW-2D',asset:'tsw-6-nw-2d.glb',north:835100},
 {sheet:'6-NW-7B',asset:'tsw-6-nw-7b.glb',north:834500},
];
export const CHUNG_FU_BOUNDS=boundsFor(836000,835400);
export const TSW_STRIP_BOUNDS=boundsFor(836600,834200);
function contains({x0,x1,z0,z1},x,z,pad){
 return x>=x0-pad&&x<=x1+pad&&z>=z0-pad&&z<=z1+pad;
}
export const inTinShuiWaiStrip=(x,z,pad=0)=>contains(TSW_STRIP_BOUNDS,x,z,pad);
export const A10_LIFT_Z=-32;
export const A10_STAIR_OPENING={near:-12.25,far:2.65,half:.98};
// Station-local z points west, opposite to increasing guideway chainage.
export const A10_DECK_OPENINGS=[
 {near:A10_LIFT_Z-1.4,far:A10_LIFT_Z+1.4,half:1.4},
 A10_STAIR_OPENING
];
export const CHUNG_FU_FOOTBRIDGE={...fromHK(817683.2,835834.9),y:6.25};

// Bank sections follow the LandsD terrain at Chung Fu and the orthophotos
// along the adjoining sheets, including beneath the existing bridges.
const waterSections=[
 [836600,817733,817791],[836550,817711,817766],[836500,817690,817746],
 [836450,817672,817726],[836400,817646,817704],[836350,817626,817688],
 [836300,817601,817658],[836250,817577,817634],[836200,817560,817615],
 [836150,817534,817595],[836100,817513,817576],[836050,817494,817553],
 [836000,817486,817540],[835960,817473,817530],[835920,817465,817523],
 [835880,817459,817514],[835850,817455,817509],[835834.9,817453,817508],
 [835810,817448,817504],[835770,817442,817498],[835730,817436,817490],
 [835690,817431,817486],[835650,817428,817483],[835610,817428,817482],
 [835570,817429,817484],[835530,817434,817489],[835500,817439,817493],
 [835478,817443,817496],[835445,817453,817508],[835400,817463,817525],
 [835350,817483,817551],[835300,817510,817574],[835250,817533,817600],
 [835200,817558,817625],[835150,817590,817647],[835100,817616,817675],
 [835050,817644,817700],[835000,817673,817730],[834950,817701,817760],
 [834900,817735,817785],[834850,817765,817814],[834800,817814,817875],
 [834750,817839,817895],[834700,817866,817922],[834650,817892,817943],
 [834600,817914,817956],[834560,817923,817947],[834500,817914,817935],
 [834450,817899,817926],[834400,817885,817919],[834350,817859,817899],
 [834300,817839,817878],[834250,817821,817860],[834200,817808,817842]
];
const bank=side=>waterSections.map(([n,w,e])=>fromHK(side===0?w:e,n));
export const CHUNG_FU_CHANNEL=[...bank(0),...bank(1).reverse()];
export function inChungFuChannel(x,z){
 for(let i=1;i<waterSections.length;i++){
  const a=waterSections[i-1],b=waterSections[i];
  const {z:za}=fromHK(0,a[0]),{z:zb}=fromHK(0,b[0]);
  if(z<za||z>zb)continue;
  const t=(z-za)/(zb-za),w=fromHK(T.MathUtils.lerp(a[1],b[1],t),0).x,e=fromHK(T.MathUtils.lerp(a[2],b[2],t),0).x;
  return x>=w&&x<=e;
 }
 return false;
}

export function buildChungFuTile(source,anisotropy=4,neighbours=[]){
 const root=new T.Group();root.name='Chung Fu · LandsD 6-NW-2B';
 root.userData.credit='Contains 3D spatial data and imagery © Lands Department, HKSAR Government';
 const bounds=neighbours.length?TSW_STRIP_BOUNDS:CHUNG_FU_BOUNDS;
 const sheets=[{...core,source},...neighbours].sort((a,b)=>b.north-a.north);
 const roadMeshes=[],terrains=[];
 for(const {sheet,north,source:model} of sheets){
  const origin=fromHK(817625,north);
  model.name='LandsD '+sheet;
  model.position.set(origin.x,6-DATUM,origin.z);root.add(model);model.updateWorldMatrix(true,true);
  const terrain=model.children.find(child=>child.userData.category==='terrain');
  if(!terrain?.isMesh)throw Error('Terrain is missing from LandsD sheet '+sheet);
  terrain.receiveShadow=true;
  if(terrain.material.map)terrain.material.map.anisotropy=anisotropy;
  terrain.material.roughness=1;terrain.material.metalness=0;
  model.traverse(mesh=>{
   if(!mesh.isMesh||mesh===terrain)return;
   mesh.receiveShadow=true;mesh.castShadow=true;
   if(mesh.userData.category==='bridge')roadMeshes.push(mesh);
  });
  // The existing surface sampler indexes world-space geometry.
  terrain.geometry.applyMatrix4(terrain.matrixWorld);
  terrain.removeFromParent();terrain.position.set(0,0,0);terrain.quaternion.identity();terrain.scale.setScalar(1);
  terrain.name='Terrain · LandsD '+sheet;
  root.add(terrain);terrains.push(terrain);
 }
 const landHeight=surfaceSampler(terrains);
 root.updateMatrixWorld(true);
 const ray=new T.Raycaster(),down=new T.Vector3(0,-1,0),start=new T.Vector3();
 const roadDecks=roadMeshes.map(node=>[node,new T.Box3().setFromObject(node)]);
 // Four signs are baked into the bridge meshes. Offsets are metres along
 // and left of the surveyed deck axis. Move the post and plate together,
 // leaving the deck triangles in their original positions.
 function setBackSigns(id,f,half){
  const signs={
   I174893530602063C0:[[9.9,-2.46],[67.3,2.44]],
   I177343490502063C0:[[50.5,1.85]],
   I178533468802063C0:[[13.3,-2.94]]
  }[id];
  const deck=roadDecks.find(([mesh])=>mesh.userData.landsd_id===id);
  if(!deck||!signs)return;
  const [mesh,bounds]=deck,geo=mesh.geometry,pos=geo.attributes.position;
  const local=mesh.matrixWorld.clone().invert(),v=new T.Vector3();
  for(let i=0;i<pos.count;i++){
   v.fromBufferAttribute(pos,i).applyMatrix4(mesh.matrixWorld);
   const x=v.x-f.x,z=v.z-f.z,d=x*f.tx+z*f.tz,l=x*f.lx+z*f.lz;
   for(const [along,lat] of signs){
    if(Math.abs(d-along)>.16||Math.abs(l-lat)>.38)continue;
    const shift=Math.sign(lat)*(half+.55)-lat;
    v.x+=shift*f.lx;v.z+=shift*f.lz;
    v.applyMatrix4(local);pos.setXYZ(i,v.x,v.y,v.z);
    break;
   }
  }
  pos.needsUpdate=true;geo.boundsTree?.refit();
  geo.computeBoundingBox();geo.computeBoundingSphere();bounds.setFromObject(mesh);
 }
 function deckHeight(id,x,z){
  const deck=roadDecks.find(([mesh])=>mesh.name.includes(id)||mesh.userData.landsd_id===id);
  if(!deck)return null;
  const [mesh,{min,max}]=deck;
  if(x<min.x||x>max.x||z<min.z||z>max.z)return null;
  ray.set(start.set(x,Math.min(max.y+.5,6),z),down);ray.far=12;
  return ray.intersectObject(mesh,false).find(h=>h.face.normal.y>.72)?.point.y??null;
 }
 function groundAt(x,z,guessY){
  const base=landHeight(x,z);
  if(!Number.isFinite(guessY))return base;
  let road=null;
  for(const [mesh,{min,max}] of roadDecks){
   if(x<min.x||x>max.x||z<min.z||z>max.z)continue;
   if(!mesh.geometry.boundsTree&&mesh.geometry.computeBoundsTree)mesh.geometry.computeBoundsTree();
   ray.set(start.set(x,guessY+.42,z),down);ray.far=3;
   for(const hit of ray.intersectObject(mesh,false)){
    if(hit.face.normal.y>.55&&hit.point.y>-6.48&&(road===null||hit.point.y>road))road=hit.point.y;
   }
  }
  // At the water's edge, refuse a walking step into the open channel.
  if(road===null&&inChungFuChannel(x,z))return NaN;
  return road!==null&&(base===null||road>base)?road:base;
 }
 return {root,bounds,gradeLand:grade=>gradeLandsDMeshes(terrains,grade),contains:(x,z,pad=0)=>contains(bounds,x,z,pad),landHeight,groundAt,deckHeight,setBackSigns};
}
