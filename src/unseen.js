// The city is only ever seen from the tram's routes. Over half of what a view used to draw stood wholly behind something
// else. While the game is built (scripts/build-game.mjs) it is photographed all round every few metres of every route, from the cab, the chase
// camera and the bird's-eye one, with each thing painted in its own number. Stored with the other start-up results (baked.js):
// which pieces of the modelled buildings are ever seen (the rest is dropped), and for each stretch of line which things are seen from it.
// In play only what the stretches round the eye can see is drawn. Away from the recorded places, or without a record (dev server), everything is.
import * as T from 'three';
export const CELL=48,STRETCH=48,KIT_REACH=480,LEAD=45,CLOSE=90,SHADOW=260;
// height above the line, metres to each side, step along it, how far beside the line an eye may stand, lowest and highest eye it speaks for
export const EYES=[{kind:0,up:2.9,side:5.4,step:24},{kind:0,up:10,side:5.4,step:48},{kind:1,up:72,side:20,step:48}];
const KINDS=[{beside:11,low:1.2,high:13},{beside:27,low:62,high:86}];
const SIZE=640,BLOCK=60000;// numbers from BLOCK up are the kit's buildings (a tower or a podium each)
const see=m=>[m.material].flat().every(x=>x&&!x.transparent&&!x.alphaTest&&!x.alphaMap&&x.colorWrite!==false);
const fixedIn=(scene,skip)=>{const list=[],walk=o=>{if(!o.visible||skip.has(o))return;if(o.isMesh&&!o.isSkinnedMesh&&!o.isBatchedMesh&&!o.matrixAutoUpdate&&o.geometry.attributes.position&&see(o))list.push(o);for(const c of o.children)walk(c);};walk(scene);return list;};
// The same things in the same order get the same names, in the build and in play.
const named=meshes=>{const n={};return new Map(meshes.map(m=>{const k=m.name+'|'+m.geometry.attributes.position.count+'|'+(m.geometry.index?.count??0)+'|'+(m.isInstancedMesh?m.count:'');n[k]=(n[k]||0)+1;return [k+'#'+n[k],m];}));};

// routes: [{length, at(s)→{x,y,z,tx,tz}}].
export function surveySeen(renderer,scene,skip,kit,routes){
 scene.updateMatrixWorld(true);skip.add(kit);
 const names=[...named(fixedIn(scene,skip))],meshes=names.map(([,m])=>m),shells=[];kit.traverse(m=>{if(m.isMesh&&!m.isInstancedMesh)shells.push(m);});
 const world=new T.Scene(),near=[];world.matrixWorldAutoUpdate=false;
 const material=(copies,piece)=>new T.RawShaderMaterial({glslVersion:T.GLSL3,side:T.DoubleSide,uniforms:{uId:{value:0}},
  vertexShader:`precision highp float;in vec3 position;uniform mat4 modelMatrix,viewMatrix,projectionMatrix;out vec3 vAt;${copies?'in mat4 instanceMatrix;':''}${piece?'in float aPiece;flat out uint vPiece;':''}
  void main(){vec4 p=modelMatrix*${copies?'instanceMatrix*':''}vec4(position,1.);vAt=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;${piece?'vPiece=uint(aPiece+.5);':''}}`,
  fragmentShader:`precision highp float;precision highp int;in vec3 vAt;uniform uint uId;${piece?'flat in uint vPiece;':''}out uvec4 o;
  void main(){ivec2 c=ivec2(floor(vAt.xz/${CELL}.))+2048;o=uvec4(${piece?'0u,vPiece+1u':'uId,uint(c.x*4096+c.y)'},0u,1u);}`});
 // Paving laid on the soil wins by a depth offset and by being drawn later; so it must here.
 const pieces=material(true,true),made=new Map(),paint=m=>{const p=[m.material].flat()[0],f=p.polygonOffset?p.polygonOffsetFactor:0,u=p.polygonOffset?p.polygonOffsetUnits:0,k=!!m.isInstancedMesh+'|'+f+'|'+u;
  if(!made.has(k))made.set(k,Object.assign(material(m.isInstancedMesh,false),{polygonOffset:!!(f||u),polygonOffsetFactor:f,polygonOffsetUnits:u}));return made.get(k);};
 const put=(source,geometry,mat,id)=>{const m=source.isInstancedMesh?new T.InstancedMesh(geometry,mat,0):new T.Mesh(geometry,mat);m.renderOrder=source.renderOrder;m.matrixAutoUpdate=false;m.matrixWorld.copy(source.matrixWorld);
  m.onBeforeRender=()=>{mat.uniforms.uId.value=id;mat.uniformsNeedUpdate=true;};world.add(m);return m;};
 [...meshes,...shells].forEach((m,i)=>{const copy=put(m,m.geometry,paint(m),i+1);if(m.isInstancedMesh){copy.instanceMatrix=m.instanceMatrix;copy.count=m.count;copy.frustumCulled=false;}});
 for(const m of kit.children)if(m.isInstancedMesh){
  const g=new T.BufferGeometry(),{master:{mat},slots}=m.userData;g.setIndex(m.geometry.index);g.setAttribute('position',m.geometry.attributes.position);g.setAttribute('aPiece',new T.InstancedBufferAttribute(new Float32Array(slots.length),1));
  const copy=put(m,g,pieces,0);copy.instanceMatrix=new T.InstancedBufferAttribute(mat.slice(),16);copy.frustumCulled=false;near.push([copy,mat,slots]);
 }
 // Of the buildings' pieces only those within reach are drawn.
 const reach=(x,z)=>{for(const [copy,mat,slots] of near){let c=0;const at=copy.instanceMatrix,id=copy.geometry.attributes.aPiece;
  for(let j=0;j<slots.length;j++){const o=j*16;if((mat[o+12]-x)**2+(mat[o+14]-z)**2>KIT_REACH**2)continue;for(let k=0;k<16;k++)at.array[c*16+k]=mat[o+k];id.array[c++]=slots[j];}
  copy.count=c;copy.visible=c>0;if(c){at.clearUpdateRanges();at.addUpdateRange(0,c*16);at.needsUpdate=true;id.clearUpdateRanges();id.addUpdateRange(0,c);id.needsUpdate=true;}}};
 const target=new T.WebGLRenderTarget(SIZE,SIZE,{format:T.RGBAIntegerFormat,type:T.UnsignedIntType,internalFormat:'RGBA32UI',minFilter:T.NearestFilter,magFilter:T.NearestFilter,depthBuffer:true});
 const camera=new T.PerspectiveCamera(91,1,.3,2600),pixels=new Uint32Array(SIZE*SIZE*4),kitSeen=new Uint8Array(Math.ceil(kit.userData.pieces/8));
 const gl=renderer.getContext(),shadow=renderer.shadowMap.autoUpdate,auto=renderer.autoClear;renderer.shadowMap.autoUpdate=false;renderer.autoClear=false;
 const line=[],sets=[];let photos=0;
 for(const {length,at} of routes){
  const first=sets.length/2,count=Math.max(1,Math.ceil(length/STRETCH));for(let i=0;i<count*2;i++)sets.push(new Set());
  const stretch=s=>first+Math.min(count-1,Math.floor(s/STRETCH));
  for(let s=0;s<=length;s+=12){const q=at(s);line.push(q.x,q.y,q.z,stretch(s));}
  for(const {kind,up,side,step} of EYES)for(let s=0;s<=length;s+=step)for(const hand of [-side,side]){
   const q=at(s),x=q.x-q.tz*hand,y=q.y+up,z=q.z+q.tx*hand,set=sets[stretch(s)*2+kind];reach(x,z);
   for(const aim of [[1,0,0],[-1,0,0],[0,0,1],[0,0,-1],[0,kind?-1:1,0]]){
    camera.position.set(x,y,z);camera.up.set(aim[1]?1:0,aim[1]?0:1,0);camera.lookAt(x+aim[0],y+aim[1],z+aim[2]);camera.updateMatrixWorld();
    renderer.setRenderTarget(target);gl.clearBufferuiv(gl.COLOR,0,[0,0,0,0]);gl.depthMask(true);gl.clearBufferfv(gl.DEPTH,0,[1]);renderer.render(world,camera);
    renderer.readRenderTargetPixels(target,0,0,SIZE,SIZE,pixels);photos++;
    let a=-1,b=-1;for(let i=0;i<pixels.length;i+=4){const id=pixels[i],v=pixels[i+1];if(id===a&&v===b||!pixels[i+3])continue;a=id;b=v;if(id)set.add(id*16777216+v);else{kitSeen[(v-1)>>3]|=1<<((v-1)&7);set.add((BLOCK+kit.userData.recordOf[v-1])*16777216);}}
   }
  }
 }
 renderer.setRenderTarget(null);renderer.shadowMap.autoUpdate=shadow;renderer.autoClear=auto;target.dispose();pieces.dispose();for(const m of made.values())m.dispose();
 const all=[...new Set(sets.flatMap(s=>[...s]))].sort((a,b)=>a-b),number=new Map(all.map((k,i)=>[k,i])),bytes=Math.ceil(all.length/8),bits=new Uint8Array(bytes*sets.length);
 sets.forEach((set,i)=>{for(const k of set){const n=number.get(k);bits[i*bytes+(n>>3)]|=1<<(n&7);}});
 return {pieces:kit.userData.pieces,kit:kitSeen,photos,names:names.map(([k])=>k),line:Float32Array.from(line),bytes,bits,owner:Uint32Array.from(all,k=>Math.floor(k/16777216)),cell:Uint32Array.from(all,k=>k%16777216)};
}

// things: [{mesh, box}] as detailCull lists them; sets thing.off. movers: [{at, radius, limit, show(on)}], judged by the ground they stand on.
export function createSight(scene,skip,kit,record){
 if(!record||record.pieces!==kit.userData.pieces)return null;
 const dropped=kit.userData.keep(i=>record.kit[i>>3]>>(i&7)&1),{line,bytes,bits,owner,cell}=record;skip.add(kit);
 const here=named(fixedIn(scene,skip)),from=new Map();record.names.forEach((k,i)=>{const m=here.get(k);if(m)from.set(m,i+1);});
 const byOwner=new Map();owner.forEach((o,i)=>{let l=byOwner.get(o);if(!l)byOwner.set(o,l=[]);l.push(i);});
 const last=new T.Vector3(1e9,0,0),seen=new Uint8Array(bytes),cells=new Set(),movers=[];let things=[],stretches='start',on=false,turn=0;
 const sees=i=>seen[i>>3]>>(i&7)&1;
 const api={dropped,matched:from.size,get on(){return on;},things:()=>things,
  adopt(list){things=list;for(const t of things){const id=from.get(t.mesh)??from.get(t.mesh.parent);if(!id)continue;
   const x0=Math.floor((t.box.min.x-1)/CELL)+2048,x1=Math.floor((t.box.max.x+1)/CELL)+2048,z0=Math.floor((t.box.min.z-1)/CELL)+2048,z1=Math.floor((t.box.max.z+1)/CELL)+2048;
   t.parts=(byOwner.get(id)??[]).filter(i=>{const x=Math.floor(cell[i]/4096),z=cell[i]%4096;return x>=x0&&x<=x1&&z>=z0&&z<=z1;});}},
  watch(mover){movers.push(mover);},
  // Is anything on the ground round x, z in sight?
  ground(x,z,r=0){if(!on)return true;for(let i=Math.floor((x-r)/CELL);i<=Math.floor((x+r)/CELL);i++)for(let j=Math.floor((z-r)/CELL);j<=Math.floor((z+r)/CELL);j++)if(cells.has((i+2048)*4096+j+2048))return true;return false;},
  // Returns true when what is drawn changed.
  update(eye){
   if(eye.distanceToSquared(last)<9)return false;last.copy(eye);
   let best=Infinity,at=-1;for(let i=0;i<line.length;i+=4){const d=(line[i]-eye.x)**2+(line[i+2]-eye.z)**2;if(d<best){best=d;at=i;}}
   const up=eye.y-line[at+1],kind=KINDS.findIndex(k=>best<=k.beside**2&&up>=k.low&&up<=k.high),near=new Set();
   if(kind>=0)for(let i=0;i<line.length;i+=4)if((line[i]-eye.x)**2+(line[i+2]-eye.z)**2<(LEAD+12)**2)near.add(line[i+3]*2+kind);
   const now=[...near].sort((a,b)=>a-b).join();if(now===stretches){return false;}stretches=now;on=kind>=0;
   if(on){seen.fill(0);for(const s of near)for(let i=0;i<bytes;i++)seen[i]|=bits[s*bytes+i];cells.clear();for(let i=0;i<cell.length;i++)if(cell[i]&&sees(i))cells.add(cell[i]);}
   kit.userData.recs.forEach((r,i)=>{r.off=on&&!(byOwner.get(BLOCK+i)??[]).some(sees);});
   // Nothing close by goes, and a thing out of sight may still throw its shadow into the picture.
   for(const t of things)t.off=on&&!!t.parts&&!t.parts.some(sees)&&t.box.distanceToPoint(eye)>(t.mesh.castShadow?Math.min(SHADOW,CLOSE+10*(t.box.max.y-t.box.min.y)):CLOSE);// the evening sun throws ten times the height
   return true;
  },
  // A fifth of the movers each frame, or all of them.
  move(eye,all,limit=Infinity){for(let i=all?0:turn++%5;i<movers.length;i+=all?1:5){const m=movers[i],p=m.at(),d=p.distanceTo(eye)-m.radius,show=!on||d<CLOSE||d<Math.min(m.limit,limit)&&api.ground(p.x,p.z,m.radius);if(show!==(m.shown??true))m.show(m.shown=show);}}};
 return api;
}
