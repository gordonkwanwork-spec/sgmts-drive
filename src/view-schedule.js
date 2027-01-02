import * as T from 'three';

// Before a figure is first drawn three.js measures every point of it through its bones: 40 ms on a phone when a few come into view together.
// One point in eight and a margin of an eighth say as much about whether it is in the picture.
export function quickFigureBounds(){
 const at=new T.Vector3(),box=new T.Box3();
 T.SkinnedMesh.prototype.computeBoundingSphere=function(){
  const n=this.geometry.attributes.position.count,step=n>800?8:1;box.makeEmpty();
  for(let i=0;i<n;i+=step)box.expandByPoint(this.getVertexPosition(i,at));
  const sphere=this.boundingSphere??=new T.Sphere();box.getCenter(sphere.center);let r=0;
  for(let i=0;i<n;i+=step)r=Math.max(r,sphere.center.distanceToSquared(this.getVertexPosition(i,at)));
  sphere.radius=Math.sqrt(r)*(step>1?1.125:1);
 };
}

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
  next=rate?now+1000/rate:Math.max(now,next+1000/24);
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
  piece.layers.mask=mesh.layers.mask;piece.matrixAutoUpdate=false;piece.matrixWorld.copy(mesh.matrixWorld);pieces.push(piece);
 }
 mesh.add(...pieces);mesh.layers.mask=UNSEEN;return pieces;
}

// Uses layers, so that it never argues with the code that shows and hides things for its own reasons.
// `small`: phones also drop small things early and have big ones cut up. Everywhere, low buildings and flat land go only at `limit`, where the haze
// has already taken them, whatever the load: a row of houses that turns up at 600 m is seen turning up. Towers and hills never go.
// `sight` (unseen.js): what stands wholly behind something else from this stretch of line is not drawn either.
// `join` may replace many of the things with fewer (join.js).
export function detailCull(scene,small=true,sight=null,reachOf=detailReach,join=null){
 const things=[],box=new T.Box3(),size=new T.Vector3(),fixed=[],stays=new Set();
 scene.traverse(mesh=>{if(mesh.isMesh&&!mesh.isSkinnedMesh&&!mesh.matrixAutoUpdate&&mesh.frustumCulled&&!mesh.children.length)fixed.push(mesh);});
 const lasting=m=>m.userData.cityTerrain||/terrain|building|house|lowrise|midrise|tower|podium/i.test(m.name+' '+(m.userData.category??''));
 for(const mesh of small?fixed.flatMap(m=>{const parts=cutUp(m)||[m];if(lasting(m))for(const p of parts)stays.add(p);return parts;}):fixed){
  const own=mesh.isInstancedMesh?mesh:mesh.geometry;
  if(!own.boundingBox)own.computeBoundingBox();
  if(own.boundingBox.isEmpty())continue;
  box.copy(own.boundingBox).applyMatrix4(mesh.matrixWorld).getSize(size);
  const sphere=box.getBoundingSphere(new T.Sphere()),reach=!small||stays.has(mesh)||lasting(mesh)?Infinity:reachOf(size.y,sphere.radius);
  if(size.y<=40||sight)things.push({mesh,sphere,reach,tall:size.y>40,mask:mesh.layers.mask,box:box.clone(),off:false});
 }
 sight?.adopt(things);join?.(things);
 let turn=0;
 return (eye,scale=1,limit=1900)=>{// a tenth of them each frame
  const all=sight?.update(eye);sight?.move(eye,all,limit);
  for(let i=all?0:turn++%10;i<things.length;i+=all?1:10){const {mesh,sphere,reach,mask,tall,off}=things[i];mesh.layers.mask=!off&&(tall||sphere.distanceToPoint(eye)<Math.min(reach*scale,limit))?mask:UNSEEN;}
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
