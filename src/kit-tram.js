// The trackless tram from the "Trackless Tram Explained" project, as a working vehicle for this game: three jointed cars, folding
// gangways, the CAD's own door linkage, axles that steer round bends, pantograph, lit saloon and a complete cab. The model is
// baked by scripts/bake-tram.mjs into public/assets/tram. Returns the same object setupTram() did, so driving code is unchanged.
// Kit axes: front -Y, left +X, up Z, metres. Game section axes: front -Z, left -X, up Y. K puts the nose 5.65 m ahead of the
// front section's origin, where the stop marks expect it.
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {display} from './tram-interior.js';
import {cabPaint,createCab,createCabScreens,splitCab} from './cab.js';
import {LITE} from './lite.js';

export const HITCH={section_front:5.13,section_mid:5.04,section_rear:5.13},SPACING=10.17;
const K=10.17,HINGE=5.04,WHEEL=.499,NEAR=52,RAD=Math.PI/180,NAMES=['section_mid','section_front','section_rear'];
export const tramNight={value:0};
// Kit car space (mid, front, rear) to section space.
const toSection=[0,K,-K].map(dz=>new T.Matrix4().set(-1,0,0,0, 0,0,1,0, 0,1,0,dz, 0,0,0,1));

const HEAD='attribute vec3 aCol;attribute vec4 aLook;varying vec3 vCol;varying vec4 vLook;varying vec3 vRest,vRestN;\n';
// Paint, dust and trim come from the bake's vertex data; aLook = metalness, roughness, dust, glow code.
function paint(name,tail,nose=0,cab=false){
 const m=new T.MeshStandardMaterial({side:T.DoubleSide,envMapIntensity:.85});m.name=name;m.userData.kit=true;
 m.onBeforeCompile=s=>{
  T.Material.prototype.onBeforeCompile.call(m,s);s.uniforms.uTramNight=tramNight;s.uniforms.uNose={value:nose};
  s.vertexShader=HEAD+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvCol=aCol;vLook=aLook;vRest=position;vRestN=normal;');
  s.fragmentShader='uniform float uTramNight,uNose;varying vec3 vCol;varying vec4 vLook;varying vec3 vRest,vRestN;\nfloat kitInside;int kitGlow;\n'+s.fragmentShader
   .replace('#include <color_fragment>',`#include <color_fragment>
    diffuseColor.rgb=pow(vCol,vec3(2.2));kitGlow=int(vLook.w*255.+.5);if(kitGlow==2)diffuseColor.rgb*=.08;
    kitInside=smoothstep(1.285,1.255,abs(vRest.x))*smoothstep(.27,.34,vRest.y)*smoothstep(2.62,2.5,vRest.y);
    // The nose is narrower than the sides: there only faces turned towards the cab are inside.
    if(uNose>.5&&vRest.z<-2.6)kitInside*=smoothstep(-.1,.25,dot(normalize(vRestN),normalize(vec3(0.,1.35,-3.6)-vRest)));
    float grime=vLook.z*smoothstep(1.15,.15,vRest.y)*.42*(1.-kitInside);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.17,.165,.158),grime);`)
   .replace('#include <normal_fragment_begin>',`#include <normal_fragment_begin>
    // Roof vents and fans: slats finer than the pixel turn to one even surface instead of a crawling pattern.
    float slats=smoothstep(2.86,2.94,vRest.y)*smoothstep(.025,.09,length(fwidth(vRest)));normal=normalize(mix(normal,(viewMatrix*vec4(0.,1.,0.,0.)).xyz,slats*.9));`)
   .replace('#include <roughnessmap_fragment>','float roughnessFactor=mix(max(vLook.y,.05),.8,grime);')
   .replace('#include <metalnessmap_fragment>','float metalnessFactor=vLook.x;')
   .replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
    // The saloon has its own light: daylight through the glass, and the ceiling panels after dark.
    reflectedLight.indirectDiffuse*=mix(1.,.62,kitInside);reflectedLight.indirectSpecular*=mix(1.,.35,kitInside);
    reflectedLight.indirectDiffuse+=diffuseColor.rgb*kitInside*mix(vec3(.13,.13,.125),vec3(.46,.43,.375),uTramNight)*(.62+.38*smoothstep(.3,2.4,vRest.y));`)
   .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
    if(kitGlow==1)totalEmissiveRadiance+=vec3(1.,.97,.90)*mix(.55,1.5,uTramNight);
    else if(kitGlow==2)totalEmissiveRadiance+=${tail?'vec3(.95,.012,.008)*mix(.35,1.6,uTramNight)':'vec3(3.4,3.3,3.0)*mix(.30,2.2,uTramNight)'};
    else if(kitGlow==3){float u=abs(vNormal.y)>.9?vRest.x:vRest.z,h=vRest.y-2.462,t=fract(u/.118)-.5;totalEmissiveRadiance+=vec3(1.7,.72,.13)*(smoothstep(.0045,.0025,abs(h))*.55+smoothstep(.0145,.012,length(vec2(t*.118,h))))*step(abs(h),.03);}`);
  if(cab)cabPaint(s);
 };
 m.customProgramCacheKey=()=>'kit-tram-'+(tail?'tail':'lead')+(cab?'-cab':'');
 return m;
}
// From far off the windows are dark panels that light up at night.
function distant(name,tail){
 const m=paint(name,tail),base=m.onBeforeCompile;m.side=T.FrontSide;
 m.onBeforeCompile=s=>{base(s);s.fragmentShader=s.fragmentShader.replace('if(uNose>.5&&vRest.z<-2.6)','if(false)').replace('kitInside=smoothstep(1.285,1.255,abs(vRest.x))*smoothstep(.27,.34,vRest.y)*smoothstep(2.62,2.5,vRest.y);','kitInside=0.;')
  .replace('#include <opaque_fragment>','if(vCol.r<.12&&vRest.y>.9&&vRest.y<2.4)outgoingLight+=vec3(1.,.9,.72)*uTramNight*.55;\n#include <opaque_fragment>');};
 m.customProgramCacheKey=()=>'kit-tram-far-'+(tail?'tail':'lead');return m;
}
const mats={};
function materials(){
 if(mats.lead)return mats;
 Object.assign(mats,{plain:paint('kit_body',false),lead:paint('kit_body_lead',false,1),tail:paint('kit_body_tail',true,1),cabLead:paint('kit_cab_lead',false,1,true),cabTail:paint('kit_cab_tail',true,1,true),farLead:distant('kit_far',false),farTail:distant('kit_far_tail',true),
  glass:new T.MeshPhysicalMaterial({color:0x10171a,roughness:.05,metalness:0,transparent:true,opacity:.40,depthWrite:false,side:T.FrontSide,envMapIntensity:1.5}),
  cast:new T.MeshBasicMaterial({colorWrite:false,depthWrite:false}),dark:new T.MeshStandardMaterial({color:0x1b1d1f,roughness:.8})});
 mats.glass.name='kit_glass';for(const m of [mats.glass,mats.cast,mats.dark])m.userData.kit=true;
 return mats;
}

// One gangway surface: outer and inner fabric, u from the cab's face to the mid car's, folded in the vertex shader by the bend.
function bellowsGeometry(folds,step){
 const loop=(w,r,z0,z1,n=5)=>{const p=[[w,z0]];for(let z=z0+.3;z<z1-r;z+=.3)p.push([w,z]);for(let i=0;i<=n;i++){const a=i/n*Math.PI/2;p.push([w-r+r*Math.cos(a),z1-r+r*Math.sin(a)]);}for(let x=w-r-.28;x>0;x-=.28)p.push([x,z1]);return [...p,...p.slice().reverse().map(([x,z])=>[-x,z])];};
 const pos=[],ins=[],nrm=[],ix=[],rings=folds*step+1;
 const sheet=(sec,amp,flip)=>{const base=pos.length/3,m=sec.length;
  for(let i=0;i<rings;i++){const u=i/(rings-1),ph=u*folds*2*Math.PI,f=Math.cos(ph),k=Math.sign(f)*Math.abs(f)**.7,dk=-Math.sin(ph);
   sec.forEach(([x,z],n)=>{const a=sec[Math.max(0,n-1)],b=sec[Math.min(m-1,n+1)];let nx=b[1]-a[1],nz=a[0]-b[0];const l=Math.hypot(nx,nz)||1;nx/=l;nz/=l;const d=flip&&z<.337&&Math.abs(x)<1.14?0:amp*k;
    pos.push(x+nx*d,u,z+nz*d);const q=new T.Vector3(nx,-dk*1.1,nz).normalize().multiplyScalar(flip?-1:1);nrm.push(q.x,q.y,q.z);ins.push(flip?1:0);});}
  for(let i=0;i<rings-1;i++)for(let n=0;n<m-1;n++){const a=base+i*m+n,b=a+1,c=a+m,d=c+1;ix.push(a,b,c,b,d,c);}};
 sheet(loop(1.218,.178,.236,2.538),.021,false);sheet([[.96,.335],...loop(1.148,.118,.335,2.436),[-.96,.335]],.009,true);
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('normal',new T.Float32BufferAttribute(nrm,3));g.setAttribute('aIn',new T.Float32BufferAttribute(ins,1));g.setIndex(ix);
 g.boundingSphere=new T.Sphere(new T.Vector3(0,1.4,0),9);return g;
}
function bellowsMaterial(end){// end: -1 the front gangway, 1 the rear one. Drawn in the mid car's space
 const bend={value:new T.Vector2(0,end)},m=new T.MeshStandardMaterial({color:0x2a2e33,roughness:.62,side:T.DoubleSide});m.name='kit_bellows';m.userData.kit=true;m.userData.bend=bend;
 m.onBeforeCompile=s=>{T.Material.prototype.onBeforeCompile.call(m,s);s.uniforms.uBend=bend;s.uniforms.uTramNight=tramNight;
  s.vertexShader='uniform vec2 uBend;attribute float aIn;varying float vIn;\n'+s.vertexShader
   .replace('#include <beginnormal_vertex>',`float kt=uBend.x*position.y,ks=sin(kt),kc=cos(kt);vec3 kn=vec3(normal.x*kc-normal.y*ks,normal.x*ks+normal.y*kc,normal.z);vec3 objectNormal=vec3(-kn.x,kn.z,kn.y);`)
   .replace('#include <begin_vertex>',`float ky=uBend.y*(position.y*2.-1.)*.922;vec3 kf=vec3(position.x*kc-ky*ks,uBend.y*${HINGE.toFixed(2)}+position.x*ks+ky*kc,position.z);
    vec3 transformed=vec3(-kf.x,kf.z,kf.y);vIn=aIn;`);
  s.fragmentShader='uniform float uTramNight;varying float vIn;\n'+s.fragmentShader.replace('#include <lights_fragment_end>','#include <lights_fragment_end>\nreflectedLight.indirectDiffuse+=diffuseColor.rgb*vIn*mix(.10,.55,uTramNight);');};
 m.customProgramCacheKey=()=>'kit-bellows';return m;
}

let kit=null;
export async function loadKitTram(base){
 const [j,bin]=await Promise.all([fetch(base+'art.json').then(r=>{if(!r.ok)throw Error('Tram model unavailable');return r.json();}),fetch(base+'art.bin').then(r=>{if(!r.ok)throw Error('Tram model unavailable');return r.arrayBuffer();})]);
 return kit=prepare(j,bin);
}
export const kitReady=()=>kit;
// Decode once. Every tram shares these geometries.
export function prepare(j,bin){
 const J=j.joints,geos={},read=p=>{
  const n=p.nv,q=new Uint16Array(bin,p.pos,n*3),P=new Float32Array(n*3),N=new Float32Array(n*3),C=new Uint8Array(n*3),raw=new Int8Array(bin,p.nrm,n*4),col=new Uint8Array(bin,p.col,n*4);
  for(let i=0;i<n*3;i++)P[i]=p.lo[i%3]+q[i]/65535*(p.hi[i%3]-p.lo[i%3]);
  for(let i=0;i<n;i++)for(let a=0;a<3;a++){N[i*3+a]=raw[i*4+a]/127;C[i*3+a]=col[i*4+a];}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(P,3));g.setAttribute('normal',new T.BufferAttribute(N,3));g.setAttribute('aCol',new T.BufferAttribute(C,3,true));
  g.setAttribute('aLook',new T.BufferAttribute(new Uint8Array(bin,p.look,n*4).slice(),4,true));g.setIndex(new T.BufferAttribute(Uint32Array.from(p.wide?new Uint32Array(bin,p.idx,p.ni):new Uint16Array(bin,p.idx,p.ni)),1));return g;};
 const get=k=>read(j.parts.find(p=>p.key===k)),metres=m=>{const M=new T.Matrix4().fromArray(m);for(const i of [12,13,14])M.elements[i]/=1000;return M;};
 const strap=get('car:strap'),straps=car=>j.spots.straps.filter(s=>s.car===car).map(s=>strap.clone().translate(s.at[0],s.at[1],s.at[2]-.16));
 const cab=get('car:1:false'),lens=lampLenses(cab);
 const body=(car,extra=[])=>mergeGeometries([car?cab:get('car:0:false'),...straps(car),...extra]).applyMatrix4(toSection[car]);
 geos.body=[body(0,[get('car:3:false'),get('car:4:false')]),body(1,[lens])];geos.glass=[0,1].map(c=>get(`car:${c}:true`).applyMatrix4(toSection[c]));
 // Doors: leaf, glass and seal on one linkage move as one piece, kept in the car's own axes.
 const leaves=new Map(),wheels=[];
 for(const p of j.parts.filter(p=>p.kind==='move'))for(const b of p.bodies){
  const names=b.chain.map(n=>J[n].name);
  if(/tyre|rim/.test(p.file)){const at=metres(b.m),o=new T.Vector3().setFromMatrixPosition(at),key=b.car+':'+o.x.toFixed(1)+':'+o.y.toFixed(1);let w=wheels.find(w=>w.key===key);if(!w)wheels.push(w={key,car:b.car,o,list:[]});at.setPosition(0,0,0);w.list.push(read(p).applyMatrix4(at));continue;}
  const chain=b.chain.filter(n=>!/_bend$/.test(J[n].name)),key=b.car+':'+chain.join();
  if(!leaves.has(key))leaves.set(key,{car:b.car,chain,left:/_left\./.test(names.at(-1)),paint:[],glass:[]});
  leaves.get(key)[p.glass?'glass':'paint'].push(read(p).applyMatrix4(metres(b.m)));
 }
 geos.nose=splitCab(geos.body[1]);
 geos.leaves=[...leaves.values()].map(l=>({...l,paint:l.paint.length?mergeGeometries(l.paint):null,glass:l.glass.length?mergeGeometries(l.glass):null}));
 const flip=new T.Matrix4().set(-1,0,0,0, 0,0,1,0, 0,1,0,0, 0,0,0,1);
 geos.wheels=wheels.map(w=>({car:w.car,at:w.o.clone().applyMatrix4(toSection[w.car]),geo:mergeGeometries(w.list).applyMatrix4(flip)}));
 // Shut doors are one still mesh per car.
 const shut=(car,k)=>mergeGeometries(geos.leaves.filter(l=>l.car===car&&l[k]).map(l=>l[k].clone().applyMatrix4(doorMatrix(J,l,0,0)).applyMatrix4(toSection[car])));
 geos.shut=[0,1,2].map(car=>({paint:shut(car,'paint'),glass:shut(car,'glass')}));
 const disc=new T.CylinderGeometry(WHEEL,WHEEL,.28,16).rotateZ(Math.PI/2);disc.deleteAttribute('uv');
 geos.far=[get('far:0').applyMatrix4(toSection[0]),mergeGeometries([get('far:1'),lens]).applyMatrix4(toSection[1])];geos.discs=[0,1,2].map(car=>mergeGeometries(geos.wheels.filter(w=>w.car===car).map(w=>disc.clone().translate(w.at.x,w.at.y,w.at.z))));
 // The wheel turns about its column: keep it in a frame whose Y is that axis.
 const axis=new T.Vector3(0,.54,.84).normalize(),hub=new T.Vector3(0,-14.43,1.06),frame=new T.Matrix4().makeTranslation(hub.x,hub.y,hub.z).multiply(new T.Matrix4().makeRotationFromQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),axis)));
 geos.steering=get('steering').applyMatrix4(frame.clone().invert());geos.steeringAt=toSection[1].clone().multiply(frame);
 geos.fold=bellowsGeometry(24,4);geos.foldFar=bellowsGeometry(5,2);
 return {joints:J,geos,seats:j.spots.seats};
}
// The CAD lights only the walls of its lamp holes: from ahead you would look straight through. Put a glowing lens in each hole.
function lampLenses(g){
 const P=g.attributes.position,L=g.attributes.aLook,holes=[],v=new T.Vector3();
 for(let i=0;i<P.count;i++){if(Math.round(L.getW(i)*255)!==2)continue;v.fromBufferAttribute(P,i);let h=holes.find(h=>h.c.distanceTo(v)<.05);if(!h)holes.push(h={c:v.clone(),box:new T.Box3()});h.box.expandByPoint(v);}
 return mergeGeometries(holes.map(h=>{
  const c=h.box.getCenter(new T.Vector3()),n=new T.Vector3(Math.sign(c.x)*.42,-.9,.06).normalize(),d=new T.CircleGeometry(.026,14).applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,0,1),n)).translate(c.x+n.x*.004,c.y+n.y*.004,c.z+n.z*.004);
  d.deleteAttribute('uv');const k=d.attributes.position.count;d.setIndex(new T.BufferAttribute(Uint32Array.from(d.index.array),1));
  d.setAttribute('aCol',new T.BufferAttribute(new Uint8Array(k*3).fill(236),3,true));d.setAttribute('aLook',new T.BufferAttribute(Uint8Array.from({length:k*4},(_,i)=>[0,40,0,2][i%4]),4,true));return d;}));
}
// The CAD's own linkage. k: 0 shut to 1 open.
function doorMatrix(J,leaf,k){
 const value=n=>{const j=J[n];if(j.follows)return j.rest+j.follows[1]*(value(j.follows[0])-J[j.follows[0]].rest);return /\.open$/.test(j.name)?-99*k:j.rest;};
 const m=new T.Matrix4(),t=new T.Matrix4();
 for(const n of leaf.chain){const j=J[n],x=value(n)-j.rest,d=new T.Vector3(...j.d);
  if(j.slides){m.multiply(t.makeTranslation(d.x*x/1000,d.y*x/1000,d.z*x/1000));continue;}
  const o=new T.Vector3(...j.o).multiplyScalar(.001);m.multiply(t.makeTranslation(o.x,o.y,o.z)).multiply(t.makeRotationAxis(d,x*RAD)).multiply(t.makeTranslation(-o.x,-o.y,-o.z));}
 return m;
}

function panel(w,h,at,normal,share=1,gltf=true){
 const g=new T.PlaneGeometry(w,h),uv=g.attributes.uv,N=new T.Vector3(...normal).normalize(),R=new T.Vector3().crossVectors(new T.Vector3(0,0,1),N).normalize(),U=new T.Vector3().crossVectors(N,R);
 for(let i=0;i<uv.count;i++)uv.setXY(i,.5+(uv.getX(i)-.5)*share,gltf?1-uv.getY(i):uv.getY(i));
 return g.applyMatrix4(new T.Matrix4().makeBasis(R,U,N).setPosition(at[0]+N.x*.014,at[1]+N.y*.014,at[2]+N.z*.014));
}

export function createKitTram(isAI,destination){
 const {geos,joints}=kit,M=materials(),glass=isAI?M.glass:M.glass.clone();if(!isAI){glass.name='kit_glass';glass.userData.kit=true;}
 const sections=[],doors=[],cabDisplays=[],steering=[],destSigns=[],glazing=[],near=[],far=[],leaves=[],wheels=[],cabs=[],shut=[],open=[],ends={},bends=[];
 const add=(g,geo,mat,name,to,cast=false)=>{const m=new T.Mesh(geo,mat);m.name=name;m.castShadow=cast;m.receiveShadow=true;if(mat===glass){m.renderOrder=5;glazing.push(m);}g.add(m);to?.push(m);return m;};
 const cabScreens=isAI?null:createCabScreens(LITE?.75:1),spin=new T.Object3D();spin.rotation.order='YXZ';
 for(const car of [1,0,2]){
  const g=new T.Group();g.name=NAMES[car];g.userData.hitch=HITCH[g.name];g.userData.vehicleMaterial=true;sections.push(g);
  // The rear car is the front one turned half round.
  const host=car===2?new T.Group():g;if(car===2){host.rotation.y=Math.PI;host.updateMatrix();host.name='section_rear_body';g.add(host);}
  const c=car===2?1:car,lead=car===2?M.tail:car?M.lead:M.plain,farLead=car===2?M.farTail:M.farLead;
  const body=add(host,car&&!isAI?geos.nose.rest:geos.body[c],lead,g.name+'_body',near),nose=car&&!isAI?add(host,geos.nose.cab,car===2?M.cabTail:M.cabLead,g.name+'_nose',near):null,distantBody=add(host,geos.far[c],farLead,g.name+'_far',far,true);
  add(host,geos.glass[c],glass,g.name+'_glazing',near);
  add(host,geos.far[c],M.cast,g.name+'_shadow',near,true);
  add(g,geos.discs[car],M.dark,g.name+'_discs',far);
  if(car)ends[g.name]={body,distantBody,nose};
  shut.push(add(g,geos.shut[car].paint,M.plain,g.name+'_shut',near),add(g,geos.shut[car].glass,glass,g.name+'_shut_glass',near));
  for(const l of geos.leaves.filter(l=>l.car===car)){const n=new T.Group();n.matrixAutoUpdate=false;n.visible=false;if(l.paint)add(n,l.paint,M.plain,'leaf');if(l.glass)add(n,l.glass,glass,'leaf glass');g.add(n);open.push(n);leaves.push({node:n,leaf:l,car,side:(l.left?-1:1)*(car===2?-1:1),k:-1});}
  // Doorways, where people step in: on the game's left (-X) and right.
  for(const z of car===0?[0]:car===1?[1.09,-1.95]:[-1.09,1.95])for(const side of [1,-1]){const node=new T.Group();node.name=`${g.name}_doorway_${side>0?'left':'right'}`;node.position.set(-side*1.3,.33,z);g.add(node);doors.push({node,base:node.position.clone(),side,si:sections.length-1,leaves:[]});}
  // Four wheels to a car, drawn as one: the same wheel, half round on the other side.
  {const own=geos.wheels.filter(w=>w.car===car),m=new T.InstancedMesh(own[0].geo,M.plain,own.length);m.name='kit_wheel';m.receiveShadow=true;m.instanceMatrix.setUsage(T.DynamicDrawUsage);m.boundingSphere=new T.Sphere(new T.Vector3(0,.5,0),6);g.add(m);near.push(m);
   own.forEach((w,i)=>wheels.push({mesh:m,i,at:w.at,half:Math.sign(w.at.x)!==Math.sign(own[0].at.x),car,along:-w.at.z-(car===1?.17:car===2?-.17:0)}));}
  if(car){
   const sign=new T.Mesh(panel(.92,.23,[0,-15.075,2.335],[0,-.85,.53],1,false),destination);sign.name='Route_destination';host.add(sign);destSigns.push(sign);
   if(!isAI){
    const eye=new T.Object3D();eye.name='driver_eye';eye.position.set(0,1.74,-13.98+K);host.add(eye);g.userData.driverEye=eye;
    const cab=createCab(geos.glass[1],nose.material,cabScreens,LITE);host.add(cab.root);cabs.push(cab);cabDisplays.push(cab.feed);g.userData.cab=cab;near.push(cab.root);
    for(const n of [sign])n.geometry.applyMatrix4(toSection[1]);
   }else sign.geometry.applyMatrix4(toSection[1]);
   const column=new T.Group();geos.steeringAt.decompose(column.position,column.quaternion,column.scale);add(column,geos.steering,M.plain,'steering_wheel_rim',near);host.add(column);if(!isAI)steering.push({node:column,base:column.quaternion.clone()});
  }else for(const end of [-1,1]){const m=bellowsMaterial(end);bends.push(m.userData.bend);add(g,geos.fold,m,'kit_bellows_'+end,near);add(g,geos.foldFar,m,'kit_bellows_far_'+end,far);}
 }
 // Live next-stop signs on the CAD's information screens.
 const screens={next:display(512,150),route:display(1024,128)};
 for(const g of sections)for(const [y,n] of g.name==='section_mid'?[[-3.87,1],[3.87,-1]]:[[-6.21,-1]]){const m=new T.Mesh(panel(.96,.19,[0,y,2.445],[0,n,0],1,false).applyMatrix4(toSection[g.name==='section_mid'?0:1]),screens.next.material);m.name='Next stop display';(g.children.find(c=>c.name==='section_rear_body')??g).add(m);near.push(m);}
 const by=Object.fromEntries(sections.map(g=>[g.name,g])),last=new T.Vector3(),fwd=new T.Vector3(),turn=(a,b)=>Math.atan2(Math.sin(a.rotation.y-b.rotation.y),Math.cos(a.rotation.y-b.rotation.y));
 let roll=0,anyOpen=false,isNear=true,placed=false;for(const m of far)m.visible=false;
 const tram={kit:true,sections,doors,closedDoors:[],doorNodes:[],_doorsOpen:false,wheels:[],lights:[],cabDisplays,cabs,cabScreens,steering,glazing,wipers:[],destSigns,screens,interiors:[],yaws:[0,0,0],isAI,s:1000,lat:-1.9,v:7,door:0,
  // After the sections are placed: fold the gangways, turn each axle to the bend and roll the wheels.
  updateBellows(){
   const front=turn(by.section_front,by.section_mid),rear=turn(by.section_rear,by.section_mid);bends[0].value.x=front;bends[1].value.x=rear;
   const mid=by.section_mid;fwd.set(0,0,-1).applyQuaternion(mid.quaternion);if(placed){const d=mid.position.clone().sub(last).dot(fwd);if(Math.abs(d)<5)roll+=d/WHEEL;}last.copy(mid.position);placed=true;
   if(!isNear)return;const curve=[(front-rear)/2/SPACING,front/SPACING,-rear/SPACING];
   for(const w of wheels){spin.position.copy(w.at);spin.rotation.set((w.half?roll:-roll)%(Math.PI*2),Math.max(-.5,Math.min(.5,curve[w.car]*w.along))+(w.half?Math.PI:0),0);spin.updateMatrix();w.mesh.setMatrixAt(w.i,spin.matrix);w.mesh.instanceMatrix.needsUpdate=true;}
  },
  // amount(side) -> 0 shut to 1 open
  openDoors(amount){
   let some=false;for(const l of leaves){const k=Math.min(1,Math.max(0,amount(l.side)));if(k>1e-4)some=true;if(l.k===k)continue;l.k=k;l.node.matrix.copy(toSection[l.car]).multiply(doorMatrix(joints,l.leaf,k));l.node.matrixWorldNeedsUpdate=true;}
   if(some!==anyOpen){anyOpen=some;refresh();}
  },
  // Which end shows white and which red follows the driving cab.
  ends(flipped){for(const [name,{body,distantBody,nose}] of Object.entries(ends)){const tail=(name==='section_rear')!==!!flipped;body.material=tail?M.tail:M.lead;if(nose)nose.material=tail?M.cabTail:M.cabLead;distantBody.material=tail?M.farTail:M.farLead;}},
  lod(distance){const on=distance<(isNear?NEAR+6:NEAR);if(on===isNear)return;isNear=on;refresh();},
 };
 function refresh(){for(const m of near)m.visible=isNear;for(const m of far)m.visible=!isNear;for(const m of shut)m.visible=isNear&&!anyOpen;for(const n of open)n.visible=isNear&&anyOpen;}
 for(const g of sections)g.updateMatrixWorld(true);
 return tram;
}
