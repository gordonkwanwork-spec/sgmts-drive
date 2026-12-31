// Draws the ground plan (src/city/ground-plan.js): the picture that the ground materials read, stone edging round the beds, and fences.
import * as T from 'three';

export const PLAN={planBox:{value:new T.Vector4(0,0,0,0)},planGrid:{value:new T.Vector4(1,1,1,1)},planIndex:{value:null},planAtlas:{value:null}};
export const PLAN_LIB='uniform vec4 planBox,planGrid;uniform sampler2D planIndex,planAtlas;\n';
// → `plan`: metres inside the paving, metres inside a bed, wear, and how far the plan holds here.
export const PLAN_READ=`
 vec4 plan=vec4(-4.,-4.,0.,0.);
 if(planBox.z>0.){
  vec2 at=driveWorld.xz-planBox.xy,cell=floor(at/64.);
  if(cell.x>=0.&&cell.y>=0.&&cell.x<planGrid.x&&cell.y<planGrid.y){
   vec4 id=texelFetch(planIndex,ivec2(cell),0);float t=floor(id.r*255.+.5)+256.*floor(id.g*255.+.5)-1.;
   if(t>=0.){vec2 uv=(vec2(mod(t,planGrid.z),floor(t/planGrid.z))*66.+1.5+at-cell*64.)/planGrid.w;vec4 p=textureLod(planAtlas,uv,0.);plan=vec4((p.rg*255.-128.)/31.,p.b,p.a);}
  }
 }
`;
export function loadPlan({x0,z0,tw,th,size,across,index,pixels}){
 const ids=new Uint8Array(tw*th*4);index.forEach((t,i)=>{ids[i*4]=t&255;ids[i*4+1]=t>>8;});
 const texture=(data,w,h,filter)=>{const t=new T.DataTexture(data,w,h,T.RGBAFormat);t.minFilter=t.magFilter=filter;t.needsUpdate=true;return t;};
 PLAN.planIndex.value=texture(ids,tw,th,T.NearestFilter);PLAN.planAtlas.value=texture(pixels,size,size,T.LinearFilter);
 PLAN.planBox.value.set(x0,z0,1,1);PLAN.planGrid.value.set(tw,th,across,size);
}

const CHUNK=160;
export function createGroundCover({edging,fences}){
 const root=new T.Group();root.name='Ground cover';
 // Granite blocks, a metre or so each, no two quite the same grey.
 const chunks=new Map(),H=.17,W=.21,stone=[.30,.285,.26];
 for(let i=0;i<edging.length;i+=6){
  const a=edging.subarray(i,i+3),b=edging.subarray(i+3,i+6),dx=b[0]-a[0],dz=b[2]-a[2],l=Math.hypot(dx,dz);if(l<.08)continue;
  const key=Math.floor(a[0]/CHUNK)+','+Math.floor(a[2]/CHUNK),c=chunks.get(key)??chunks.set(key,{pos:[],nor:[],col:[]}).get(key),nx=dz/l,nz=-dx/l,cut=Math.min(.012,l*.05)/l,seed=Math.abs(Math.sin(a[0]*12.9+a[2]*78.2)*43758.5)%1,tone=.80+.36*seed,lift=(seed-.5)*.03;
  const P=(t,side,y)=>[a[0]+dx*t+nx*side,a[1]+(b[1]-a[1])*t+y+(y>0?lift:0),a[2]+dz*t+nz*side];
  const face=(p,q,r,s,n)=>{for(const v of [p,q,r,p,r,s]){c.pos.push(...v);c.nor.push(...n);c.col.push(stone[0]*tone,stone[1]*tone,stone[2]*tone);}};
  const u=cut,v=1-cut,f=W/2;
  face(P(u,-f,H),P(v,-f,H),P(v,f,H),P(u,f,H),[0,1,0]);face(P(u,f,-.12),P(u,f,H),P(v,f,H),P(v,f,-.12),[nx,0,nz]);face(P(u,-f,-.12),P(v,-f,-.12),P(v,-f,H),P(u,-f,H),[-nx,0,-nz]);
 }
 const granite=new T.MeshStandardMaterial({vertexColors:true,roughness:.93,side:T.DoubleSide});granite.name='granite edging';
 for(const {pos,nor,col} of chunks.values()){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('normal',new T.Float32BufferAttribute(nor,3));g.setAttribute('color',new T.Float32BufferAttribute(col,3));
  const m=new T.Mesh(g,granite);m.name='Planter edging';m.receiveShadow=true;m.matrixAutoUpdate=false;root.add(m);}
 // Fences: 0 black palisade with gilt tips, 1 green mesh, 2 grey palisade.
 const panel=(draw)=>{const c=document.createElement('canvas');c.width=256;c.height=192;const g=c.getContext('2d');draw(g);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;return t;};
 const bars=(colour,tip)=>panel(g=>{g.fillStyle=colour;g.fillRect(0,26,256,9);g.fillRect(0,168,256,9);for(let i=0;i<20;i++){const x=4+i*12.8;g.fillRect(x,14,5,178);g.fillStyle=tip;g.beginPath();g.moveTo(x-2,16);g.lineTo(x+2.5,0);g.lineTo(x+7,16);g.fill();g.fillStyle=colour;}});
 const mesh=panel(g=>{g.strokeStyle='#2f5a41';g.lineWidth=2.2;for(let i=-16;i<34;i++){g.beginPath();g.moveTo(i*8,0);g.lineTo(i*8+192,192);g.moveTo(i*8+192,0);g.lineTo(i*8,192);g.stroke();}g.lineWidth=8;g.strokeRect(0,3,256,186);});
 const STYLES=[[bars('#17191a','#a5843a'),0x17191a,2.05],[mesh,0x2f5a41,2.4],[bars('#6f777a','#6f777a'),0x6f777a,2.2]],plane=new T.PlaneGeometry(1,1).translate(.5,.5,0),post=new T.BoxGeometry(.09,1,.09).translate(0,.5,0);
 STYLES.forEach(([map,colour,tall],s)=>{const at=[];for(let i=0;i<fences.length;i+=7)if(fences[i+6]===s)at.push(i);if(!at.length)return;
  const panels=new T.InstancedMesh(plane,new T.MeshStandardMaterial({map,alphaTest:.4,side:T.DoubleSide,roughness:.6}),at.length),posts=new T.InstancedMesh(post,new T.MeshStandardMaterial({color:colour,roughness:.55}),at.length),M=new T.Matrix4();
  at.forEach((i,k)=>{const [x,y,z,X,Y,Z]=fences.subarray(i,i+6),l=Math.hypot(X-x,Z-z),nx=(Z-z)/l,nz=-(X-x)/l;M.set(X-x,0,nx,x,Y-y,tall,0,y-.03,Z-z,0,nz,z,0,0,0,1);panels.setMatrixAt(k,M);posts.setMatrixAt(k,M.makeScale(1,tall+.08,1).setPosition(x,y-.03,z));});
  panels.name='Premises fence';posts.name='Premises fence posts';for(const m of [panels,posts]){m.castShadow=true;m.receiveShadow=true;m.computeBoundingSphere();root.add(m);}});
 return root;
}
