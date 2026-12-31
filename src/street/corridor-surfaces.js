import * as T from 'three';

export function installCorridorSurfaces(materials,paths,aggregate){
 const bodies=Array.from({length:3},()=>new T.Vector4(1e5,1e5,0,1));
 const elevations=new T.Vector3();
 const points=paths.flat(),margin=180;
 const x0=Math.min(...points.map(p=>p.x))-margin,z0=Math.min(...points.map(p=>p.z))-margin;
 const width=Math.max(...points.map(p=>p.x))+margin-x0,depth=Math.max(...points.map(p=>p.z))+margin-z0;
 const canvas=document.createElement('canvas');
 canvas.width=Math.ceil(width/8);canvas.height=Math.ceil(depth/8);
 const ctx=canvas.getContext('2d');
 ctx.setTransform(canvas.width/width,0,0,canvas.height/depth,-x0*canvas.width/width,-z0*canvas.height/depth);
 ctx.lineJoin=ctx.lineCap='round';
 for(const [radius,opacity] of [[170,.18],[145,.35],[115,.66],[90,1]]){
  ctx.strokeStyle='white';ctx.globalAlpha=opacity;ctx.lineWidth=2*radius;ctx.beginPath();
  for(const path of paths)path.forEach((p,i)=>ctx[i?'lineTo':'moveTo'](p.x,p.z));
  ctx.stroke();
 }
 const mask=new T.CanvasTexture(canvas);
 mask.flipY=false;
 const uniforms={
  corridorMask:{value:mask},corridorBounds:{value:new T.Vector4(x0,z0,width,depth)},corridorWet:{value:0}
 };
 const asphalt=new Set([materials.road,materials.busBay]);
 for(const material of [materials.road,materials.busBay,materials.walk,materials.walkGrey,materials.walkBuff]){
  const original=material.onBeforeCompile,isAsphalt=asphalt.has(material);
  material.customProgramCacheKey=()=>isAsphalt?'corridor-asphalt':'corridor-pavers';
  material.onBeforeCompile=function(shader){
   original.call(this,shader);
   Object.assign(shader.uniforms,uniforms);
   shader.vertexShader='varying vec2 vCorridorXZ;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    vec4 corridorPosition=vec4(transformed,1.);
    #ifdef USE_INSTANCING
     corridorPosition=instanceMatrix*corridorPosition;
    #endif
    vCorridorXZ=(modelMatrix*corridorPosition).xz;`);
   shader.fragmentShader=`
    varying vec2 vCorridorXZ;
    uniform sampler2D corridorMask;
    uniform vec4 corridorBounds;
    uniform float corridorWet;
    float stoneHash(vec2 p){
      // Keep the fractional hash varied even kilometres away from the origin.
      p=fract(mod(p,4096.)*vec2(.1031,.11369));p+=dot(p,p+45.32);return fract(p.x*p.y);
    }
    float stoneNoise(vec2 p){
      vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
      return mix(mix(stoneHash(i),stoneHash(i+vec2(1,0)),f.x),
        mix(stoneHash(i+vec2(0,1)),stoneHash(i+1.),f.x),f.y);
    }
   `+shader.fragmentShader.replace('#include <map_fragment>',`
    #include <map_fragment>
    vec2 corridorUV=(vCorridorXZ-corridorBounds.xy)/corridorBounds.zw;
    // The texture's mip chain carries fine grain. Filter the larger patches
    // against the pixel footprint as in the sandbox, including grazing views.
    vec2 footprint=fwidth(vCorridorXZ);
    float detail=1.-smoothstep(.12,.55,max(footprint.x,footprint.y));
    float corridorAmount=0.,weathering=.5,puddle=0.;
    if(all(greaterThanEqual(corridorUV,vec2(0.)))&&all(lessThanEqual(corridorUV,vec2(1.)))){
      corridorAmount=texture2D(corridorMask,corridorUV).a;
      if(corridorAmount>.025){
        weathering=mix(.5,.56*stoneNoise(vCorridorXZ*.41)+.44*stoneNoise(vCorridorXZ*2.3),detail);
        puddle=smoothstep(.45,.71,weathering);
        float finish=${isAsphalt?'mix(.88,1.12,weathering)':'mix(.95,1.05,weathering)'};
        diffuseColor.rgb*=mix(1.,finish,corridorAmount);
        diffuseColor.rgb*=1.-corridorAmount*corridorWet*puddle*${isAsphalt?'.22':'.13'};
      }
    }
   `).replace('#include <roughnessmap_fragment>',`
    #include <roughnessmap_fragment>
    roughnessFactor=mix(roughnessFactor,mix(roughnessFactor,
      mix(${isAsphalt?'.41':'.67'},${isAsphalt?'.11':'.33'},puddle),corridorWet),corridorAmount);
   `);
   if(isAsphalt&&aggregate){
    Object.assign(shader.uniforms,{roadGrain:{value:aggregate},tramBodies:{value:bodies},tramHeight:{value:elevations}});
    shader.vertexShader='attribute vec4 driveProfile; varying vec4 vLane;\n'+shader.vertexShader.replace(
     '#include <begin_vertex>','#include <begin_vertex>\nvLane=driveProfile;');
    shader.fragmentShader=`
     varying vec4 vLane;
     uniform sampler2D roadGrain;
     uniform vec4 tramBodies[3];
     uniform vec3 tramHeight;
    `+shader.fragmentShader.replace('#include <roughnessmap_fragment>',`
     #include <roughnessmap_fragment>
     vec4 chip=texture2D(roadGrain,vCorridorXZ/11.);
     float wear=0.;
     if(vLane.z+vLane.w>2.){
      vec2 wheel=abs(abs(vLane.xy)-.93);
      float tyre=min(wheel.x,wheel.y)+.12*(chip.r-.5);
      wear=(1.-smoothstep(.06,.66,tyre))*(.19+.21*chip.g);
      float gutter=1.-smoothstep(.04,.82,min(vLane.z,vLane.w));
      diffuseColor.rgb*=1.-detail*(wear+gutter*.38);
     }
     diffuseColor.rgb*=.93+dot(chip-.5,vec4(.17,.19,.22,.28));
     roughnessFactor=clamp(roughnessFactor-.10-.5*wear+.17*(chip.g-.5),.22,1.);
    `).replace('#include <opaque_fragment>',`
     // Project the articulated underbody onto the actual surface, including
     // ramps. One soft shadow per section, with no extra transparent draws.
     float contact=0.;
     for(int j=0;j<3;j++){
      vec4 body=tramBodies[j];
      vec2 delta=vCorridorXZ-body.xy;
      vec2 box=abs(vec2(dot(delta,body.zw),dot(delta,vec2(-body.w,body.z))))-vec2(4.85,.94);
      float height=abs(cameraPosition.y+vFogWorld.y-tramHeight[j]);
      contact=max(contact,(1.-smoothstep(.0,1.13,length(max(box,0.))))*(1.-smoothstep(.5,1.3,height)));
     }
     outgoingLight*=1.-contact*.85;
     #include <opaque_fragment>`);
   }
   // Sandbox surface-gradient bump mapping. Reuse the filtered colour sample
   // and avoid three extra anisotropic texture reads on every paving pixel.
   if(!isAsphalt)shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',`
    #include <normal_fragment_maps>
    #ifdef USE_MAP
     float height=sampledDiffuseColor.a*.0012;
     vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);
     vec3 r1=cross(dy,normal),r2=cross(normal,dx);
     float det=dot(dx,r1)*faceDirection;
     vec3 perturbed=abs(det)*normal-sign(det)*(dFdx(height)*r1+dFdy(height)*r2);
     float len2=dot(perturbed,perturbed);
     if(len2>1e-30)normal=perturbed*inversesqrt(len2);
    #endif`);
  };
  material.needsUpdate=true;
 }
 const weather=rain=>{uniforms.corridorWet.value=rain?1:0;};
 const axis=new T.Vector3();
 weather.track=sections=>sections.forEach((g,i)=>{
  axis.set(0,0,1).applyQuaternion(g.quaternion);
  bodies[i].set(g.position.x,g.position.z,axis.x,axis.z);
  elevations.setComponent(i,g.position.y);
 });
 return weather;
}
