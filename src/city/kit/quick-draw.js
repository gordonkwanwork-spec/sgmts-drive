// Many InstancedMeshes that share a few materials, drawn as one object per material. three prepares every object afresh (matrices, uniforms, state):
// at A2 that was half the frame's commands for five materials. Here the first mesh of each material goes through three as usual and, with its
// program and uniforms still set, the others follow as two commands each. All of them must share one matrixWorld and be neither culled nor cast shadows.
import * as T from 'three';
const UNSEEN=1<<30;// view-schedule.js: no camera looks at this layer

export function quickDraw(renderer,meshes){
 const gl=renderer.getContext(),groups=new Map();let made=new WeakMap(),shown=true;
 renderer.domElement.addEventListener('webglcontextrestored',()=>{made=new WeakMap();});
 for(const m of meshes){let g=groups.get(m.material);if(!g)groups.set(m.material,g=[]);g.push(m);}
 const buffer=(kind,array,use=gl.STATIC_DRAW)=>{const b=gl.createBuffer();gl.bindBuffer(kind,b);gl.bufferData(kind,array,use);return b;};
 const TYPE=new Map([[Float32Array,gl.FLOAT],[Uint8Array,gl.UNSIGNED_BYTE],[Int8Array,gl.BYTE],[Uint16Array,gl.UNSIGNED_SHORT],[Int16Array,gl.SHORT],[Uint32Array,gl.UNSIGNED_INT]]);
 function prepare(mesh){
  gl.bindVertexArray(null);// an index buffer belongs to the vertex array that is bound
  const o={vaos:new Map(),attributes:{},version:-1,index:buffer(gl.ELEMENT_ARRAY_BUFFER,mesh.geometry.index.array),type:TYPE.get(mesh.geometry.index.array.constructor)};
  for(const [name,a] of [...Object.entries(mesh.geometry.attributes),['instanceMatrix',mesh.instanceMatrix]])o.attributes[name]={a,b:buffer(gl.ARRAY_BUFFER,a.array,a.isInstancedBufferAttribute?gl.DYNAMIC_DRAW:gl.STATIC_DRAW)};
  made.set(mesh,o);return o;
 }
 function bind(o,program){
  const vao=gl.createVertexArray();gl.bindVertexArray(vao);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,o.index);
  for(const [name,{a,b}] of Object.entries(o.attributes)){const at=gl.getAttribLocation(program,name);if(at<0)continue;
   const rows=a.itemSize===16?4:1,size=a.itemSize/rows,bytes=a.array.BYTES_PER_ELEMENT;gl.bindBuffer(gl.ARRAY_BUFFER,b);
   for(let i=0;i<rows;i++){gl.enableVertexAttribArray(at+i);gl.vertexAttribPointer(at+i,size,TYPE.get(a.array.constructor),a.normalized,a.itemSize*bytes,i*size*bytes);if(a.isInstancedBufferAttribute)gl.vertexAttribDivisor(at+i,1);}}
  o.vaos.set(program,vao);return vao;
 }
 function follow(rest){
  const program=gl.getParameter(gl.CURRENT_PROGRAM),before=gl.getParameter(gl.VERTEX_ARRAY_BINDING);// both answered by the browser, without asking the graphics chip
  if(!program)return;// the phone has taken the graphics memory back; all is made anew once it returns
  for(const mesh of rest){if(!mesh.count)continue;
   const o=made.get(mesh)??prepare(mesh),stamp=mesh.instanceMatrix.version;
   if(o.version!==stamp){if(o.version>=0)for(const {a,b} of Object.values(o.attributes))if(a.isInstancedBufferAttribute){gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferSubData(gl.ARRAY_BUFFER,0,a.array,0,mesh.count*a.itemSize);}o.version=stamp;}
   const vao=o.vaos.get(program);if(vao)gl.bindVertexArray(vao);else bind(o,program);
   const n=mesh.geometry.index.count;gl.drawElementsInstanced(gl.TRIANGLES,n,o.type,0,mesh.count);renderer.info.update(n,gl.TRIANGLES,mesh.count);
  }
  gl.bindVertexArray(before);
 }
 const leads=[...groups.values()].map(list=>{const [lead,...rest]=list;for(const m of rest)m.layers.mask=UNSEEN;lead.onAfterRender=()=>follow(rest);return {lead,list};});
 const refresh=()=>{for(const {lead,list} of leads)lead.visible=shown&&list.some(m=>m.count>0);};
 refresh();
 return {refresh,show(on){shown=on;refresh();}};
}
