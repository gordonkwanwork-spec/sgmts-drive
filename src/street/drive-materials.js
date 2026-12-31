import {PLAN,PLAN_LIB,PLAN_READ} from './ground-cover.js';
import * as T from 'three';

// Four mip-filtered octaves in separate channels. Each material can mix
// the shared tile at its own physical scale without per-pixel noise loops.
function aggregate(){
 const size=512,bytes=new Uint8Array(size*size*4);
 let seed=892;
 for(const [channel,n] of [8,32,128,512].entries()){
  const grid=new Uint8Array(n*n);
  for(let i=0;i<grid.length;i++)grid[i]=(seed=(Math.imul(seed,1664525)+1013904223)>>>0)>>>24;
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
   const u=x*n/size,v=y*n/size,i=Math.floor(u),j=Math.floor(v);
   const a=u-i,b=v-j,k=(i+1)%n,l=(j+1)%n;
   bytes[(y*size+x)*4+channel]=(1-b)*((1-a)*grid[j*n+i]+a*grid[j*n+k])+b*((1-a)*grid[l*n+i]+a*grid[l*n+k]);
  }
 }
 const t=new T.DataTexture(bytes,size,size);
 t.wrapS=t.wrapT=T.RepeatWrapping;t.generateMipmaps=true;
 t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.needsUpdate=true;
 return t;
}

const turf=`
 vec2 meadow=driveWorld.xz;
 vec4 patches=texture2D(grain,meadow/67.);
 vec4 tufts=texture2D(grain,meadow/6.8);
 float dry=smoothstep(.31,.76,dot(patches.rgb,vec3(.45,.35,.20))+.18*(tufts.r-.5));
 vec3 blades=mix(vec3(.52,.76,.65),vec3(1.48,1.1,.78),dry);
 float flecks=dot(tufts-vec4(.5),vec4(.34,.36,.49,.56));
 diffuseColor.rgb*=blades*(.9+flecks+.38*(patches.a-.5));
`;

const concrete=`
 vec3 face=abs(inverseTransformDirection(normal,viewMatrix));
 vec2 plane=face.y>.66?driveWorld.xz:vec2(face.x>face.z?driveWorld.z:driveWorld.x,driveWorld.y);
 vec4 stone=texture2D(grain,plane/5.4);
 float streak=texture2D(grain,plane*vec2(.45,.035)).g;
 float tone=.87+dot(stone-.5,vec4(.11,.09,.14,.23))+.105*(streak-.5);
 // Fade out the formwork joints before they become subpixel lines.
 vec2 seam=abs(fract(plane/vec2(2.4,1.2)+.5)-.5)*vec2(2.4,1.2);
 vec2 pixel=fwidth(plane);
 vec2 edge=(1.-smoothstep(vec2(.003),vec2(.013)+pixel,seam))*(1.-smoothstep(.02,.10,pixel));
 diffuseColor.rgb*=tone*(1.-.27*max(edge.x,edge.y));
`;

const trim=`
 vec4 finish=texture2D(grain,vDriveLocal.xy*3.6+vDriveLocal.z*vec2(.83,2.7));
 float grazing=1.-abs(dot(normalize(vViewPosition),normal));
 diffuseColor.rgb*=.85+.19*(finish.a-.5)+.07*(finish.b-.5);
 roughnessFactor=clamp(.59+.2*(finish.g-.5)-.22*grazing,.24,.84);
`;

function detail(material,texture,kind,code){
 const prior=material.onBeforeCompile,key=material.customProgramCacheKey();
 material.customProgramCacheKey=()=>key+'-drive-'+kind;
 material.onBeforeCompile=function(shader,renderer){
  prior.call(this,shader,renderer);
  shader.uniforms.grain={value:texture};Object.assign(shader.uniforms,PLAN);
  if(kind==='trim'){
   shader.vertexShader='varying vec3 vDriveLocal;\n'+shader.vertexShader.replace('#include <begin_vertex>',
    '#include <begin_vertex>\nvDriveLocal=position;');
   shader.fragmentShader='varying vec3 vDriveLocal;\n'+shader.fragmentShader;
  }
  shader.fragmentShader='uniform sampler2D grain;\n'+PLAN_LIB+shader.fragmentShader.replace('#include <normal_fragment_maps>',`
   #include <normal_fragment_maps>
   #ifdef USE_FOG
    vec3 driveWorld=cameraPosition+vFogWorld;
    ${code}
   #endif`);
 };
 material.needsUpdate=true;
}

// Index both lanes once. Check elevation to exclude roads under the viaduct.
export function laneCoordinates(route){
 const cells=new Map(),key=(x,z)=>Math.floor(x/32)*65536+Math.floor(z/32);
 for(let s=0;s<=route.length;s+=2){
  const p=route.sample(s),frame={p,left:route.laneOffset(s,-1),right:route.laneOffset(s,1),edge:route.roadSection(s)};
  for(let a=-32;a<=32;a+=32)for(let b=-32;b<=32;b+=32){
   const k=key(p.x+a,p.z+b);
   if(!cells.has(k))cells.set(k,[]);
   cells.get(k).push(frame);
  }
 }
 return (v,out,i)=>{
  let nearest,d2=16*16;
  for(const f of cells.get(key(v.x,v.z))||[]){
   const p=f.p,d=(v.x-p.x)**2+(v.z-p.z)**2;
   if(d<d2&&Math.abs(v.y-p.y)<.45){d2=d;nearest=f;}
  }
  if(!nearest)return;
  const {p,left,right,edge}=nearest,lat=(v.x-p.x)*p.lx+(v.z-p.z)*p.lz;
  if(lat<edge.left-.6||lat>edge.right+.6)return;
  out.setXYZW(i,lat-left,lat-right,lat-edge.left,edge.right-lat);
 };
}

// Every material that stands for open ground: the line's grass and terrain, copies of the grass (embankments), and the plain green of river
// banks, planted medians and track beds.
export function groundMaterials(scene,mats){
 const found=new Set([mats.grass,mats.terrain]),hsl={};
 scene.traverse(o=>{const m=o.material;if(!o.isMesh||o.isInstancedMesh||!m?.isMeshStandardMaterial||m.transparent||found.has(m))return;
  if(m.map)return void(m.map===mats.grass.map&&found.add(m));
  m.color.getHSL(hsl);if(/^merged-|embankment|planted|verge|bank/i.test(o.name)&&hsl.h>.17&&hsl.h<.42&&hsl.s>.12)found.add(m);});
 return found;
}

export function finishDrive(scene,mats,vehicle,route){
 const texture=aggregate(),stone=new Set([mats.concrete,mats.kerb,mats.channel]);
 const assign=laneCoordinates(route),v=new T.Vector3();
 scene.updateMatrixWorld(true);
 scene.traverse(o=>{
  if(!o.isMesh)return;
  if(o.material===mats.road||o.material===mats.busBay){
   const g=o.geometry,pos=g.attributes.position;
   const profile=new T.BufferAttribute(new Float32Array(pos.count*4),4);
   if(!o.isInstancedMesh)for(let i=0;i<pos.count;i++)assign(v.fromBufferAttribute(pos,i).applyMatrix4(o.matrixWorld),profile,i);
   g.setAttribute('driveProfile',profile);
  }
  const m=o.material;
  if(m?.isMeshStandardMaterial&&!m.map&&!m.transparent&&
   (m.userData.castStone||/^(concrete|LandsD infrastructure|platform_concrete|concrete_light)$/i.test(m.name)||
   /^(Viaduct deck|Viaduct pier|Railway pier|Railway deck)/i.test(o.name)))stone.add(m);
 });
 for(const m of stone){
  m.roughness=Math.max(.86,m.roughness);
  detail(m,texture,'stone',concrete);
 }
 for(const m of groundMaterials(scene,mats))detail(m,texture,'grass',turf+cover);
 const panels=new Set();
 for(const section of vehicle.sections)section.traverse(o=>{
  if(o.isMesh&&o.material?.isMeshStandardMaterial&&/^(dark|grey_panel|pearl|rubber|cab_floor|seat_fabric)$/.test(o.material.name))panels.add(o.material);
 });
 for(const m of panels)detail(m,texture,'trim',trim);
 return texture;
}

// Forecourts: unit pavers with a darker band every six metres, each paver its own shade, tyre and rain marks over the lot.
const pavers=`
 if(abs(inverseTransformDirection(normal,viewMatrix).y)>.5){
  vec2 floorAt=driveWorld.xz,unit=floorAt/vec2(.6,.3);unit.x+=.5*step(1.,mod(unit.y,2.));
  vec2 px=fwidth(floorAt),gap=abs(fract(unit)-.5)*vec2(.6,.3),joint=(1.-smoothstep(vec2(.28,.13)-px,vec2(.295,.145),gap));
  float near=1.-smoothstep(.05,.22,max(px.x,px.y));
  vec4 one=texture2D(grain,(floor(unit)+.5)/97.),wide=texture2D(grain,floorAt/21.);
  float band=1.-smoothstep(.3,.3+px.x,abs(mod(floorAt.x,6.)-3.));band=max(band,1.-smoothstep(.3,.3+px.y,abs(mod(floorAt.y,6.)-3.)));
  diffuseColor.rgb*=mix(1.,.80+.40*one.r,near)*(.72+.5*wide.g)*(1.-.30*band)*mix(1.,.62+.38*min(joint.x,joint.y),near);
 }else{${concrete}}
`;
// What the ground plan lays over the grass: paving in the forecourts' own pavers, soil in the beds (a green mass from far off, when the
// shrubs are no longer drawn), and trodden earth and leaf litter under the trees. Edges are ragged where grass meets paving.
const cover=`
 {${PLAN_READ}
  if(plan.w>0.){
   vec4 fine=texture2D(grain,driveWorld.xz/3.1),broad=texture2D(grain,driveWorld.xz/17.);
   float px=max(fwidth(driveWorld.x),fwidth(driveWorld.z))*.7+.03,away=length(vFogWorld);
   vec3 earth=mix(vec3(.118,.088,.056),vec3(.215,.172,.118),broad.r)*(.72+.56*fine.g);
   earth=mix(earth,vec3(.13,.082,.036),.55*smoothstep(.56,.70,fine.b));
   vec3 ground=mix(diffuseColor.rgb*vec3(1.02,.90,.84),earth,clamp(plan.z*1.25+(fine.r-.5)*.9-.12,0.,.94)*plan.w);
   float soft=plan.y>-.8?0.:(fine.a-.5)*1.1+(broad.g-.5)*1.3;
   float paved=smoothstep(-px,px,plan.x+soft)*smoothstep(.62,.8,abs(inverseTransformDirection(normal,viewMatrix).y));
   diffuseColor.rgb=vec3(.367,.323,.254);
   {${pavers}}
   vec3 hard=diffuseColor.rgb;
   float moss=smoothstep(.9,0.,plan.x)*step(plan.y,-.8);hard*=1.-.32*moss*fine.r;
   vec3 bed=mix(earth*.62,vec3(.052,.098,.026)*(.6+.9*fine.g),smoothstep(110.,165.,away));
   diffuseColor.rgb=mix(mix(ground,hard,paved),bed,smoothstep(-px,px,plan.y));
  }}
`;
// The forecourts themselves: beds are cut into them too, so that no slab keeps a ruler-straight edge.
const forecourt=`${pavers}
 if(abs(inverseTransformDirection(normal,viewMatrix).y)>.5){${PLAN_READ}
  float px=max(fwidth(driveWorld.x),fwidth(driveWorld.z))*.7+.03;vec4 fine=texture2D(grain,driveWorld.xz/3.1),broad=texture2D(grain,driveWorld.xz/17.);
  vec3 bed=mix(mix(vec3(.073,.055,.035),vec3(.133,.107,.073),broad.r)*(.72+.56*fine.g),vec3(.052,.098,.026)*(.6+.9*fine.g),smoothstep(110.,165.,length(vFogWorld)));
  diffuseColor.rgb=mix(diffuseColor.rgb,bed,smoothstep(-px,px,plan.y)*step(.01,plan.w));}
`;
export const paveForecourt=(material,texture)=>{material.color.setHex(0xa39a8a);detail(material,texture,'forecourt',forecourt);material.needsUpdate=true;};

// The survey tiles carry an aerial photo that smears into blurred roofs beside the viaducts. Flat land gets the same turf as the
// rest of the line; only the hills, which are seen from far off, keep the photo.
export function surveyGround(root,grass,texture){
 const done=new Set();
 root.traverse(o=>{
  const m=o.material;
  if(!o.isMesh||o.userData.category!=='terrain'||!m?.map||done.has(m))return;
  done.add(m);
  detail(m,texture,'survey',`
   vec3 photo=diffuseColor.rgb;
   diffuseColor.rgb=vec3(${grass.r.toFixed(4)},${grass.g.toFixed(4)},${grass.b.toFixed(4)});
   {${turf}}
   diffuseColor.rgb=mix(diffuseColor.rgb,photo,smoothstep(19.,34.,driveWorld.y));${cover}`);
 });
 return done.size;
}

// Painted finishes for the survey's buildings, one per building, in the colours of Hong Kong estates and village houses.
const PAINT=['#E9DFC6','#D9C7A6','#E8D3C0','#C9D6CF','#DCE3E8','#E3C9B4','#EFE9DA','#CBBBA0','#D3DBC8','#E6D2A8','#C4CCD2','#DDB9A6'].map(c=>new T.Color(c));
export function paintSurvey(root){
 const seen=new Set(),hash=s=>{let h=2166136261;for(const c of String(s))h=Math.imul(h^c.charCodeAt(0),16777619);return h>>>0;};
 const at=new T.Vector3();
 root.traverse(o=>{
  if(!o.isMesh||!/^LandsD (buildings|tower|midrise|lowrise|podium)/.test(o.material?.name||'')&&!(o.material?.name==='building'&&o.userData.category==='building'))return;
  const g=o.geometry,n=g.attributes.position.count,colour=new Float32Array(n*3),facts=new Float32Array(n*4),index=g.index?.array;
  g.boundingBox??g.computeBoundingBox();o.updateWorldMatrix(true,false);
  const paint=(id,low,high,vertices)=>{
   const h=hash(id),y0=at.set(0,low,0).applyMatrix4(o.matrixWorld).y,tall=high-low,c=PAINT[h%PAINT.length],seed=(h>>>8)%4096/4096;
   // Estates above 45 m, blocks and schools in between, village houses below.
   const style=o.userData.category==='podium'?7:tall>45?(h>>>5)%3?0:1:tall>13?(h>>>5)%3?4:1:8;
   for(const i of vertices){c.toArray(colour,i*3);facts.set([seed,y0,tall,style],i*4);}
  };
  function* all(){for(let i=0;i<n;i++)yield i;}function* part(f){for(let i=f.first;i<f.first+f.count;i++)yield index[i];}
  paint(o.userData.landsd_id??o.name,g.boundingBox.min.y,g.boundingBox.max.y,all());
  if(index)for(const f of o.userData.features??[])paint(f.id,f.bounds[1],f.bounds[4],part(f));
  g.setAttribute('color',new T.BufferAttribute(colour,3));g.setAttribute('building',new T.BufferAttribute(facts,4));
  if(!seen.has(o.material)){seen.add(o.material);o.material.vertexColors=true;o.material.color.setScalar(.88);o.material.userData.surveyFacade=true;o.material.needsUpdate=true;}
 });
 // A material shared with an unpainted mesh would turn it black.
 root.traverse(o=>{if(o.isMesh&&seen.has(o.material)&&!o.geometry.attributes.color){const n=o.geometry.attributes.position.count;o.geometry.setAttribute('color',new T.BufferAttribute(new Float32Array(n*3).fill(.85),3));o.geometry.setAttribute('building',new T.BufferAttribute(new Float32Array(n*4),4));}});
}
