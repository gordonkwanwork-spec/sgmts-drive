import * as T from 'three';

// The three cab displays share one feed camera. Keep the moving and boarding
// views live. With the brake set and doors closed, cycle at 8 Hz per display.
export function cabSchedule(){
 let next=0,warm=3;
 return (now,active,parked)=>{
  if(!active){warm=3;next=0;return false;}
  if(!parked||warm>0){
   if(warm>0)warm--;
   next=now+1000/24;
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
