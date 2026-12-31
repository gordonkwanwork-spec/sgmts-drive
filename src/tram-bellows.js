import * as T from 'three';

// art.glb has 16 pleated rings from z=5 to z=5.6, with the rubber inset from the bodyshell.
export function fitTramBellows(sections){
 const mouthStart=4.975,mouthEnd=5.625,pitch=10.6;
 // Bind the physical pairs once so they stay connected when the driving cab changes.
 const joints=sections.slice(0,-1).map((section,i)=>{
  const next=sections[i+1],mesh=section.getObjectByName(section.name+'_rubber');
  const geometry=mesh.geometry=mesh.geometry.clone(),positions=geometry.attributes.position;
  positions.setUsage(T.DynamicDrawUsage);geometry.attributes.normal.setUsage(T.DynamicDrawUsage);
  const rest=positions.clone();
  for(let j=0;j<rest.count;j++){
   const ring=Math.round((rest.getZ(j)-5)/.04);
   // Flare the mouths to the bodyshell profile and overlap each car by 2.5 cm.
   if(ring===0||ring===15){
    const inset=ring===0 ? .93 : .97;
    rest.setXYZ(j,rest.getX(j)/inset,.30+(rest.getY(j)-.40)/.92,ring===0 ? mouthStart : mouthEnd);
   }
  }
  return {section,next,geometry,positions,rest,last:new T.Matrix4()};
 });
 const relative=new T.Matrix4(),point=new T.Vector3();
 const update=()=>{
  for(const {section,next,geometry,positions,rest,last} of joints){
   section.updateWorldMatrix(true,false);next.updateWorldMatrix(true,false);
   relative.copy(section.matrixWorld).invert().multiply(next.matrixWorld);
   if(relative.elements.every((value,i)=>Math.abs(value-last.elements[i])<1e-6))continue;
   last.copy(relative);
   for(let i=0;i<rest.count;i++){
    const x=rest.getX(i),y=rest.getY(i),z=rest.getZ(i),weight=(z-mouthStart)/(mouthEnd-mouthStart);
    point.set(x,y,z-pitch).applyMatrix4(relative);
    positions.setXYZ(i,x+(point.x-x)*weight,y+(point.y-y)*weight,z+(point.z-z)*weight);
   }
   positions.needsUpdate=true;
   geometry.computeVertexNormals();
   geometry.computeBoundingSphere();
   geometry.computeBoundingBox();
   geometry.boundsTree?.refit();
  }
 };
 update();
 return update;
}
