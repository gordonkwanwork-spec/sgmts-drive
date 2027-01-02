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
