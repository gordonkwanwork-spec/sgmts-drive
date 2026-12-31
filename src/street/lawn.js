// Grass blades on the lawns beside the line (on trial at A3, see look-trial.js). lawnPatches finds the lawn: every surface near the stop is
// drawn from above into a quarter-metre grid, and a half-metre square is lawn where grass or bare ground is what lies on top. createLawn draws it.
import * as T from 'three';
import {FX,trialAt} from '../look-trial.js';
import {breeze} from './leaf-trees.js';

const CELL=.25,PATCH=CELL*2,TILE=16;
// centre {x,y,z}; near(x,z) → distance to the line, m. → Float32Array of [x, z, four corner heights] per square.
export function lawnPatches(scene,isLawn,centre,near,{reach=130,side=46}={}){
 const n=Math.ceil(reach*2/CELL),x0=centre.x-reach,z0=centre.z-reach,top=new Float32Array(n*n).fill(-1e9),lawn=new Uint8Array(n*n),box=new T.Box3(),area=new T.Box3(new T.Vector3(x0,centre.y-7,z0),new T.Vector3(x0+n*CELL,centre.y+5,z0+n*CELL)),v=[0,1,2].map(()=>new T.Vector3()),m=new T.Matrix4();
 const draw=(geometry,matrix,grass)=>{const p=geometry.attributes.position,ix=geometry.index,count=ix?ix.count:p.count;
  for(let i=0;i<count;i+=3){for(let k=0;k<3;k++)v[k].fromBufferAttribute(p,ix?ix.getX(i+k):i+k).applyMatrix4(matrix);
   const [a,b,c]=v,ax=(a.x-x0)/CELL,az=(a.z-z0)/CELL,bx=(b.x-x0)/CELL,bz=(b.z-z0)/CELL,cx=(c.x-x0)/CELL,cz=(c.z-z0)/CELL,d=(bz-cz)*(ax-cx)+(cx-bx)*(az-cz);if(Math.abs(d)<1e-6)continue;
   const lo=Math.max(0,Math.ceil(Math.min(ax,bx,cx)-.5)),hi=Math.min(n-1,Math.floor(Math.max(ax,bx,cx)+.5)),lo2=Math.max(0,Math.ceil(Math.min(az,bz,cz)-.5)),hi2=Math.min(n-1,Math.floor(Math.max(az,bz,cz)+.5)),e=grass?1e-4:.45*CELL*Math.max(Math.abs(bz-cz)+Math.abs(cx-bx),Math.abs(cz-az)+Math.abs(ax-cx))/Math.abs(d)+.01;// hard surfaces reach a little further, so no blade stands on an edge
   for(let z=lo2;z<=hi2;z++)for(let x=lo;x<=hi;x++){const s=((bz-cz)*(x-cx)+(cx-bx)*(z-cz))/d,t=((cz-az)*(x-cx)+(ax-cx)*(z-cz))/d,u=1-s-t;if(s<-e||t<-e||u<-e)continue;
    const y=s*a.y+t*b.y+u*c.y,k=z*n+x;if(y>centre.y+2.6||y<centre.y-7||y<=top[k]-(grass?0:.05))continue;top[k]=Math.max(y,top[k]);lawn[k]=grass?1:0;}}};
 const meshes=[];scene.traverse(o=>{if(!o.isMesh||o.isSkinnedMesh||!o.visible||o.material?.transparent||/vegetation|leaf|shadow/i.test(o.name))return;
  if(o.isInstancedMesh){if(!/kerb|pav|foot|slab|channel|step|wall/i.test(o.name))return;o.computeBoundingBox();box.copy(o.boundingBox).applyMatrix4(o.matrixWorld);}else box.setFromObject(o);if(box.intersectsBox(area))meshes.push(o);});
 meshes.sort((a,b)=>isLawn(b.material)-isLawn(a.material));// ground first
 for(const o of meshes){if(!o.isInstancedMesh)draw(o.geometry,o.matrixWorld,isLawn(o.material));else for(let i=0;i<o.count;i++){o.getMatrixAt(i,m);draw(o.geometry,m.premultiply(o.matrixWorld),false);}}
 const out=[];for(let z=0;z<n-2;z+=2)for(let x=0;x<n-2;x+=2){const at=[z*n+x,z*n+x+2,z*n+2*n+x,z*n+2*n+x+2],h=at.map(k=>top[k]);
  if([0,1,2,n,n+1,n+2,2*n,2*n+1,2*n+2].some(k=>!lawn[z*n+x+k])||Math.max(...h)-Math.min(...h)>.6)continue;
  const X=x0+x*CELL,Z=z0+z*CELL,d=near(X+CELL,Z+CELL);if(d>4&&d<side)out.push(X,Z,...h);}
 return Float32Array.from(out);
}
const random=(seed=>()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296))(4409);
// One square of mown grass: single-triangle blades, a few taller than the rest. `few`: for further off, fewer and wider.
function turf(blades,wide){const pos=[],shade=[];
 for(let i=0;i<blades;i++){const x=random()*PATCH,z=random()*PATCH,a=random()*6.283,h=(.09+.14*random())*(random()<.08?1.6:1),w=(.008+.007*random())*wide,lx=(random()-.5)*.14,lz=(random()-.5)*.14,c=Math.cos(a)*w,s=Math.sin(a)*w,t=.8+.4*random();
  pos.push(x-c,0,z-s,x+c,0,z+s,x+lx,h,z+lz);shade.push(.50*t,.50*t,1.55*t);}
 const g=new T.InstancedBufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('shade',new T.Float32BufferAttribute(shade,1));
 g.setAttribute('normal',new T.Float32BufferAttribute(pos.map((_,i)=>i%3===1?1:0),3));return g;}
export function createLawn(patches){
 const root=new T.Group();root.name='Lawn blades';
 const m=new T.MeshStandardMaterial({color:0x4e6a2a,roughness:1,side:T.DoubleSide});m.name='lawn blades';
 m.onBeforeCompile=s=>{T.Material.prototype.onBeforeCompile.call(m,s);Object.assign(s.uniforms,FX,{breeze11:breeze});
  s.vertexShader='attribute float shade;attribute vec2 place;attribute vec4 lift;uniform float breeze11;uniform vec4 uFx,uFxAt;varying float vBlade;varying float vPatch;\n'+s.vertexShader.replace('#include <begin_vertex>',`
   // Each square is turned and mirrored its own way and grows to its own height, so that no pattern repeats.
   vec3 q=position;float r=fract(sin(dot(place,vec2(12.9898,78.233)))*43758.5453);if(r>.5)q.xz=q.zx;if(fract(r*2.)>.5)q.x=${PATCH.toFixed(2)}-q.x;if(fract(r*4.)>.5)q.z=${PATCH.toFixed(2)}-q.z;q.y*=.7+.6*fract(r*8.);
   vec3 transformed=q;vec2 spot=place+q.xz,part=q.xz/${PATCH.toFixed(2)};
   float away=distance(spot,cameraPosition.xz),grown=uFx.z*(1.-smoothstep(uFxAt.z*.7,uFxAt.z*.85,distance(spot,uFxAt.xy)))*(1.-smoothstep(38.,52.,away));
   transformed.xz+=vec2(sin(breeze11*1.3+spot.x*.9+spot.y*.4),cos(breeze11+spot.y*.8))*q.y*.16;
   transformed.y=q.y*grown+mix(mix(lift.x,lift.y,part.x),mix(lift.z,lift.w,part.x),part.y)-.012;
   transformed.xz+=place;vBlade=shade;vPatch=sin(spot.x*.31)*sin(spot.y*.27)+.5*sin(spot.x*.09+spot.y*.13);`);
  // Lit exactly as the ground they stand on, so the lawn keeps its tone and only gains blades.
  s.fragmentShader='varying float vBlade;varying float vPatch;\n'+s.fragmentShader.replace('#include <color_fragment>','diffuseColor.rgb*=vBlade*mix(vec3(1.),vec3(1.22,1.08,.72),clamp(vPatch*.5+.35,0.,1.));').replace('#include <normal_fragment_begin>','vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;').replace('#include <lights_physical_fragment>','#include <lights_physical_fragment>\n material.specularColor=vec3(0.);material.specularF90=0.;');};
 m.customProgramCacheKey=()=>'lawn-blades';
 // Tiles of 16 m, each its own draw, so that only the lawn in view and in reach is drawn. Two weights by distance.
 const tiles=new Map();for(let i=0;i<patches.length;i+=6){const k=Math.floor(patches[i]/TILE)+','+Math.floor(patches[i+1]/TILE);(tiles.get(k)??tiles.set(k,[]).get(k)).push(i);}
 const near=turf(44,1),far=turf(16,2.2),all=[];
 for(const list of tiles.values()){const place=new Float32Array(list.length*2),lift=new Float32Array(list.length*4),box=new T.Box3();
  list.forEach((i,j)=>{place.set(patches.subarray(i,i+2),j*2);lift.set(patches.subarray(i+2,i+6),j*4);for(let c=0;c<4;c++)box.expandByPoint(new T.Vector3(patches[i]+c%2*PATCH,patches[i+2+c],patches[i+1]+(c>>1)*PATCH));});
  const a=new T.InstancedBufferAttribute(place,2),b=new T.InstancedBufferAttribute(lift,4),sphere=box.getBoundingSphere(new T.Sphere());
  const meshes=[near,far].map(base=>{const g=new T.InstancedBufferGeometry();for(const k of ['position','normal','shade'])g.setAttribute(k,base.attributes[k]);g.setAttribute('place',a);g.setAttribute('lift',b);g.instanceCount=list.length;g.boundingSphere=sphere;
   const o=new T.Mesh(g,m);o.name='lawn blades';o.receiveShadow=true;o.visible=false;o.matrixAutoUpdate=false;root.add(o);return o;});
  all.push({sphere,meshes});}
 function update(camera){const p=camera.position,on=FX.uFx.value.z>0&&trialAt(p.x,p.z)>0;
  for(const {sphere:{center:c,radius:r},meshes:[a,b]} of all){const d=Math.hypot(c.x-p.x,c.z-p.z)-r;a.visible=on&&d<13;b.visible=on&&!a.visible&&d<52;}}
 return {root,update,patches:patches.length/6};
}
