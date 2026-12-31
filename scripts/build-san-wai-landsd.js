import {NodeIO,Document,VertexLayout} from '@gltf-transform/core';
import {ALL_EXTENSIONS,EXTMeshoptCompression} from '@gltf-transform/extensions';
import {MeshoptDecoder,MeshoptEncoder} from 'meshoptimizer';

const source=process.argv[2]??'../landsd-pilot/review/6-nw-6b.glb';
const out=process.argv[3]??'public/assets/san-wai-landsd.glb';
// The twelve LandsD buildings whose plans overlap the five marked San Wai game buildings.
const ids=new Set([
 'B161223432601062G0','B161233430501062G0','B161293429201062G0','B161483428101062G0',
 'B161563428001062G0','B161873436101062G0','B162133428301062G0','B162453426901062G0',
 'B162513433501062G0','B162523431801062G0','B162533432901062G0','B161943431601062G0'
]);
await Promise.all([MeshoptDecoder.ready,MeshoptEncoder.ready]);
const io=new NodeIO().setVertexLayout(VertexLayout.SEPARATE).registerExtensions(ALL_EXTENSIONS)
 .registerDependencies({'meshopt.encoder':MeshoptEncoder,'meshopt.decoder':MeshoptDecoder});
const input=(await io.read(source)).getRoot();
const doc=new Document(),buffer=doc.createBuffer(),scene=doc.createScene('San Wai · LandsD 6-NW-6B');
doc.getRoot().setDefaultScene(scene);
scene.setExtras({origin:input.getExtras().origin,credit:'Contains 3D spatial data © Lands Department, HKSAR Government'});
const attribute=(type,array)=>doc.createAccessor().setType(type).setBuffer(buffer).setArray(array);
for(const node of input.listNodes()){
 const features=node.getExtras().features?.filter(feature=>ids.has(feature.id));
 if(!features?.length)continue;
 const raw=node.getMesh().listPrimitives()[0],sourceIndex=raw.getIndices().getArray();
 const position=raw.getAttribute('POSITION').getArray(),normal=raw.getAttribute('NORMAL').getArray();
 const mat=doc.createMaterial(node.getName()).setBaseColorFactor(raw.getMaterial().getBaseColorFactor()).setRoughnessFactor(.9).setMetallicFactor(0);
 for(const {id,first,count} of features){
  const seen=new Map(),xyz=[],normals=[],index=[];
  for(const i of sourceIndex.subarray(first,first+count)){
   if(!seen.has(i)){
    seen.set(i,xyz.length/3);
    for(let k=i*3;k<i*3+3;k++){xyz.push(position[k]);normals.push(normal[k]);}
   }
   index.push(seen.get(i));
  }
  const element=seen.size>65535?Uint32Array:Uint16Array;
  const prim=doc.createPrimitive().setMaterial(mat).setIndices(attribute('SCALAR',element.from(index)))
   .setAttribute('POSITION',attribute('VEC3',Float32Array.from(xyz)))
   .setAttribute('NORMAL',attribute('VEC3',Float32Array.from(normals)));
  scene.addChild(doc.createNode(id).setExtras({landsd_id:id}).setMesh(doc.createMesh(id).addPrimitive(prim)));
  ids.delete(id);
 }
}
if(ids.size)throw Error('Missing San Wai LandsD features '+[...ids].join(', '));
doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({method:EXTMeshoptCompression.EncoderMethod.FILTER});
await io.write(out,doc);
