// Details finer than a pixel must fade, not blink (src/soft-lines.js), and phones must smooth their edges.
import assert from 'node:assert/strict';import fs from 'node:fs';import * as T from 'three';
import {painted,dashAlong,dashMaterial,veilGeometry,softRailing,setView,VIEW} from '../soft-lines.js';
import {panelParts} from '../street/sandbox/railing-details.js';

const near=(a,b,e=1e-6)=>assert.ok(Math.abs(a-b)<e,`${a} is not ${b}`);
// Close up: paint or no paint. From afar: the average, wherever the pixel falls.
near(painted(.2,.001,.4),1);near(painted(.7,.001,.4),0);near(painted(3.4,.02,.4),.5);
for(let x=0;x<1;x+=.13){near(painted(x,1,.4),.4);assert.ok(Math.abs(painted(x,6.3,.4)-.4)<.04);}
let worst=0;for(let x=0;x<3;x+=.01)worst=Math.max(worst,Math.abs(painted(x+.05,2.5,.4)-painted(x,2.5,.4)));assert.ok(worst<.03,'a distant dash pattern hardly changes as it moves');

// Two dashes 0.55 m long every 1.5 m: they now meet, and the pattern starts and ends at the same point of its round.
const pos=[-1,0,0,1,0,0,-1,0,.55,1,0,.55, -1,0,1.5,1,0,1.5,-1,0,2.05,1,0,2.05],along=[];
dashAlong(pos.slice(0,12),0,.55,1.5,[]);const one=pos.slice(0,12);dashAlong(one,0,.55,1.5,along);const all=[...one,...pos.slice(12)];dashAlong(all,4,.55,1.5,along);
near(all[2],-.475);near(all[8],1.025);near(all[14],1.025);near(along[0],-.475/1.5);near(along[2],1.025/1.5);assert.equal(along.length,8);
near(painted(0+.1,.001,.55/1.5),1);near(painted(.45,.001,.55/1.5),0);

// Night and rain change the paint; the dashes follow.
const white=new T.MeshStandardMaterial(),dots=dashMaterial(white,.4);white.emissiveIntensity=.7;white.color.set(0x123456);assert.equal(dots.emissiveIntensity,.7);assert.equal(dots.color.getHex(),0x123456);

const steel=new T.MeshStandardMaterial(),panel=panelParts('railing_type2',steel)[0].geometry,sheet=veilGeometry('railing_type2',panel);sheet.computeBoundingBox();
near(sheet.boundingBox.max.y,1);near(sheet.boundingBox.min.z,-.75);near(sheet.boundingBox.max.z,.75);assert.equal(sheet.attributes.aRails.getY(0),-1);
near(veilGeometry('railing_crossing',panelParts('railing_crossing',steel)[0].geometry).attributes.aRails.getZ(0),.7);
// One run of 60 bays: real close by, the sheet far away, both where the run reaches from one to the other. No gap in between.
const run=new T.InstancedMesh(panel,steel,60);for(let i=0;i<60;i++)run.setMatrixAt(i,new T.Matrix4().setPosition(0,0,i*1.5));run.computeBoundingSphere();const {veil,see}=softRailing(run,'railing_type2');
setView({domElement:{height:732}},{fov:48});assert.ok(VIEW.rail.value>15&&VIEW.rail.value<25);
for(const [z,real,far] of [[45,true,true],[-10,true,true],[-60,false,true]]){const eye=new T.Vector3(3,2,z);assert.equal(see(eye),real);assert.equal(veil.visible,far);}
assert.equal(see(new T.Vector3(0,1,-VIEW.rail.value-1)),true);assert.equal(veil.visible,true);

assert.match(fs.readFileSync(new URL('../experience.js',import.meta.url),'utf8'),/antialias:true/);
console.log('Soft lines: distant dashes, railings and wires fade instead of blinking');
