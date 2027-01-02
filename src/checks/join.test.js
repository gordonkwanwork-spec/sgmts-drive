// Joining keeps every corner where it was and leaves alone what moves.
import assert from 'node:assert/strict';import * as T from 'three';
import {joinStill,standIn} from '../join.js';
const scene=new T.Scene(),paint=new T.MeshStandardMaterial({color:0xff0000}),add=(x,name='kerb',mat=paint)=>{const m=new T.Mesh(new T.BoxGeometry(1,1,1),mat);m.name=name;m.position.x=x;m.scale.y=x%2?-1:1;m.updateMatrix();m.matrixAutoUpdate=false;scene.add(m);return m;};
for(let i=0;i<5;i++)add(i*3);add(600);const door=add(4,'lift door'),moving=add(5);moving.matrixAutoUpdate=true;add(7,'kerb',new T.MeshStandardMaterial());
const corners=()=>{const l=[];scene.updateMatrixWorld();scene.traverse(m=>{if(m.isMesh){const p=m.geometry.attributes.position,v=new T.Vector3();for(let i=0;i<p.count;i++)l.push(v.fromBufferAttribute(p,i).applyMatrix4(m.matrixWorld).toArray().map(n=>n.toFixed(3)).join());}});return l.sort().join(' ');};
const was=corners();assert.equal(joinStill(scene),4);assert.equal(corners(),was);assert(door.parent&&moving.parent);
// Faces still look outwards after a mirrored part was joined.
scene.traverse(m=>{if(!m.isMesh||m.geometry.attributes.position.count<100)return;const p=m.geometry.attributes.position,n=m.geometry.attributes.normal,ix=m.geometry.index.array,a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3(),q=new T.Vector3();for(let i=0;i<ix.length;i+=3){a.fromBufferAttribute(p,ix[i]);b.fromBufferAttribute(p,ix[i+1]);c.fromBufferAttribute(p,ix[i+2]);q.fromBufferAttribute(n,ix[i]);assert(b.sub(a).cross(c.sub(a)).dot(q)>0);}});
const bike=new T.Group();for(const [x,c] of [[0,0x112233],[1,0x445566]]){const m=new T.Mesh(new T.BoxGeometry(1,1,1),new T.MeshStandardMaterial({color:c}));m.position.x=x;bike.add(m);}const lamp=new T.Mesh(new T.BoxGeometry(1,1,1),new T.MeshStandardMaterial({name:'lamp'}));bike.add(lamp);
const s=standIn(bike);assert.equal(s.made.length,1);s.show(true);assert.deepEqual(bike.children.map(m=>m.visible),[false,false,true,true]);s.show(false);assert(bike.children[0].visible&&!s.made[0].visible);
console.log('Join: same corners, faces outwards, doors and moving things left alone.');
