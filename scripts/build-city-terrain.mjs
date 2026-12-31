import {readFile,rename} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import * as T from 'three';
import {Document,NodeIO,VertexLayout} from '@gltf-transform/core';
import {ALL_EXTENSIONS,EXTMeshoptCompression} from '@gltf-transform/extensions';
import {MeshoptDecoder,MeshoptEncoder,MeshoptSimplifier} from 'meshoptimizer';
import {LENGTH} from '../src/alignment.js';
import {renderedGround,terrainPatch} from '../src/environment.js';
import {A8_LANDSD_ASSET,A8_LANDSD_BOUNDS,buildLandsDDistrict,HA_TSUEN_LANDSD_ASSET,HA_TSUEN_LANDSD_BOUNDS,
 keepA8Crossing,LAU_FAU_SHAN_ASSET,LAU_FAU_SHAN_BOUNDS,withoutLandsDRoads} from '../src/landsd-districts.js';
import {buildWestRoute10Terrain,WEST_ROUTE10_TERRAIN_ASSET} from '../src/landsd-hsk-scenery.js';
import {cityTerrainDigest,cityTerrainPlan,CITY_TERRAIN_ASSET} from '../src/city/terrain-plan.js';
import {junctions,streetTerrain} from '../src/street/network.js';
import {setNetwork} from '../src/street/roads.js';
import {setCityFootbridges} from '../src/pedestrian-footbridges.js';

await Promise.all([MeshoptDecoder.ready,MeshoptEncoder.ready,MeshoptSimplifier.ready]);
const io=new NodeIO().setVertexLayout(VertexLayout.SEPARATE).registerExtensions(ALL_EXTENSIONS)
 .registerDependencies({'meshopt.decoder':MeshoptDecoder,'meshopt.encoder':MeshoptEncoder});
const assets=new URL('../public/assets/',import.meta.url);
const furniture=JSON.parse(await readFile(new URL('../public/street/furniture.json',import.meta.url)));
const {network}=withoutLandsDRoads(furniture);

async function surveyTerrain(name){
 const doc=await io.read(fileURLToPath(new URL(name,assets))),group=new T.Group();
 for(const node of doc.getRoot().getDefaultScene().listChildren()){
  if(node.getExtras().category!=='terrain')continue;
  const primitive=node.getMesh().listPrimitives()[0];
  const position=primitive.getAttribute('POSITION').getArray(),indices=primitive.getIndices().getArray();
  const geometry=new T.BufferGeometry()
   .setAttribute('position',new T.BufferAttribute(position,3))
   .setIndex(new T.BufferAttribute(indices,1));
  geometry.applyMatrix4(new T.Matrix4().fromArray(node.getWorldMatrix()));
  const mesh=new T.Mesh(geometry,new T.MeshBasicMaterial({map:new T.Texture()}));
  mesh.userData=node.getExtras();
  group.add(mesh);
 }
 if(!group.children.length)throw Error('No terrain in '+name);
 return group;
}

const [lau,west,a8,haTsuen]=await Promise.all([LAU_FAU_SHAN_ASSET,WEST_ROUTE10_TERRAIN_ASSET,A8_LANDSD_ASSET,HA_TSUEN_LANDSD_ASSET].map(surveyTerrain));
const western=buildWestRoute10Terrain(west,1);
const districts=[
 buildLandsDDistrict(lau,LAU_FAU_SHAN_BOUNDS,1,'Lau Fau Shan'),western,
 buildLandsDDistrict(a8,A8_LANDSD_BOUNDS,1,'A8 and A9'),
 buildLandsDDistrict(haTsuen,HA_TSUEN_LANDSD_BOUNDS,1,'Ha Tsuen')
];
setNetwork(network,renderedGround);
setCityFootbridges(junctions(network,renderedGround).footbridges,keepA8Crossing);
const streetGrade=streetTerrain(network,renderedGround);
const {terrainCutouts,extraTerrainCutout,terrainGrade}=cityTerrainPlan(districts,western,true);
const grade=(x,z,y)=>streetGrade(x,z,terrainGrade(x,z,y));
const cache=new Map(),doc=new Document(),buffer=doc.createBuffer();
const scene=doc.createScene('SGMTS paved-city terrain');
scene.setExtras({network:cityTerrainDigest(network)});
doc.getRoot().setDefaultScene(scene);
const accessor=(type,data)=>doc.createAccessor().setType(type).setBuffer(buffer).setArray(data);
for(let start=0;start<LENGTH;start+=240){
 const ground=terrainPatch(start,Math.min(start+240,LENGTH),grade,cache,terrainCutouts,extraTerrainCutout);
 const indices=Uint32Array.from(ground.index.array);
 if(!indices.length)continue;
 const [remap,count]=MeshoptSimplifier.compactMesh(indices);
 const primitive=doc.createPrimitive().setIndices(accessor('SCALAR',count<=65535?Uint16Array.from(indices):indices));
 for(const [name,attribute] of Object.entries(ground.attributes)){
  const size=attribute.itemSize,values=new Float32Array(count*size);
  for(let i=0;i<remap.length;i++)if(remap[i]<count)values.set(attribute.array.subarray(i*size,(i+1)*size),remap[i]*size);
  primitive.setAttribute((name==='uv'?'TEXCOORD_0':name.toUpperCase()),accessor('VEC'+size,values));
 }
 const name='Terrain '+start;
 scene.addChild(doc.createNode(name).setExtras({start}).setMesh(doc.createMesh(name).addPrimitive(primitive)));
}
doc.createExtension(EXTMeshoptCompression).setRequired(true)
 .setEncoderOptions({method:EXTMeshoptCompression.EncoderMethod.FILTER});
const file=fileURLToPath(new URL(CITY_TERRAIN_ASSET,assets));
await io.write(file+'.partial.glb',doc);
await rename(file+'.partial.glb',file);
console.log(`Prebuilt ${scene.listChildren().length} city terrain sections`);
