// Water on trial from the A2 platforms to just past the river (Gordon, 31 December 2026): a wet road that mirrors its street, the river as real
// water, and paving with grain. Made for phones first: the city is never drawn twice. What a wet road reflects is
//  · the street: pictures taken once at points along the line, a side at a time, looked up as if hung on a drum around the point;
//  · the tram: three boxes in its colours, met by the mirrored ray;
//  · lamps, signals and tail lights: their glint worked out on the spot, which on a rough wet road stretches into a streak by itself.
// Each part has its own switch in the Graphics panel. Switches and weather only change numbers, so nothing is ever compiled again.
import * as T from 'three';
import {FX_RELIEF} from './look-trial.js';
import {setSplatsVisibleForFeed} from './splat-lite.js';

export const WET_EFFECTS=[['wet','Wet road and puddles'],['water','River water'],['grain','Asphalt and paving grain']];
export const WET_FROM=800,WET_TO=1310,WET_CENTRE=1070;// metres along the line; the river is crossed at about 1,200
const STEP=48,FACE=128,LAMPS=10,PROBES=Math.floor((WET_TO-WET_FROM)/STEP)+1;
export const WET={
 uWetOn:{value:new T.Vector4()},// wet · river · grain, on or off; w: how wet the weather is
 uWetAt:{value:new T.Vector4(1e9,1e9,265,320)},// centre x, z, full strength to, gone by
 uWetTime:{value:0},uDark:{value:0},uSkyLow:{value:new T.Color()},uSkyHigh:{value:new T.Color()},uAmbient:{value:new T.Color()},
 uLamp:{value:Array.from({length:LAMPS},()=>new T.Vector4())},uLampHue:{value:Array.from({length:LAMPS},()=>new T.Color())},
 uStreet:{value:null},uStreetAt:{value:Array.from({length:PROBES},()=>new T.Vector4())},uStreetPair:{value:new T.Vector2()},uStreetRaw:{value:1},
 uTram:{value:Array.from({length:3},()=>new T.Vector4(1e5,1e5,0,1))},uTramY:{value:new T.Vector3()},uGrain:{value:null},uWave:{value:null}};
export const setWetEffects=on=>WET_EFFECTS.forEach(([k],i)=>WET.uWetOn.value.setComponent(i,on[k]?1:0));

// What the sky gives the water: at the horizon, overhead, and the light on the banks.
const SKIES={morning:[0xc3d8e8,0x5b8fcb,0xb9b4a4],sunset:[0xf0b98a,0x6e7fa6,0xa88468],rain:[0x9fb0bb,0x5f6d78,0x7d868b],night:[0x18283c,0x070c18,0x141a22],nightrain:[0x1b2834,0x0a1018,0x141a20]};
export function setWetWeather(name,wet,night){const [low,high,light]=SKIES[name]||SKIES.morning;WET.uSkyLow.value.set(low);WET.uSkyHigh.value.set(high);WET.uAmbient.value.set(light);WET.uWetOn.value.w=wet?1:0;WET.uDark.value=night?1:0;probe.stale=true;}

// Slopes of wind waves, from sines that all fit the tile exactly. Kept as a picture for its mip chain: distant water calms down instead of glittering.
export function waveSlopes(size=128){
 const data=new Uint8Array(size*size*4),waves=[[1,2,1],[2,-1,.8],[3,1,.55],[-2,3,.5],[4,3,.36],[5,-2,.3],[-3,5,.26],[6,4,.2],[7,-5,.16],[-6,7,.14]].map(([x,z,a],i)=>[x,z,a,i*2.4]);
 for(let j=0;j<size;j++)for(let i=0;i<size;i++){let sx=0,sz=0;for(const [x,z,a,p] of waves){const c=a*Math.cos(2*Math.PI*(x*i+z*j)/size+p)/Math.hypot(x,z);sx+=c*x;sz+=c*z;}
  data.set([128+42*sx,128+42*sz,128,255].map(v=>Math.max(0,Math.min(255,Math.round(v)))),(j*size+i)*4);}
 const t=new T.DataTexture(data,size,size);t.wrapS=t.wrapT=T.RepeatWrapping;t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=4;t.needsUpdate=true;return t;
}

const LIB=`
uniform vec4 uWetOn,uWetAt,uLamp[${LAMPS}],uStreetAt[${PROBES}],uTram[3];uniform vec3 uSkyLow,uSkyHigh,uAmbient,uLampHue[${LAMPS}],uTramY;
uniform float uWetTime,uDark,uStreetRaw;uniform vec2 uStreetPair;uniform sampler2D uStreet,uGrain,uWave;
float wetHere(){return 1.-smoothstep(uWetAt.z,uWetAt.w,distance(cameraPosition.xz+vFogWorld.xz,uWetAt.xy));}
vec3 wetSky(vec3 r){return mix(uSkyLow,uSkyHigh,smoothstep(0.,.7,r.y));}
// The street round one point: four sides and up, in a row of the picture.
vec3 streetSide(vec3 d,float row){
 vec3 a=abs(d);vec2 at;float f;
 if(d.y>max(a.x,a.z)){f=4.;at=vec2(-d.x,-d.z)/d.y;}
 else if(a.x>a.z){f=d.x>0.?0.:1.;at=vec2(d.x>0.?d.z:-d.z,d.y)/a.x;}
 else{f=d.z>0.?2.:3.;at=vec2(d.z>0.?-d.x:d.x,d.y)/a.z;}
 at=clamp(at*.5+.5,vec2(${(1/FACE).toFixed(5)}),vec2(${(1-1/FACE).toFixed(5)}));
 vec3 c=texture2D(uStreet,vec2((f+at.x)/5.,(row+at.y)/${PROBES}.)).rgb;return uStreetRaw>.5?pow(c,vec3(2.2)):c;
}
vec3 streetFrom(vec3 p,vec3 r,float row,vec4 at){
 vec2 o=p.xz-at.xy;float a=max(dot(r.xz,r.xz),1e-4),b=dot(o,r.xz),c=dot(o,o)-625.;// a drum 25 m round
 float t=(-b+sqrt(max(b*b-a*c,0.)))/a;vec3 d=vec3(o.x,p.y-at.z,o.y)+r*min(t,200.);d.y=max(d.y,.01*length(d.xz));return streetSide(d,row);
}
vec3 wetStreet(vec3 p,vec3 r){
 vec3 sky=wetSky(r);int i=int(uStreetPair.x),j=int(uStreetPair.y);vec4 A=uStreetAt[i],B=uStreetAt[j];if(A.w+B.w<.01)return sky;
 float a=distance(p.xz,A.xy),b=distance(p.xz,B.xy),k=i==j?0.:smoothstep(.35,.65,a/max(a+b,.01));k=A.w<.5?1.:B.w<.5?0.:k;
 vec3 c=k<.999?streetFrom(p,r,float(i),A)*(1.-k):vec3(0.);if(k>.001)c+=streetFrom(p,r,float(j),B)*k;return c;
}
// The tram as three boxes: white skirt, dark glass that glows at night, orange roof line; red lamps on the ends.
vec4 wetTram(vec3 p,vec3 r,float blur){// blur: how far the edges run, in metres
 float best=1e4,soft=0.;vec3 paint=vec3(0.);
 for(int i=0;i<3;i++){vec4 b=uTram[i];vec2 q=p.xz-b.xy;if(dot(q,q)>1600.)continue;
  vec3 o=vec3(dot(q,b.zw),p.y-uTramY[i],dot(q,vec2(-b.w,b.z))),d=vec3(dot(r.xz,b.zw),r.y,dot(r.xz,vec2(-b.w,b.z)));
  d+=vec3(lessThan(abs(d),vec3(1e-4)))*1e-4;vec3 lo=(vec3(-5.05,.34,-1.27)-o)/d,hi=(vec3(5.05,3.3,1.27)-o)/d,n=min(lo,hi),f=max(lo,hi);
  float t=max(max(n.x,n.y),n.z),e=min(min(f.x,f.y),f.z);if(t<0.||t>e||t>best)continue;best=t;soft=smoothstep(0.,.4+blur*2.6,e-t);// a ray that only clips an edge counts for little
  vec3 h=o+d*t;float glass=smoothstep(.98-blur,1.0+blur,h.y)*(1.-smoothstep(2.35-blur,2.37+blur,h.y));bool end=n.x>=max(n.y,n.z);
  paint=mix(mix(vec3(.78),vec3(.69,.16,.025),smoothstep(2.35-blur,2.39+blur,h.y)),mix(vec3(.03,.035,.04),vec3(.62,.50,.32),uDark),glass)*mix(uAmbient*1.25,vec3(1.),glass*uDark);
  if(end)paint+=vec3(1.6,.05,.03)*smoothstep(.22,.05,length(vec2(abs(h.z)-.98,(h.y-.85)*.7)))*(.5+uDark);}
 return vec4(paint,soft);
}
// Glints of the lamps on a surface of this roughness, tilted by n.
vec3 wetLamps(vec3 p,vec3 v,vec2 n,float rough){
 vec3 sum=vec3(0.);float s=rough*rough;
 for(int i=0;i<${LAMPS};i++){vec4 l=uLamp[i];if(l.w<=0.)continue;vec3 d=l.xyz-p;float far=length(d);vec3 h=d/far+v;vec2 k=h.xz/max(h.y,.02)+n;sum+=uLampHue[i]*l.w*exp(-dot(k,k)/s)/(1.+far*far*.0016);}
 return sum;
}
float wetHash(vec2 p){p=fract(mod(p,4096.)*vec2(.1031,.11369));p+=dot(p,p+45.32);return fract(p.x*p.y);}
// Rings where drops land. Gone where a ring is thinner than a pixel.
vec2 wetRings(vec2 p,float px){
 vec2 sum=vec2(0.);float keep=1.-smoothstep(.02,.07,px);if(keep<=0.)return sum;
 for(int i=0;i<2;i++){vec2 g=p*(i==0?2.3:3.7)+float(i)*17.3,c=floor(g);float h=wetHash(c),t=fract(uWetTime*(.9+.4*h)+h*7.);vec2 q=fract(g)-.5-(vec2(wetHash(c+3.1),wetHash(c+8.7))-.5)*.4;
  float w=length(q)-.38*t;sum+=q/max(length(q),.02)*sin(w*46.)*exp(-abs(w)*24.)*(1.-t);}
 return sum*keep*.22;
}
`;

function patch(material,key,edit){
 const base=material.onBeforeCompile,was=material.customProgramCacheKey();
 material.onBeforeCompile=function(s,r){base.call(this,s,r);Object.assign(s.uniforms,WET);edit(s);};
 material.customProgramCacheKey=()=>was+'-'+key;material.needsUpdate=true;
}
// Asphalt and paving: after corridor-surfaces.js and weather-effects.js, whose names (stoneNoise, vCorridorXZ, wetness) it uses.
export function installWetTrial(mats,grain){
 WET.uGrain.value=grain;WET.uWave.value??=waveSlopes();
 for(const [m,asphalt] of [[mats.road,1],[mats.busBay,1],[mats.walk,0],[mats.walkGrey,0],[mats.walkBuff,0]])if(m)patch(m,'a2',s=>{
  s.fragmentShader=s.fragmentShader.replace('#include <fog_pars_fragment>','#include <fog_pars_fragment>\n'+LIB+FX_RELIEF)
  .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
   float a2=wetHere(),a2Wet=a2*uWetOn.x*uWetOn.w,a2Grain=a2*uWetOn.z,a2Pool=0.;vec2 a2At=vCorridorXZ;
   float a2Px=max(fwidth(a2At.x),fwidth(a2At.y));
   if(a2Grain>0.){
    // Stones and joints: height from the grain picture, lost where a stone is thinner than a pixel.
    vec4 stone=texture2D(uGrain,a2At*${asphalt?'.62':'.41'}),fine=texture2D(uGrain,a2At*${asphalt?'2.3':'1.7'});float seen=a2Grain*(1.-smoothstep(.012,.05,a2Px));
    float rise=(fine.r-.5)*${asphalt?'.0045':'.0014'}+(stone.g-.5)*${asphalt?'.003':'.0016'}${asphalt?'':'\n#ifdef USE_MAP\n+sampledDiffuseColor.a*.0034\n#endif\n'};
    if(seen>0.)normal=fxRelief(normal,rise,seen);
    diffuseColor.rgb*=1.+a2Grain*(${asphalt?'.55*(fine.r-.5)*(1.-smoothstep(.03,.14,a2Px))+.34*(stone.b-.5)':'.26*(fine.g-.5)*(1.-smoothstep(.03,.14,a2Px))+.22*(stone.r-.5)'});
   }
   if(a2Wet>0.){
    a2Pool=smoothstep(${asphalt?'.55,.63':'.62,.70'},.62*stoneNoise(a2At*.17)+.38*stoneNoise(a2At*.61+9.3));
    roughnessFactor=mix(roughnessFactor,.92,a2Wet);// the sky is mirrored below, better than the light probe can
    normal=normalize(mix(normal,vNormal*faceDirection,a2Pool*a2Wet));
   }`)
  .replace('#include <opaque_fragment>',`
   if(a2Wet>0.){
    vec3 p=cameraPosition+vFogWorld,v=-normalize(vFogWorld);float away=length(vFogWorld);
    vec2 rough2=(texture2D(uGrain,a2At*1.3).rg-.5)*.11+(texture2D(uGrain,a2At*.23).gb-.5)*.05;
    vec2 tilt=rough2*(1.-.93*a2Pool)*min(1.,14./away)+wetRings(a2At,a2Px)*mix(.25,1.,a2Pool);
    vec3 n=normalize(vec3(-tilt.x,1.,-tilt.y)),r=reflect(-v,n);r.y=abs(r.y);
    float film=.09+.91*pow(1.-clamp(dot(n,v),0.,1.),3.2);
    vec4 tram=wetTram(p,normalize(mix(reflect(-v,vec3(0.,1.,0.)),r,mix(.22,.8,a2Pool))),mix(.5,.05,a2Pool));vec3 street=wetStreet(p,r);
    // Off the puddles the picture smears upward, as it does on a wet rough road.
    if(a2Pool<.95)street=mix((street+wetStreet(p,normalize(r+vec3(0.,.16,0.)))+wetStreet(p,normalize(r+vec3(0.,.34,0.))))/3.,street,a2Pool);
    vec3 mirrored=mix(street,tram.rgb,tram.a);
    outgoingLight=outgoingLight*mix(1.,mix(${asphalt?'.74':'.78'},${asphalt?'.40':'.50'},a2Pool),a2Wet)
     +a2Wet*(mirrored*film*mix(${asphalt?'.75':'.45'},1.15,a2Pool)+wetLamps(p,v,tilt,mix(.13,.05,a2Pool))*mix(${asphalt?'.34':'.16'},1.5,a2Pool)*(.3+film));
   }
   #include <opaque_fragment>`)
  // Cinematic's faint live mirror gives way to this one.
  .replace('wetness>0.&&all(','wetness>0.&&a2Wet<.5&&all(');
 });
}
// The river. The strip's uv is metres across and along; aAcross is the level direction across it.
export function patchRiver(material,half){
 const base=material.onBeforeCompile;WET.uWave.value??=waveSlopes();
 material.onBeforeCompile=function(s,r){T.Material.prototype.onBeforeCompile.call(this,s,r);base.call(this,s,r);Object.assign(s.uniforms,WET);
  s.vertexShader='attribute vec2 aAcross;varying vec2 vAcross;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvAcross=aAcross;');
  s.fragmentShader='varying vec2 vAcross;\n'+s.fragmentShader.replace('#include <fog_pars_fragment>','#include <fog_pars_fragment>\n'+LIB)
  .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
   float river=uWetOn.y,wall=${half.toFixed(2)}-abs(vRiver.x);
   // Silty green, paler in the shallows along the walls, with slow clouds of silt.
   vec3 body=mix(vec3(.135,.140,.085),vec3(.035,.062,.050),smoothstep(.1,3.4,wall+.9*(texture2D(uWave,vRiver*vec2(.05,.021)-vec2(0.,uWetTime*.004)).r-.5)*4.));
   diffuseColor.rgb=mix(diffuseColor.rgb,body,river);roughnessFactor=mix(roughnessFactor,1.,river);`)
  .replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\nmetalnessFactor*=1.-river;')
  .replace('#include <opaque_fragment>',`
   if(river>0.){
    vec3 p=cameraPosition+vFogWorld,v=-normalize(vFogWorld);vec2 along=vec2(-vAcross.y,vAcross.x),q=vRiver;float px=max(fwidth(p.x),fwidth(p.z)),flow=uWetTime;
    vec2 w=(texture2D(uWave,q*vec2(.075,.047)-vec2(flow*.004,flow*.021)).rg-.5)*.34+(texture2D(uWave,q*vec2(-.21,.17)-vec2(flow*.013,flow*.052)).rg-.5)*.26+(texture2D(uWave,q*vec2(.63,.55)-vec2(-flow*.03,flow*.11)).rg-.5)*.16;
    w*=mix(1.,1.25,uWetOn.w)/(1.+px*7.);// far off a pixel holds many waves: calm, not glitter
    if(uWetOn.w>0.)w+=wetRings(p.xz,px)*.7;
    vec2 tilt=w.x*vAcross+w.y*along;vec3 n=normalize(vec3(-tilt.x,1.,-tilt.y)),r=reflect(-v,n);r.y=max(abs(r.y),.015);
    // Follow the mirrored ray to the banks: quay wall, railing, planted slope, tree line, then sky.
    float side=dot(r.xz,vAcross),reach=(sign(side)*${half.toFixed(2)}-q.x)/(abs(side)<.02?.02*sign(side+1e-5):side),high=r.y*reach,up=r.y*(reach+7./max(abs(side),.05));
    float d=q.y+dot(r.xz,along)*reach,leaf=texture2D(uWave,vec2(d*.021,.3)).r*3.6+texture2D(uWave,vec2(d*.083,.7)).g*2.2;
    vec3 sky=wetSky(r),bank=mix(vec3(.36,.37,.33),vec3(.10,.17,.055)*(.7+.6*texture2D(uWave,vec2(d*.11,up*.13)).r),smoothstep(1.05,1.4,high));
    bank*=.45+.55*smoothstep(-.1,1.1,high);
    float edge=.6+fwidth(up)*.9;vec3 seen=mix(bank*uAmbient,sky,smoothstep(leaf+1.6-edge,leaf+1.6+edge,up));
    float film=.02+.98*pow(1.-clamp(dot(n,v),0.,1.),5.);
    vec3 glint=uSunFog*pow(max(dot(r,uSunDir),0.),380.)*(1.-uWetOn.w)*(1.-uDark)*5.;
    float foam=smoothstep(.32,.0,wall+.25*(w.x+w.y))*(.16+.5*texture2D(uWave,vec2(q.y*.31-flow*.05,.5)).r);
    outgoingLight=mix(outgoingLight,outgoingLight*(1.-film)+seen*film+glint+wetLamps(p,v,tilt,.055)*(.1+film)*1.3+uAmbient*foam*.45,river);
   }
   #include <opaque_fragment>`);};
 material.customProgramCacheKey=()=>'a2-river-water';
}

// ---- The street pictures ----
// What they show: a wet road mirrors what stands above it, and a picture this small has no room for detail. So buildings, trees, stations and sky,
// marked once while loading with a layer of their own; the kerbs, railings, plants, people and trams of the full view were 1 to 2 million triangles.
const STREET=29,LOW=/detail|kerb|joint|railing|hedge|shrub|vegetation-|vegetation_|planter|edging|gully|lens|sign|wire|post|lawn|marking|guid|street network|paving|surface|terrain|hydrant|bollard|cycleway|edge line|dashes|^rail|MTR/i;
export function markStreet(scene){
 const box=new T.Box3(),spots=WET.uStreetAt.value,near=spots.map(p=>new T.Vector3(p.x,p.z,p.y));let n=0;
 scene.updateMatrixWorld();
 scene.traverse(m=>{
  if(m.isLight){m.layers.enable(STREET);return;}// all of them: another number of lights is another set of shaders
  if(!m.isMesh||m.isSkinnedMesh)return;
  if(/^leaf-tree/.test(m.name)||m.material?.isShaderMaterial&&/^(Box|Sphere)Geometry$/.test(m.geometry.type)){m.layers.enable(STREET);return;}// trees come and go by distance; sky, clouds, stars
  if(!m.frustumCulled||m.matrixAutoUpdate||LOW.test(m.name))return;
  const own=m.isInstancedMesh?m:m.geometry;if(!own.boundingBox)own.computeBoundingBox();if(own.boundingBox.isEmpty())return;
  box.copy(own.boundingBox).applyMatrix4(m.matrixWorld);
  if(near.some(p=>box.max.y>p.y+2.5&&box.distanceToPoint(p)<240)&&box.max.y-box.min.y>2.5){m.layers.enable(STREET);n++;}
 });
 return n;
}
const probe={target:null,camera:null,stale:true,queue:[],direct:null,wait:0},AIM=[[1,0,0],[-1,0,0],[0,0,1],[0,0,-1],[0,1,0]].map(v=>new T.Vector3(...v)),UPS=[0,1,2,3].map(()=>new T.Vector3(0,1,0)).concat(new T.Vector3(0,0,-1));
export function placeWetTrial(sample){const c=sample(WET_CENTRE);WET.uWetAt.value.x=c.x;WET.uWetAt.value.y=c.z;for(let i=0;i<PROBES;i++){const p=sample(WET_FROM+i*STEP);WET.uStreetAt.value[i].set(p.x,p.z,p.y+1.4,0);}}
// Which two points lie either side of s metres along the line.
export const streetPair=s=>{const x=Math.max(0,Math.min(PROBES-1,(s-WET_FROM)/STEP)),i=Math.min(PROBES-1,Math.floor(x));return [i,Math.min(PROBES-1,i+1)];};
function takeFace(renderer,scene,direct){
 if(!probe.target){probe.target=new T.WebGLRenderTarget(FACE*5,FACE*PROBES,{generateMipmaps:false});probe.camera=new T.PerspectiveCamera(90,1,.6,280);probe.camera.userData.isFeed=true;probe.camera.layers.set(STREET);}
 const {target,camera}=probe;
 // Drawn the way the main view is, or every material would be compiled a second time (see matchFeeds in experience.js).
 if(probe.direct!==direct){probe.direct=direct;target.dispose();target.isXRRenderTarget=direct;target.texture.colorSpace=direct?T.SRGBColorSpace:T.NoColorSpace;target.texture.internalFormat=direct?'RGBA8':null;target.texture.type=direct?T.UnsignedByteType:T.HalfFloatType;for(const a of WET.uStreetAt.value)a.w=0;}
 const {row,face}=probe.queue.shift(),at=WET.uStreetAt.value[row],was=renderer.getRenderTarget(),need=renderer.shadowMap.needsUpdate,on=WET.uWetOn.value.x;
 camera.position.set(at.x,at.z,at.y);camera.up.copy(UPS[face]);camera.lookAt(camera.position.clone().add(AIM[face]));camera.updateMatrixWorld();
 target.viewport.set(face*FACE,row*FACE,FACE,FACE);target.scissor.copy(target.viewport);target.scissorTest=true;
 WET.uStreet.value=null;WET.uWetOn.value.x=0;renderer.shadowMap.needsUpdate=false;setSplatsVisibleForFeed(true);
 try{renderer.setRenderTarget(target);renderer.clear();renderer.render(scene,camera);}
 finally{renderer.setRenderTarget(was);setSplatsVisibleForFeed(false);renderer.shadowMap.needsUpdate=need;WET.uWetOn.value.x=on;}
 WET.uStreet.value=target.texture;WET.uStreetRaw.value=direct?1:0;if(face===4)at.w=1;
}
const _d=new T.Vector3(),_o=new T.Vector3(),HUE={lamp:new T.Color(1,.83,.56),tail:new T.Color(1,.04,.02),head:new T.Color(.9,.95,1)};
let turn=0;
// Every frame, before the picture is drawn. lamps: {x,y,z}; signals: {group,bulbs}; sections: the tram's three cars.
export function updateWet({renderer,scene,camera,s,time,lamps,signals,sections,direct}){
 WET.uWetTime.value=time;const on=WET.uWetOn.value,near=s>WET_FROM-120&&s<WET_TO+120;
 sections.forEach((g,i)=>{_o.set(0,0,1).applyQuaternion(g.quaternion);WET.uTram.value[i].set(g.position.x,g.position.z,_o.x,_o.z);WET.uTramY.value.setComponent(i,g.position.y);});
 if(turn++%6===0){// the lamps nearest to a point ahead of the eye
  const list=[];
  if(WET.uDark.value&&near){camera.getWorldDirection(_d);const x=camera.position.x+_d.x*34,z=camera.position.z+_d.z*34;
   for(const l of lamps){const q=(l.x-x)**2+(l.z-z)**2;if(q<8100)list.push([q,l.x,l.y,l.z,1.5,HUE.lamp]);}
   for(const h of signals){const g=h.group.position,q=(g.x-x)**2+(g.z-z)**2;if(q<6400)h.bulbs.forEach((b,i)=>{const hex=b.material?.lit;if(hex)list.push([q*.5,g.x,g.y+2.9-i*.3,g.z,1,hex]);});}
   const tail=sections[sections.length-1];for(const x of [-1,1]){_o.set(x*.98,.85,5.1).applyMatrix4(tail.matrixWorld);list.push([0,_o.x,_o.y,_o.z,.5,HUE.tail]);}
   list.sort((a,b)=>a[0]-b[0]);}
  WET.uLamp.value.forEach((l,i)=>{const q=list[i];if(q){l.set(q[1],q[2],q[3],q[4]);WET.uLampHue.value[i].copy(q[5]);}else l.w=0;});
 }
 if(!on.x||!on.w||!near)return;
 if(probe.stale||probe.direct!==null&&probe.direct!==direct){probe.stale=false;probe.queue.length=0;for(const a of WET.uStreetAt.value)a.w=0;}
 const pair=streetPair(s+16);WET.uStreetPair.value.set(...pair);
 // One side of one point every sixth frame, the points about to be used first: a few seconds ahead of the tram.
 if(!probe.queue.length)for(const row of [...pair,...streetPair(s+16+STEP)])if(!WET.uStreetAt.value[row].w){for(let face=0;face<5;face++)probe.queue.push({row,face});break;}
 if(probe.queue.length&&probe.wait--<=0){probe.wait=5;takeFace(renderer,scene,direct);}
}
