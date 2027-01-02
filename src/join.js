// Fewer, larger pieces. Every separate mesh costs the processor the same whether it is a kerb stone or a tower, and a phone draws some hundreds of them
// at 60 pictures a second. Both joins below leave the picture as it was.
import * as T from 'three';

const KEEP=/lift|door|barrier|gate|LED|illumination|night|terrain|sky|cloud|rain|tower|building|podium|orthophoto/i;// what moves, is switched by itself, or is judged by itself
// Copies `mesh` into the frame `into` as plain numbers; survey models store theirs packed.
function part(mesh,into,names,colour){
 const g=mesh.geometry,n=g.attributes.position.count,out=new T.BufferGeometry(),M=into.clone().multiply(mesh.matrixWorld),N=new T.Matrix3().getNormalMatrix(M),v=new T.Vector3();
 for(const k of names){const a=g.attributes[k],size=a.itemSize,to=new Float32Array(n*size);
  for(let i=0;i<n;i++){if(k==='position'||k==='normal'){v.fromBufferAttribute(a,i);if(k==='normal')v.applyNormalMatrix(N);else v.applyMatrix4(M);v.toArray(to,i*3);}else for(let j=0;j<size;j++)to[i*size+j]=a.getComponent(i,j);}
  out.setAttribute(k,new T.BufferAttribute(to,size));}
 if(colour){const c=new Float32Array(n*3),a=g.attributes.color;for(let i=0;i<n;i++)for(let j=0;j<3;j++)c[i*3+j]=[colour.r,colour.g,colour.b][j]*(a&&mesh.material.vertexColors?a.getComponent(i,j):1);out.setAttribute('color',new T.BufferAttribute(c,3));}
 const ix=g.index?Array.from(g.index.array):Array.from({length:n},(_,i)=>i);if(M.determinant()<0)for(let i=0;i<ix.length;i+=3)[ix[i],ix[i+1]]=[ix[i+1],ix[i]];
 return {out,ix,n};
}
function fuse(parts,names){
 const g=new T.BufferGeometry(),count=parts.reduce((a,p)=>a+p.n,0),index=new (count>65535?Uint32Array:Uint16Array)(parts.reduce((a,p)=>a+p.ix.length,0));
 for(const k of names){const size=parts[0].out.attributes[k].itemSize,to=new Float32Array(count*size);let at=0;for(const p of parts){to.set(p.out.attributes[k].array,at);at+=p.n*size;}g.setAttribute(k,new T.BufferAttribute(to,size));}
 let i=0,base=0;for(const p of parts){for(const x of p.ix)index[i++]=x+base;base+=p.n;}g.setIndex(new T.BufferAttribute(index,1));return g;
}
const plain=m=>m.isMesh&&!m.isInstancedMesh&&!m.isSkinnedMesh&&!m.children.length&&!Array.isArray(m.material)&&!m.geometry.morphAttributes.position&&m.geometry.attributes.position&&m.geometry.drawRange.count===Infinity&&!Object.hasOwn(m,'onBeforeRender')&&!Object.hasOwn(m,'onAfterRender')&&!m.customDepthMaterial;

// Still things under one parent with one material, within 160 m of each other. Returns how many pieces that saves.
export function joinStill(scene,cell=160){
 const groups=new Map(),c=new T.Vector3();scene.updateMatrixWorld();let saved=0;
 scene.traverse(m=>{
  if(!plain(m)||m.matrixAutoUpdate||!m.visible||KEEP.test(m.name)||KEEP.test(m.parent.name)||m.material.transparent)return;
  const extra=Object.keys(m.userData).sort().map(k=>typeof m.userData[k]==='object'?'!'+m.uuid:k+m.userData[k]).join();// a thing with notes of its own stays itself
  if(!m.geometry.boundingSphere)m.geometry.computeBoundingSphere();c.copy(m.geometry.boundingSphere.center).applyMatrix4(m.matrixWorld);if(m.geometry.boundingSphere.radius>cell)return;
  const names=Object.entries(m.geometry.attributes).map(([k,a])=>k+a.itemSize).sort().join();
  const key=[m.parent.uuid,m.material.uuid,m.castShadow,m.receiveShadow,m.renderOrder,m.layers.mask,names,extra,Math.floor(c.x/cell),Math.floor(c.z/cell)].join('|');(groups.get(key)??groups.set(key,[]).get(key)).push(m);});
 for(const list of groups.values()){
  if(list.length<2)continue;const first=list[0],names=Object.keys(first.geometry.attributes),into=first.parent.matrixWorld.clone().invert();
  const mesh=new T.Mesh(fuse(list.map(m=>part(m,into,names)),names),first.material);
  Object.assign(mesh,{name:first.name,castShadow:first.castShadow,receiveShadow:first.receiveShadow,renderOrder:first.renderOrder,matrixAutoUpdate:false});mesh.layers.mask=first.layers.mask;mesh.userData={...first.userData};
  first.parent.add(mesh);mesh.updateMatrixWorld(true);for(const m of list)m.removeFromParent();saved+=list.length-1;}
 return saved;
}

// One thing made of many plainly coloured parts (a bicycle, a minibus body) as a piece or two, its colours in the corners. Lamps, glass and pictures keep
// their own pieces, since the game changes those. show(true) puts it in place of its parts. `any`: also parts with
// lighting of their own (people's glow at night).
const LOOKS=new Map(),SHAPES=new Map();
export function standIn(root,{stop=/(?!)/,model='',any=false}={}){
 root.updateWorldMatrix(true,true);const into=root.matrixWorld.clone().invert(),groups=new Map(),old=[];
 const own=n=>{for(let p=n;p&&p!==root;p=p.parent)if(stop.test(p.name)||!p.visible)return true;return false;};
 root.traverse(m=>{const a=m.material;if(!plain(m)||own(m)||!a.isMeshStandardMaterial||a.transparent||a.map||a.normalMap||a.emissiveMap||a.alphaMap||a.roughnessMap||a.emissive.getHex()&&a.emissiveIntensity||/lamp|light|lens|led|glow|glass|plate|sign|indicator/i.test(a.name+' '+m.name)||!any&&Object.hasOwn(a,'onBeforeCompile')||!m.geometry.attributes.normal)return;
  const look=[a.side,Math.round(a.roughness*3)/3,a.metalness>.5?1:0].join('|');(groups.get(look)??groups.set(look,[]).get(look)).push(m);old.push(m);});
 const made=[];
 for(const [look,list] of groups){
  const [side,rough,metal]=look.split('|').map(Number);if(!LOOKS.has(look))LOOKS.set(look,Object.assign(new T.MeshStandardMaterial({vertexColors:true,side,roughness:rough,metalness:metal?.7:0}),{name:'joined '+look}));
  const key=model&&model+look+list.length;let g=key&&SHAPES.get(key);if(!g){g=fuse(list.map(m=>part(m,into,['position','normal'],m.material.color)),['position','normal','color']);if(key)SHAPES.set(key,g);}
  const mesh=new T.Mesh(g,LOOKS.get(look));mesh.name='stand-in';mesh.castShadow=list.some(m=>m.castShadow);mesh.receiveShadow=true;root.add(mesh);made.push(mesh);}
 const was=old.map(m=>m.visible);return {made,show(on){made.forEach(m=>{m.visible=on;});old.forEach((m,i)=>{m.visible=on?false:was[i];});}};
}

// Lite: hundreds of lamp arms, posts, bins and kerb joints, each too plain to need a material of its own, as one piece for each block of ground, their
// colours in the corners. Works on the list detailCull() keeps (view-schedule.js), which decides what is near enough or in sight, and on nearCopies().
const FIXED=/lift|door|barrier|gate|LED|illumination|night|terrain|sky|cloud|rain|parked|ramp (trucks|wheels)|lens|screen|escalator/i,LATER=new Map(),BLOCKS=[];
export function joinPlain(things,copies,reachOf,cell=200,most=14000){
 const groups=new Map(),gone=new Set(),kept=new Map(copies?.list.map(l=>[l.m,l])),M=new T.Matrix4(),inner=new T.Matrix4(),N=new T.Matrix3(),v=new T.Vector3(),c=new T.Color(),box=new T.Box3(),sphere=new T.Sphere();
 for(const t of things){
  const m=t.mesh,a=m.material,g=m.geometry,inst=m.isInstancedMesh,near=kept.get(m);
  if(t.tall||near?.twins.length||Array.isArray(a)||!a.isMeshStandardMaterial||a.isMeshPhysicalMaterial||Object.hasOwn(a,'onBeforeCompile')||a.transparent||a.alphaTest||a.wireframe||a.map||a.normalMap||a.roughnessMap||a.alphaMap||a.aoMap||a.emissiveMap||a.bumpMap||a.emissive.getHex()&&a.emissiveIntensity||!a.visible)continue;
  if(!m.visible||!m.parent||m.parent.isMesh||m.children.length||FIXED.test(m.name+' '+m.parent.name+' '+a.name)||Object.hasOwn(m,'onBeforeRender')||m.customDepthMaterial||g.morphAttributes.position||g.drawRange.count!==Infinity||!g.attributes.normal||Object.values(g.attributes).some(x=>x.isInstancedBufferAttribute)||inst&&m.instanceMatrix.usage===T.DynamicDrawUsage)continue;
  const ix=g.index,tris=(ix??g.attributes.position).count/3,n=near?near.n:inst?m.count:1;if(!n||tris*n>most)continue;
  const all=near?.all??(inst?m.instanceMatrix.array:null),tint=inst?near?.colours??m.instanceColor?.array:null;g.boundingBox??g.computeBoundingBox();
  const look=[m.parent.uuid,a.metalness>.5,a.flatShading,a.envMapIntensity>.5,a.polygonOffset?a.polygonOffsetFactor+'/'+a.polygonOffsetUnits:'',m.castShadow,m.renderOrder].join('|');// both sides, one matt finish: on a post five metres off the difference is not to be seen
  if(!inst&&t.sphere.radius>cell)continue;
  for(let i=0;i<n;i++){
   if(all){inner.fromArray(all,i*16);M.multiplyMatrices(m.matrixWorld,inner);}else M.copy(m.matrixWorld);if(Math.abs(M.determinant())<1e-12)continue;
   box.copy(g.boundingBox).applyMatrix4(M);box.getBoundingSphere(sphere);const reach=reachOf(box.max.y-box.min.y,sphere.radius),far=reach<150?0:1;
   const key=look+'|'+far+'|'+Math.floor(sphere.center.x/cell)+'|'+Math.floor(sphere.center.z/cell);let q=groups.get(key);if(!q)groups.set(key,q={m,a,list:[],from:new Set(),box:new T.Box3(),reach:0,verts:0,idx:0,mask:t.mask});
   q.mask|=t.mask;q.list.push({g,M:M.clone(),a,tint:tint?[tint[i*3],tint[i*3+1],tint[i*3+2]]:null});q.from.add(t);q.box.union(box);q.reach=Math.max(q.reach,reach);}
  gone.add(t);}
 const made=[],was=gone.size;
 for(const q of groups.values()){
  // only the corners that are used: lighterShapes() leaves the rest behind
  const pos=[],nor=[],col=[],index=[],runs=[],into=new T.Matrix4().copy(q.m.parent.matrixWorld).invert();
  for(const {g,M:W,a,tint} of q.list){runs.push([a,pos.length/3]);const P=g.attributes.position,Q=g.attributes.normal,C=a.vertexColors?g.attributes.color:null,ix=g.index,count=(ix??P).count,at=new Map(),turn=W.determinant()<0,L=inner.multiplyMatrices(into,W);N.getNormalMatrix(L);
   for(let i=0;i<count;i+=3)for(const k of turn?[1,0,2]:[0,1,2]){const s=ix?ix.getX(i+k):i+k;let d=at.get(s);if(d===undefined){d=pos.length/3;at.set(s,d);v.fromBufferAttribute(P,s).applyMatrix4(L);pos.push(v.x,v.y,v.z);v.fromBufferAttribute(Q,s).applyMatrix3(N).normalize();nor.push(v.x*127,v.y*127,v.z*127,0);
     c.copy(a.color);if(C){c.r*=C.getX(s);c.g*=C.getY(s);c.b*=C.getZ(s);}if(tint){c.r*=tint[0];c.g*=tint[1];c.b*=tint[2];}col.push(...[c.r,c.g,c.b].map(x=>Math.min(1,x)*65535),65535);}index.push(d);}}
  const shape=new T.BufferGeometry();shape.setAttribute('position',new T.BufferAttribute(new Float32Array(pos),3));shape.setAttribute('normal',new T.BufferAttribute(Int8Array.from(nor,Math.round),4,true));shape.setAttribute('color',new T.BufferAttribute(Uint16Array.from(col,Math.round),4,true));
  shape.setIndex(new T.BufferAttribute(pos.length/3>65535?Uint32Array.from(index):Uint16Array.from(index),1));shape.computeBoundingBox();shape.computeBoundingSphere();
  const {a}=q,look=[a.metalness>.5,a.flatShading,a.envMapIntensity>.5,a.polygonOffset&&a.polygonOffsetFactor+'/'+a.polygonOffsetUnits].join('|');
  if(!LATER.has(look))LATER.set(look,Object.assign(new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:a.metalness>.5?.5:.8,metalness:a.metalness>.5?.7:0,flatShading:a.flatShading,envMapIntensity:a.envMapIntensity>.5?1:.3,polygonOffset:a.polygonOffset,polygonOffsetFactor:a.polygonOffsetFactor,polygonOffsetUnits:a.polygonOffsetUnits}),{name:'block '+look}));
  const paint=LATER.get(look);if(!paint.userData.glows){paint.userData.glows=true;
   paint.onBeforeCompile=function(sh,...rest){T.Material.prototype.onBeforeCompile.call(this,sh,...rest);sh.vertexShader='attribute vec3 glow;varying vec3 vGlow;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvGlow=glow*4.;');sh.fragmentShader='varying vec3 vGlow;\n'+sh.fragmentShader.replace('#include <emissivemap_fragment>','totalEmissiveRadiance=vGlow;');};paint.customProgramCacheKey=()=>'joined-block';}
  shape.setAttribute('glow',new T.BufferAttribute(new Uint16Array(pos.length),3,true));BLOCKS.push({shape,runs,parent:q.m.parent});
  const mesh=new T.Mesh(shape,paint);mesh.name='joined block';Object.assign(mesh,{castShadow:q.m.castShadow,receiveShadow:true,renderOrder:q.m.renderOrder,matrixAutoUpdate:false});mesh.layers.mask=q.mask;q.m.parent.add(mesh);mesh.updateMatrixWorld(true);
  const parts=[...q.from].every(t=>t.parts)?[...new Set([...q.from].flatMap(t=>t.parts))]:undefined;
  made.push({mesh,sphere:q.box.getBoundingSphere(new T.Sphere()),reach:q.reach,tall:false,mask:q.mask,box:q.box,off:false,parts});}
 for(const t of gone)t.mesh.removeFromParent();
 const stay=things.filter(t=>!gone.has(t));things.length=0;things.push(...stay,...made);
 if(copies)for(let i=copies.list.length;i--;)if([...gone].some(t=>t.mesh===copies.list[i].m))copies.list.splice(i,1);
 return [was,made.length,LATER];
}
// After every change of light. The parts' own materials are still told what to glow like by whoever lights the street at night; the blocks copy it to
// their corners. `stations`: their fittings all get a little of their own colour.
export function blockGlow(night,stations=new Set()){
 const c=new T.Color();for(const {shape,runs,parent} of BLOCKS){const A=shape.attributes.glow,C=shape.attributes.color;let home=false;for(let p=parent;p;p=p.parent)home||=stations.has(p);
  runs.forEach(([a,from],i)=>{const to=runs[i+1]?.[1]??A.count;if(to<=from)return;c.copy(a.emissive).multiplyScalar(a.emissiveIntensity/4);const own=home&&night&&!c.getHex()?.03:0;
   for(let v=from;v<to;v++)A.setXYZ(v,Math.min(1,c.r+C.getX(v)*own),Math.min(1,c.g+C.getY(v)*own),Math.min(1,c.b+C.getZ(v)*own));});A.needsUpdate=true;}
}
