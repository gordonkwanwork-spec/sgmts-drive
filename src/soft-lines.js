// Things finer than a pixel blink: whether a sample hits them changes every frame. Here they are drawn as what the eye would average instead.
// Dashes merge into a paler line, railings into a veil, wires keep one pixel of width and fade. Checked by src/checks/soft-lines.test.js.
import * as T from 'three';

// Height of the picture in pixels, and how far away a railing's 16 mm rounds are still wide enough to draw one by one.
export const VIEW={height:{value:732},rail:{value:19}};
const ROUND=.016,PITCH=1.445/12;
export function setView(renderer,camera){
 const h=renderer.domElement.height;VIEW.height.value=h;
 VIEW.rail.value=ROUND/.7*h/2/Math.tan(camera.fov*Math.PI/360);// 0.7 of a pixel: 19 m on a phone at its lowest sharpness, 33 m at its best
}

// Share of a stretch w wide, centred on x, that is painted. Painted from 0 to `on` in every 1. The same sum runs in the shaders.
export const painted=(x,w,on)=>{const sum=v=>Math.floor(v)*on+Math.min(v-Math.floor(v),on);return (sum(x+w/2)-sum(x-w/2))/w;};
const PAINTED=`float paintedTo(float v,float on){return floor(v)*on+min(fract(v),on);}
float painted(float x,float w,float on){w=max(w,1e-4);return clamp((paintedTo(x+w*.5,on)-paintedTo(x-w*.5,on))/w,0.,1.);}
`;
// A copy that keeps the look of the original, whatever night or rain does to that later.
function follow(paint){const m=paint.clone();for(const k of ['color','emissive','emissiveIntensity','roughness','metalness','envMapIntensity'])Object.defineProperty(m,k,{get:()=>paint[k],enumerable:true});return m;}
function patch(material,key,edit){
 const base=material.onBeforeCompile;
 material.onBeforeCompile=function(s,r){base.call(this,s,r);edit(s);};material.customProgramCacheKey=()=>'soft-'+key;return material;
}

// Dashes. `pos` holds points in pairs, left and right; the dash is the ones from number `first` on. Reaches out over half the gap at both ends, so
// that neighbours meet, and adds to `along` how far each point is into the pattern: 1 a period, painted from 0 to length/period.
export function dashAlong(pos,first,length,period,along){
 const last=pos.length/3-2,gap=(period-length)/2,mid=i=>[0,1,2].map(k=>(pos[i*3+k]+pos[i*3+3+k])/2);let run=0,was=mid(first);
 const from=was,ends=[];for(let i=first;i<=last;i+=2){const m=mid(i),d=Math.hypot(...m.map((v,k)=>v-was[k]));run+=d;if(d)ends[1]=m.map((v,k)=>(v-was[k])/d*gap);if(d&&!ends[0])ends[0]=ends[1].map(v=>-v);was=m;along.push(run/period,run/period);}
 if(!run)return along;
 for(const [i,out,at] of [[first,ends[0],-gap],[last,ends[1],run+gap]]){for(let k=0;k<6;k++)pos[i*3+k]+=out[k%3];along[along.length-(last-i)-2]=along[along.length-(last-i)-1]=at/period;}
 return along;
}
export function dashGeometry(geometry,length,period){geometry.setAttribute('aDash',new T.Float32BufferAttribute(dashAlong(geometry.attributes.position.array,0,length,period,[]),1));return geometry;}
export function dashMaterial(paint,on){
 const m=follow(paint);m.transparent=true;m.depthWrite=false;m.name='dashes';
 return patch(m,'dash-'+on.toFixed(3),s=>{
  s.vertexShader='attribute float aDash;varying float vDash;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvDash=aDash;');
  s.fragmentShader='varying float vDash;\n'+PAINTED+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>\ndiffuseColor.a*=painted(vDash,fwidth(vDash),${on.toFixed(4)});`);});
}

// Wires: never thinner than a pixel; what they gain in width they give up in strength. For round, open-ended rods of radius r.
export function wireMaterial(paint,r){
 const m=follow(paint);m.transparent=true;m.name='wire';
 return patch(m,'wire-'+r,s=>{
  s.uniforms.uViewHeight=VIEW.height;
  s.vertexShader='uniform float uViewHeight;varying float vThin;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
   float away=-(modelViewMatrix*vec4(position,1.)).z,least=max(away,.1)/(projectionMatrix[1][1]*uViewHeight);// half a pixel, in metres
   vThin=min(1.,${r.toFixed(4)}/least);transformed+=objectNormal*max(0.,least-${r.toFixed(4)});`);
  s.fragmentShader='varying float vThin;\n'+s.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\ndiffuseColor.a*=vThin;');});
}

// Railings. Near: the real panels, up to VIEW.rail. Beyond: one flat sheet a panel, as see-through as its bars, rails and posts together.
const FAR='length(cameraPosition-(modelMatrix*instanceMatrix*vec4(0.,.5,0.,1.)).xyz)>uRail';
const near=new Map(),veils=new Map();
export function nearRailing(material){
 if(!near.has(material)){const m=follow(material);near.set(material,patch(m,'rail-near',s=>{s.uniforms.uRail=VIEW.rail;
  s.vertexShader='uniform float uRail;\n'+s.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>\nif(${FAR})gl_Position=vec4(0.,0.,2.,1.);`);}));}
 return near.get(material);
}
function veilMaterial(material){
 if(!veils.has(material)){const m=follow(material);m.transparent=true;m.depthWrite=false;m.side=T.DoubleSide;m.forceSinglePass=true;m.name='railing veil';veils.set(material,patch(m,'rail-far',s=>{s.uniforms.uRail=VIEW.rail;
  s.vertexShader='uniform float uRail;attribute vec4 aRails;varying vec3 vRail;varying vec4 vRails;varying vec3 vAcross;\n'+s.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>
   vRail=position;vRails=aRails;vAcross=normalize(mat3(viewMatrix)*mat3(modelMatrix)*mat3(instanceMatrix)*vec3(1.,0.,0.));if(!(${FAR}))gl_Position=vec4(0.,0.,2.,1.);`);
  s.fragmentShader='varying vec3 vRail;varying vec4 vRails;varying vec3 vAcross;\n'+PAINTED+`// 32 mm: a flat's 15 mm edge and what shows of its 40 mm top.
float rail(float y,float at,float w){return at<0.?0.:clamp((min(y+w*.5,at+.016)-max(y-w*.5,at-.016))/w,0.,1.);}\n`+s.fragmentShader
   .replace('#include <color_fragment>',`#include <color_fragment>
    float facing=max(abs(dot(normalize(vViewPosition),normalize(vAcross))),.05),wz=max(fwidth(vRail.z),1e-3),wy=max(fwidth(vRail.y),1e-3);
    // Seen along the fence the rounds close up: each covers more of the gap to the next.
    float thick=min(1.,${(ROUND/PITCH).toFixed(4)}/facing),post=min(1.,.0467/facing);
    float bars=vRails.y<0.?painted(vRail.z/${PITCH.toFixed(5)}+thick*.5,wz/${PITCH.toFixed(5)},thick):0.;
    float posts=painted(vRail.z/1.5+.5+post*.5,wz/1.5,post);
    float inside=clamp((min(vRail.y+wy*.5,vRails.w)-max(vRail.y-wy*.5,vRails.x))/wy,0.,1.);
    float rails=max(max(rail(vRail.y,vRails.x,wy),rail(vRail.y,vRails.w,wy)),max(rail(vRail.y,vRails.y,wy),rail(vRail.y,vRails.z,wy)));
    diffuseColor.rgb*=1.3;diffuseColor.a*=1.-(1.-bars*inside)*(1.-rails)*(1.-posts);`).replace('#include <normal_fragment_begin>',`#include <normal_fragment_begin>
    {vec3 up=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz),eye=normalize(vViewPosition);eye=normalize(eye-up*dot(eye,up));normal=normalize(eye*(bars*inside+posts+.001)+up*rails*.7);}`);}));}// rounds face the eye, rails the sky
 return veils.get(material);
}
// The sheet for one kind of panel. aRails: heights of the bottom rail, the two flats of an open panel (or -1) and the top rail.
export function veilGeometry(name,panel){
 panel.computeBoundingBox();const {min,max}=panel.boundingBox,open=name.startsWith('railing_crossing'),bottom=min.y+.0075,top=max.y-.0075,raised=bottom>.2;
 const z0=name.endsWith('_end')||name.includes('_end')?min.z:-.75,z1=z0===-.75?.75:0,mids=!open?[-1,-1]:raised?[(top+bottom)/2,-1]:[.4,.7];
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute([0,0,z0, 0,0,z1, 0,max.y,z1, 0,max.y,z0],3));
 g.setAttribute('normal',new T.Float32BufferAttribute([.6,.8,0,.6,.8,0,.6,.8,0,.6,.8,0],3));g.setAttribute('aRails',new T.Float32BufferAttribute([0,1,2,3].flatMap(()=>[bottom,...mids,top]),4));g.setIndex([0,1,2,0,2,3]);return g;
}
// Turns an instanced run of panels into the pair. Returns what decides which of the two is worth a draw call from `eye`.
export function softRailing(mesh,name){
 const steel=mesh.material;mesh.material=nearRailing(steel);if(!mesh.boundingBox)mesh.computeBoundingBox();
 let veil=null;
 if(name!=='railing_post'){veil=new T.InstancedMesh(veilGeometry(name,mesh.geometry),veilMaterial(steel),mesh.count);veil.instanceMatrix=mesh.instanceMatrix;veil.name=mesh.name+' far';veil.receiveShadow=true;veil.matrixAutoUpdate=mesh.matrixAutoUpdate;veil.boundingSphere=mesh.boundingSphere;veil.boundingBox=mesh.boundingBox;}
 const corner=new T.Vector3(),box=mesh.boundingBox;
 return {veil,see(eye){const near=box.distanceToPoint(eye)<VIEW.rail.value+2;if(veil){corner.set(eye.x>(box.min.x+box.max.x)/2?box.min.x:box.max.x,eye.y>(box.min.y+box.max.y)/2?box.min.y:box.max.y,eye.z>(box.min.z+box.max.z)/2?box.min.z:box.max.z);veil.visible=corner.distanceTo(eye)>VIEW.rail.value-2;}return near;}};
}
