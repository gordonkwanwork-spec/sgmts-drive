// Four graphics effects on trial at one stop, A3 Hung Shui Kiu North (Gordon, 31 December 2026): relief and shine on building walls,
// sunlight through leaves, grass blades on the lawns, and corner shading (ambient occlusion) in Smooth. Each has its own switch in the
// Graphics panel. Everything reads the two uniforms below, so a switch costs no shader rebuild, and nothing changes away from the stop.
import * as T from 'three';
export const TRIAL_STOP=2,EFFECTS=[['walls','Wall relief and shine'],['leaves','Sunlight through leaves'],['grass','Grass blades on lawns'],['corners','Corner shading in Smooth']];
export const FX={uFx:{value:new T.Vector4()},uFxAt:{value:new T.Vector4(1e9,1e9,150,210)}};// on/off in the order above · centre x, z, full strength to, gone by (m)
export const setEffects=on=>EFFECTS.forEach(([k],i)=>FX.uFx.value.setComponent(i,on[k]?1:0));
export const placeTrial=p=>{FX.uFxAt.value.x=p.x;FX.uFxAt.value.y=p.z;};
export const trialAt=(x,z)=>1-T.MathUtils.smoothstep(Math.hypot(x-FX.uFxAt.value.x,z-FX.uFxAt.value.y),FX.uFxAt.value.z,FX.uFxAt.value.w);
// For fragment shaders with the game's haze: vFogWorld is the ray from the camera to this point.
export const FX_LIB=`uniform vec4 uFx,uFxAt;
float fxHere(){return 1.-smoothstep(uFxAt.z,uFxAt.w,distance(cameraPosition.xz+vFogWorld.xz,uFxAt.xy));}
`;
// Tilt the surface by a height in metres (its slope on screen), as a normal map would. Slopes are capped: an edge a pixel wide would be a cliff.
export const FX_RELIEF=`vec3 fxRelief(vec3 n,float h,float strength){
 vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition),r1=cross(dy,n),r2=cross(n,dx);float det=dot(dx,r1);
 vec3 slope=sign(det)*(dFdx(h)*r1+dFdy(h)*r2)/max(abs(det),1e-9);float l=length(slope);
 if(!(l<1e6))return n;// at a triangle's very edge the slope can overflow, and one such pixel turns Cinematic's glow, and with it the screen, black
 return normalize(n-slope*min(1.,1.5/max(l,1e-6))*strength);}
`;
// Glazed walls mirror about twice as much as bare paint.
export const FX_GLOSS=`
 material.specularColor*=1.+uFx.x*fxHere()*1.6*(1.-smoothstep(.35,.65,roughnessFactor));`;
// Leaves are thin: sun on the far side comes through, yellower, strongest when looking towards the sun. The sun's shadow counts for half,
// because the crown shades its own near side.
export const FX_LEAF=`
#if NUM_DIR_LIGHTS > 0
 float fxLeaf=uFx.y*fxHere();
 if(fxLeaf>0.){
  vec3 sunward=directionalLights[0].direction,look=normalize(vViewPosition);
  float behind=clamp(.5-.5*dot(normal,sunward),0.,1.),toSun=max(0.,-dot(look,sunward));
  vec3 sunlight=mix(directionalLights[0].color,directLight.color,.55);
  float green=step(max(diffuseColor.r,diffuseColor.b),diffuseColor.g);
  reflectedLight.directDiffuse+=fxLeaf*sunlight*behind*(.18+.85*toSun*toSun*toSun)*BRDF_Lambert(material.diffuseColor*mix(vec3(.42,.34,.34),vec3(1.35,1.3,.45),green));
 }
#endif
`;
