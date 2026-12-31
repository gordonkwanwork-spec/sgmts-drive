// Rebuild from the archived LandsD 6-NW-2B source.glb, retaining its grid registration.
import {NodeIO,VertexLayout} from '@gltf-transform/core';
import {ALL_EXTENSIONS,EXTMeshoptCompression} from '@gltf-transform/extensions';
import {MeshoptEncoder} from 'meshoptimizer';
import sharp from 'sharp';

const [source,output='public/assets/chung-fu.glb']=process.argv.slice(2);
if(!source)throw Error('Supply the archived LandsD 6-NW-2B source.glb path');
await MeshoptEncoder.ready;
const io=new NodeIO().setVertexLayout(VertexLayout.SEPARATE).registerExtensions(ALL_EXTENSIONS)
 .registerDependencies({'meshopt.encoder':MeshoptEncoder});
const doc=await io.read(source);
const root=doc.getRoot();
root.listNodes().find(n=>n.getName()==='Terrain (full sheet, orthophoto)').setExtras({category:'terrain'});
const local=([e,y,n])=>[e-817625,y+2,835700-n];

// Keep faces outside each rectangular portal. Split the parapet/facade faces
// at the portal boundary so both the rendered and collision meshes open there.
function openPortal(id,lo,hi){
 const node=root.listNodes().find(n=>n.getExtras().landsd_id===id);
 const translation=node.getTranslation();
 const min=local([lo[0],lo[1],hi[2]]).map((v,i)=>v-translation[i]);
 const max=local([hi[0],hi[1],lo[2]]).map((v,i)=>v-translation[i]);
 const prim=node.getMesh().listPrimitives()[0];
 const pos=prim.getAttribute('POSITION'),normal=prim.getAttribute('NORMAL'),indices=prim.getIndices().getArray();
 const points=pos.getArray(),normals=normal.getArray(),out=[],outNormals=[];
 if(prim.listSemantics().length!==2)throw Error('Unexpected portal mesh attributes for '+id);
 const planes=min.map((value,i)=>({i,value,sign:1})).concat(max.map((value,i)=>({i,value,sign:-1})));
 function split(polygon,{i,value,sign}){
  const inside=[],outside=[];
  for(let k=0;k<polygon.length;k++){
   const a=polygon[k],b=polygon[(k+1)%polygon.length],d=(a[i]-value)*sign,e=(b[i]-value)*sign;
   (d>=0?inside:outside).push(a);
   if((d>=0)!==(e>=0)){
    const q=a.map((v,j)=>v+(b[j]-v)*d/(d-e));inside.push(q);outside.push(q);
   }
  }
  return [inside,outside];
 }
 function append(poly){
  for(let i=1;i+1<poly.length;i++)for(const vertex of [poly[0],poly[i],poly[i+1]]){
   out.push(...vertex.slice(0,3));outNormals.push(...vertex.slice(3));
  }
 }
 let cut=0;
 for(let i=0;i<indices.length;i+=3){
  let poly=Array.from(indices.slice(i,i+3),j=>[...points.slice(j*3,j*3+3),...normals.slice(j*3,j*3+3)]);
  if(planes.some(({i,value,sign})=>poly.every(v=>(v[i]-value)*sign<0))){append(poly);continue;}
  for(const plane of planes){
   const [inside,outside]=split(poly,plane);
   append(outside);poly=inside;
   if(poly.length<3)break;
  }
  if(poly.length>=3)cut++;
 }
 if(!cut)throw Error('No faces cut for '+id);
 pos.setArray(Float32Array.from(out));
 normal.setArray(Float32Array.from(outNormals));
 prim.getIndices().setArray(Uint32Array.from({length:out.length/3},(_,i)=>i));
}
openPortal('I176803580903063C0',[817680.4,6.255,835833.6],[817682.08,8.86,835836.2]);
openPortal('B176683578602063C0',[817681.85,6.255,835808.7],[817684.55,8.95,835809.75]);

// The Blender export repeats all three corners of every face. Weld only
// exactly matching attributes so hard edges and the orthophoto UVs survive.
for(const mesh of root.listMeshes())for(const primitive of mesh.listPrimitives()){
 const attributes=primitive.listSemantics().map(name=>primitive.getAttribute(name));
 const layouts=attributes.map(a=>({array:a.getArray(),size:a.getElementSize(),out:[]}));
 const unique=new Map(),indices=primitive.getIndices();
 const remap=indices.getArray().map(i=>{
  const values=layouts.map(({array,size})=>array.subarray(i*size,(i+1)*size));
  const key=values.map(v=>v.join(',')).join('/');
  if(!unique.has(key)){
   unique.set(key,unique.size);
   values.forEach((v,j)=>layouts[j].out.push(...v));
  }
  return unique.get(key);
 });
 layouts.forEach(({array,out},i)=>attributes[i].setArray(new array.constructor(out)));
 indices.setArray(unique.size<65536?Uint16Array.from(remap):Uint32Array.from(remap));
}
for(const tex of root.listTextures()){
 const jpg=await sharp(tex.getImage()).resize({width:3072,withoutEnlargement:true}).jpeg({quality:86}).toBuffer();
 tex.setImage(jpg);
}
doc.createExtension(EXTMeshoptCompression).setRequired(true)
 .setEncoderOptions({method:EXTMeshoptCompression.EncoderMethod.FILTER});
await io.write(output,doc);
