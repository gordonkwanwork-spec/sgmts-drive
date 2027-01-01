// Every 8 m square of the city's land is drawn once: no gap to see the sky through, no doubled ground.
import assert from 'node:assert/strict';
import {NodeIO} from '@gltf-transform/core';import {ALL_EXTENSIONS} from '@gltf-transform/extensions';import {MeshoptDecoder} from 'meshoptimizer';
import {project,sample} from '../alignment.js';import {A8_LANDSD_BOUNDS,HA_TSUEN_LANDSD_BOUNDS,LAU_FAU_SHAN_BOUNDS,inTerrainBounds} from '../landsd-districts.js';import {TSW_STRIP_BOUNDS} from '../chung-fu-tile.js';import {inWestRoute10Terrain} from '../landsd-hsk-scenery.js';
await MeshoptDecoder.ready;const d=await new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.decoder':MeshoptDecoder}).read(new URL('../../public/assets/city-ground.glb',import.meta.url).pathname.replaceAll('%20',' '));
const n=new Map();let tris=0;const key=(x,z)=>Math.floor(x/8)+','+Math.floor(z/8);
for(const node of d.getRoot().listNodes()){const m=node.getWorldMatrix(),p=node.getMesh().listPrimitives()[0],a=p.getAttribute('POSITION'),ix=p.getIndices().getArray(),v=[[],[],[]];
 for(let i=0;i<ix.length;i+=3){tris++;let x=0,z=0,A=0;for(let k=0;k<3;k++){a.getElement(ix[i+k],v[k]);}const w=v.map(q=>[q[0]*m[0]+m[12],q[2]*m[10]+m[14]]);x=(w[0][0]+w[1][0]+w[2][0])/3;z=(w[0][1]+w[1][1]+w[2][1])/3;A=Math.abs((w[1][0]-w[0][0])*(w[2][1]-w[0][1])-(w[2][0]-w[0][0])*(w[1][1]-w[0][1]))/2;const k=key(x,z);n.set(k,(n.get(k)||0)+A);}}
const cuts=[...A8_LANDSD_BOUNDS,...HA_TSUEN_LANDSD_BOUNDS,...LAU_FAU_SHAN_BOUNDS,TSW_STRIP_BOUNDS];let gap=0,twice=0,all=0;const ex=[];
for(let i=-150;i<170;i++)for(let j=-480;j<110;j++){const x=i*8+4,z=j*8+4,r=sample(project(x,z)),dist=Math.hypot(x-r.x,z-r.z);if(dist>780||cuts.some(b=>inTerrainBounds(b,x,z,9))||inWestRoute10Terrain(x,z,-14)||inWestRoute10Terrain(x,z,14))continue;all++;const A=n.get(i+','+j)||0;if(A<60){gap++;if(ex.length<12)ex.push([x,z,Math.round(A)]);}else if(A>70)twice++;}
assert.equal(gap,0,'Missing ground at '+JSON.stringify(ex));assert.equal(twice,0,'Ground drawn twice');
console.log('Ground covered once across '+all+' squares');
