import {mkdir,rename} from 'node:fs/promises';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {Document,NodeIO,VertexLayout} from '@gltf-transform/core';
import {ALL_EXTENSIONS,EXTMeshoptCompression} from '@gltf-transform/extensions';
import {MeshoptDecoder,MeshoptEncoder,MeshoptSimplifier} from 'meshoptimizer';
import sharp from 'sharp';
import {fromHK} from '../src/alignment.js';
import {inWestRoute10Terrain} from '../src/landsd-hsk-scenery.js';

const folder=new URL('../public/assets/western-terrain/',import.meta.url);
const io=new NodeIO().setVertexLayout(VertexLayout.SEPARATE).registerExtensions(ALL_EXTENSIONS)
 .registerDependencies({'meshopt.encoder':MeshoptEncoder,'meshopt.decoder':MeshoptDecoder});

function terrainDocument(source){
 const doc=new Document(),scene=doc.createScene(source.getName()),buffer=doc.createBuffer();
 doc.getRoot().setDefaultScene(scene);
 scene.setExtras(source.getExtras());
 doc.createExtension(EXTMeshoptCompression).setRequired(true)
  .setEncoderOptions({method:EXTMeshoptCompression.EncoderMethod.FILTER});
 return {doc,scene,buffer};
}

async function addTile({doc,scene,buffer},node,overview){
 const original=node.getMesh().listPrimitives()[0],material=original.getMaterial(),image=material.getBaseColorTexture();
 const copy=doc.createPrimitive();
 let indices=original.getIndices().getArray(),remap,count;
 if(overview){
  const position=original.getAttribute('POSITION').getArray(),vertices=new Uint32Array(position.length/3),cells=new Map();
  const origin=fromHK(814250,831200);
  const nearEdge=(position,spacing)=>Math.abs(position-Math.round(position/spacing)*spacing)<.027;
  for(let i=0;i<vertices.length;i++){
   const x=position[i*3],y=position[i*3+1],z=position[i*3+2];
   const boundary=nearEdge(x-origin.x,750)||nearEdge(z-origin.z,600)||!inWestRoute10Terrain(x+.025,z);
   const key=boundary?`edge:${Math.round(x*100)},${Math.round(y*100)},${Math.round(z*100)}`:`${Math.round(x/12)},${Math.round(z/12)}`;
   if(!cells.has(key))cells.set(key,i);
   vertices[i]=cells.get(key);
  }
  const reduced=[],faces=new Set();
  for(let i=0;i<indices.length;i+=3){
   const a=vertices[indices[i]],b=vertices[indices[i+1]],c=vertices[indices[i+2]];
   if(a===b||b===c||a===c)continue;
   const key=[a,b,c].sort((a,b)=>a-b).join(',');
   if(faces.has(key))continue;
   faces.add(key);reduced.push(a,b,c);
  }
  indices=Uint32Array.from(reduced);
  [remap,count]=MeshoptSimplifier.compactMesh(indices);
 }
 for(const name of original.listSemantics()){
  const input=original.getAttribute(name),size=input.getElementSize(),values=input.getArray();
  let output=values;
  if(remap){
   output=new Float32Array(count*size);
   for(let i=0;i<remap.length;i++)if(remap[i]<count)output.set(values.subarray(i*size,(i+1)*size),remap[i]*size);
  }
  copy.setAttribute(name,doc.createAccessor().setType(input.getType()).setBuffer(buffer).setArray(output));
 }
 const texture=doc.createTexture(image.getName())
  .setMimeType(overview?'image/jpeg':image.getMimeType())
  .setImage(overview?await sharp(image.getImage()).resize({width:256,height:256,fit:'inside'}).jpeg({quality:76}).toBuffer():image.getImage());
 copy.setMaterial(doc.createMaterial(material.getName()).setBaseColorTexture(texture).setDoubleSided(true).setRoughnessFactor(1));
 copy.setIndices(doc.createAccessor().setType('SCALAR').setBuffer(buffer).setArray(count<=65535?Uint16Array.from(indices):indices));
 const {sheet}=node.getExtras();
 scene.addChild(doc.createNode(node.getName()).setExtras({category:'terrain',sheet}).setMesh(doc.createMesh(node.getName()).addPrimitive(copy)));
}

export async function writeWesternTerrain(source){
 await Promise.all([MeshoptEncoder.ready,MeshoptDecoder.ready,MeshoptSimplifier.ready]);
 await mkdir(folder,{recursive:true});
 const scene=source.getRoot().getDefaultScene(),overview=terrainDocument(scene);
 const nodes=scene.listChildren().filter(node=>node.getExtras().category==='terrain');
 if(!nodes.length)throw Error('No western terrain sheets');
 async function save(doc,name){
  const file=fileURLToPath(new URL(name+'.glb',folder));
  await io.write(file+'.partial.glb',doc);
  await rename(file+'.partial.glb',file);
 }
 for(const node of nodes){
  const tile=terrainDocument(scene);
  await addTile(tile,node,false);
  await save(tile.doc,node.getExtras().sheet.toLowerCase());
  await addTile(overview,node,true);
 }
 await save(overview.doc,'overview');
 console.log(`Built a western terrain overview and ${nodes.length} full-detail sheets`);
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 await MeshoptDecoder.ready;
 await writeWesternTerrain(await io.read(process.argv[2]));
}
