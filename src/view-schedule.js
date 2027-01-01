import * as T from 'three';

// The three cab displays share one feed camera. Keep the moving and boarding
// views live. With the brake set and doors closed, cycle at 8 Hz per display.
// `rate`: at most so many pictures a second on the move (phones); 0 for one every frame.
export function cabSchedule(rate=0){
 let next=0,warm=3;
 return (now,active,parked)=>{
  if(!active){warm=3;next=0;return false;}
  if(!parked||warm>0){
   if(rate&&warm<=0&&now<next)return false;
   if(warm>0)warm--;
   next=now+1000/(rate||24);
   return true;
  }
  if(now<next)return false;
  next=Math.max(now,next+1000/24);
  return true;
 };
}

// Road ripples still animate every frame. Only the image behind them is
// reusable when the viewer is stationary. Force a fresh image on a camera cut.
export function reflectionSchedule(){
 const lastEye=new T.Vector3(),lastAim=new T.Quaternion();
 let lastTime=-Infinity,lastFov,skip=false;
 return (camera,time,enabled)=>{
  if(!enabled){lastTime=-Infinity;skip=false;return false;}
  const distance=lastEye.distanceToSquared(camera.position);
  const turn=1-Math.abs(lastAim.dot(camera.quaternion));
  const changed=distance>4||turn>.002||lastFov!==camera.fov;
  if(!changed&&skip){skip=false;return false;}
  if(!changed&&time-lastTime<.1&&distance<.0004&&turn<1e-7)return false;
  lastEye.copy(camera.position);lastAim.copy(camera.quaternion);
  lastTime=time;lastFov=camera.fov;skip=true;
  return true;
 };
}

// All views drawn in this batch see the same simulation step. Three would
// otherwise traverse the entire world for the monitors, mirror and main view.
export function renderViews(scene,draw){
 const auto=scene.matrixWorldAutoUpdate;
 if(auto)scene.updateMatrixWorld();
 scene.matrixWorldAutoUpdate=false;
 try{draw();}finally{scene.matrixWorldAutoUpdate=auto;}
}

// Phones: how far a fixed thing is worth drawing, from its height and its extent. Kerbs and railings go at about 300 m, lamp posts and signals at
// 500 m, road surfaces at 700 m; anything over 40 m tall stays for as long as the view reaches, so the skyline never changes.
// A layer no camera looks at. Not an empty mask: collision.js still has to walk into these.
export const UNSEEN=1<<30;
export const detailReach=(height,radius)=>height>40?Infinity:250+height*25+Math.min(400,radius*1.6);

// A rail line or a square kilometre of land in one piece is drawn whole for the sliver in view. Cut into blocks that share its vertices, as its
// own children: they hide, wear its material and are walked into (collision.js) exactly as before. Returns the blocks, or nothing if not worth it.
export function cutUp(mesh,cell=240){
 const g=mesh.geometry,p=g.attributes.position,count=(g.index||p).count;
 if(mesh.isInstancedMesh||Array.isArray(mesh.material)||g.groups.length||g.morphAttributes.position||p.isInterleavedBufferAttribute&&!g.index||count<30000||Object.hasOwn(mesh,'onBeforeRender'))return null;
 const e=mesh.matrixWorld.elements,index=g.index?.array,blocks=new Map();
 for(let i=0;i<count;i+=3){
  const a=index?index[i]:i,x=p.getX(a),y=p.getY(a),z=p.getZ(a);
  const key=Math.floor((e[0]*x+e[4]*y+e[8]*z+e[12])/cell)*4096+Math.floor((e[2]*x+e[6]*y+e[10]*z+e[14])/cell);
  let list=blocks.get(key);if(!list)blocks.set(key,list=[]);
  if(index)list.push(a,index[i+1],index[i+2]);else list.push(i,i+1,i+2);
 }
 if(blocks.size<2)return null;
 const v=new T.Vector3(),pieces=[];
 for(const list of blocks.values()){
  const part=new T.BufferGeometry();for(const name in g.attributes)part.setAttribute(name,g.attributes[name]);
  part.setIndex(new T.BufferAttribute(p.count>65535?new Uint32Array(list):new Uint16Array(list),1));
  part.boundingBox=new T.Box3();for(const i of list)part.boundingBox.expandByPoint(v.fromBufferAttribute(p,i));
  part.boundingSphere=part.boundingBox.getBoundingSphere(new T.Sphere());
  const piece=new T.Mesh(part);Object.defineProperty(piece,'material',{get:()=>mesh.material});
  piece.name=mesh.name;piece.castShadow=mesh.castShadow;piece.receiveShadow=mesh.receiveShadow;piece.renderOrder=mesh.renderOrder;
  piece.matrixAutoUpdate=false;piece.matrixWorld.copy(mesh.matrixWorld);pieces.push(piece);
 }
 mesh.add(...pieces);mesh.layers.mask=UNSEEN;return pieces;
}

// Uses layers, so that it never argues with the code that shows and hides things for its own reasons.
export function detailCull(scene){
 const things=[],box=new T.Box3(),size=new T.Vector3(),fixed=[];
 scene.traverse(mesh=>{if(mesh.isMesh&&!mesh.isSkinnedMesh&&!mesh.matrixAutoUpdate&&mesh.frustumCulled&&!mesh.children.length)fixed.push(mesh);});
 // Land is cut up too, so that only the part in view is drawn, but it never goes by distance: without it the sky shows through.
 const land=m=>m.userData.cityTerrain||/terrain/i.test(m.name);
 for(const mesh of fixed.flatMap(m=>{const parts=cutUp(m)||[m];return land(m)?[]:parts;})){
  const own=mesh.isInstancedMesh?mesh:mesh.geometry;
  if(!own.boundingBox)own.computeBoundingBox();
  if(own.boundingBox.isEmpty())continue;
  box.copy(own.boundingBox).applyMatrix4(mesh.matrixWorld).getSize(size);
  const sphere=box.getBoundingSphere(new T.Sphere()),reach=detailReach(size.y,sphere.radius);
  if(reach<Infinity)things.push({mesh,sphere,reach,mask:mesh.layers.mask});
 }
 let turn=0;
 return (eye,scale=1)=>{// a tenth of them each frame
  for(let i=turn++%10;i<things.length;i+=10){const {mesh,sphere,reach,mask}=things[i];mesh.layers.mask=sphere.distanceToPoint(eye)<reach*scale?mask:UNSEEN;}
 };
}

// Reflector uses an oblique clipping plane, which lets districts beyond the
// normal far plane leak into the road pass. Reuse frozen world-space bounds.
// Keep sky, dynamic objects, large intersecting buildings and light sources.
export function reflectionCull(scene){
 const candidates=[],hidden=[];
 scene.traverse(mesh=>{
  const sphere=mesh.userData.sphere;
  if(mesh.isMesh&&sphere&&mesh.frustumCulled&&!mesh.matrixAutoUpdate&&!mesh.children.length){
   candidates.push({mesh,sphere,reach:(sphere.radius+320)**2});
  }
 });
 return {
  hide(eye){
   for(const {mesh,sphere,reach} of candidates){
    if(mesh.visible&&sphere.center.distanceToSquared(eye)>reach){
     mesh.visible=false;hidden.push(mesh);
    }
   }
  },
  restore(){while(hidden.length)hidden.pop().visible=true;}
 };
}
