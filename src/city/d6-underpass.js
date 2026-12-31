// Road D6 in its gazetted depressed section south of A2 (plans 107A and 115B): it ramps down from Road D8 between retaining walls
// into a portal and passes under the tram. The street itself comes from the network; this adds the walls, the land behind them
// (the terrain grid is dug wider than the road) and the portal.
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {frameAt,halfWidth} from '../street/network.js';
import {project,sample} from '../alignment.js';

export function buildD6Underpass(roads,ground,mats){
 const root=new T.Group();root.name='Road D6 underpass';
 const o=roads.find(o=>o.r.id==='city-d6-underpass');if(!o)return root;
 const {r,F}=o,L=F.at(-1).d,half=halfWidth(r)+.15,deep=f=>ground(f.x,f.z)-f.y;
 let from=L;for(const f of F)if(deep(f)>.5){from=f.d;break;}
 const at=(f,lat,y)=>[f.x+f.lx*lat,y,f.z+f.lz*lat];
 const strip=(rows,mat,name)=>{const pos=[],uv=[],idx=[];rows.forEach(([a,b],i)=>{pos.push(...a,...b);uv.push(a[0]/5,a[2]/5,b[0]/5,b[2]/5);if(i){const k=i*2;idx.push(k-2,k-1,k,k-1,k+1,k);}});
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();
  const n=g.attributes.normal;if(name==='land'&&n.getY(0)<0){for(let i=0;i<idx.length;i+=3)[idx[i+1],idx[i+2]]=[idx[i+2],idx[i+1]];g.setIndex(idx);g.computeVertexNormals();}
  const m=new T.Mesh(g,mat);m.name='D6 underpass '+name;m.receiveShadow=true;m.castShadow=name!=='land';root.add(m);return m;};
 const S=[];for(let d=from;d<L;d+=2)S.push(d);S.push(L);
 const rows=S.map(d=>{const f=frameAt(F,d);return {f,top:Math.max(f.y+.3,ground(f.x,f.z))};});
 for(const side of [-1,1]){
  // Wall face, coping and the back of the parapet, then the made ground behind it.
  strip(rows.map(({f,top})=>[at(f,side*half,f.y-.4),at(f,side*half,top+1.05)]),mats.concrete,'wall');
  strip(rows.map(({f,top})=>[at(f,side*half,top+1.05),at(f,side*(half+.35),top+1.05)]),mats.concrete,'coping');
  strip(rows.map(({f,top})=>[at(f,side*(half+.35),top+1.05),at(f,side*(half+.35),top-.6)]),mats.concrete,'parapet');
  strip(rows.map(({f,top})=>{const s=project(f.x,f.z),p=sample(s),lat=(f.x-p.x)*p.lx+(f.z-p.z)*p.lz,towards=Math.sign(f.lx*p.lx+f.lz*p.lz)*Math.sign(lat)*side<0;
   const reach=Math.min(23,towards?Math.abs(lat)-half-10.5:23),w=half+Math.max(1,reach),e=at(f,side*w,0);return [at(f,side*(half+.3),top+.02),[e[0],ground(e[0],e[2])+.02,e[2]]];}),mats.grass,'land');
 }
 const end=frameAt(F,L),top=ground(end.x,end.z)+.1,yaw=Math.atan2(end.tx,end.tz),parts=[];
 const box=(w,h,d,lat,y,along)=>{const g=new T.BoxGeometry(w,h,d);g.rotateY(yaw);const c=at({x:end.x+end.tx*along,z:end.z+end.tz*along,lx:end.lx,lz:end.lz},lat,y);g.translate(...c);parts.push(g);};
 const soffit=end.y+5.1;
 box(half*2+1.4,Math.max(.8,top+1.05-soffit),1,0,(top+1.05+soffit)/2,.2);// headwall over the portal
 for(const side of [-1,1])box(1,soffit-end.y+.6,24,side*(half+.35),(soffit+end.y)/2,12);
 box((r.median||2)-.4,soffit-end.y,24,0,(soffit+end.y)/2,12);// central wall between the two tubes
 const portal=new T.Mesh(mergeGeometries(parts),mats.concrete);portal.name='D6 underpass portal';portal.castShadow=portal.receiveShadow=true;root.add(portal);
 const dark=new T.MeshBasicMaterial({color:0x0b0d0f}),lamp=new T.MeshBasicMaterial({color:0xffe9bf});
 const back=new T.Mesh(new T.PlaneGeometry(half*2,soffit-end.y+1).rotateY(yaw+Math.PI),dark);back.position.set(end.x+end.tx*22,(soffit+end.y)/2,end.z+end.tz*22);back.name='D6 underpass depth';root.add(back);
 const roof=new T.Mesh(new T.PlaneGeometry(half*2,24).rotateX(Math.PI/2).rotateY(yaw),new T.MeshStandardMaterial({color:0x34373a,roughness:1,side:T.DoubleSide}));roof.position.set(end.x+end.tx*12,soffit,end.z+end.tz*12);roof.name='D6 underpass soffit';root.add(roof);
 const lights=[];for(const lat of [-half/2-.5,half/2+.5])for(let a=1.5;a<22;a+=3)lights.push(new T.BoxGeometry(.25,.08,1.4).rotateY(yaw).translate(end.x+end.tx*a+end.lx*lat,soffit-.1,end.z+end.tz*a+end.lz*lat));
 const strips=new T.Mesh(mergeGeometries(lights),lamp);strips.name='D6 underpass lights';root.add(strips);
 // The road carries on inside, and the land closes over the tubes.
 const floor=new T.Mesh(new T.PlaneGeometry(half*2,24).rotateX(-Math.PI/2).rotateY(yaw),new T.MeshStandardMaterial({color:0x2b2d30,roughness:.95}));floor.position.set(end.x+end.tx*12,end.y+.02,end.z+end.tz*12);floor.name='D6 underpass floor';root.add(floor);
 strip([0,8,16,24,31].map(a=>{const c={x:end.x+end.tx*a,z:end.z+end.tz*a,lx:end.lx,lz:end.lz};return [-1,1].map(side=>{const s=project(c.x,c.z),p=sample(s),lat=(c.x-p.x)*p.lx+(c.z-p.z)*p.lz,towards=Math.sign(c.lx*p.lx+c.lz*p.lz)*Math.sign(lat)*side<0;
  const w=towards?Math.max(2,Math.min(half+23,Math.abs(lat)-10.5)):half+23,q=at(c,side*w,0);return [q[0],ground(q[0],q[2])+.02,q[2]];});}),mats.grass,'land');
 return root;
}
