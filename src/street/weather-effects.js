import {FACADE} from '../city/facade-shader.js'
import {FX,FX_LIB,FX_RELIEF,FX_GLOSS} from '../look-trial.js'
import * as T from 'three'
import {reflectionSchedule,reflectionCull} from '../view-schedule.js'
import {Reflector} from 'three/addons/objects/Reflector.js'
import {setSplatsVisibleForFeed} from '../splat-lite.js'

// Keep the particles anchored in the world when changing camera or travelling.
// The station canopy shaders still receive the final position of each streak.
export function createRain(){
 const positions=new Float32Array(4200*6)
 for(let i=0;i<positions.length;i+=6){
  const x=Math.random()*30,y=Math.random()*16,z=Math.random()*30
  positions.set([x,y,z,x,y,z],i)
 }
 const geometry=new T.BufferGeometry()
 geometry.setAttribute('position',new T.BufferAttribute(positions,3))
 const material=new T.LineBasicMaterial({color:0xc6e4f9,transparent:true,opacity:.37,depthWrite:false})
 const time={value:0}
 const original=material.onBeforeCompile
 material.onBeforeCompile=function(shader,renderer){
  original.call(this,shader,renderer)
  shader.uniforms.rainTime=time
  shader.vertexShader='uniform float rainTime; varying float fadeRain;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
   vec3 centre=modelMatrix[3].xyz;
   vec3 halfBox=vec3(15.,8.,15.);
   float tail=mod(float(gl_VertexID),2.);
   vec3 transformed=mod(position+vec3(.95,-10.,.32)*rainTime-centre+halfBox,2.*halfBox)-halfBox;
   float distanceRain=length(transformed);
   fadeRain=smoothstep(1.5,3.,distanceRain)*(1.-smoothstep(9.,15.,distanceRain))*(1.-tail*.88);
   transformed+=tail*vec3(-.022,.23,-.007);`)
  shader.fragmentShader='varying float fadeRain;\n'+shader.fragmentShader.replace('#include <opaque_fragment>','diffuseColor.a*=fadeRain;\n#include <opaque_fragment>')
 }
 const rain=new T.LineSegments(geometry,material)
 rain.frustumCulled=false
 rain.userData.time=time
 return rain
}

// Add light to the existing district meshes. The facade grid is anchored in
// world space so that it stays still in rear-view mirrors and reflections.
// The surveyed towers are plain blocks: the shared far façade (city/facade-shader.js) is laid on them in world metres.
function surveyFacade(m,previous,key,night){
  m.customProgramCacheKey=()=>key+'-survey-facade'
  m.onBeforeCompile=function(shader,renderer){
    previous.call(this,shader,renderer)
    shader.uniforms.cityNight=night;Object.assign(shader.uniforms,FX)
    shader.vertexShader='attribute vec4 building;varying vec4 vBuilding;varying vec3 vPlace,vOut;\n'+shader.vertexShader.replace('#include <project_vertex>',
      '#include <project_vertex>\nvBuilding=building;vPlace=(modelMatrix*vec4(transformed,1.)).xyz;vOut=mat3(modelMatrix)*normal;')
    shader.fragmentShader='uniform float cityNight;varying vec4 vBuilding;varying vec3 vPlace,vOut;float hkWin=0.,hkLit=0.,hkTone=.5,hkRelief=0.,hkRough=.9;\n'+FACADE+shader.fragmentShader.replace('#include <fog_pars_fragment>','#include <fog_pars_fragment>\n'+FX_LIB+FX_RELIEF)
      .replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\n{float here=uFx.x*fxHere();if(here>0.)normal=fxRelief(normal,hkRelief,here);}').replace('#include <lights_physical_fragment>','#include <lights_physical_fragment>'+FX_GLOSS)
      .replace('#include <color_fragment>',`#include <color_fragment>
      vec3 outward=normalize(vOut);
      if(abs(outward.y)<.4&&vBuilding.z>4.){
        vec2 along=normalize(vec2(-outward.z,outward.x));float first=vBuilding.w>7.5?0.:4.6;
        vec3 livery=vBuilding.x<.25?vec3(.50,.20,.12):vBuilding.x<.5?vec3(.16,.30,.42):vBuilding.x<.75?vec3(.55,.40,.20):vec3(.24,.38,.28);
        HkFace f=hkFacade(vec2(dot(vPlace.xz,along)+400.,vPlace.y-vBuilding.y-first),vBuilding.w>7.5?3.4:3.05,vBuilding.w>7.5?3.:2.85,vBuilding.z-first,vBuilding.w,vBuilding.x,diffuseColor.rgb,livery,vec3(.075,.10,.12));
        diffuseColor.rgb=f.colour;hkWin=f.glass;hkTone=f.tone;hkLit=step(f.lit,.42);hkRelief=f.relief;hkRough=f.rough;
      }else diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.36,.35,.32),.7)*(.85+.25*hkSoft(vPlace.xz*.4));`)
      .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(mix(roughnessFactor,hkRough,uFx.x*fxHere()),.12,hkWin);')
      .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
      totalEmissiveRadiance+=mix(vec3(1.,.72,.42),vec3(.8,.9,1.),step(.6,hkTone))*(.35+.6*fract(hkTone*7.31))*hkLit*hkWin*cityNight*.8+diffuseColor.rgb*vec3(.7,.78,.9)*cityNight*.06;`)
  }
}
export function lightWindows(scene){
  const night={value:0}
  const materials=new Set()
  scene.traverse(mesh=>{
    if(!mesh.isMesh)return
    if(!mesh.material?.userData?.massingWall&&!['tower','midrise','building','lowrise','podium'].includes(mesh.userData.category))return
    for(const m of [mesh.material].flat())if(m?.isMeshStandardMaterial&&m.fog)materials.add(m)
  })
  for(const m of materials){
    const previous=m.onBeforeCompile,key=m.customProgramCacheKey()
    if(m.userData.surveyFacade){surveyFacade(m,previous,key,night);m.needsUpdate=true;continue}
    m.customProgramCacheKey=()=>key+'-night-windows'
    m.onBeforeCompile=function(shader,renderer){
      previous.call(this,shader,renderer)
      shader.uniforms.cityNight=night
      shader.fragmentShader='uniform float cityNight;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
        #ifdef USE_FOG
        vec3 facade=cameraPosition+vFogWorld;
        vec3 facing=inverseTransformDirection(normal,viewMatrix);
        vec2 unit=vec2(abs(facing.z)>abs(facing.x)?facade.x:facade.z,facade.y)/vec2(2.55,2.92);
        vec2 cell=floor(unit);
        float seed=fract(52.982*fract(dot(cell,vec2(.06711,.00584))));
        vec2 pane=abs(fract(unit)-.5);
        vec2 feather=max(fwidth(unit)*.45,vec2(.015));
        vec2 cover=1.-smoothstep(vec2(.31,.26)-feather,vec2(.31,.26)+feather,pane);
        if(abs(facing.y)<.2&&facade.y>3.){
          vec3 lamp=mix(vec3(.92,.53,.23),vec3(.41,.67,.88),step(.89,seed));
          float mullion=smoothstep(.009,.018+feather.x,pane.x);
          float glass=cover.x*cover.y*(.4+.6*mullion);
          float lit=${m.userData.massingWall?'0.':'step(.69,seed)*cityNight'};
          // Recessed window heads, a shallow sill and blinds at varying heights.
          // All detail is shaded in place on the survey geometry.
          float nearBay=1.-smoothstep(95.,295.,length(vFogWorld));
          vec2 local=fract(unit)-.5;
          float floorBand=1.-smoothstep(.025,.055+feather.y,abs(local.y+.34));
          float lintel=smoothstep(.12,.27,local.y);
          float blind=smoothstep(.25-seed*.4,.30-seed*.4,local.y)*step(.42,seed);
          float reveal=1.-smoothstep(.0,.08+feather.x,.31-pane.x);
          outgoingLight*=.82-.17*floorBand*nearBay;
          vec3 glassTint=mix(vec3(.13,.23,.32),vec3(.44,.62,.77),fract(seed*4.63));
          vec3 skyReflection=vec3(.045,.09,.15)*smoothstep(-.15,.65,normalize(vFogWorld).y);
          vec3 daylight=mix(outgoingLight*glassTint+skyReflection,outgoingLight*.72,blind);
          daylight*=1.-nearBay*(.42*lintel+.23*reveal);
          vec3 paneLight=mix(daylight,lamp*(.15+.8*fract(seed*27.)),lit);
          outgoingLight=mix(outgoingLight,paneLight,glass*(1.-smoothstep(235.,475.,length(vFogWorld))));
        }
        #endif
        #include <opaque_fragment>`)
    }
    m.needsUpdate=true
  }
  return active=>{night.value=active?1:0}
}

// Use a local mirror tangent to the road, projected into the existing City
// materials. The geometry and the heights of the real guideway stay unchanged.

export function roadReflections(scene,renderer,camera,materials){
  let mirror
  const map={value:null},projector={value:new T.Matrix4()},time={value:0},wet={value:0}
  const {road,busBay,walk,walkGrey,walkBuff}=materials
  for(const material of new Set([road,busBay,walk,walkGrey,walkBuff])){
    const original=material.onBeforeCompile,program=material.customProgramCacheKey()
    const roadway=material===road||material===busBay
    material.customProgramCacheKey=()=>program+'-night'
    material.onBeforeCompile=function(shader){
      original.call(this,shader,renderer)
      Object.assign(shader.uniforms,{reflectedCity:map,reflectionProjection:projector,rainTime:time,wetness:wet})
      shader.fragmentShader=`
        uniform mat4 reflectionProjection;
        uniform sampler2D reflectedCity;
        uniform float rainTime,wetness;
      `+shader.fragmentShader.replace('#include <opaque_fragment>',`
        vec3 surface=cameraPosition+vFogWorld;
        vec4 st=reflectionProjection*vec4(surface,1.);
        vec2 uv=st.xy/max(.001,st.w);
        float dist=length(vFogWorld);
        if(st.w>0.&&dist<70.&&wetness>0.&&all(greaterThan(uv,vec2(0.)))&&all(lessThan(uv,vec2(1.)))){
          vec2 grid=surface.xz*3.;
          float t=fract(rainTime*1.42+stoneHash(floor(grid)));
          vec2 ripple=fract(grid)-.5;
          float w=length(ripple)-.45*t;
          float ring=wetness>.9?sin(w*65.)*exp(-27.*abs(w))*(1.-t):0.;
          vec2 delta=vec2(stoneNoise(surface.xz*29.),stoneNoise(surface.xz*18.))-.5;
          delta=delta*(1.-.71*puddle)+ring*ripple*2.;
          uv+=delta*vec2(.008,.075)*min(1.,11./dist);
          vec3 reflected=texture2D(reflectedCity,uv).rgb;
          reflected+=texture2D(reflectedCity,uv+vec2(0.,.008)).rgb;
          reflected+=texture2D(reflectedCity,uv-vec2(0.,.008)).rgb;
          float fresnel=.12+.88*pow(1.-abs(vFogWorld.y/max(.01,dist)),3.);
          float amount=fresnel*(.43+.52*puddle)*(1.-smoothstep(23.,70.,dist));
          outgoingLight=mix(outgoingLight,outgoingLight*(.65-.26*puddle)+reflected*amount*${roadway?'.29':'.13'},wetness);
        }
        #include <opaque_fragment>`)
    }
    material.needsUpdate=true
  }

  const normal=new T.Vector3(),base=new T.Vector3(0,0,1),inv=new T.Matrix4()
  const refresh=reflectionSchedule()
  let cull
  return function reflect(track,t,amount){
    if(!amount||track.covered||camera.position.y<track.y+.15||camera.position.y>track.y+24||
       Math.hypot(camera.position.x-track.x,camera.position.z-track.z)>70){
      wet.value=0;refresh(camera,t,false);return
    }
    time.value=t
    wet.value=amount
    if(!refresh(camera,t,true))return
    if(!mirror){
      mirror=new Reflector(new T.PlaneGeometry(),{textureWidth:640,textureHeight:360,multisample:0})
      mirror.camera.userData.isFeed=true
      cull=reflectionCull(scene)
    }
    camera.updateMatrixWorld()
    mirror.position.set(track.x,track.y+.01,track.z)
    mirror.quaternion.setFromUnitVectors(base,normal.set(-track.tx*track.grade,1,-track.tz*track.grade).normalize())
    mirror.updateMatrixWorld()
    // Prevent the road from sampling its own reflection while rendering it.
    wet.value=0
    map.value=null
    const pending=renderer.shadowMap.needsUpdate
    setSplatsVisibleForFeed(true)
    try{
      renderer.shadowMap.needsUpdate=false
      cull.hide(camera.position)
      mirror.onBeforeRender(renderer,scene,camera)
      projector.value.copy(mirror.material.uniforms.textureMatrix.value).multiply(inv.copy(mirror.matrixWorld).invert())
      map.value=mirror.getRenderTarget().texture
      wet.value=amount
    }finally{
      cull.restore()
      setSplatsVisibleForFeed(false)
      renderer.shadowMap.needsUpdate=pending
    }
  }
}
