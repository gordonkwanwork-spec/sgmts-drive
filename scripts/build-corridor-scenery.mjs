// Build the SGMTS service assets from the same LandsD world as Free roam.
import {mkdir,rename,stat} from 'node:fs/promises';
import {NodeIO,VertexLayout} from '@gltf-transform/core';
import {ALL_EXTENSIONS,EXTMeshoptCompression,EXTTextureWebP} from '@gltf-transform/extensions';
import {MeshoptDecoder,MeshoptEncoder,MeshoptSimplifier} from 'meshoptimizer';
import sharp from 'sharp';
import {fromHK,PATH} from '../src/alignment.js';
import {PHASE2_MAIN,PHASE2_BRANCH,PHASE2_A9_LOOP} from '../src/phase2-alignment.js';
import {TIN_YING_RAMP} from '../src/tin-ying.js';
import {TSW_NEIGHBOURS} from '../src/chung-fu-tile.js';

const files=new Map([
 ['landsd-infrastructure.glb',null],['landsd-hsk-villages.glb',null],
 ['lau-fau-shan-terrain.glb',null],['a8-landsd-district.glb',null],['ha-tsuen-landsd-district.glb',null],
 ['chung-fu.glb',fromHK(817625,835700)],
 ...TSW_NEIGHBOURS.map(({asset,north})=>[asset,fromHK(817625,north)])
]);
const route=[...PATH.filter((_,i)=>i%15===0),...[PHASE2_MAIN,PHASE2_BRANCH,PHASE2_A9_LOOP,TIN_YING_RAMP].flatMap(r=>{
 const start=r.start??0,n=Math.ceil((r.length-start)/26);
 return Array.from({length:n+1},(_,i)=>r.sample(start+(r.length-start)*i/n));
})];
const io=new NodeIO().setVertexLayout(VertexLayout.SEPARATE).registerExtensions(ALL_EXTENSIONS)
 .registerDependencies({'meshopt.encoder':MeshoptEncoder,'meshopt.decoder':MeshoptDecoder});
await Promise.all([MeshoptDecoder.ready,MeshoptEncoder.ready,MeshoptSimplifier.ready]);
await mkdir('public/assets/corridor',{recursive:true});

function distance(node,location,min,max){
 const m=node.getWorldMatrix(),x=location?.x??0,z=location?.z??0;
 const u=(min[0]+max[0])/2,v=(min[1]+max[1])/2,w=(min[2]+max[2])/2;
 const cx=m[0]*u+m[4]*v+m[8]*w+m[12]+x,cz=m[2]*u+m[6]*v+m[10]*w+m[14]+z;
 const pad=Math.hypot(max[0]-min[0],max[2]-min[2])/2;
 return Math.max(0,Math.min(...route.map(p=>Math.hypot(p.x-cx,p.z-cz)))-pad);
}

function compact(accessors,selection){
 const mapped=new Map(),old=[],index=selection.map(original=>{
  if(!mapped.has(original)){mapped.set(original,old.length);old.push(original);}
  return mapped.get(original);
 });
 return {index,attributes:accessors.map(attr=>{
  const array=attr.getArray(),stride=attr.getElementSize(),out=new array.constructor(old.length*stride);
  old.forEach((v,i)=>out.set(array.subarray(v*stride,(v+1)*stride),i*stride));
  return out;
 })};
}
function lowerDetail(doc,node,placement){
 const extras=node.getExtras(),{category,features}=extras;
 const terrain=category==='terrain';
 if(!terrain&&!['building','lowrise','midrise','podium','tower'].includes(category))return;
 for(const primitive of node.getMesh().listPrimitives()){
  const position=primitive.getAttribute('POSITION'),index=primitive.getIndices().getArray();
  const ranges=features??[{first:0,count:index.length,bounds:[...position.getMin([]),...position.getMax([])]}];
  const kept=[],parts=[];
  let first=0;
  for(const feature of ranges){
   const {bounds:[x,y,z,X,Y,Z]}=feature,d=distance(node,placement,[x,y,z],[X,Y,Z]);
   if(!terrain&&d>360&&Y-y<13&&category!=='tower')continue;
   const select=Array.from(index.subarray(feature.first,feature.first+feature.count));
   let selected=select;
   if(d>120&&select.length>36){
    const ids=[...new Set(select)],local=new Map(ids.map((v,i)=>[v,i]));
    const pos=position.getArray(),xyz=new Float32Array(ids.flatMap(i=>Array.from(pos.subarray(i*3,i*3+3))));
    const wanted=Math.max(24,3*Math.round(select.length*(terrain?.3:d>300?.18:.35)/3));
    const [smaller]=MeshoptSimplifier.simplify(Uint32Array.from(select,i=>local.get(i)),xyz,3,wanted,terrain?.006:d>300?.085:.04,terrain?['LockBorder']:undefined);
    if(smaller.length>=24)selected=Array.from(smaller,i=>ids[i]);
   }
   kept.push({...feature,first,count:selected.length});
   for(const vertex of selected)parts.push(vertex);
   first+=selected.length;
  }
  if(!first){node.dispose();return;}
  if(parts.length===index.length)continue;
  const semantics=primitive.listSemantics(),attrs=semantics.map(name=>primitive.getAttribute(name));
  const {index:reindexed,attributes}=compact(attrs,parts);
  const original=primitive.getIndices();
  primitive.setIndices(doc.createAccessor().setBuffer(original.getBuffer()).setType('SCALAR').setArray(Uint32Array.from(reindexed)));
  for(const [i,name] of semantics.entries()){
   const attr=attrs[i];
   primitive.setAttribute(name,doc.createAccessor().setType(attr.getType()).setBuffer(attr.getBuffer()).setNormalized(attr.getNormalized()).setArray(attributes[i]));
  }
  if(features)node.setExtras({...extras,features:kept});
 }
}
for(const [file,placement] of files){
 const source='public/assets/'+file,target='public/assets/corridor/'+file;
 const doc=await io.read(source),root=doc.getRoot();
 for(const node of root.listNodes())if(node.getMesh())lowerDetail(doc,node,placement);
 for(const list of [root.listMeshes(),root.listAccessors()])for(const item of list)
  if(item.listParents().every(parent=>parent===root))item.dispose();
 for(const tex of root.listTextures()){
  if(Math.max(...tex.getSize())<960)continue;
  const limit=placement?1280:896;
  const img=await sharp(tex.getImage()).resize({width:limit,withoutEnlargement:true}).webp({quality:77}).toBuffer();
  tex.setImage(img).setMimeType('image/webp');
  doc.createExtension(EXTTextureWebP).setRequired(false);
 }
 const [buffer,...unused]=root.listBuffers();
 for(const attr of root.listAccessors())attr.setBuffer(buffer);
 for(const spare of unused)spare.dispose();
 doc.createExtension(EXTMeshoptCompression).setRequired(true)
  .setEncoderOptions({method:EXTMeshoptCompression.EncoderMethod.FILTER});
 await io.write(target+'.partial.glb',doc);
 await rename(target+'.partial.glb',target);
 const size=async file=>(await stat(file)).size/1024**2;
 console.log(file,(await size(source)).toFixed(2),'→',(await size(target)).toFixed(2),'MiB');
}
