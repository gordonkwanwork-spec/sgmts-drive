// Convert the three LandsD GLTF0 sheets while keeping HK1980 geometry and orthophotos registered.
import {execFile as exec} from 'node:child_process';
import {access,mkdtemp,readFile,readdir,rm,rename} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {basename,join,resolve} from 'node:path';
import {promisify} from 'node:util';
import {Document,NodeIO,VertexLayout} from '@gltf-transform/core';
import {ALL_EXTENSIONS,EXTMeshoptCompression} from '@gltf-transform/extensions';
import {MeshoptEncoder} from 'meshoptimizer';
import {Box3,Matrix4,Vector3} from 'three';
import sharp from 'sharp';

const review=process.argv.includes('--review');
const pilot=process.argv.slice(2).find(arg=>arg!=='--review')??'../landsd-pilot';
const raw=resolve(pilot,'raw'),out=review?resolve(pilot,'review'):resolve('public/assets');
const tiles=review?JSON.parse(await readFile(process.env.LANDSD_REVIEW_INDEX??join(out,'index.json'))).tiles.map(tile=>[tile.id,tile.north-300,tile.e+375]):
 [['2-SW-22D',836300,817625],['6-NW-2D',835100,817625],['6-NW-7B',834500,817625]];
const exists=async file=>access(file).then(()=>true,()=>false);
const run=promisify(exec),colour={
 tower:[.80,.79,.75],podium:[.70,.68,.63],midrise:[.74,.72,.68],lowrise:[.66,.64,.60],
 bridge:[.62,.61,.58],footbridge:[.78,.78,.76],subway:[.55,.55,.55],rail:[.60,.59,.56]
};
const infrastructure={'02':'bridge','03':'footbridge','04':'subway','05':'rail'};
const sourceFiles=async folder=>(await readdir(folder,{recursive:true})).filter(f=>f.endsWith('.gltf')).sort();
await MeshoptEncoder.ready;
const io=new NodeIO().setVertexLayout(VertexLayout.SEPARATE).registerExtensions(ALL_EXTENSIONS)
 .registerDependencies({'meshopt.encoder':MeshoptEncoder});
const seen=new Set((await sourceFiles(join(raw,'extracted'))).map(f=>basename(f,'.gltf')));

// Thirty-to-a-hundred building draws per sheet become a few small spatial batches.
function meshSink(document,scene,buffer,name,material,extras,uv){
 const xyz=[],normals=[],tex=[],indices=[],vertices=new Map();
 const p=new Vector3(),n=new Vector3();
 return {
  get indexCount(){return indices.length;},
  add(source,transform){
   const position=source.getAttribute('POSITION').getArray();
   const normal=source.getAttribute('NORMAL').getArray();
   const coords=uv?source.getAttribute('TEXCOORD_0').getArray():null;
   const mapped=new Uint32Array(position.length/3);
   for(let j=0;j<mapped.length;j++){
    p.fromArray(position,3*j).applyMatrix4(transform);
    n.fromArray(normal,3*j).transformDirection(transform);
    const u=coords?.[2*j]??0,v=coords?.[2*j+1]??0;
    const key=[p.x,p.y,p.z,n.x,n.y,n.z,u,v].join(',');
    if(!vertices.has(key)){
     vertices.set(key,xyz.length/3);xyz.push(p.x,p.y,p.z);normals.push(n.x,n.y,n.z);
     if(uv)tex.push(u,v);
    }
    mapped[j]=vertices.get(key);
   }
   for(const index of source.getIndices().getArray())indices.push(mapped[index]);
  },
  finish(){
   const attribute=(type,array)=>document.createAccessor().setType(type).setBuffer(buffer).setArray(array);
   const element=xyz.length/3>65535?Uint32Array:Uint16Array;
   const prim=document.createPrimitive().setMaterial(material)
    .setAttribute('POSITION',attribute('VEC3',Float32Array.from(xyz)))
    .setAttribute('NORMAL',attribute('VEC3',Float32Array.from(normals)))
    .setIndices(attribute('SCALAR',element.from(indices)));
   if(uv)prim.setAttribute('TEXCOORD_0',attribute('VEC2',Float32Array.from(tex)));
   const mesh=document.createMesh(name).addPrimitive(prim);
   scene.addChild(document.createNode(name).setMesh(mesh).setExtras(extras));
   return indices.length/3;
  }
 };
}

for(const [sheet,north,east] of tiles){
 const output=join(out,(review?'':'tsw-')+sheet.toLowerCase()+'.glb');
 const archiveName=sheet+'_nontextured_gltf.zip';
 let archive=join(raw,'tin-shui-wai-extension',archiveName);
 if(review){
  if(await exists(output))continue;
  const locations=['game-surroundings','tin-shui-wai-extension',''].map(dir=>join(raw,dir,archiveName));
  for(const location of locations)if(await exists(location)){archive=location;break;}
  if(!await exists(archive))continue;
 }
 const folder=await mkdtemp(join(tmpdir(),'tsw-landsd-'));
 try{
  await run('unzip',['-q',archive,'-d',folder]);
  const files=await sourceFiles(folder);
  const document=new Document(),buffer=document.createBuffer(),scene=document.createScene(sheet);
  document.getRoot().setDefaultScene(scene);
  const materials=new Map(Object.entries(colour).map(([kind,rgb])=>[kind,document.createMaterial('LandsD '+kind)
   .setBaseColorFactor([...rgb,1]).setRoughnessFactor(.87).setMetallicFactor(0)]));
  const parts=new Map();
  const ids=[];
  let terrainCount=0;
  for(const file of files){
   const id=basename(file,'.gltf'),terrain=file.startsWith('TERRAIN(TB)/');
   if(!review&&!terrain&&seen.has(id))continue;
   const data=await io.read(join(folder,file));
   const root=data.getRoot(),node=root.listNodes().find(node=>node.getMesh());
   const rawTransform=new Matrix4().fromArray(node.getWorldMatrix());
   const transform=new Matrix4().makeTranslation(-east,-6,north).multiply(rawTransform);
   const items=node.getMesh().listPrimitives();
   let kind,key,material;
   if(terrain){
    if(++terrainCount!==1)throw Error('Expected one orthophoto terrain mesh for '+sheet);
    kind='terrain';key=sheet+' orthophoto terrain';
    const original=root.listTextures()[0].getImage();
    const jpg=await sharp(original).resize({width:review?1280:2560,withoutEnlargement:true}).jpeg({quality:review?79:84}).toBuffer();
    const texture=document.createTexture(sheet+' orthophoto').setImage(jpg).setMimeType('image/jpeg');
    material=document.createMaterial(sheet+' terrain').setBaseColorTexture(texture).setMetallicFactor(0).setRoughnessFactor(1);
   }else{
    const primitive=items[0],a=primitive.getAttribute('POSITION'),min=a.getMin([]),max=a.getMax([]);
    const height=max[2]-min[2],area=(max[0]-min[0])*(max[1]-min[1]);
    kind=id.startsWith('I')?(infrastructure[id.slice(11,13)]??'bridge'):
     height>60?'tower':area>1500&&height<=40?'podium':height>15?'midrise':'lowrise';
    material=materials.get(kind);
    key=id.startsWith('I')?id:kind+' '+Math.floor(transform.elements[12]/150)+','+Math.floor(transform.elements[14]/150);
    if(review)key=kind;
    else seen.add(id);
    ids.push(id);
   }
   if(!parts.has(key)){
    const extras={category:kind,sheet};
    if(review&&!terrain)extras.features=[];
    else if(id.startsWith('I'))extras.landsd_id=id;
    parts.set(key,{extras,sink:meshSink(document,scene,buffer,key,material,extras,terrain)});
   }
   const {extras,sink}=parts.get(key),first=sink.indexCount;
   const bounds=new Box3();
   for(const primitive of items){
    sink.add(primitive,transform);
    if(extras.features){
     const pos=primitive.getAttribute('POSITION'),box=new Box3(
      new Vector3().fromArray(pos.getMin([])),new Vector3().fromArray(pos.getMax([])));
     bounds.union(box.applyMatrix4(transform));
    }
   }
   if(extras.features)extras.features.push({id,first,count:sink.indexCount-first,bounds:[...bounds.min.toArray(),...bounds.max.toArray()]});
  }
  if(terrainCount!==1)throw Error('Terrain missing from '+sheet);
  const faces=[...parts.values()].reduce((sum,part)=>sum+part.sink.finish(),0);
  const root=document.getRoot();
  root.setExtras({sheet,origin:[east,6,north],sourceModels:ids,credit:'Contains 3D spatial data and imagery © Lands Department, HKSAR Government'});
  for(const material of materials.values())if(material.listParents().every(parent=>parent===root))material.dispose();
  document.createExtension(EXTMeshoptCompression).setRequired(true)
   .setEncoderOptions({method:EXTMeshoptCompression.EncoderMethod.FILTER});
  const pending=output+'.partial.glb';
  await io.write(pending,document);
  await rename(pending,output);
  console.log(sheet,ids.length,'source models,',faces,'triangles');
 }finally{
  await rm(folder,{recursive:true});
 }
}
