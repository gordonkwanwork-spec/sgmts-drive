import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {fromHK} from './alignment.js';
import {A10_DECK_OPENINGS,A10_LIFT_Z,A10_STAIR_OPENING,CHUNG_FU_FOOTBRIDGE} from './chung-fu-tile.js';
import {PHASE2_A9_PLATFORMS,PHASE2_A9_PODIUM} from './phase2-alignment.js';

const mat=(color,roughness=.8,metalness=0)=>new T.MeshStandardMaterial({color,roughness,metalness});
const concrete=mat(0xc5bfad),paving=mat(0xa9afac),cladding=mat(0xd9dedc,.47,.26);
const roof=mat(0xe5e8e6,.43,.27),metal=mat(0x637376,.44,.65),dark=mat(0x2b3e41);
const tactile=mat(0xe4bb41),wood=mat(0xaa8159),glazing=mat(0x66909c,.31,.36);
const pillarBase=mat(0x626b69),facade=mat(0xc0b9a6),shadow=mat(0x334649);
const stairConcrete=mat(0xd4d6d0),escalatorSteel=mat(0xa6b4b7,.45,.66);
const towerWhite=mat(0xe5e6e1),towerGlass=new T.MeshStandardMaterial({color:0x89b9be,roughness:.28,transparent:true,opacity:.38,depthWrite:false});
const lamp=new T.MeshStandardMaterial({color:0xffedcc,emissive:0xffedcc,emissiveIntensity:.22});
concrete.userData.castStone=paving.userData.castStone=true;
const floor=.32;
const stationTitle=st=>st.nameZh===st.id?st.id+'站':st.nameZh||st.zh;
const stationName=st=>st.nameEn===st.id?st.id+' Station':st.nameEn||st.name;

function stationBuilder(st,location,terrainHeight){
 const root=new T.Group(),pieces=new Map(),walkSurfaces=[],accent=mat({A8:0x38629a,A9:0xb65436,A10:0x527a66}[st.id]);
 root.name=st.id+' '+st.name;
 root.position.set(location.x,location.y,location.z);
 root.rotation.y=location.heading;
 const slopes=[],rainRoofs=[];
 const c=Math.cos(location.heading),s=Math.sin(location.heading);
 const world=(x,z)=>({x:location.x+c*x+s*z,z:location.z-s*x+c*z});
 function terrain(x,z){
  const p=world(x,z);return (terrainHeight?.(p.x,p.z)??location.groundY)-location.y;
 }
 function groundAt(x,z,guessY){
  const dx=x-location.x,dz=z-location.z,u=c*dx-s*dz,v=s*dx+c*dz;
  let top=null;
  for(const [cx,cz,halfW,halfD,y] of walkSurfaces){
   if(Math.abs(u-cx)<=halfW+1e-6&&Math.abs(v-cz)<=halfD+1e-6&&
      (!Number.isFinite(guessY)||y<=guessY+.25)&&(top===null||y>top))top=y;
  }
  for(const {x,z,w,d,y0,y1,alongX,sign} of slopes){
   if(Math.abs(u-x)>w/2||Math.abs(v-z)>d/2)continue;
   const t=.5+sign*(alongX?(u-x)/w:(v-z)/d), y=location.y+T.MathUtils.lerp(y0,y1,t);
   if((!Number.isFinite(guessY)||y<=guessY+.25)&&(top===null||y>top))top=y;
  }
  return top;
 }
 function add(name,material,geometry,castShadow=true){
  // Repeated bay and façade parts share one draw call per material and shadow mode.
  const key=material.id+':'+castShadow;
  if(!pieces.has(key))pieces.set(key,{name,material,geometries:[],castShadow});
  pieces.get(key).geometries.push(geometry);
 }
 function box(name,m,x,y,z,w,h,d,castShadow=true){
  add(name,m,new T.BoxGeometry(w,h,d).translate(x,y,z),castShadow);
  if(st.id==='A10'&&m===roof)coverRain(x,z-d/2,z+d/2,y+h/2,y+h/2,w);
 }
 function landing(name,m,x,y,z,w,h,d){
  box(name,m,x,y-h/2,z,w,h,d);
  walkSurfaces.push([x,z,w/2,d/2,location.y+y]);
 }
 function slope(name,m,x0,z0,x1,z1,y0,y1,width){
  const alongX=x0!==x1,dx=x1-x0,dz=z1-z0,len=Math.hypot(dx,dz),rise=y1-y0;
  const x=(x0+x1)/2,z=(z0+z1)/2,sign=Math.sign(alongX?dx:dz);
  const span=Math.hypot(len,rise),angle=Math.atan2(rise,len)*sign;
  const geo=new T.BoxGeometry(alongX?span:width,.16,alongX?width:span).translate(0,-.08,0);
  if(alongX)geo.rotateZ(angle);else geo.rotateX(-angle);
  add(name,m,geo.translate(x,(y0+y1)/2,z));
  slopes.push({x,z,w:alongX?len:width,d:alongX?width:len,y0,y1,alongX,sign});
 }
 function coverRain(x,z0,z1,y0,y1,width){
  if(z1<z0)[z0,z1,y0,y1]=[z1,z0,y1,y0];
  rainRoofs.push({x,z0,z1,y0,y1,half:width/2});
 }
 function shelter(name,x,z0,z1,y0,y1,width){
  const angle=Math.atan2(y1-y0,z1-z0);
  const cover=new T.BoxGeometry(width,.14,Math.hypot(z1-z0,y1-y0)+.14);
  cover.rotateX(-angle).translate(x,(y0+y1)/2,(z0+z1)/2);
  add(name,roof,cover);
  coverRain(x,z0-.03*Math.sign(z1-z0),z1+.03*Math.sign(z1-z0),y0+.07,y1+.07,width);
 }
 function rail(a,b,r,m=metal){
  const p=new T.Vector3(...a),q=new T.Vector3(...b),d=q.clone().sub(p),mid=p.addScaledVector(d,.5);
  const geo=new T.CylinderGeometry(r,r,d.length(),6);
  geo.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),d.normalize()));
  add('Station handrails',m,geo.translate(...mid.toArray()),false);
 }
 // Vertical faces and ends keep the turned landings flush with the sloping walls.
 function parapet(name,m,x0,z0,x1,z1,y0,y1,thickness=.13,height=1.05){
  const alongX=x0!==x1,len=Math.hypot(x1-x0,z1-z0);
  if(len<.05)return;
  const geometry=new T.BoxGeometry(alongX?len:thickness,height,alongX?thickness:len);
  const points=geometry.attributes.position,sign=Math.sign(alongX?x1-x0:z1-z0);
  for(let i=0;i<points.count;i++){
   const t=.5+sign*(alongX?points.getX(i):points.getZ(i))/len;
   points.setY(i,points.getY(i)+T.MathUtils.lerp(y0,y1,t));
  }
  geometry.computeVertexNormals();
  add(name,m,geometry.translate((x0+x1)/2,height/2,(z0+z1)/2));
 }
 function light(x,y,z,w,d){
  box('Fitted station lights',dark,x,y+.035,z,w+.07,.08,d+.07,false);
  box('Fitted station lights',lamp,x,y-.01,z,w,.024,d,false);
 }
 function sign(x,y,z,heading,w,h,title,subtitle,kind='name'){
  if(typeof document==='undefined') return;
  const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=256;
  const ctx=canvas.getContext('2d');
  ctx.fillStyle='#203139';ctx.fillRect(0,0,1024,256);
  ctx.fillStyle='#'+accent.color.getHexString();ctx.fillRect(0,0,kind==='name'?164:18,256);
  ctx.fillStyle='#f4f8fa';ctx.textAlign='center';ctx.textBaseline='middle';
  if(kind==='name'){ctx.font='bold 100px sans-serif';ctx.fillText(st.id,82,134,145);}
  const center=kind==='name'?596:520,max=kind==='name'?808:965;
  ctx.font='bold 78px "PingFang HK","Microsoft JhengHei",sans-serif';ctx.fillText(title,center,83,max);
  ctx.font='500 51px sans-serif';ctx.fillText(subtitle,center,184,max);
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  const panel=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map,toneMapped:false}));
  panel.name='Station sign · '+title;panel.position.set(x,y,z);panel.rotation.y=heading;root.add(panel);
 }
 function fascia(x,z,heading,d){
  box('Suspended station nameplate',dark,x,2.61,z,.11,.76,d);
  sign(x+Math.sign(heading)*.056,2.61,z,heading,d-.04,.72,stationTitle(st),stationName(st));
  for(const dz of [-.87,.87])rail([x,2.97,z+dz],[x,3.28,z+dz],.018);
 }
 function finish(){
  for(const {name,material,geometries,castShadow} of pieces.values()){
   const mesh=new T.Mesh(mergeGeometries(geometries),material);mesh.name=name;
   mesh.castShadow=castShadow;mesh.receiveShadow=true;root.add(mesh);
   for(const geo of geometries)geo.dispose();
  }
  root.userData={stop:st.id,phase2:true};
  return root;
 }
 function platform(left,right,half,edges){
  const w=right-left,x=(left+right)/2;
  const openings=st.id==='A10'?A10_DECK_OPENINGS:[];
  const slabs=(lo,hi,near,far)=>{
   if(far<=near)return;
   const px=(lo+hi)/2,pz=(near+far)/2,pw=hi-lo,pd=far-near;
   box('Station platform slab',concrete,px,-.235,pz,pw,1.022,pd);
   landing('Platform paving',paving,px,floor,pz,pw,.042,pd);
  };
  let start=-half;
  for(const {near,far,half:gap} of openings){
   slabs(left,right,start,near);
   slabs(left,-gap,near,far);slabs(gap,right,near,far);
   start=far;
  }
  slabs(left,right,start,half);
  for(let z=-half+.5;z<half-.15;z+=1.55){
   if(!openings.some(({near,far})=>z>=near&&z<=far))box('Platform paving joints',concrete,x,.322,z,w-.05,.004,.016,false);
  }
  for(const [edge,inward] of edges){
   box('Platform kerb nosing',cladding,edge+.075*inward,.313,0,.15,.022,2*half);
   box('Tactile warning strip',tactile,edge+.4*inward,.327,0,.41,.026,2*half-.1,false);
   for(const dx of [-.13,0,.13])box('Tactile ribs',tactile,edge+(.4+dx)*inward,.344,0,.025,.009,2*half-.1,false);
   for(const sign of [-1,1]){
    const a=half-5,b=half-.3,ex=edge+.15*inward;
    for(let i=0;i<4;i++){
     const z=sign*(a+(b-a)*i/3);
     rail([ex,floor,z],[ex,1.38,z],.024);
    }
    rail([ex,1.38,sign*a],[ex,1.38,sign*b],.035);
    box('Glazed platform end screen',glazing,ex,.90,sign*(a+b)/2,.033,.70,b-a,false);
   }
  }
 }
 function bench(x,z,back){
  box('Platform seats',wood,x,.81,z,.57,.095,1.9);
  box('Seat back',wood,x+back*.27,1.09,z,.075,.40,1.9);
  for(const dz of [-.69,.69])box('Seat supports',metal,x,.56,z,.09,.43,.09);
 }
 function gate(x,z){
  box('Fare gate',metal,x,.82,z,.22,1,.68);
  box('Fare reader',accent,x,1.35,z-.13,.19,.08,.28);
 }
 function stair(x,z,xDirection,zDirection,yBottom,yTop,steps,width,piers=true){
  const run=steps*.29,rise=(yTop-yBottom)/steps;
  for(let i=0;i<steps;i++){
   const h=rise*(i+1),step=i*.29;
   landing('Station stairs',concrete,x+xDirection*step,yBottom+h,z+zDirection*step,
    xDirection?.29:width,.20,xDirection?width:.29);
   if(piers&&i>0&&i%15===0&&yBottom<0){
    const hPier=h-.28;
    box('Stair support piers',concrete,x+xDirection*step,yBottom+hPier/2,z+zDirection*step,
     xDirection?.52:1.04,hPier,xDirection?1.04:.52);
   }
   box('Stair nosing',tactile,x+xDirection*step,yBottom+h+.006,z+zDirection*step,
    xDirection?.036:width,.012,xDirection?width:.036,false);
  }
  for(const side of [-1,1]){
   const a=[x+zDirection*side*width/2,yBottom+1,z+xDirection*side*width/2];
   const b=[a[0]+xDirection*run,yTop+1,a[2]+zDirection*run];
   if(st.id==='A8'){
    const lo=[a[0]-xDirection*.145,a[2]-zDirection*.145],hi=[b[0]-xDirection*.145,b[2]-zDirection*.145];
    parapet('A8 stair parapets',stairConcrete,...lo,...hi,yBottom-.14,yTop-.14,.13,1.22);
    rail([lo[0],yBottom+1.09,lo[1]],[hi[0],yTop+1.09,hi[1]],.038);
    continue;
   }
   rail(a,b,.037);
   rail([a[0],a[1]-1.18,a[2]],[b[0],b[1]-1.18,b[2]],.12,concrete);
   for(let i=0;i<=steps;i+=3){
    const t=i/steps,pos=a.map((v,k)=>T.MathUtils.lerp(v,b[k],t));
    rail([pos[0],pos[1]-1,pos[2]],pos,.026);
   }
  }
  return run-.145;
 }
 function lift(x,z,bottom,top,lifts,platformLift=false){
  const half=1.31,cap=top+2.83,h=cap-bottom;
  for(const side of [-1,1]){
   box('Chung Fu lift side glass',towerGlass,x+side*half,bottom+h/2,z,.065,h,2*half);
   for(const end of [-1,1])box('Chung Fu lift mullions',metal,x+side*half,bottom+h/2,z+end*half,.095,h,.095);
  }
  box('Chung Fu lift headhouse',accent,x,cap,z,2.76,.21,2.76);
  const levels=platformLift?[
   [bottom,-1,'大堂','CONCOURSE','Concourse / 大堂'],
   [top,-1,'月台','PLATFORM','Platform / 月台']
  ]:[
   [bottom,-1,'地面','STREET','Street level / 地面'],
   [top,-1,'大堂','CONCOURSE','Concourse / 大堂']
  ];
  const leaves=levels.map(([level,direction,zh,en])=>{
   const face=z+direction*half,heading=direction<0?Math.PI:0;
   for(const side of [-1,1])box('Chung Fu lift jambs',cladding,x+side*.99,level+1.34,face,.64,2.68,.11);
   box('Chung Fu lift header',cladding,x,level+2.47,face,2.62,.46,.11);
   sign(x,level+2.48,face+direction*.065,heading,1.52,.29,zh,en,'direction');
   box('Chung Fu lift call button',accent,x+.9,level+1.06,face+direction*.075,.17,.26,.075);
   return [-1,1].map(side=>{
    const door=new T.Mesh(new T.BoxGeometry(.67,2.22,.072),metal);
    door.name='Chung Fu lift sliding door';door.position.set(x+side*.34,level+1.11,face);
    root.add(door);return door;
   });
  });
  for(const direction of [-1,1]){
   const face=z+direction*half;
   let next=bottom;
   for(const [level,doorDirection] of levels){
    if(direction!==doorDirection)continue;
    if(level>next)box('Chung Fu lift shaft wall',cladding,x,(level+next)/2,face,2.61,level-next,.10);
    next=level+2.72;
   }
   if(cap>next)box('Chung Fu lift shaft wall',cladding,x,(cap+next)/2,face,2.61,cap-next,.10);
  }
  const car=new T.Mesh(new T.BoxGeometry(2.50,.14,2.50),paving);
  car.name='Chung Fu lift cabin floor';car.position.set(x,bottom-.07,z);root.add(car);
  const landings=levels.map(([level,direction,,,label],i)=>({
   ...world(x,z+direction*(half+.86)),y:location.y+level,label,door:i
  }));
  lifts.push({id:'A10',base:location.y+bottom,car:world(x,z),landings,destinations:[1,0],
   pose(y,from=-1,to=-1,origin=0,destination=0){
    car.position.y=y-location.y-.07;car.updateMatrix();car.updateMatrixWorld(true);
    leaves.forEach((doors,i)=>doors.forEach((door,k)=>{
     const gap=i===from?origin:i===to?destination:0;
     door.position.x=x+(k?1:-1)*(.34+.67*gap);door.updateMatrix();door.updateMatrixWorld(true);
    }));
   }});
 }
 function canopy(edge,inward,w,half,island){
  const front=edge+inward*.5,back=edge+inward*(w-(island? .015:.17));
  const profile=[{x:front,y:3.27}];
  for(let i=0;i<=8;i++){
   const a=Math.PI/2*(1-i/8);
   profile.push({x:back+inward*(.60*Math.cos(a)-.60),y:2.45+.6*Math.sin(a)});
  }
  function shell(z0,z1,wall,m,trim=0){
   const cross=wall?[...profile,{x:back,y:floor}]:profile;
   const outside=cross.map(({x,y},i)=>i===0?[x,y+.2+trim]:[x+inward*(.15+trim),y+(y>2.45?.13+trim:0)]);
   const coords=[...cross.map(({x,y},i)=>[x-(i===0?0:inward*trim*.72),y-(y>floor?trim:0)]),...outside.reverse()];
   const shape=new T.Shape(coords.map(p=>new T.Vector2(...p)));
   const geo=new T.ExtrudeGeometry(shape,{depth:z1-z0,bevelEnabled:false}).translate(0,0,z0);
   geo.setIndex(Array.from({length:geo.attributes.position.count},(_,i)=>i));
   add('Curved aluminium canopy and cladding',m,geo);
  }
  const first=-half+(island?0:2),last=-first,span=last-first,bays=Math.round(span/5),step=span/bays;
  for(let i=0;i<bays;i++){
   const start=first+i*step,end=start+step,z=(start+end)/2;
   const access=!island&&(i<2||i>=bays-2),open=island||access||i%3===2;
   shell(start,end, !open,roof);
   if(i>0)shell(start-.012,start+.168,!open,i%3===0?accent:cladding,.045);
   if(access&&(i===0||i===bays-1))box('Elevated station access columns',metal,back-.06*inward,1.41,i===0?start+.2:end-.2,.12,2.18,.14);
   if(!island&&!access&&open){
    box('Low glazed shelter panel',glazing,back, .82,z,.12,.98,step-.18,false);
    box('Glazed shelter top rail',metal,back,1.33,z,.10,.06,step-.14,false);
   }
   if(!island&&!open){
    for(const y of [.98,1.59,2.17])box('Aluminium joint',cladding,back-.028*inward,y,z,.019,.02,step-.06,false);
    if(i>0&&i<bays-1)sign(back-.05*inward,1.85,z,-inward*Math.PI/2,2.4,.69,'智慧綠色集體運輸系統','SMART AND GREEN MASS TRANSIT','direction');
   }
   light(edge+inward*w*.59,3.13,z,.17,1.55);
  }
  shell(first-.018,first+.362,false,accent,.12);
  shell(last-.362,last+.018,false,accent,.12);
  box('Continuous station-colour fascia',accent,front,3.37,(first+last)/2,.065,.18,span);
  return {first:first+2*step,last:last-2*step};
 }
 return {root,accent,box,rail,parapet,light,sign,fascia,finish,platform,bench,gate,stair,lift,canopy,landing,slope,shelter,rainRoofs,coverRain,terrain,groundAt,world,walkSurfaces};
}

function a8Access(b,outer,side,z,lifts){
 const {root,box,rail,parapet,sign,light,stair,landing,terrain,world,accent}=b;
 const end=Math.sign(z),shaftX=side*(outer+1.69),bottom=terrain(shaftX,z)+.12;
 const cap=floor+3.86,front=shaftX-side*1.33,bridgeX=outer-.72;
 const apronWidth=9.5,apronDepth=9.6;
 landing('A8 street entrance apron',paving,side*(outer+apronWidth/2-.9),bottom,z,apronWidth,.22,apronDepth);
 landing('A8 lift platform landing',paving,side*(bridgeX+outer+.43)/2,floor,z,outer+.43-bridgeX,.34,2.8);
 const spineHeight=cap-bottom;
 box('A8 white lift core',towerWhite,shaftX+side*1.25,bottom+spineHeight/2,z,.20,spineHeight,2.9);
 for(const edge of [-1,1]){
  box('A8 white lift core',towerWhite,shaftX,bottom+spineHeight/2,z+edge*1.36,2.69,spineHeight,.18);
  for(let y=bottom+1.65;y<cap-.9;y+=2.4)box('A8 dark lift windows',shadow,shaftX,y,z+edge*1.46,1.21,1.57,.043,false);
  box('A8 lift door jambs',towerWhite,front,bottom+spineHeight/2,z+edge*.99,.18,spineHeight,.71);
 }
 box('A8 lift headhouse',towerWhite,shaftX,cap-.13,z,2.84,.26,3.02);
 for(const [lo,hi] of [[bottom+2.25,floor],[floor+2.25,cap]]){
  box('A8 lift core panels',towerWhite,front,(lo+hi)/2,z,.18,hi-lo,1.38);
 }
 for(let y=bottom+.4;y<cap-.3;y+=.21)box('A8 lift core ventilation fins',metal,shaftX+side*1.37,y,z,.064,.047,.96,false);
 const slides=[bottom,floor].map(y=>{
  box('A8 stainless lift surrounds',metal,front-side*.115,y+2.24,z,.067,.09,1.53,false);
  sign(front-side*.13,y+2.49,z,-side*Math.PI/2,1.4,.33,'升降機','LIFT','direction');
  box('A8 lift call button',accent,front-side*.136,y+1.04,z+.84,.055,.24,.13,false);
  light(front-side*.4,y+2.61,z,.16,.88);
  return [-1,1].map(k=>{
   const leaf=new T.Mesh(new T.BoxGeometry(.065,2.21,.66),metal);leaf.name='A8 lift sliding door';
   leaf.position.set(front+.025*side,y+1.11,z+k*.335);root.add(leaf);return leaf;
  });
 });
 const cab=new T.Mesh(new T.BoxGeometry(2.52,.14,2.53),paving);cab.name='A8 lift cabin floor';
 cab.position.set(shaftX,bottom-.071,z);root.add(cab);
 const base=root.position.y+bottom,deck=root.position.y+floor;
 const waiting=world(side*(outer-.43),z);
 lifts.push({id:'A8',base,deck,street:waiting,bridge:waiting,car:world(shaftX,z),pose(y,street=0,platform=0){
  cab.position.y=y-root.position.y-.071;cab.updateMatrix();cab.updateMatrixWorld(true);
  slides.forEach((pair,i)=>pair.forEach((leaf,k)=>{
   leaf.position.z=z+(k?1:-1)*(.335+.68*(i?platform:street));leaf.updateMatrix();leaf.updateMatrixWorld(true);
  }));
 }});
 for(const y of [bottom,floor]){
  box('A8 lift entrance canopy',towerWhite,front-side*.76,y+2.77,z,1.68,.17,2.8);
  box('A8 lift entrance fascia',accent,front-side*1.59,y+2.73,z,.075,.16,2.8,false);
 }
 const openings=[[z-1.29,z+1.29]];

 const flightWidth=1.82,innerX=side*(outer+4.16),outerX=side*(outer+6.12),cross=(innerX+outerX)/2;
 const steps=Math.ceil((floor-bottom)/(.17*4)),halfRun=steps*.29/2,depth=1.82;
 const stairStart=z-end*(halfRun-.145),stairEnd=z+end*(halfRun-.145);
 const turnZ=z+end*(halfRun+depth/2),exitZ=z-end*(halfRun+depth/2);
 const towerW=Math.abs(outerX-innerX)+flightWidth;
 const level=i=>bottom+(floor-bottom)*i/4;
 for(let i=0;i<4;i++){
  const out=i%2===1,y=level(i+1),landingZ=out?exitZ:turnZ;
  stair(out?outerX:innerX,out?stairEnd:stairStart,0,out?-end:end,level(i),y,steps,flightWidth,false);
  landing('A8 stair tower landings',towerWhite,cross,y,landingZ,towerW,.29,depth);
  const guardZ=landingZ+(out?-end:end)*(depth/2-.07);
  parapet('A8 stair parapets',stairConcrete,cross-towerW/2,guardZ,cross+towerW/2,guardZ,y,y);
  rail([cross-towerW/2,y+1.17,guardZ],[cross+towerW/2,y+1.17,guardZ],.035);
  for(const edge of [outerX+side*flightWidth/2,...(i<3?[innerX-side*flightWidth/2]:[])]){
   parapet('A8 stair parapets',stairConcrete,edge,landingZ-depth/2,edge,landingZ+depth/2,y,y);
  }
  light(cross,y+2.10,landingZ,.87,.13);
 }
 const endX=outer+6.12+flightWidth/2,linkW=endX-bridgeX,linkX=side*(endX+bridgeX)/2;
 landing('A8 stair tower platform link',paving,linkX,floor,exitZ,linkW,.34,depth);
 for(const edge of [-1,1]){
  const guardZ=exitZ+edge*(depth/2-.045),endOfRail=edge===end?side*(outer+6.12-flightWidth/2):side*(endX-.04);
  parapet('A8 stair parapets',stairConcrete,side*(outer+.03),guardZ,endOfRail,guardZ,floor,floor);
  rail([side*(outer+.03),floor+1.08,guardZ],[endOfRail,floor+1.08,guardZ],.036);
 }
 const towerTop=floor+2.94,towerDepth=halfRun+depth;
 for(const sx of [-1,1])for(const sz of [-1,1]){
  box('A8 stair tower white frame',towerWhite,cross+sx*(towerW/2+.08),(bottom+towerTop)/2,z+sz*(towerDepth-.08),.22,towerTop-bottom,.22);
 }
 box('A8 stair tower flat roof',towerWhite,cross,towerTop,z,towerW+.56,.27,2*towerDepth+.5);
 box('A8 entrance shelter',towerGlass,innerX,bottom+2.86,exitZ-end*.78,2.18,.09,2.65,false);
 sign(innerX,bottom+2.56,exitZ-end*1.83,end===1?Math.PI:0,1.72,.46,'出入口','STATION ENTRANCE','direction');
 openings.push([exitZ-depth/2,exitZ+depth/2]);
 return openings;
}

function a8EscalatorAccess(b,outer,side,top){
 const {root,box,rail,parapet,sign,landing,slope,stair,shelter,terrain,world,accent}=b;
 const frame=(x,y,z)=>[side*x,y,side*z];
 const count=64,tread=.29,run=count*tread,bottom=top+run;
 const stairX=outer+1.09,escalatorX=outer+2.98,base=terrain(side*stairX,side*(bottom+1))+.13;
 const left=outer-.85,right=outer+4.14,centre=(left+right)/2,width=right-left;
 const roofCentre=outer+2.05,roofWidth=4.15,headroom=2.8;
 landing('A8 street access landing',paving,...frame(roofCentre,base,bottom+1.12),roofWidth,.24,2.24);
 landing('A8 escalator platform landing',paving,...frame(centre,floor,top-1.21),width,.32,2.42);
 stair(side*stairX,side*(bottom-tread/2),0,-side,base,floor,count,1.82,false);
 slope('A8 stair stringer',cladding,side*stairX,side*bottom,side*stairX,side*top,base-.14,floor-.14,1.75);
 slope('A8 escalator bed',shadow,side*escalatorX,side*bottom,side*escalatorX,side*top,base,floor,1.32);
 shelter('A8 inclined access canopy',side*roofCentre,side*bottom,side*top,base+headroom,floor+headroom,roofWidth);
 shelter('A8 street landing canopy',side*roofCentre,side*bottom,side*(bottom+2.24),base+headroom,base+headroom,roofWidth);
 shelter('A8 platform landing canopy',side*centre,side*(top-2.42),side*top,floor+headroom,floor+headroom,width);
 for(const x of [roofCentre-roofWidth/2+.10,roofCentre+roofWidth/2-.10]){
  for(const t of [.12,.38,.64,.9]){
   const z=bottom-run*t,y=T.MathUtils.lerp(base,floor,t);
   box('A8 access canopy posts',accent,...frame(x,y+(headroom-.06)/2,z),.12,headroom-.06,.12);
  }
  for(const [z,y] of [[bottom+.9,base],[top-2.29,floor]]){
   box('A8 landing canopy posts',accent,...frame(x,y+(headroom-.06)/2,z),.12,headroom-.06,.12);
  }
  rail(frame(x,base+headroom-.16,bottom),frame(x,floor+headroom-.16,top),.095,accent);
  rail(frame(x,base-.10,bottom),frame(x,floor-.10,top),.14,cladding);
 }
 for(const t of [.35,.72,.94]){
  const z=bottom-run*t,ground=terrain(side*roofCentre,side*z),bearing=T.MathUtils.lerp(base,floor,t)-.27;
  const h=bearing-ground;
  if(h>0)box('A8 access pier',concrete,...frame(roofCentre,ground+h/2,z),.68,h,.68);
  box('A8 access bearing beam',concrete,...frame(roofCentre,bearing+.08,z),roofWidth,.24,.56);
 }
 const handrailMap=new T.DataTexture(Uint8Array.from([
  44,44,44,255, 66,66,66,255, 51,51,51,255, 43,43,43,255,
  40,40,40,255, 40,40,40,255, 40,40,40,255, 40,40,40,255
 ]),8,1);
 handrailMap.colorSpace=T.SRGBColorSpace;
 handrailMap.wrapS=T.RepeatWrapping;
 handrailMap.magFilter=T.LinearFilter;
 handrailMap.minFilter=T.LinearMipmapLinearFilter;
 handrailMap.generateMipmaps=true;
 handrailMap.needsUpdate=true;
 const rubber=new T.MeshStandardMaterial({map:handrailMap,roughness:.68});
 for(const x of [escalatorX-.75,escalatorX+.75]){
  parapet('A8 stainless escalator sides',escalatorSteel,side*x,side*bottom,side*x,side*top,base-.14,floor-.14,.20,1.08);
  const point=(y,z)=>new T.Vector3(...frame(x,y,z));
  const low=point(base+.98,bottom-.28),high=point(floor+.98,top+.28);
  const highReturn=point(floor+.65,top+.29),lowReturn=point(base+.65,bottom-.29);
  const path=new T.CurvePath();
  path.add(new T.LineCurve3(low,high));
  path.add(new T.CubicBezierCurve3(high,point(floor+1.17,top-.28),point(floor+.54,top-.34),highReturn));
  path.add(new T.LineCurve3(highReturn,lowReturn));
  path.add(new T.CubicBezierCurve3(lowReturn,point(base+.54,bottom+.34),point(base+1.17,bottom+.28),low));
  handrailMap.repeat.x=Math.round(path.getLength()/.36);
  const belt=new T.Mesh(new T.TubeGeometry(path,128,.069,10,true),rubber);
  belt.name='A8 moving escalator handrail';root.add(belt);
 }
 function landingGuard(x0,z0,x1,z1,y){
  parapet('A8 stair parapets',stairConcrete,side*x0,side*z0,side*x1,side*z1,y,y);
  rail(frame(x0,y+1.08,z0),frame(x1,y+1.08,z1),.036);
 }
 landingGuard(left,top-2.42,right,top-2.42,floor);
 landingGuard(left,top,stairX-.91,top,floor);
 landingGuard(escalatorX+.85,top,right,top,floor);
 landingGuard(right,top-2.42,right,top,floor);
 for(const x of [roofCentre-roofWidth/2,roofCentre+roofWidth/2])landingGuard(x,bottom,x,bottom+2.24,base);
 sign(...frame(roofCentre,base+2.34,bottom+2.21),side===1?0:Math.PI,2.75,.36,'上行扶手電梯及樓梯','UP ESCALATOR AND STAIRS','direction');

 const treads=new T.InstancedMesh(new T.BoxGeometry(1.27,.085,tread-.014),metal,count);
 treads.name='A8 uphill escalator step guidance'+(side===1?'':' · opposite');treads.frustumCulled=false;root.add(treads);
 const matrix=new T.Matrix4(),speed=.46,start=world(side*escalatorX,side*bottom),end=world(side*escalatorX,side*top);
 const axis={x:(end.x-start.x)/run,z:(end.z-start.z)/run};
 const escalator={
  animate(time){
   const shift=(time*speed)%tread;
   handrailMap.offset.x=-(time*speed/.36)%1;
   for(let i=0;i<count;i++){
    const distance=i*tread+shift,z=bottom-distance;
    const y=T.MathUtils.lerp(base,floor,distance/run)+.046;
    treads.setMatrixAt(i,matrix.makeTranslation(...frame(escalatorX,y,z)));
   }
   treads.instanceMatrix.needsUpdate=true;
  },
  at(p){
   const dx=p.x-start.x,dz=p.z-start.z,distance=dx*axis.x+dz*axis.z;
   if(distance<0||distance>=run||Math.abs(dx*axis.z-dz*axis.x)>.51)return null;
   const y=root.position.y+T.MathUtils.lerp(base,floor,distance/run);
   return Math.abs(p.y-y)<.25?{x:axis.x*speed,z:axis.z*speed}:null;
  }
 };
 escalator.animate(0);
 (b.escalators??=[]).push(escalator);
 return [[side*(top-2.42),side*top].sort((a,b)=>a-b)];
}

function a8PlatformGuards({box,rail},side,edge,outer,half,canopy,openings){
 function guard(x0,z0,x1,z1){
  const length=Math.hypot(x1-x0,z1-z0);
  if(length<.05)return;
  const bays=Math.ceil(length/1.42);
  rail([x0,floor+1.13,z0],[x1,floor+1.13,z1],.035);
  for(let i=0;i<=bays;i++){
   const x=T.MathUtils.lerp(x0,x1,i/bays),z=T.MathUtils.lerp(z0,z1,i/bays);
   rail([x,floor,z],[x,floor+1.13,z],.031);
  }
  box('A8 glazed platform guards',towerGlass,(x0+x1)/2,floor+.59,(z0+z1)/2,
   x0===x1?.045:length,.88,z0===z1?.045:length,false);
 }
 const x=side*(outer-.075);
 for(const end of [-1,1])guard(side*(edge+.14),end*(half-.22),x,end*(half-.22));
 for(const [start,end] of [[-half+.22,canopy.first],[canopy.last,half-.22]]){
  let cursor=start;
  for(const [a,b] of openings){
   if(b<=cursor||a>=end)continue;
   guard(x,cursor,x,Math.max(cursor,a));cursor=b;
  }
  guard(x,cursor,x,end);
 }
}

function a8Station(b,st,lifts){
 const {fascia,platform,bench,gate,canopy}=b;
 const edge=st.platformEdge,w=st.width,half=st.footprintLength/2,outer=edge+w;
 for(const side of [-1,1]){
  platform(side>0?edge:-outer,side>0?outer:-edge,half,[[side*edge,side]]);
  const roof=canopy(side*edge,side,w,half,false);
  const tower=a8Access(b,outer,side,side*(half-7.5),lifts);
  const entry=a8EscalatorAccess(b,outer,side,7.5-half);
  a8PlatformGuards(b,side,edge,outer,half,roof,[...tower,...entry].sort((a,b)=>a[0]-b[0]));
  for(const z of [-27,-12,8,25])bench(side*(outer-.98),z,side);
  for(const end of [-1,1])for(const dx of [.95,2.04,3.15])gate(side*(edge+dx),end*30.5);
  for(const z of [-26,0,26])fascia(side*(edge+1.08),z,-side*Math.PI/2,2.65);
 }
}

const GROUND_FLOOR=-.06;// A9: paving under the podium, just below the carriageways that cross it
function a9Station(b,st,lights){
 const {box,rail,sign,platform,bench,light,landing,slope,terrain,accent}=b;
 const half=st.footprintLength/2;
 for(const {number,line,side,edge,back} of PHASE2_A9_PLATFORMS){
  platform(Math.min(edge,back),Math.max(edge,back),half,[[edge,side]]);
  for(let z=-half+3;z<=half-3;z+=8){
   const x=back-side*.53;
   box('Podium structural columns',concrete,x,2.65,z,1.02,5.3,1.02);
   box('Tiled column bases',pillarBase,x,.91,z,1.07,1.82,1.07);
   box('Platform colour band',accent,x,2.16,z,1.09,.25,1.09);
  }
  const x=(edge+back)/2;
  for(let z=-half+1;z<half;z+=6)light(x,4.02,z,.24,3.9);
  for(const z of [-27,-12,8,25])bench(back-side*.98,z,side);
  for(const end of [-1,1]){
   const z=end*(half+6);
   slope('Platform access ramp',paving,x,end*half,x,z,floor,GROUND_FLOOR,2.35);
  }
  for(const z of [-26,0,26]){
   box('Suspended interchange nameplate',dark,x,2.73,z,.12,.79,3.35);
   rail([x,3.12,z-.95],[x,4.58,z-.95],.025);
   rail([x,3.12,z+.95],[x,4.58,z+.95],.025);
   for(const face of [-1,1]){
    sign(x+face*.061,2.73,z,face*Math.PI/2,3.31,.75,
     `${line} 號線 · ${number} 號月台`,`LINE ${line} · PLATFORM ${number}`,'direction');
   }
  }
 }
 const concourseLeft=PHASE2_A9_PLATFORMS[1].back,concourseRight=PHASE2_A9_PLATFORMS[2].back;
 landing('Open interchange concourse',paving,(concourseLeft+concourseRight)/2,floor,0,concourseRight-concourseLeft,1.05,2*half);
 const {left,right,north,south}=PHASE2_A9_PODIUM;
 const length=north-south,width=right-left,xMid=(left+right)/2,zMid=(north+south)/2;
 landing('Interchange ground floor',paving,xMid,GROUND_FLOOR,zMid,width+1.4,.62,length+1.4);
 box('Residential podium — continuous station soffit',concrete,xMid,5.84,zMid,width,1.02,length);
 // Tie the visible soffit ribs to the existing column bays. These are batched
 // with the slab, with the full carriageway clearance below the haunches.
 for(let z=-half+3;z<=half-3;z+=8){
  box('Soffit transverse rib',concrete,xMid,5.17,z,width,.34,.48);
  for(const {back,side} of PHASE2_A9_PLATFORMS){
   const x=back-side*.53;
   box('Column capital',concrete,x,4.93,z,1.66,.30,1.66);
   box('Bearing reveal',pillarBase,x,4.76,z,1.23,.055,1.23);
  }
 }
 for(const {edge,back} of PHASE2_A9_PLATFORMS){
  const mid=(edge+back)/2;
  box('Platform service duct',metal,mid,4.8,0,.48,.30,half*2);
  for(let z=-half+1;z<half;z+=6)box('Fixture bracket',metal,mid,4.38,z,.07,.56,.08);
 }
 box('Podium upper level',facade,xMid,7.8,zMid,width,3.32,length);
 box('Podium plant deck coping',cladding,xMid,9.58,zMid,width+.29,.31,length+.31);
 for(const end of [-1,1]){
  const z=zMid+end*(length/2+.14);
  box('Entrance colour band across soffit',accent,xMid,5.36,z,width,.47,.24);
  sign(xMid,5.9,z+end*.128,end===1?0:Math.PI,4.9,1.24,stationTitle(st),stationName(st));
  for(const side of [-1,1]){
   const x=xMid+side*(width/2-1.5);
   box('Street entrance columns',facade,x,2.75,z-end*.3,1.36,5.5,1.24);
   box('Column protection',pillarBase,x,.53,z-end*.3,1.42,1.06,1.29);
   sign(x,3,z+end*.34,end===1?0:Math.PI,1.3,.36,'公共運輸交匯處','PUBLIC TRANSPORT INTERCHANGE','direction');
  }
 }
 for(const side of [-1,1]){
  const x=xMid+side*(width/2+.04);
  for(let z=south+4;z<north-3;z+=3.8){
   box('Podium louvres',shadow,x,7.52,z,.10,1.48,2.85,false);
   for(let i=0;i<6;i++)box('Louvre slats',metal,x+side*.045,6.89+i*.24,z,.12,.061,2.85,false);
  }
  for(let z=south+12;z<north-4;z+=12){
   box('A9 perimeter columns',concrete,x-side*1.15,2.55,z,.85,5.3,.85);
  }

 }
 // Two slim housing wings rest on the full-span podium and share its refuge deck.
 for(const [x,z,count] of [[-5.4,-25,17],[4.9,24,21]]){
  const tw=22,td=18,base=9.74,storey=2.81,top=base+count*storey;
  box('Residential tower',facade,x,(base+top)/2,z,tw,top-base,td);
  box('Service penthouse',concrete,x,top+1.18,z,tw*.57,2.36,td*.55);
  for(let f=0;f<count;f++){
   const y=base+(f+.58)*storey;
   for(const side of [-1,1]){
    for(let i=0;i<7;i++){
     const dx=(i-3)*2.87,fx=x+dx;
     const bay=i===1||i===5,front=td/2+(bay?.41:0);
     if(bay) box('Residential bay projections',cladding,fx,y,z+side*(td/2+.18),2.43,2.46,.46,false);
     box('Punched residential glazing',(f+i)%5===0?glazing:shadow,fx,y+.12,z+side*(front+.022),1.65,1.35,.041,false);
     box('Glazing mullions',metal,fx,y+.12,z+side*(front+.05),.046,1.35,.052,false);
     box('Air conditioner racks',cladding,fx+.51,y-.73,z+side*(front+.21),.64,.33,.51,false);
    }
    for(let i=-2;i<=2;i++){
     box('Side-window glazing',glazing,x+side*(tw/2+.027),y,z+i*2.88,.054,1.28,1.65,false);
    }
   }
  }
 }
 for(const x of [4,38])for(const z of [-21,21]){
  const fixture=new T.PointLight(0xffecd0,105,27,2);
  fixture.position.set(x,4.0,z);fixture.userData.daylight=true;b.root.add(fixture);lights.push(fixture);
 }
}

function islandStation(b,st,location,lifts){
 const {box,rail,sign,fascia,platform,bench,lift,stair,canopy,accent,landing,slope,shelter,terrain,walkSurfaces}=b;
 const edge=st.platformEdge,half=st.footprintLength/2;
 platform(-edge,edge,half,[[-edge,1],[edge,-1]]);
 for(const side of [-1,1]){
  canopy(side*edge,-side,edge,half,true);
  for(const z of [-22,9,25])bench(side*.77,z,-side);
  for(const z of [-23,0,23])fascia(side*(edge-1.04),z,side*Math.PI/2,2.5);
 }
 const supportSpan=2*(half-3),supportBays=Math.ceil(supportSpan/5.4);
 for(let i=0;i<=supportBays;i++){
  const z=3-half+supportSpan*i/supportBays;
  if(A10_DECK_OPENINGS.some(({near,far})=>z>=near-.6&&z<=far+.6))continue;
  box('Island canopy spine',accent,0,1.58,z,.30,2.51,.39);
  box('Island column plinth',concrete,0,.49,z,.57,.34,.57);
  box('Island canopy crosshead',metal,0,2.91,z,1.67,.14,.23);
 }

 const bridge=CHUNG_FU_FOOTBRIDGE;
 const xAt=n=>fromHK(0,n).z-location.z,zAt=e=>location.x-fromHK(e,0).x;
 const deck=bridge.y-location.y,bridgeZ=location.x-bridge.x;
 function guard(x0,z0,x1,z1,y){
  const len=Math.hypot(x1-x0,z1-z0);
  for(let i=0;i<=Math.ceil(len/2.4);i++){
   const t=i/Math.ceil(len/2.4),x=T.MathUtils.lerp(x0,x1,t),z=T.MathUtils.lerp(z0,z1,t);
   rail([x,y,z],[x,y+1.12,z],.034);
  }
  rail([x0,y+1.12,z0],[x1,y+1.12,z1],.046);
  box('Chung Fu balustrade',towerGlass,(x0+x1)/2,y+.55,(z0+z1)/2,x0===x1?.055:len,1.06,z0===z1?.055:len,false);
 }
 function truss(x0,z0,x1,z1,width){
  const alongX=z0===z1,len=Math.hypot(x1-x0,z1-z0),bays=Math.ceil(len/4.2);
  const x=(x0+x1)/2,z=(z0+z1)/2,w=alongX?len:width,d=alongX?width:len;
  landing('Chung Fu truss footbridge deck',paving,x,deck,z,w,.30,d);
  box('Chung Fu truss roof',roof,x,deck+2.75,z,w+.16,.13,d+.16);
  for(const side of [-1,1]){
   const along=t=>[T.MathUtils.lerp(x0,x1,t)+(alongX?0:width/2*side),T.MathUtils.lerp(z0,z1,t)+(alongX?width/2*side:0)];
   const [ax,az]=along(0),[bx,bz]=along(1);
   guard(ax,az,bx,bz,deck);
   rail([ax,deck+.15,az],[bx,deck+.15,bz],.095,cladding);
   rail([ax,deck+2.60,az],[bx,deck+2.60,bz],.095,cladding);
   for(let i=0;i<bays;i++){
    const [a,c]=along(i/bays),[b,d]=along((i+1)/bays);
    rail([a,deck+(i%2?.17:2.60),c],[b,deck+(i%2?2.60:.17),d],.095,cladding);
    rail([a,deck+.12,c],[a,deck+2.62,c],.058,cladding);
   }
   rail([bx,deck+.12,bz],[bx,deck+2.62,bz],.058,cladding);
  }
 }
 function support(x,z){
  const base=terrain(x,z),h=deck-.29-base;
  box('Footbridge landing column',concrete,x,base+h/2,z,.65,h,.65);
 }
 function flight(x,start,dir,low,high,width){
  const count=Math.ceil((high-low)/.17);
  stair(x,start,0,dir,low,high,count,width,false);
  const end=start+dir*(count-1)*.29;
  for(const side of [-1,1]){
   const edge=x+side*(width/2-.13);
   rail([edge,low-.23,start],[edge,high-.23,end],.12,cladding);
  }
  return end;
 }

 // The lower concourse is directly under the island, level with the LandsD bridge.
 const lo=-42,hi=7,wall=3.15,shaft=A10_DECK_OPENINGS[0];
 for(const [l,r,a,b] of [
  [-wall,wall,lo,shaft.near],[-wall,-shaft.half,shaft.near,shaft.far],
  [shaft.half,wall,shaft.near,shaft.far],[-wall,wall,shaft.far,hi]
 ])landing('Chung Fu lower concourse',paving,(l+r)/2,deck,(a+b)/2,r-l,.39,b-a);
 for(const side of [-1,1]){
  guard(side*wall,lo,side*wall,hi,deck);
  guard(side*1.28,lo,side*wall,lo,deck);
 }
 const stairGap=A10_STAIR_OPENING;
 // The open end of the platform stair faces the west end of the island.
 const topStep=stairGap.far+.01,count=Math.ceil((floor-deck)/.17);
 const lowStep=topStep-(count-1)*.29;
 const canopyY=deck+2.75,roofEdge=3.275,postX=3.01;
 const openings=[
  {near:A10_LIFT_Z-1.55,far:A10_LIFT_Z+1.55,half:1.55},
  {near:lowStep-.50,far:topStep+.45,half:1.16}
 ];
 function canopyPanel(left,right,near,far){
  box('Lower concourse canopy',roof,(left+right)/2,canopyY,(near+far)/2,right-left,.14,far-near);
 }
 let start=lo;
 for(const {near,far,half:openingHalf} of openings){
  canopyPanel(-roofEdge,roofEdge,start,near);
  canopyPanel(-roofEdge,-openingHalf,near,far);
  canopyPanel(openingHalf,roofEdge,near,far);
  start=far;
 }
 canopyPanel(-roofEdge,roofEdge,start,hi);
 const beamY=canopyY-.15,postHeight=beamY+.08-deck;
 for(const side of [-1,1]){
  box('Concourse canopy edge beam',metal,side*postX,beamY,(lo+hi)/2,.15,.16,hi-lo);
  for(const z of [-40.8,-35.7,-28.3,-22.2,-16.4,-10.8,-5.1,.6,6.2]){
   box('Concourse canopy post',metal,side*postX,deck+postHeight/2,z,.14,postHeight,.14);
   const opening=openings.find(({near,far})=>z+.08>near&&z-.08<far);
   const inside=opening?.half??0;
   box('Concourse canopy crossbeam',metal,side*(postX+inside)/2,beamY,z,postX-inside,.16,.16);
  }
  for(const z of [-39,-30,-21,-12,-3,5])b.light(side*2.17,canopyY-.145,z,.16,2.2);
 }
 b.coverRain(0,-half,half,3.46,3.46,2*edge);

 guard(2.62,hi,wall,hi,deck);
 truss(0,lo,0,zAt(817681.85),2.56);
 truss(-1.98,28.4,-1.98,hi,2.50);

 flight(0,lowStep,1,deck,floor,1.87);
 for(const side of [-1,1])guard(side*stairGap.half,stairGap.near,side*stairGap.half,stairGap.far,floor);
 guard(-stairGap.half,stairGap.near,stairGap.half,stairGap.near,floor);
 shelter('Platform stair canopy',0,stairGap.near-.6,stairGap.far+.9,3.46,3.46,4.10);
 lift(0,A10_LIFT_Z,deck,floor,lifts,true);
 for(const end of [-1,1]){
  const z=end*(half-.24);
  guard(-edge+.22,z,edge-.22,z,floor);
 }

 // The east-bank crossing has a span over each carriageway and an open median junction.
 const crossZ=30,crossHalf=1.6;
 landing('Chung Fu median footbridge junction',paving,0,deck,crossZ,7.4,.36,2*crossHalf);
 guard(-3.70,crossZ+crossHalf,3.70,crossZ+crossHalf,deck);
 guard(-3.70,crossZ-crossHalf,-3.23,crossZ-crossHalf,deck);
 guard(-.73,crossZ-crossHalf,3.70,crossZ-crossHalf,deck);
 shelter('Median truss junction canopy',0,crossZ-crossHalf,crossZ+crossHalf,deck+2.75,deck+2.75,7.57);
 for(const [side,end] of [[-1,xAt(835866)],[1,xAt(835810)]]){
  truss(side*3.7,crossZ,end-side*1.29,crossZ,3.2);
  const base=terrain(end,15)+.14;
  const steps=Math.ceil((deck-base)/.17),first=crossZ-crossHalf-(steps-1)*.29;
  const upper=crossZ-crossHalf,outer=end+side*1.25;
  flight(end,first,1,base,deck,2.15);
  landing('Street stair footway landing',paving,end,base,first-.80,2.64,.22,1.40);
  landing('Street stair bridge landing',paving,end,deck,crossZ,2.64,.30,2*crossHalf+.06);
  shelter('Roadside stair canopy',end,first-.19,upper+.15,base+2.75,deck+2.75,2.64);
  shelter('Roadside lower approach canopy',end,first-1.51,first-.15,base+2.75,base+2.75,2.76);
  shelter('Roadside upper landing canopy',end,upper,32.9,deck+2.75,deck+2.75,2.78);
  for(const x of [end-side*1.26,outer]){
   box('Roadside canopy post',metal,x,base+1.28,first-.66,.12,2.56,.12);
  }
  guard(outer,upper,outer,crossZ+crossHalf,deck);
  for(const t of [.22,.61,.93]){
   const y=T.MathUtils.lerp(base,deck,t),z=T.MathUtils.lerp(first,upper,t);
   box('Roadside stair canopy post',metal,outer,y+1.34,z,.09,2.7,.09);
  }
  for(const t of [.55,.86]){
   const step=Math.round(t*(steps-1)),z=first+step*.29,ground=terrain(end,z);
   const bearing=base+(deck-base)*(step+1)/steps-.19;
   const height=bearing-ground;
   box('Roadside stair support column',concrete,end,ground+height/2,z,.65,height,.65);
  }
  const liftZ=34.12,low=terrain(end,31.9)+.14;
  landing('Roadside lift bridge landing',paving,end,deck,32.19,2.64,.30,1.27);
  landing('Roadside lift footway landing',paving,end,low,31.25,3.00,.22,3.07);
  shelter('Roadside lift street canopy',end,29.58,32.79,low+2.75,low+2.75,3.22);
  lift(end,liftZ,low,deck,lifts);
 }
 for(const x of [-3.25,3.25])support(x,crossZ);
 box('Median crossing sign back',dark,0,deck+1.42,crossZ+crossHalf,2.94,.47,.08);
 for(const side of [-1,1])rail([side*1.33,deck,crossZ+crossHalf],[side*1.33,deck+1.66,crossZ+crossHalf],.045);
 sign(0,deck+1.42,crossZ+crossHalf-.045,Math.PI,2.9,.44,'天華路兩側','TIN WAH ROAD EXITS','direction');

 const north=xAt(835865.5),south=xAt(835809.3),terrace=xAt(835871.4);
 b.coverRain((north+south)/2,bridgeZ-2.28,bridgeZ+2.28,9.6-location.y,9.6-location.y,south-north);
 walkSurfaces.push([(north+south)/2,bridgeZ,(south-north)/2,2,bridge.y]);
 slope('North podium ramp',paving,north+.05,bridgeZ,terrace,bridgeZ,deck,5.89-location.y,2.6);
 walkSurfaces.push([(terrace+xAt(835875))/2,bridgeZ,(terrace-xAt(835875))/2,1.45,5.89]);
 for(const side of [-1,1]){
  rail([north+.05,deck+1.03,bridgeZ+side*1.3],[terrace,6.92-location.y,bridgeZ+side*1.3],.033);
  const room=xAt(835805.7);
  box('South podium lobby wall',cladding,(south+room)/2,deck+1.28,bridgeZ+side*1.3,room-south,2.56,.10);
 }
 const room=xAt(835805.7);
 box('North podium approach canopy',roof,(north+xAt(835875))/2,deck+2.59,bridgeZ,north-xAt(835875)+.13,.13,3.01);
 box('South lobby approach canopy',roof,(south+room)/2,deck+2.60,bridgeZ,room-south+.25,.13,2.9);
 landing('South podium entrance lobby',paving,(south+room)/2,deck,bridgeZ,room-south+.13,.20,2.62);
 box('South podium glazed lobby doors',glazing,room,deck+1.14,bridgeZ,.10,2.28,2.60,false);
 box('South podium doorway header',cladding,room,deck+2.45,bridgeZ,.13,.39,2.63);
 sign(room-.075,deck+2.45,bridgeZ,-Math.PI/2,2.3,.35,'南面平台','SOUTH PODIUM','direction');
 const terraceSign=xAt(835873.8),terraceSignY=8.15-location.y;
 box('North podium wayfinding post',metal,terraceSign,(5.89+8.15)/2-location.y,bridgeZ-1.42,.08,2.26,.08);
 box('North podium wayfinding sign back',dark,terraceSign,terraceSignY,bridgeZ,.075,.40,2.92);
 sign(terraceSign+.045,terraceSignY,bridgeZ,Math.PI/2,2.85,.37,'北面平台','NORTH PODIUM','direction');
}

function shelterStationRain(material,station,key){
 if(!station)return;
 const x0=-42,z0=-100,width=336,depth=600,cell=.25;
 const data=new Uint8Array(width*depth);
 for(const {x,z0:near,z1:far,y0,y1,half} of station.rainRoofs){
  const start=Math.max(0,Math.floor((near-z0)/cell)),end=Math.min(depth,Math.ceil((far-z0)/cell));
  for(let j=start;j<end;j++){
   const t=T.MathUtils.clamp((z0+(j+.5)*cell-near)/(far-near),0,1);
   const height=Math.round((T.MathUtils.lerp(y0,y1,t)+20)*10);
   const left=Math.max(0,Math.floor((x-half-x0)/cell)),right=Math.min(width,Math.ceil((x+half-x0)/cell));
   for(let i=left;i<right;i++)data[j*width+i]=Math.max(data[j*width+i],height);
  }
 }
 const mask=new T.DataTexture(data,width,depth,T.RedFormat);
 mask.needsUpdate=true;
 station.root.updateWorldMatrix(true,false);
 const toLocal=station.root.matrixWorld.clone().invert(),original=material.onBeforeCompile;
 material.onBeforeCompile=function(shader,renderer){
  original.call(this,shader,renderer);
  shader.uniforms[key+'Shelter']={value:mask};shader.uniforms[key+'ToLocal']={value:toLocal};
  const coord=key+'Rain';
  shader.vertexShader=`uniform mat4 ${key}ToLocal; varying vec3 ${coord};\n`+shader.vertexShader.replace('#include <project_vertex>',
   `#include <project_vertex>\n ${coord}=(${key}ToLocal*modelMatrix*vec4(transformed,1.)).xyz;`);
  shader.fragmentShader=`uniform sampler2D ${key}Shelter; varying vec3 ${coord};\n`+shader.fragmentShader.replace('#include <clipping_planes_fragment>',
   `#include <clipping_planes_fragment>
    {
     vec2 uvRoof=(${coord}.xz-vec2(${x0}.,${z0}.))/vec2(${width*cell}.,${depth*cell}.);
     if(all(greaterThanEqual(uvRoof,vec2(0.)))&&all(lessThan(uvRoof,vec2(1.)))){
      float cover=texture2D(${key}Shelter,uvRoof).r;
      if(cover>0. && ${coord}.y<cover*25.5-20.) discard;
     }
    }`);
 };
 material.needsUpdate=true;
}

export function buildPhase2Stations({sample,stops,terrainHeight}){
 const root=new T.Group(),lights=[],stationGround=[],lifts=[];
 root.name='Phase 2 stations';
 let chungFu,a8;
 for(const st of stops){
  const location=sample(st),builder=stationBuilder(st,location,terrainHeight);
  if(st.id==='A10'){islandStation(builder,st,location,lifts);chungFu=builder;}
  else if(st.id==='A9')a9Station(builder,st,lights);
  else a8Station(builder,st,lifts);
  if(st.id==='A8')a8=builder;
  root.add(builder.finish());
  stationGround.push(builder.groundAt);
 }
 return {root,lifts,shelterRain:material=>{shelterStationRain(material,chungFu,'a10');shelterStationRain(material,a8,'a8');},
 animateEscalator(time){if(a8?.root.visible)for(const escalator of a8.escalators)escalator.animate(time);},
 escalatorAt(p){
  for(const escalator of a8?.escalators??[]){
   const motion=escalator.at(p);
   if(motion)return motion;
  }
  return null;
 },
 liftAt(p){
  for(const lift of lifts){
   if(lift.landings){
    const from=lift.landings.findIndex(q=>Math.abs(p.y-q.y)<.45&&Math.hypot(p.x-q.x,p.z-q.z)<=1.05);
    if(from>=0)return {lift,from:lift.landings[from],to:lift.landings[lift.destinations[from]]};
    continue;
   }
   if(Math.abs(p.y-lift.base)<.45&&Math.hypot(p.x-lift.street.x,p.z-lift.street.z)<=1.05)return {lift,stop:'street'};
   if(Math.abs(p.y-lift.deck)<.45&&Math.hypot(p.x-lift.bridge.x,p.z-lift.bridge.z)<=1.05)return {lift,stop:'bridge'};
  }
  return null;
 },groundAt(x,z,guessY){
  for(const getHeight of stationGround){const h=getHeight(x,z,guessY);if(h!==null)return h;}
  return null;
 },night(enabled){
  lamp.emissiveIntensity=enabled?1.8:.22;
  for(const light of lights)light.intensity=enabled?160:105;
 }};
}
