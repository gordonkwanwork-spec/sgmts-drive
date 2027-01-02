// Lite / 輕量: the same town, drawn for a phone. A phone is held up by how many shapes there are more than by how sharp the picture is, so this thins
// out what is too small to make out on its screen, lights every surface more simply and halves the pictures. Fixed at start-up: the Graphics panel
// reloads the game to change it. On by default on phones; ?lite=1 or ?lite=0 tries the other for one visit.
import * as T from 'three';
import {readSetting,writeSetting} from './settings.js';

const query=globalThis.location?new URLSearchParams(location.search).get('lite'):null;
export const LITE=query!==null?query!=='0':(readSetting('sgmts-lite')??(globalThis.matchMedia?.('(pointer:coarse)').matches?'1':'0'))==='1';
export function setLite(on){writeSetting('sgmts-lite',on?'1':'0');const url=new URL(location.href);url.searchParams.delete('lite');history.replaceState(null,'',url);location.reload();}

// Call before anything is compiled. Shadows: four looks instead of seventeen. Rough surfaces (nearly all): no highlight, and the sky's general light
// in place of a reflection too blurred to tell from it.
// The full version keeps every highlight: headlamps on a dark road need them.
export function simplerLight(chunks=T.ShaderChunk,highlights=false){
 const swap=(name,from,to)=>{if(!chunks[name].includes(from))throw new Error('Lite: three.js has changed in '+name);chunks[name]=chunks[name].replace(from,to);};
 swap('shadowmap_pars_fragment','shadow = texture2DCompare( shadowMap, shadowCoord.xy, shadowCoord.z );',`vec2 texel=1./shadowMapSize,at=shadowCoord.xy*shadowMapSize-.5,part=fract(at),uv=(floor(at)+.5)*texel;
   shadow=mix(mix(texture2DCompare(shadowMap,uv,shadowCoord.z),texture2DCompare(shadowMap,uv+vec2(texel.x,0.),shadowCoord.z),part.x),
    mix(texture2DCompare(shadowMap,uv+vec2(0.,texel.y),shadowCoord.z),texture2DCompare(shadowMap,uv+texel,shadowCoord.z),part.x),part.y);`);
 if(!highlights)swap('lights_physical_pars_fragment','reflectedLight.directSpecular += irradiance * BRDF_GGX(','if ( material.roughness < .6 ) reflectedLight.directSpecular += irradiance * BRDF_GGX(');
 swap('lights_fragment_maps','radiance += getIBLRadiance( geometryViewDir, geometryNormal, material.roughness );','radiance += material.roughness < .6 ? getIBLRadiance( geometryViewDir, geometryNormal, material.roughness ) : iblIrradiance * RECIPROCAL_PI;');
}

// three walks all 28,000 nodes of the town each frame to ask whether they moved. What is hidden is asked again when it is shown. Bones are hidden on
// purpose (tuneShadows) and still have to move.
// Only in the walk that comes before each picture: anyone who asks for a hidden thing's place by name still gets it.
export function restHidden(scene){
 const proto=T.Object3D.prototype,walk=proto.updateMatrixWorld;let resting=false;
 proto.updateMatrixWorld=function(force){if(!resting||this.visible||this.isBone)walk.call(this,force);else if(force)this.matrixWorldNeedsUpdate=true;};
 scene.updateMatrixWorld=function(force){resting=!force;try{walk.call(this,force);}finally{resting=false;}};
}

// Downloaded pictures at half size, before they go to the graphics chip. Words have to stay readable. What the game paints itself (a canvas) may be
// painted again at any time and is left alone.
const WORDS=/sign|board|screen|display|banner|plate|name|route|destination|label|text|advert|emblem|logo/i;
export function halvePictures(scene){
 const seen=new Map();
 scene.traverse(m=>{for(const mat of [m.material].flat())if(mat)for(const k in mat){const t=mat[k];if(t?.isTexture&&!seen.has(t.source))seen.set(t.source,[]);if(t?.isTexture)seen.get(t.source).push({t,name:m.name+' '+mat.name+' '+t.name});}});
 let saved=0;
 for(const [source,uses] of seen){const i=source.data;
  if(!i?.width||i.getContext||i.data||Math.max(i.width,i.height)<(uses.some(u=>WORDS.test(u.name))?1000:384)||uses.some(({t})=>t.isCompressedTexture||t.isVideoTexture||t.isRenderTargetTexture))continue;
  const c=document.createElement('canvas');c.width=Math.max(1,i.width>>1);c.height=Math.max(1,i.height>>1);const x=c.getContext('2d');x.imageSmoothingQuality='high';
  try{x.drawImage(i,0,0,c.width,c.height);}catch{continue;}
  saved+=i.width*i.height*3;source.data=c;source.needsUpdate=true;for(const {t} of uses){t.needsUpdate=true;t.anisotropy=Math.min(2,t.anisotropy);}i.close?.();
 }
 return saved;
}

// Fewer triangles for the same outline. The build works it out once, for every shape in the finished town (baked.js), as a shorter list of the
// corners that are already there; a shape changed since, or a game without the build's results, keeps its own. Land stays as it is: roads lie on it. So does the driver's cab, seen from half a metre.
const LAND=/^cab_|_nose$|terrain|illumination|orthophoto|leaf-|Backdrop hills|Cloud deck|Night sky|ground|sky/i,FLAT=/^Drawn street network|^Plot paving/;
const ownerOf=m=>{let top=m;while(top.parent?.parent)top=top.parent;return {name:m.name||top.name,top:top.name};};
function keyOf(g,name){const p=g.attributes.position.array,n=p.length;let h=0;for(let i=0;i<64;i++)h=(Math.imul(h,31)+Math.round(p[Math.floor(i*n/64)]*50))|0;return name+'|'+n+'|'+g.index.count+'|'+h;}
function shapes(scene){
 const found=new Map();
 scene.traverse(m=>{const g=m.geometry;if(!m.isMesh||m.isSkinnedMesh||!g?.index||g.groups.length||g.morphAttributes.position||found.has(g))return;
  const p=g.attributes.position;if(!p||p.isInterleavedBufferAttribute||!(p.array instanceof Float32Array)||g.index.count<2400||g.drawRange.count!==Infinity)return;
  const {name,top}=ownerOf(m);if(LAND.test(name)||LAND.test(top)||top==='Leaf trees'||top==='Modern Hong Kong buildings'||m.material?.isShaderMaterial)return;
  found.set(g,{key:keyOf(g,name),flat:FLAT.test(top),scale:m.matrixWorld.getMaxScaleOnAxis(),m});});
 return found;
}
export async function recordShapes(scene){
 const {MeshoptSimplifier:S}=await import('meshoptimizer/meshopt_simplifier.module.js');await S.ready;const out={};
 const add=(g,key,error,flags,least)=>{const p=g.attributes.position.array,ix=Uint32Array.from(g.index.array),want=Math.ceil(ix.length*least/3)*3,[short]=S.simplify(ix,p,3,want,error,['ErrorAbsolute',...flags]);
  if(short.length<ix.length*.75&&short.length)out[key]=p.length/3>65535?short:Uint16Array.from(short);};
 for(const [g,{key,flat,scale}] of shapes(scene))add(g,key,(flat?.004:.016)/scale,flat?['LockBorder']:[],flat?.02:.12);
 return out;
}
// Returns [triangles before, after] of what was changed. `keep`: what a computer shows from an arm's length away stays as it was made.
export function lighterShapes(scene,record,keep=/^$/){
 const sum=[0,0];if(!record)return sum;
 const change=(g,key)=>{const short=record[key];if(!short)return;sum[0]+=g.index.count/3;sum[1]+=short.length/3;g.setIndex(new T.BufferAttribute(short,1));};
 for(const [g,{key}] of shapes(scene))if(!keep.test(key))change(g,key);
 return sum;
}

// The full version: nothing goes before it is a speck in the haze.
export const fullReach=(height,radius=0)=>height>40?Infinity:420+Math.min(900,height*80)+Math.min(500,radius*1.5);
// How far a thing of this height is worth drawing: until it is some three points tall on the screen.
export const liteReach=(height,radius=0)=>height>40?Infinity:60+Math.min(600,height*60)+Math.min(260,radius*1.2);

// Hundreds of bins, hedges or posts in one piece are drawn whole even if only one is near. Here only the near ones are sent.
// The full list stays in `all`; `count` and the order change, so the copies must carry no numbers of their own.
export function nearCopies(scene,reachOf=liteReach){
 const list=[],size=new T.Vector3(),sphere=new T.Sphere(),m4=new T.Matrix4();
 const sharing=new Map();scene.updateMatrixWorld();
 scene.traverse(m=>{if(m.isInstancedMesh)sharing.set(m.instanceMatrix,[...sharing.get(m.instanceMatrix)??[],m]);});
 scene.traverse(m=>{
  if(!m.isInstancedMesh||m.matrixAutoUpdate||m.count<6||Object.hasOwn(m,'onBeforeRender')||Object.values(m.geometry.attributes).some(a=>a.isInstancedBufferAttribute))return;
  for(let p=m;p;p=p.parent)if(p.name==='Leaf trees'||p.name==='Modern Hong Kong buildings'||p.userData.ownCopies)return;
  const g=m.geometry,tris=(g.index??g.attributes.position).count/3;if(tris*m.count<1500||m.instanceMatrix.usage===T.DynamicDrawUsage)return;
  g.boundingBox??(g.computeBoundingBox(),g.boundingBox);g.boundingSphere??g.computeBoundingSphere();
  const n=m.count,at=new Float32Array(n*4);let tall=0;
  for(let i=0;i<n;i++){m.getMatrixAt(i,m4);m4.premultiply(m.matrixWorld);size.copy(g.boundingBox.max).sub(g.boundingBox.min);const e=m4.elements;tall=Math.max(tall,Math.abs(e[1])*size.x+Math.abs(e[5])*size.y+Math.abs(e[9])*size.z);sphere.copy(g.boundingSphere).applyMatrix4(m4);at.set([sphere.center.x,sphere.center.y,sphere.center.z,sphere.radius],i*4);}
  if(tall>12||list.some(o=>o.m.instanceMatrix===m.instanceMatrix))return;
  m.computeBoundingSphere();m.computeBoundingBox?.();// of all of them: three must not measure only the near ones
  const twins=sharing.get(m.instanceMatrix).filter(o=>o!==m);for(const o of twins){o.computeBoundingSphere();o.computeBoundingBox?.();}// a railing and its see-through stand-in
  list.push({m,twins,n,at,reach:reachOf(tall),all:m.instanceMatrix.array.slice(),colours:m.instanceColor?.array.slice()});
 });
 let turn=0;const last=new T.Vector3(1e9,0,0);let pending=0;
 const pick=({m,twins,n,at,reach,all,colours})=>{let c=0;const A=m.instanceMatrix.array,C=m.instanceColor?.array;
  for(let i=0;i<n;i++){const k=i*4,x=at[k]-last.x,y=at[k+1]-last.y,z=at[k+2]-last.z,r=reach+at[k+3];if(x*x+y*y+z*z>r*r)continue;A.set(all.subarray(i*16,i*16+16),c*16);if(C)C.set(colours.subarray(i*3,i*3+3),c*3);c++;}
  m.count=c;for(const t of twins)t.count=c;for(const a of [m.instanceMatrix,m.instanceColor])if(a){a.clearUpdateRanges();a.addUpdateRange(0,c*a.itemSize);a.needsUpdate=c>0||a.needsUpdate;}};
 return {list,update(eye){// a jump redoes them all at once, a drive a few in each frame
  const moved=eye.distanceToSquared(last);if(moved>25){last.copy(eye);if(moved>3600){list.forEach(pick);pending=0;return;}pending=list.length;}
  for(let k=0;k<Math.ceil(list.length/10)&&pending>0;k++,pending--)pick(list[turn++%list.length]);}};
}

// The cab's mirrors are thumbnails: they get the tram, the ground and what is large, on a layer of their own. Everything else cost them as much as the
// main picture. Lamps and sun join the layer too, or every surface would need a second program.
export const MIRROR=3;
export function mirrorView(scene,own=[],trees=false){
 const box=new T.Box3(),mine=new Set();for(const root of own)root.traverse(o=>mine.add(o));
 scene.traverse(o=>{
  if(o.isLight){o.layers.enable(MIRROR);return;}if(!o.isMesh||o.isSkinnedMesh)return;
  if(trees&&/^leaf-tree/.test(o.name)||mine.has(o)||o.material?.isShaderMaterial||o.name==='Modern shells'){o.layers.enable(MIRROR);return;}
  if(o.isInstancedMesh||o.matrixAutoUpdate||/vegetation|leaf|illumination|joint|sign|screen/i.test(o.name))return;
  if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();box.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld);
  const high=box.max.y-box.min.y,wide=Math.hypot(box.max.x-box.min.x,box.max.z-box.min.z);
  if(high>3.5||wide>36)o.layers.enable(MIRROR);});
}

// An even pace beats a higher one that comes and goes. Aim for 60 pictures a second; if the phone cannot hold it, 40 (only on a 120 Hz screen, where
// that is every third refresh), then 30. After a calm half minute the next pace up gets a try; each time it fails the wait doubles.
export function createPace(steps=[1000/60,25,1000/30]){
 let at=0,avg=steps[0],slow=0,held=0,fast=Infinity,wait=3,patience=30,trial=false;
 return {
  get ms(){return steps[at];},get settled(){return !trial&&(held>4||at===steps.length-1);},
  due:since=>since>steps[at]-4.5,
  refresh(ms){if(ms>3)fast=Math.min(fast*1.002,ms);},// how often the screen itself asks
  // Returns true when the pace changed.
  tick(ms,dt,spent=true){
   if(wait>0){wait-=dt;avg=steps[at];return false;}
   avg+=(Math.min(60,ms)-avg)*.06;if(avg<steps[at]*1.13){slow=Math.max(0,slow-dt);held+=dt;if(trial&&held>6)trial=false;
    if(at>0&&held>patience){at--;if(steps[at]>20&&!(fast<10))at--;avg=steps[at];slow=held=0;trial=true;return true;}return false;}
   if((slow+=dt)<1.6||at===steps.length-1||this.settled&&!spent)return false;
   if(trial){trial=false;patience=Math.min(600,patience*2);}at++;if(steps[at]<30&&!(fast<10))at++;
   avg=steps[at];slow=held=0;wait=1;return true;},
  hitch(seconds=1){wait=Math.max(wait,seconds);}};
}

// The renderer walks the whole town three times a picture (has it moved? is it seen? does it throw a shadow?) for a few hundred things that are drawn. Here
// it gets a list: whatever moves by itself, and the still pieces that are not put away. The list is made anew every few pictures and after any jump, so a
// group that is shown late is late by a tenth of a second at most, far off; the scene itself stays as it is for everyone else.
const PUT_AWAY=1<<30;// UNSEEN, view-schedule.js
export function liveList(scene){
 const list=[],take=o=>{
  if(!o.visible)return;const drawn=o.isMesh||o.isLine||o.isPoints||o.isSprite;
  if(o.matrixAutoUpdate||o.isLight||o.isBone||o.isSkinnedMesh||drawn&&o.children.length&&o.layers.mask!==PUT_AWAY){list.push(o);return;}
  if(o.matrixWorldNeedsUpdate)o.updateMatrixWorld();
  if(drawn&&o.layers.mask!==PUT_AWAY){list.push(o);return;}
  for(const c of o.children)take(c);};
 for(const c of scene.children)if(!c.visible)list.push(c);else take(c);// those at the top may be shown at any moment
 return list;
}
export function shortWalk(renderer,scene,every=5){
 const draw=renderer.render;let list=null,people=[],turn=0,count=0;const last=new T.Vector3(1e9,0,0),seen=new T.Frustum(),both=new T.Matrix4(),about=new T.Sphere(),jointed=new WeakMap();
 // A person is some seventy joints to place. Those out of the picture are left out of it whole.
 const figure=o=>{let is=jointed.get(o);if(is===undefined){is=false;if(o.isGroup||o.type==='Object3D')o.traverse(b=>{is||=b.isBone;});jointed.set(o,is);}return is;};
 renderer.render=function(s,camera){
  if(s!==scene)return draw.call(this,s,camera);
  const all=scene.children,p=camera.position;if(!list||++turn>=every||all.length!==count||p.distanceToSquared(last)>100){list=liveList(scene);people=list.filter(figure);if(people.length)list=list.filter(o=>!figure(o));turn=0;count=all.length;last.copy(p);}
  camera.updateMatrixWorld();seen.setFromProjectionMatrix(both.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));const n=list.length;
  for(const o of people)if(o.visible&&(about.center.copy(o.position),about.radius=5,seen.intersectsSphere(about)))list.push(o);
  scene.children=list;try{draw.call(this,s,camera);}finally{scene.children=all;list.length=n;}};
 return ()=>{list=null;};
}
