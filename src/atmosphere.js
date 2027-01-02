import {raining,dark} from './simulation.js';
import * as T from 'three';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {Pass,FullScreenQuad} from 'three/addons/postprocessing/Pass.js';

// Atmosphere, sky layers, sky-lit reflections and the cinematic post stack.
// Reference: valley.mengto.here.now — height fog with sun in-scatter, clouds, AO, sun shafts, bloom and a film grade.

// ---- Height fog with aerial perspective, patched into every built-in material ----
export const ATMOS={uSunDir:{value:new T.Vector3(0,1,0)},uSunFog:{value:new T.Color()},uFogFalloff:{value:.03},uFogBase:{value:0},uClearAir:{value:0},uFogHigh:{value:new T.Vector4()}};// uFogHigh: the sky's colour well above the horizon, and 1 once set
// A lamp that is off, or does not reach this spot, adds nothing: leave it out of the sum. By night 17 lamps were worked out in full for every pixel,
// three times the cost of a day picture. The sun (the last of the three loops) stays as it is.
{let n=0;T.ShaderChunk.lights_fragment_begin=T.ShaderChunk.lights_fragment_begin.replace(/RE_Direct\( directLight,/g,m=>n++<2?'if ( directLight.visible ) '+m:m);if(n!==3)console.warn('lights_fragment_begin has changed: '+n);}
T.ShaderChunk.fog_pars_vertex='#ifdef USE_FOG\n varying float vFogDepth;\n varying vec3 vFogWorld;\n#endif';
// World-space ray from the camera: rotate the view-space position back with the transposed view matrix.
T.ShaderChunk.fog_vertex='#ifdef USE_FOG\n vFogDepth = - mvPosition.z;\n vFogWorld = (vec4(mvPosition.xyz, 0.0) * viewMatrix).xyz;\n#endif';
T.ShaderChunk.fog_pars_fragment=`#ifdef USE_FOG
 uniform vec3 fogColor; varying float vFogDepth; varying vec3 vFogWorld;
 uniform vec3 uSunDir; uniform vec3 uSunFog; uniform float uFogFalloff; uniform float uFogBase, uClearAir; uniform vec4 uFogHigh;
 #ifdef FOG_EXP2
  uniform float fogDensity;
 #else
  uniform float fogNear; uniform float fogFar;
 #endif
#endif`;
T.ShaderChunk.fog_fragment=`#ifdef USE_FOG
 #ifdef FOG_EXP2
  float fogDist = length(vFogWorld); vec3 fogRay = vFogWorld / max(fogDist, 1e-4);
  // Density decays with height above the local ground; integrate along the view ray analytically.
  float fogK = uFogFalloff * fogRay.y * fogDist;
  // Preserve the sandbox's clear foreground while retaining aerial perspective over the full route.
  float fogOptical = fogDensity * max(0., fogDist - uClearAir) * exp(-uFogFalloff * max(cameraPosition.y - uFogBase, -40.0)) * (abs(fogK) > 1e-4 ? (1.0 - exp(-fogK)) / fogK : 1.0);
  float fogFactor = 1.0 - exp(-fogOptical);
  // Far things melt into the sky that is behind them: the horizon's colour low down, the sky's (or the cloud's) higher up, on the cloud deck's own curve.
  vec3 fogTint = mix(fogColor, linearToOutputTexel(vec4(uFogHigh.rgb, 1.)).rgb, uFogHigh.a * smoothstep(0., .3, fogRay.y));
  fogTint = mix(fogTint, uSunFog, pow(max(dot(fogRay, uSunDir), 0.0), 6.0));
 #else
  float fogFactor = smoothstep(fogNear, fogFar, vFogDepth); vec3 fogTint = fogColor;
 #endif
 gl_FragColor.rgb = mix(gl_FragColor.rgb, fogTint, fogFactor);
#endif`;
// Shared uniform objects: every material sees the same live values. Materials with their own hook call this first.
T.Material.prototype.onBeforeCompile=function atmosphereUniforms(shader){Object.assign(shader.uniforms,ATMOS);};

// ---- Conditions: sun/moon direction, colours and grade ----
const dir=(elevation,azimuth)=>new T.Vector3(Math.cos(elevation)*Math.sin(azimuth),Math.sin(elevation),Math.cos(elevation)*Math.cos(azimuth));
const DEG=Math.PI/180;
export const LOOKS={
 morning:{sun:dir(34*DEG,-104*DEG),sunColor:0xffefd4,sunI:3.75,hemi:[0xdfe8f1,0xaa9a80,1.12],env:.48,exposure:1,fog:0xd3dfe6,fogHigh:0xa6c8e0,sunFog:0xffeace,density:.0009,clearAir:130,
  cloud:{cover:.27,lit:0xffffff,shade:0x9aa9b8,opacity:.70},bloom:[.16,.55,1.35],shafts:.45,grade:{shadow:[.96,1,1.06],high:[1.04,1,.95],sat:1.06,contrast:1.05},sky:{turbidity:2.6,rayleigh:1.2,mie:.004,g:.82}},
 sunset:{sun:dir(5.5*DEG,-98*DEG),sunColor:0xffb26e,sunI:2.6,hemi:[0xe8c9a7,0x5e5448,.36],env:.75,exposure:1.0,fog:0xd7c1a6,fogHigh:0xc3bbb4,sunFog:0xffb77a,density:.0014,
  cloud:{cover:.5,lit:0xffb27a,shade:0x6d5f70,opacity:.9},bloom:[.24,.6,1.2],shafts:.9,grade:{shadow:[.93,.97,1.08],high:[1.08,1,.9],sat:1.12,contrast:1.08},sky:{turbidity:4.5,rayleigh:2.2,mie:.006,g:.86}},
 rain:{sun:dir(38*DEG,-140*DEG),sunColor:0xc9d3dc,sunI:.9,hemi:[0xaab8bf,0x55605a,.75],env:.65,exposure:1.0,fog:0x758e9e,fogHigh:0x869096,sunFog:0xabc1d1,density:.0041,
  cloud:{cover:.95,lit:0x9ea8ae,shade:0x4f575d,opacity:1},bloom:[.12,.5,1.3],shafts:0,grade:{shadow:[.97,1,1.04],high:[.98,1,1.02],sat:.82,contrast:1.02},sky:{turbidity:10,rayleigh:.6,mie:.02,g:.7}},
 night:{sun:dir(42*DEG,60*DEG),sunColor:0xa9c3ee,sunI:.28,hemi:[0x637ca7,0x303446,.4],env:.44,exposure:1.18,fog:0x132538,fogHigh:0x0b111b,sunFog:0x223851,density:.0032,
  cloud:{cover:.35,lit:0x4a5b7a,shade:0x1a2231,opacity:.7},bloom:[.42,.62,.86],shafts:0,grade:{shadow:[.94,.98,1.1],high:[1.06,1,.92],sat:1.04,contrast:1.06},sky:{turbidity:2,rayleigh:.4,mie:.004,g:.8}},
 nightrain:{sun:dir(42*DEG,60*DEG),sunColor:0x9fb2cc,sunI:.16,hemi:[0x5f7391,0x2c3140,.42],env:.42,exposure:1.22,fog:0x17232f,fogHigh:0x252f3c,sunFog:0x1f2c3a,density:.0048,
  cloud:{cover:.95,lit:0x2f3b4b,shade:0x141b24,opacity:1},bloom:[.46,.66,.8],shafts:0,grade:{shadow:[.94,.99,1.08],high:[1.05,1,.93],sat:1,contrast:1.05},sky:{turbidity:2,rayleigh:.4,mie:.004,g:.8}},
};

// ---- Sky layers: drifting cloud deck and a night dome with stars, moon and city glow ----
 const domeVertex=`varying vec3 vRay; void main(){ vRay = (modelMatrix * vec4(position,1.0)).xyz - cameraPosition; vec4 p = projectionMatrix * viewMatrix * modelMatrix * vec4(position,1.0); gl_Position = p.xyww; }`;
const NOISE=`float h21(vec2 p){p=fract(p*vec2(233.34,851.73));p+=dot(p,p+23.45);return fract(p.x*p.y);}
 float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
 float fbm(vec2 p){float v=0.0,a=.5;for(int i=0;i<3;i++){v+=a*n2(p);p=p*2.03+vec2(1.7,9.2);a*=.5;}return v;}`;
function cloudDome(corridor){
 const m=new T.ShaderMaterial({uniforms:{uTime:{value:0},uCover:{value:.4},uLit:{value:new T.Color()},uShade:{value:new T.Color()},uOpacity:{value:1},uSunDir:ATMOS.uSunDir,uSunCol:{value:new T.Color()},uHorizon:{value:new T.Color()},uOvercast:{value:0},uCorridor:{value:corridor?1:0}},
  vertexShader:domeVertex,transparent:true,depthWrite:false,depthTest:true,side:T.BackSide,fog:false,
  fragmentShader:`uniform float uTime,uCover,uOpacity,uCorridor,uOvercast; uniform vec3 uLit,uShade,uSunDir,uSunCol,uHorizon; varying vec3 vRay; ${NOISE}
  void main(){ vec3 rd=normalize(vRay); if(rd.y<0.005) discard;
   // Project onto a deck ~1.2 km up; drift with the wind.
   vec2 p=rd.xz/rd.y*1.2+vec2(uTime*.012,uTime*.004);
   float n=fbm(p*.9), d=smoothstep(1.0-uCover-.12,1.0-uCover+.28,n);
   float thick=fbm(p*.9+vec2(.13,.07)); float light=clamp(.55+(n-thick)*3.0,0.0,1.0);
   float sun=pow(max(dot(rd,uSunDir),0.0),10.0);
   vec3 col=mix(uShade,uLit,light)+uSunCol*sun*(1.0-d*.6)*.8;
   if(uCorridor>.5){
    vec2 shape=p*.61+vec2(fbm(p*.31),fbm(p*.34+7.2))*.65;
    float cloud=fbm(shape*1.24)*.67+fbm(shape*3.4)*.33;
    float downwind=fbm((shape+normalize(uSunDir.xz+.001)*.22)*1.24);
    float coverage=smoothstep(.60-uCover*.58,.86-uCover*.46,cloud);
    float sideLight=clamp(.56+(cloud-downwind)*2.5,0.,1.);
    float silver=smoothstep(.34,.76,coverage)*(1.-smoothstep(.77,.96,coverage));
    vec3 base=mix(uShade*.64,uLit,sideLight*.84+.10);
    col=mix(col,base+uSunCol*(sun*.45+silver*.10),.96);
    d=coverage;
   }
   float fade=smoothstep(.005,.14,rd.y); col=mix(uHorizon,col,smoothstep(.0,.3,rd.y));
   // Under a closed deck no clear sky shows along the horizon either.
   gl_FragColor=linearToOutputTexel(vec4(col,mix(d*fade,1.,uOvercast)*uOpacity)); }`});
 const mesh=new T.Mesh(new T.SphereGeometry(1400,48,24),m);mesh.name='Cloud deck';mesh.frustumCulled=false;mesh.renderOrder=-9;return mesh;
}
function nightDome(){
 const m=new T.ShaderMaterial({uniforms:{uMoonDir:ATMOS.uSunDir,uTime:{value:0}},vertexShader:domeVertex,side:T.BackSide,depthWrite:false,fog:false,
  fragmentShader:`uniform vec3 uMoonDir; uniform float uTime; varying vec3 vRay; ${NOISE}
  void main(){ vec3 rd=normalize(vRay); float h=max(rd.y,0.0);
   vec3 col=mix(vec3(.05,.075,.11),vec3(.008,.014,.032),pow(h,.45));
   col+=vec3(.22,.13,.07)*exp(-h*9.0)*.55;                        // sodium/LED city glow on the horizon
   vec2 c=vec2(atan(rd.z,rd.x)*180.0,h*260.0); vec2 id=floor(c); float s=h21(id);
   float star=step(.9965,s)*smoothstep(.5,.0,length(fract(c)-.5))*(.6+.4*sin(uTime*2.0+s*90.0));
   col+=vec3(.9,.93,1.0)*star*smoothstep(.02,.25,h)*1.6;
   float m=dot(rd,uMoonDir); col+=vec3(1.0,.97,.9)*smoothstep(.9994,.9996,m)*2.4+vec3(.35,.42,.6)*pow(max(m,0.0),60.0)*.25;
   gl_FragColor=vec4(col,1.0); }`});
 const mesh=new T.Mesh(new T.SphereGeometry(1500,32,16),m);mesh.name='Night sky';mesh.frustumCulled=false;mesh.renderOrder=-10;return mesh;
}

// ---- Final pass: half-res depth AO & sun shafts, chromatic fringe, ACES + sRGB, split-tone grade, vignette, grain ----
// plain: only the corner shading, over a picture that is already toned and in screen colours (Smooth; see `corners` below).
class CinematicPass extends Pass{
 constructor(camera,plain=false){
  super();this.camera=camera;
  this.aoTarget=new T.WebGLRenderTarget(1,1,{minFilter:T.LinearFilter,magFilter:T.LinearFilter,format:T.RGBAFormat,type:T.UnsignedByteType,depthBuffer:false,stencilBuffer:false});
  this.aoMaterial=new T.ShaderMaterial({
   defines:plain?{TILED:1}:{},// sixteen turns in a 4×4 tile, which the 4×4 blur below averages away completely: no blotches
   uniforms:{tDepth:{value:null},uRes:{value:new T.Vector2(1,1)},uProj:{value:new T.Matrix4()},uInvProj:{value:new T.Matrix4()},
    uSunUV:{value:new T.Vector2()},uSunOn:{value:0},uShafts:{value:.4},uAO:{value:1},uFrame:{value:0}},
   vertexShader:'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.0,1.0); }',
   fragmentShader:`#include <common>
    uniform sampler2D tDepth; uniform vec2 uRes,uSunUV; uniform mat4 uProj,uInvProj; uniform float uSunOn,uShafts,uAO,uFrame; varying vec2 vUv;
    vec3 viewPos(vec2 uv){ float d=texture2D(tDepth,uv).x; vec4 p=uInvProj*vec4(uv*2.0-1.0,d*2.0-1.0,1.0); return p.xyz/p.w; }
    float hash(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
    void main(){
     float depth=texture2D(tDepth,vUv).x;
     float aoOut=1.0;
     if(uAO>0.0&&depth<1.0){
      vec3 P=viewPos(vUv);
      if(-P.z<115.0){
       vec3 N=normalize(cross(dFdx(P),dFdy(P)));
       float radius=clamp(-P.z*.11,.1,.55);
       vec3 up=abs(N.z)<.9?vec3(0,0,1):vec3(1,0,0);
       vec3 tx=normalize(cross(up,N)),ty=cross(N,tx);
       float occ=0.0;
       #ifdef TILED
       ivec2 at=ivec2(gl_FragCoord.xy)&3;float ang=float((at.x*4+at.y*9+at.x*at.y*2)&15)/16.*6.2831;
       #else
       float ang=hash(gl_FragCoord.xy)*6.2831;
       #endif
       for(int i=0;i<12;i++){
        float t=(float(i)+.5)/12.0; float a=ang+float(i)*2.3999; vec3 dir=vec3(cos(a)*sqrt(1.0-t*t*.7),sin(a)*sqrt(1.0-t*t*.7),t*.8+.2);
        vec3 S=P+(tx*dir.x+ty*dir.y+N*dir.z)*radius*mix(.25,1.0,t);
        vec4 q=uProj*vec4(S,1.0); vec2 suv=q.xy/q.w*.5+.5;
        float sceneZ=viewPos(suv).z; float range=smoothstep(0.0,1.0,radius/abs(P.z-sceneZ));
        occ+=step(S.z+.03,sceneZ)*range;
       }
       float ao=1.0-occ/12.0; aoOut=mix(1.0,ao*ao,.78*uAO*(1.0-smoothstep(40.0,110.0,-P.z)));
      }
     }
     float shaftOut=0.0;
     if(uSunOn>0.0){
      vec2 stepUV=(uSunUV-vUv)/40.0; vec2 uv=vUv+stepUV*hash(gl_FragCoord.xy+uFrame); float light=0.0,w=1.0;
      for(int i=0;i<40;i++){ light+=step(.99999,texture2D(tDepth,uv).x)*w; w*=.965; uv+=stepUV; }
      float fall=1.0-smoothstep(0.0,.75,length((vUv-uSunUV)*vec2(uRes.x/uRes.y,1.0)));
      shaftOut=clamp(light/40.0*fall*uShafts*uSunOn,0.0,1.0);
     }
     gl_FragColor=vec4(aoOut,shaftOut,0.0,1.0);
    }`});
  this.aoQuad=new FullScreenQuad(this.aoMaterial);
  this.material=new T.ShaderMaterial({
   defines:plain?{PLAIN:1}:{},
   uniforms:{tColor:{value:null},tDepth:{value:null},tEffects:{value:this.aoTarget.texture},uHasFx:{value:0},uRes:{value:new T.Vector2(1,1)},uProj:{value:new T.Matrix4()},uInvProj:{value:new T.Matrix4()},uWiperTime:{value:0},uDrops:{value:0},
    uSunUV:{value:new T.Vector2()},uSunOn:{value:0},uSunCol:{value:new T.Color()},uShafts:{value:.4},uAO:{value:1},uFrame:{value:0},
    uShadowTint:{value:new T.Vector3(1,1,1)},uHighTint:{value:new T.Vector3(1,1,1)},uSat:{value:1},uContrast:{value:1},uFlash:{value:0}},
   vertexShader:'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.0,1.0); }',
   fragmentShader:`#include <common>
    // ShaderMaterial already prepends the tone-mapping and colour-space functions.
    uniform sampler2D tDepth;
    uniform mat4 uInvProj;
    uniform vec2 uRes;
    uniform float uWiperTime,uDrops;
      // Rain beads on the windscreen. Clear the swept arc as the blade passes.
      vec3 glass(vec2 v){
        vec2 grid=v*vec2(48.*uRes.x/uRes.y,48.);
        vec2 cell=floor(grid);
        float seed=fract(sin(dot(cell,vec2(17.34,35.67)))*3243.792);
        float wiper=.5-.5*cos(uWiperTime*2.6);
        float wiped=smoothstep(.025,.24,abs(v.x-.12-wiper*.76));
        float age=fract(.36*uWiperTime+seed*31.);
        vec2 q=fract(grid)-.22-.55*fract(seed*vec2(59.,35.));
        q.y+=age*age*.13;
        float drop=step(.81,seed)*smoothstep(.03,.25,age)*(1.-smoothstep(.85,1.,age))*
          (1.-smoothstep(.06,.145,length(q)))*wiped;
        return vec3(q*drop,drop*max(0.,q.y+.01));
      }
    uniform sampler2D tColor,tEffects; uniform float uHasFx,uFrame,uSat,uContrast,uFlash; uniform vec3 uSunCol,uShadowTint,uHighTint; varying vec2 vUv;
    float hash(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
    void main(){
     #ifdef PLAIN
     // Four taps of a half-size picture cover 4×4 of its pixels. A tap on something much nearer or further does not count.
     vec2 k=2./uRes;float sum=0.,full=1e-4,z0=texture2D(tDepth,vUv).x;z0=uInvProj[2][3]*(z0*2.-1.)+uInvProj[3][3];
     for(int i=0;i<4;i++){vec2 t=vUv+k*vec2(i%2==0?-1.:1.,i<2?-1.:1.);float z=uInvProj[2][3]*(texture2D(tDepth,t).x*2.-1.)+uInvProj[3][3],w=1e-3+max(0.,1.-abs(z0/z-1.)*14.);sum+=texture2D(tEffects,t).r*w;full+=w;}
     float shade=mix(1.,sum/full,.85);
     vec3 seen=texture2D(tColor,vUv).rgb;gl_FragColor=vec4(seen*mix(vec3(pow(shade,.4545)),vec3(1.),seen*.55),1.);// light bounces about in pale and bright things, so they darken less
     #else
     vec2 fromCentre=vUv-.5; float edge=dot(fromCentre,fromCentre);
     // Subtle lateral chromatic fringe toward the frame edge.
     vec2 ca=fromCentre*edge*.0035;
     vec3 bead=vec3(0.);
     if(uDrops>.5){
       vec4 eye=uInvProj*vec4(vUv*2.-1.,texture2D(tDepth,vUv).x*2.-1.,1.);
       bead=glass(vUv)*smoothstep(1.9,2.7,-eye.z/eye.w);
     }
     vec2 uv=vUv+bead.xy*.083;
     vec3 col=vec3(texture2D(tColor,uv+ca).r,texture2D(tColor,uv).g,texture2D(tColor,uv-ca).b);
     col+=bead.z*1.6;
     if(uHasFx>0.5){
      // Filter the half-resolution occlusion pattern before modulating the cab.
      vec2 d=1.55/uRes;
      vec2 fx=texture2D(tEffects,vUv).rg*0.32;
      fx+=.17*(texture2D(tEffects,vUv+d).rg+texture2D(tEffects,vUv-d).rg+
               texture2D(tEffects,vUv+vec2(d.x,-d.y)).rg+texture2D(tEffects,vUv+vec2(-d.x,d.y)).rg);
      col*=fx.r;
      col+=uSunCol*fx.g;
     }
     col+=uFlash*vec3(.75,.8,1.0);
     gl_FragColor=vec4(col,1.0);
     #include <tonemapping_fragment>
     #include <colorspace_fragment>
     vec3 m=gl_FragColor.rgb; float l=dot(m,vec3(.2126,.7152,.0722));
     m*=mix(uShadowTint,uHighTint,smoothstep(.15,.85,l));
     m=mix(vec3(l),m,uSat); m=clamp((m-.5)*uContrast+.5,0.0,1.0);
     m*=mix(.72,1.0,1.0-smoothstep(.25,.95,length(fromCentre*vec2(1.05,1.3))*1.1));
     m+=(hash(gl_FragCoord.xy+fract(uFrame*.618)*311.0)-.5)*.012*(1.0-l*.6);
     gl_FragColor=vec4(m,1.0);
     #endif
    }`});
  this.quad=new FullScreenQuad(this.material);
 }
 render(renderer,writeBuffer,readBuffer){
  const u=this.material.uniforms,au=this.aoMaterial.uniforms;
  u.uFrame.value++;
  const runFx=u.uAO.value>0.0||u.uSunOn.value>0.0;
  u.uHasFx.value=runFx?1.0:0.0;
  if(runFx){
   const hw=Math.max(1,readBuffer.width>>1),hh=Math.max(1,readBuffer.height>>1);
   if(this.aoTarget.width!==hw||this.aoTarget.height!==hh)this.aoTarget.setSize(hw,hh);
   au.tDepth.value=readBuffer.depthTexture;au.uRes.value.set(hw,hh);
   au.uProj.value.copy(this.camera.projectionMatrix);au.uInvProj.value.copy(this.camera.projectionMatrixInverse);
   au.uSunUV.value.copy(u.uSunUV.value);au.uSunOn.value=u.uSunOn.value;au.uShafts.value=u.uShafts.value;au.uAO.value=u.uAO.value;au.uFrame.value=u.uFrame.value;
   renderer.setRenderTarget(this.aoTarget);this.aoQuad.render(renderer);
  }
  u.uInvProj.value.copy(this.camera.projectionMatrixInverse);u.tColor.value=readBuffer.texture;u.tDepth.value=readBuffer.depthTexture;u.uRes.value.set(readBuffer.width,readBuffer.height);
  renderer.setRenderTarget(this.renderToScreen?null:writeBuffer);this.quad.render(renderer);
 }
 dispose(){this.aoTarget.dispose();this.aoMaterial.dispose();this.material.dispose();this.aoQuad.dispose();this.quad.dispose();}
}

export function createAtmosphere({renderer,scene,camera,sky,sun,ambient,quality,corridor=false}){
 if(import.meta.env?.PROD)renderer.debug.checkShaderErrors=false;// reading back each program's log makes a phone wait for its compiler
 // Preserve the horizon haze and expose the upper sky for its blue channel.
 if(corridor)sky.material.fragmentShader='uniform float turbidity;\n'+sky.material.fragmentShader.replace(
  'gl_FragColor = vec4( retColor, 1.0 );',
  `float elevation=smoothstep(0.,.32,direction.y);
   if(turbidity<3.)retColor*=mix(vec3(.82),vec3(.32,.48,.68),elevation);
   gl_FragColor=vec4(retColor,1.);`);
 const clouds=cloudDome(corridor),night=nightDome();scene.add(clouds,night);
 const cu=clouds.material.uniforms;
 // Reflections and ambient light come from the actual sky, re-baked when the condition changes.
 const pmrem=new T.PMREMGenerator(renderer),envScene=new T.Scene(),ground=new T.Mesh(new T.CircleGeometry(900,32),new T.MeshBasicMaterial({color:0x4a5446,side:T.DoubleSide}));
 ground.rotation.x=-Math.PI/2;ground.position.y=-2;envScene.add(ground);let envTarget=null;
 let composer=null,bloom=null,cinematic=null;const passes={bloom:true,post:true};// Graphics panel switches (bloom; shafts, AO and grade)
 const size=new T.Vector2();
 function buildPost(){
  renderer.getSize(size);const target=new T.WebGLRenderTarget(size.x,size.y,{type:T.HalfFloatType,samples:4});target.depthTexture=new T.DepthTexture(size.x,size.y);target.depthTexture.type=T.UnsignedIntType;
  composer=new EffectComposer(renderer,target);composer.addPass(new RenderPass(scene,camera));
  bloom=new UnrealBloomPass(new T.Vector2(size.x/2,size.y/2),.2,.55,1.3);composer.addPass(bloom);
  cinematic=new CinematicPass(camera);composer.addPass(cinematic);bloom.enabled=passes.bloom;cinematic.enabled=passes.post;
 }
 // Smooth draws straight to the screen, which leaves no depth to shade corners from. Where it is wanted the frame goes to a picture
 // first. three takes an XR picture for a screen: same tone mapping, same colours, so not one material has to be compiled again.
 let corners=null,cornerShade=0;
 function drawCorners(){
  renderer.getDrawingBufferSize(buffer);
  if(!corners){const target=new T.WebGLRenderTarget(buffer.x,buffer.y,{samples:4,depthTexture:new T.DepthTexture(buffer.x,buffer.y,T.UnsignedIntType)});target.isXRRenderTarget=true;target.texture.colorSpace=T.SRGBColorSpace;target.texture.internalFormat='RGBA8';
   corners={target,pass:new CinematicPass(camera,true)};corners.pass.renderToScreen=true;}
  const {target,pass}=corners;if(target.width!==buffer.x||target.height!==buffer.y)target.setSize(buffer.x,buffer.y);
  pass.material.uniforms.uAO.value=cornerShade;renderer.setRenderTarget(target);renderer.render(scene,camera);pass.render(renderer,null,target);renderer.setRenderTarget(null);
 }
 const buffer=new T.Vector2();
 let look={...LOOKS.morning},condition='morning',flash=0,nextFlash=12,cinematicOn=quality==='high',shift=[0,0];// player's sun offset in degrees [azimuth, height], kept across conditions
 // Aim the sun at the condition's preset plus the player's offset; every sun consumer reads ATMOS.uSunDir or look.sun.
 function aim(){const b=(LOOKS[condition]||LOOKS.morning).sun;look.sun=dir(T.MathUtils.clamp(Math.asin(b.y)+shift[1]*DEG,.03,1.5),Math.atan2(b.x,b.z)+shift[0]*DEG);ATMOS.uSunDir.value.copy(look.sun);sky.material.uniforms.sunPosition.value.copy(look.sun);}
 if(cinematicOn)buildPost();
 let dry=false;const sunScreen=new T.Vector3(),camDir=new T.Vector3();
 function bake(){
  const isNight=dark(condition),name=condition;
  const layers=[isNight?night:sky,clouds],parents=layers.map(o=>o.parent),skyScale=sky.scale.x;sky.scale.setScalar(400);
  ground.material.color.set(isNight?0x181f2a:raining(name)?0x3b4240:0x4f5a48);layers.forEach(o=>{envScene.add(o);o.position.set(0,0,0);});
  envTarget?.dispose();envTarget=pmrem.fromScene(envScene,0,.1,2000);scene.environment=envTarget.texture;
  layers.forEach((o,i)=>parents[i].add(o));sky.scale.setScalar(skyScale);
 }
 const api={clouds,night,
  get cinematic(){return cinematicOn;},
  setCinematic(on){cinematicOn=on;if(on&&!composer){buildPost();api.setSize(size.x,size.y);[bloom.strength,bloom.radius,bloom.threshold]=look.bloom;}},
  setPasses(p){Object.assign(passes,p);if(bloom)bloom.enabled=passes.bloom;if(cinematic)cinematic.enabled=passes.post;},
  // Cheap enough to call every slider tick; call bake() (re-lights reflections and ambient) once the slider settles.
  setSunShift(az,el,settled){shift=[az,el];aim();if(settled)bake();},
  get sunShift(){return shift;},
  setCondition(name){
   condition=name;look={...(LOOKS[name]||LOOKS.morning)};aim();const isNight=dark(name);
   ATMOS.uSunDir.value.copy(look.sun);ATMOS.uSunFog.value.set(look.sunFog);ATMOS.uClearAir.value=look.clearAir??0;{const h=new T.Color(look.fogHigh);ATMOS.uFogHigh.value.set(h.r,h.g,h.b,1);}
   sky.visible=!isNight;night.visible=isNight;
   const su=sky.material.uniforms;su.sunPosition.value.copy(look.sun);su.turbidity.value=look.sky.turbidity;su.rayleigh.value=look.sky.rayleigh;su.mieCoefficient.value=look.sky.mie;su.mieDirectionalG.value=look.sky.g;
   sun.color.set(look.sunColor);sun.intensity=look.sunI;ambient.color.set(look.hemi[0]);ambient.groundColor.set(look.hemi[1]);ambient.intensity=look.hemi[2];
   scene.fog.color.set(look.fog);scene.fog.density=look.density;scene.background=new T.Color(look.fog);
   renderer.toneMappingExposure=look.exposure;scene.environmentIntensity=look.env;
   cu.uCover.value=look.cloud.cover;cu.uLit.value.set(look.cloud.lit);cu.uShade.value.set(look.cloud.shade);cu.uOpacity.value=look.cloud.opacity;cu.uOvercast.value=raining(name)?1:0;cu.uSunCol.value.set(look.sunColor).multiplyScalar(isNight?.1:.6);cu.uHorizon.value.set(look.fog);
   bake();
   if(bloom){[bloom.strength,bloom.radius,bloom.threshold]=look.bloom;}
  },
  update(dt,time,subjectY,drops=false){
   ATMOS.uFogBase.value=subjectY;clouds.position.copy(camera.position);night.position.copy(camera.position);cu.uTime.value=time;night.material.uniforms.uTime.value=time;
   // Thunderstorm: double-flicker lightning every 15–40 s in the rain, thunder after the light.
   flash=Math.max(0,flash-dt*5);
   if(raining(condition)){nextFlash-=dt;if(nextFlash<=0){flash=1;nextFlash=15+Math.random()*25;api.onLightning?.(1+Math.random()*2.5);setTimeout(()=>{flash=Math.max(flash,.7);},140);}}
   ambient.intensity=look.hemi[2]+flash*2.5;
   if(!cinematicOn||!composer)return;
   const u=cinematic.material.uniforms,g=look.grade;u.uWiperTime.value=time;u.uDrops.value=drops?1:0;u.uShadowTint.value.fromArray(g.shadow);u.uHighTint.value.fromArray(g.high);u.uSat.value=g.sat;u.uContrast.value=g.contrast;u.uFlash.value=flash*.35;
   sunScreen.copy(camera.position).addScaledVector(look.sun,500).project(camera);
   const facing=camera.getWorldDirection(camDir).dot(look.sun);
   u.uSunUV.value.set(sunScreen.x*.5+.5,sunScreen.y*.5+.5);u.uSunOn.value=look.shafts>0&&sunScreen.z<1?T.MathUtils.smoothstep(facing,.1,.6):0;u.uShafts.value=look.shafts;u.uSunCol.value.set(look.sunColor);
  },
  // Compile every material for the target it will be drawn to, off the main thread where the browser can. `settle` runs a frame's
  // updates undrawn first: a light the first frame hides would give every program a different light count.
  async precompile(settle){dry=true;settle();dry=false;renderer.setRenderTarget(cinematicOn&&composer?composer.readBuffer:null);const done=renderer.compileAsync(scene,camera);renderer.setRenderTarget(null);await done;},
  render(){if(dry)return;if(cinematicOn&&composer)composer.render();else if(cornerShade>0)drawCorners();else renderer.render(scene,camera);},
  // Draw it once while loading, so that nothing is set up on the move.
  warmCorners(){const was=cornerShade;cornerShade=1;drawCorners();cornerShade=was;},
  // 0 off to 1 full: corner shading without the rest of Cinematic.
  set corners(v){cornerShade=v;},
  setSize(w,h){composer?.setPixelRatio(renderer.getPixelRatio());composer?.setSize(w,h);},
 };
 return api;
}
