import {readFile,rename} from 'node:fs/promises';
import {join} from 'node:path';
import {Document,NodeIO,VertexLayout} from '@gltf-transform/core';
import {ALL_EXTENSIONS,EXTMeshoptCompression} from '@gltf-transform/extensions';
import {MeshoptDecoder,MeshoptEncoder} from 'meshoptimizer';
import sharp from 'sharp';
import * as T from 'three';
import {surfaceSampler} from '../src/street/network.js';
import {fromHK,DATUM} from '../src/alignment.js';

const folder=process.argv[2]??'../landsd-pilot/review';
const {tiles}=JSON.parse(await readFile(process.env.LANDSD_REVIEW_INDEX??join(folder,'index.json')));
await Promise.all([MeshoptDecoder.ready,MeshoptEncoder.ready]);
const io=new NodeIO().setVertexLayout(VertexLayout.SEPARATE).registerExtensions(ALL_EXTENSIONS)
 .registerDependencies({'meshopt.encoder':MeshoptEncoder,'meshopt.decoder':MeshoptDecoder});
const document=new Document(),buffer=document.createBuffer(),scene=document.createScene('LandsD overview');
document.getRoot().setDefaultScene(scene);
const massing=document.createMaterial('LandsD building massing').setBaseColorFactor([.72,.70,.65,1])
 .setMetallicFactor(0).setRoughnessFactor(1);
const unitBox=new T.BoxGeometry();
const boxPositions=unitBox.attributes.position.array,boxNormals=unitBox.attributes.normal.array,boxIndices=unitBox.index.array;
for(const {id,e,north} of tiles){
 const input=await io.read(join(folder,id.toLowerCase()+'.glb'));
 const terrain=input.getRoot().listNodes().find(node=>node.getExtras().category==='terrain');
 const p=terrain.getMesh().listPrimitives()[0],position=p.getAttribute('POSITION');
 const actual=new T.BufferGeometry();
 actual.setAttribute('position',new T.BufferAttribute(position.getArray(),3));
 actual.setIndex(new T.BufferAttribute(p.getIndices().getArray(),1));
 const sample=surfaceSampler([{geometry:actual}]),min=position.getMin([]),max=position.getMax([]);
 const nx=38,nz=30,xyz=[],uv=[],index=[];
 for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){
  const u=i/nx,v=j/nz,x=T.MathUtils.lerp(min[0],max[0],u),z=T.MathUtils.lerp(min[2],max[2],v);
  const y=sample(T.MathUtils.clamp(x,min[0]+.15,max[0]-.15),T.MathUtils.clamp(z,min[2]+.15,max[2]-.15));
  xyz.push(x,y??0,z);uv.push(u,v);
  if(i<nx&&j<nz){
   const a=j*(nx+1)+i,b=a+nx+1;
   index.push(a,b,a+1,a+1,b,b+1);
  }
 }
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));geo.setIndex(index);geo.computeVertexNormals();
 const attribute=(type,array)=>document.createAccessor().setType(type).setBuffer(buffer).setArray(array);
 const prim=document.createPrimitive().setIndices(attribute('SCALAR',Uint16Array.from(index)))
  .setAttribute('POSITION',attribute('VEC3',geo.attributes.position.array))
  .setAttribute('NORMAL',attribute('VEC3',geo.attributes.normal.array))
  .setAttribute('TEXCOORD_0',attribute('VEC2',Float32Array.from(uv)));
 const photo=await sharp(p.getMaterial().getBaseColorTexture().getImage()).resize({width:384}).jpeg({quality:77}).toBuffer();
 prim.setMaterial(document.createMaterial(id).setBaseColorTexture(document.createTexture(id).setImage(photo).setMimeType('image/jpeg')).setMetallicFactor(0).setRoughnessFactor(1));
 const at=fromHK(e+375,north-300);
 scene.addChild(document.createNode(id).setTranslation([at.x,6-DATUM,at.z]).setMesh(document.createMesh(id).addPrimitive(prim)).setExtras({category:'terrain',sheet:id}));
 // At broad zooms use the actual LandsD building bounds as a lightweight skyline.
 const positions=[],normals=[],indices=[],ranges=[];
 for(const node of input.getRoot().listNodes()){
  const {category,features}=node.getExtras();
  if(!['tower','midrise','podium'].includes(category))continue;
  for(const {id:featureId,bounds:[x,y,z,X,Y,Z]} of features??[]){
   const w=X-x,h=Y-y,d=Z-z;
   if(w<1||d<1||h<8)continue;
   const offset=positions.length/3;
   for(let i=0;i<boxPositions.length;i+=3){
    positions.push((x+X)/2+w*boxPositions[i],(y+Y)/2+h*boxPositions[i+1],(z+Z)/2+d*boxPositions[i+2]);
    normals.push(boxNormals[i],boxNormals[i+1],boxNormals[i+2]);
   }
   ranges.push({id:featureId,first:indices.length,count:boxIndices.length});
   for(const i of boxIndices)indices.push(i+offset);
  }
 }
 if(indices.length){
  const IndexArray=positions.length/3>65535?Uint32Array:Uint16Array;
  const boxes=document.createPrimitive().setMaterial(massing).setIndices(attribute('SCALAR',IndexArray.from(indices)))
   .setAttribute('POSITION',attribute('VEC3',Float32Array.from(positions)))
   .setAttribute('NORMAL',attribute('VEC3',Float32Array.from(normals)));
  const name=id+' buildings';
  scene.addChild(document.createNode(name).setTranslation([at.x,6-DATUM,at.z]).setMesh(document.createMesh(name).addPrimitive(boxes))
   .setExtras({category:'massing',sheet:id,ranges}));
 }
}
document.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({method:EXTMeshoptCompression.EncoderMethod.FILTER});
const output=join(folder,'overview.glb'),pending=output+'.partial.glb';
await io.write(pending,document);await rename(pending,output);
console.log('Overview built from',tiles.length,'LandsD terrain sheets.');
