import {gateZ} from './a2-footbridge.js';
// The reference images show twin side platforms, an open concourse and a folded metal canopy.
// Architectural dimensions and details below are fitted to the game's rail alignment.
import * as T from 'three';
import {mergeByMaterial} from './batching.js';
import {rail,datum,portalX,portalZ,halfRun,halfWidth,stairCount,riser,portalLevel,passageY,platformHalfLength,platformInner,platformOuter,platformY} from './a2-site.js';

const finish=(color,metalness=0)=>new T.MeshStandardMaterial({color,metalness,roughness:metalness?.55:.85});
const porcelain=finish(0xddd4c0),bronze=finish(0x967553,.38),bronzeLight=finish(0xc7af83,.34);
const graphite=finish(0x393c39,.32),timber=finish(0x846647),roof=finish(0xd0cdc2,.38);
const terra=finish(0xa06049),clay=finish(0xc18165);
const zinc=finish(0xbcc1c5,.43),cladding=finish(0x8f979e,.26),screen=finish(0x96958b,.35);
const navy=finish(0x243247,.18),ruby=finish(0xa62847,.18),salmon=finish(0xd06274,.12);
const steel=finish(0x414b50,.42),slab=finish(0xb5b4ae);
const litStation=[zinc,cladding,screen,navy,ruby,salmon,steel,slab];

export function setHungShuiKiuNight(on){
 porcelain.emissive.setHex(on?0xffe4be:0);porcelain.emissiveIntensity=on?.2:0;
 bronze.emissive.setHex(on?0xffcf99:0);bronze.emissiveIntensity=on?.16:0;
 bronzeLight.emissive.setHex(on?0xffdcb0:0);bronzeLight.emissiveIntensity=on?.18:0;
 graphite.emissive.setHex(on?0x90a4c2:0);graphite.emissiveIntensity=on?.16:0;
 timber.emissive.setHex(on?0xffcf96:0);timber.emissiveIntensity=on?.22:0;
 roof.emissive.setHex(on?0xb8cde4:0);roof.emissiveIntensity=on?.14:0;
 terra.emissive.setHex(on?0xffcfa8:0);terra.emissiveIntensity=on?.18:0;
 clay.emissive.setHex(on?0xffd6b0:0);clay.emissiveIntensity=on?.18:0;
 for(const mat of litStation){mat.emissive.copy(mat.color);mat.emissiveIntensity=on?.20:0;}
}
function piece(g,geo,mat,x,y,z){
 const m=new T.Mesh(geo,mat);m.position.set(x,y,z);m.castShadow=!mat.transparent;m.receiveShadow=true;g.add(m);return m;
}
function box(g,mat,x,y,z,w,h,d){return piece(g,new T.BoxGeometry(w,h,d),mat,x,y,z);}
function beam(g,mat,start,end,width,depth=width){
 const a=new T.Vector3(...start),b=new T.Vector3(...end),v=b.clone().sub(a);
 const m=box(g,mat,0,0,0,width,v.length(),depth);m.position.copy(a).lerp(b,.5);
 m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),v.normalize());return m;
}
function sign(g,text,sub,width,height,x,y,z,angle=0,line='#986644'){
 const c=document.createElement('canvas');c.width=1024;c.height=192;const ctx=c.getContext('2d');
 ctx.fillStyle=line==='#c32747'?'#18253a':'#303832';ctx.fillRect(0,0,1024,192);ctx.fillStyle=line;ctx.fillRect(0,0,18,192);
 ctx.fillStyle='#fff5df';ctx.font='600 78px "PingFang HK", sans-serif';ctx.fillText(text,48,87,935);
 ctx.font='500 48px Arial, sans-serif';ctx.fillText(sub,50,158,930);
 const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=8;
 piece(g,new T.PlaneGeometry(width,height),new T.MeshBasicMaterial({map}),x,y,z).rotation.y=angle;
}
function roofProfile(x){
 const w=Math.abs(x);
 return w<9?9.2-.027*(w-1.15):8.988-.13*(w-9);
}
function shell(g,h){
 for(const side of [-1,1]){
  const shape=new T.Shape(),edge=[1.15,9,18,22];
  edge.forEach((u,i)=>shape[i?'lineTo':'moveTo'](side*u,h+roofProfile(u)));
  for(const u of edge.toReversed())shape.lineTo(side*u,h+roofProfile(u)-.31);
  shape.closePath();
  piece(g,new T.ExtrudeGeometry(shape,{depth:226,bevelEnabled:false}),zinc,0,0,-113);
  for(const x of [1.15,9,18,22]){
   box(g,steel,side*x,h+roofProfile(x)-.35,0,.13,.24,226);
  }
  for(let z=-108;z<=108;z+=6){
   beam(g,cladding,[side*1.2,h+roofProfile(1.2)+.016,z],[side*9,h+roofProfile(9)+.016,z],.032,.055);
   beam(g,cladding,[side*9,h+roofProfile(9)+.016,z],[side*22,h+roofProfile(22)+.016,z],.032,.055);
   beam(g,steel,[side*2.3,h+8.68,z],[side*21.4,h+roofProfile(21.4)-.39,z],.21,.29);
   if(z%12===0){
    beam(g,steel,[side*15.9,h+4.9,z],[side*7.5,h+8.53,z],.18,.28);
    beam(g,steel,[side*15.9,h+4.9,z],[side*21.6,h+roofProfile(21.6)-.44,z],.18,.28);
   }
  }
 }
 // Central daylight slot with open louvers keeps the two roof halves legible from track level.
 for(let z=-111;z<=111;z+=.8)box(g,cladding,0,h+8.97,z,2.3,.075,.11);
}

function stationBrand(group,side,y,z){
 const c=document.createElement('canvas');c.width=c.height=128;
 const ctx=c.getContext('2d');
 ctx.fillStyle='#a62944';ctx.beginPath();ctx.arc(64,64,61,0,Math.PI*2);ctx.fill();
 ctx.strokeStyle='#ffffff';ctx.lineWidth=7;ctx.lineCap='round';
 ctx.beginPath();ctx.moveTo(64,26);ctx.lineTo(64,103);
 for(const sign of [-1,1]){
  ctx.moveTo(64+sign*21,37);ctx.quadraticCurveTo(64+sign*16,56,64,60);
  ctx.moveTo(64,62);ctx.quadraticCurveTo(64+sign*14,68,64+sign*23,89);
 }
 ctx.stroke();
 const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;
 piece(group,new T.PlaneGeometry(2.25,2.25),new T.MeshBasicMaterial({map,alphaTest:.5}),side*17.29,y,z).rotation.y=side*Math.PI/2;
}

export function buildHungShuiKiu(scene,glass,light){
 const g=new T.Group();g.name='Hung Shui Kiu Station';g.position.set(rail.x,datum,rail.z);g.rotation.y=rail.heading;scene.add(g);
 const h=rail.y-datum;
 function platformStrip(material,x,w,a,b,height,offset){
  const floor=z=>platformY(z,Math.sign(x))-datum;
  const n=Math.ceil((b-a)/12);
  for(let i=0;i<n;i++){
   const from=a+(b-a)*i/n,to=a+(b-a)*(i+1)/n;
   const first=floor(from)+offset,last=floor(to)+offset;
   const part=box(g,material,x,(first+last)/2,(from+to)/2,w,height,Math.hypot(to-from,last-first)+.003);
   part.rotation.x=-Math.atan2(last-first,to-from);
  }
 }
 shell(g,h);
 box(g,slab,0,-.38,0,36,1.4,220);
 for(const side of [-1,1]){
  const floor=z=>platformY(z,side)-datum;
  // Two graded side platforms leave the existing twin rail decks open through the station.
  for(const [lo,hi] of [[platformInner,7.68],[12.52,platformOuter]])
   platformStrip(slab,side*(hi+lo)/2,hi-lo,-platformHalfLength,platformHalfLength,1.1,-.55);
  for(const [lo,hi] of [[-105,-45.16],[-25.96,24.84],[44.04,105]])
   platformStrip(slab,side*10.1,4.84,lo,hi,1.1,-.55);
  platformStrip(bronzeLight,side*(platformInner+.47),.36,-104.5,104.5,.035,.016);
  platformStrip(steel,side*platformInner,.15,-104.5,104.5,.12,2.63);
  for(let z=-103.5;z<=103.5;z+=3.05){
   const y=floor(z);
   box(g,glass,side*platformInner,y+1.27,z,.07,2.52,2.96);
   box(g,steel,side*platformInner,y+1.29,z-1.5,.13,2.58,.085);
  }
  const endZ=side*88;
  const gateOpen=z=>Math.abs(Math.abs(z)-35)<6.6||(side<0&&Math.abs(z-gateZ)<5.2);
  const service=z=>Math.abs(z-endZ)<17;
  for(let z=-102;z<=102;z+=12){
   const canopy=h+roofProfile(15.9)-.55;
   if(!gateOpen(z))box(g,steel,side*15.9,canopy/2,z,.42,canopy,.53);
  }
  // Stacked perforated screen panels flank the glazed entrance bays and shaded street openings.
  for(let z=-103;z<=103;z+=1.24){
   if(gateOpen(z)||service(z))continue;
   const top=h+6.85,base=floor(z)-.33;
   box(g,screen,side*17.02,(top+base)/2,z,.20,top-base,.075);
   for(let y=base+.26;y<top;y+=.44)box(g,screen,side*17.0,y,z,.16,.044,1.24);
  }
  for(let z=-99;z<=99;z+=6){
   if(gateOpen(z)||service(z))continue;
   box(g,steel,side*17.0,(h+6.85+floor(z))/2,z,.26,h+6.85-floor(z),.19);
   box(g,steel,side*17.02,floor(z)-.28,z,.19,.18,6);
   box(g,glass,side*16.7,3.0,z,.09,5.35,5.86);
  }
  // Clad plant rooms are kept outboard of the open platform edges.
  box(g,cladding,side*14.05,(h+6.85)/2,endZ,6.4,h+6.85,34);
  for(let z=endZ-16;z<endZ+17;z+=3.8)
   box(g,steel,side*17.258,(h+6.85)/2,z,.018,h+6.85,.028);
  for(const y of [3.0,6.0,h+4.6])box(g,steel,side*17.263,y,endZ,.023,.035,33.95);
  stationBrand(g,side,floor(endZ)+3.55,endZ-side*12);

  if(side<0){
   box(g,navy,-17.04,floor(gateZ)+2.83,gateZ,.37,.57,10.4);
   for(const dz of [-5.0,5.0])box(g,steel,-17.04,floor(gateZ)+1.5,gateZ+dz,.38,3.0,.28);
   sign(g,'洪水橋站    Hung Shui Kiu','屯馬綫    TUEN MA LINE',8.4,.75,-17.246,floor(gateZ)+3.55,gateZ,-Math.PI/2,'#c32747');
  }
  for(const z of [-35,35]){
   const x=side*10.1,rise=floor(z+9.04)-.32;
   // The stair and adjacent escalators share the existing platform voids and ground landings.
   for(let i=0;i<60;i++){
    const top=.32+rise*(i+1)/60,stepZ=z-10+(i+.5)*.32;
    box(g,slab,x,top-.20,stepZ,2.46,.4,.339);
    for(const sign of [-1,1])box(g,steel,x+sign*1.86,top-.17,stepZ,1.14,.34,.34);
   }
   for(const dx of [-2.46,-1.26,1.26,2.46]){
    beam(g,cladding,[x+dx,1.27,z-10],[x+dx,floor(z+9.04)+.95,z+9.04],.14,.11);
    beam(g,steel,[x+dx,1.36,z-10],[x+dx,floor(z+9.04)+1.04,z+9.04],.075);
   }
   box(g,navy,side*17.31,3.42,z,.23,.53,12.3);
   sign(g,'洪水橋站    Hung Shui Kiu','屯馬綫    TUEN MA LINE',10.9,.68,side*17.44,3.48,z,side*Math.PI/2,'#c32747');
   for(const row of [0,1]){
    const y=floor(z)+.60+2.10*row;
    box(g,steel,side*17.08,y+.99,z,.16,.13,12.5);
    for(let i=-12;i<=12;i++)box(g,i%4===0?salmon:i%2?ruby:cladding,side*17.06,y,z+i*.48,.21,1.85,.19);
   }
   light(g,side*18,5.7,z);
  }
  const centre=floor(0);
  box(g,glass,side*11.7,centre*.5,0,3.8,centre,4);
  for(const dx of [-1.85,1.85])for(const dz of [-1.95,1.95])
   box(g,steel,side*11.7+dx,centre*.5,dz,.12,centre,.12);
  for(const base of [.32,centre]){
   box(g,navy,side*11.7,base+1.12,2.04,2.05,2.24,.09);
   box(g,steel,side*11.7,base+1.12,2.10,.035,2.24,.04);
  }
  for(const z of [-72,0,72]){
   const y=floor(z);
   box(g,timber,side*12.6,y+.46,z,.72,.17,5.2);
   for(const dz of [-1.9,1.9])box(g,steel,side*12.6,y+.22,z+dz,.62,.44,.17);
  }
 }
 // Fare lines and magenta equipment rooms sit below the open span of the original deck.
 for(const z of [-55,0,55])for(let x=-4.2;x<=4.3;x+=1.2)
  box(g,steel,x,.81,z,.39,.97,1.4);
 for(const side of [-1,1])for(const z of [-56,56])
  box(g,ruby,side*11.3,1.8,z,2.95,2.96,5.5);
 mergeByMaterial(g);return g;
}

export function buildWesternRailEntrances(parent,glass,light){
 const entrances=[];
 for(const z of portalZ){
  const g=new T.Group();g.name='HSWRL underground entrance';
  g.position.set(portalX,portalLevel(z)-datum,z);g.rotation.y=z<0?Math.PI:0;parent.add(g);
  const depth=riser*stairCount;
  box(g,graphite,0,-depth-.15,0,8,.3,14);
  for(let i=0;i<stairCount;i++)box(g,porcelain,0,-i*riser-.10,halfRun-(i+.5)*.43,8,.20,.434);
  for(const side of [-1,1]){
   box(g,terra,side*(halfWidth+.18),.75-depth/2,0,.38,depth+1.5,14.6);
   box(g,graphite,side*3.96,.84,0,.1,.12,14.6);
   beam(g,bronzeLight,[side*3.75,1,6.7],[side*3.75,1-depth,-3.6],.095);
   box(g,clay,side*4.34,3.0,-4.4,.60,6,6.1);
   for(let j=0;j<7;j++)box(g,bronze,side*4.71,3.1,-7+j*.87,.18,6,.17);
   for(const dz of [-1.6,3.2,7.3])box(g,bronze,side*4.33,2.65,dz,.16,5.3,.20);
   box(g,glass,side*4.32,2.97,3,.09,3,7.8);
  }
  // A stepped terracotta vent building marks each entrance above the passage.
  for(const [cz,w,d,height] of [[-12,9.8,10.4,8.2],[-19.1,8.3,4.5,10.8]]){
   const shape=new T.Shape(),r=.95;
   shape.moveTo(-w/2+r,-d/2);shape.lineTo(w/2-r,-d/2);shape.quadraticCurveTo(w/2,-d/2,w/2,-d/2+r);
   shape.lineTo(w/2,d/2-r);shape.quadraticCurveTo(w/2,d/2,w/2-r,d/2);
   shape.lineTo(-w/2+r,d/2);shape.quadraticCurveTo(-w/2,d/2,-w/2,d/2-r);
   shape.lineTo(-w/2,-d/2+r);shape.quadraticCurveTo(-w/2,-d/2,-w/2+r,-d/2);
   const skin=new T.ExtrudeGeometry(shape,{depth:height+.5,bevelEnabled:false,curveSegments:5}).rotateX(-Math.PI/2);
   piece(g,skin,terra,0,-.5,cz);
   const cap=new T.ExtrudeGeometry(shape,{depth:.22,bevelEnabled:false,curveSegments:5}).rotateX(-Math.PI/2);
   piece(g,cap,bronzeLight,0,height,cz).scale.set(1.04,1,1.04);
   box(g,graphite,0,height+.23,cz,w-1.1,.17,d-1);
   for(let q=-d/2+.8;q<d/2-.45;q+=.42)box(g,bronze,0,height+.36,cz+q,w-1.25,.13,.15);
   for(const side of [-1,1])for(let q=-d/2+1.1;q<d/2-.8;q+=.61)
    box(g,clay,side*w/2,height*.53,cz+q,.18,height*.91,.14);
  }
  box(g,terra,0,3,-6.95,9,6,.5);
  box(g,clay,0,6.18,-4.5,10,.36,6.6);
  box(g,bronzeLight,0,6.40,-4.5,10.1,.12,6.7);
  const canopy=box(g,bronze,0,5.35,3.25,10,.24,9.1);canopy.rotation.x=.065;
  for(let x=-4.55;x<=4.6;x+=.6){const rib=box(g,timber,x,5.19,3.25,.12,.2,9.05);rib.rotation.x=.065;}
  sign(g,'港深西部鐵路','HSWRL    ↓',8,1.38,0,4.12,7.76,0,'#b57a57');
  light(g,0,4.6,5);
  mergeByMaterial(g);entrances.push(g);
 }
 const tunnel=new T.Group();tunnel.name='HSWRL underground passage';parent.add(tunnel);
 const a=portalZ[0]+halfRun,b=portalZ[1]-halfRun,m=(a+b)/2;
 const low=passageY(m)-datum, slope=-Math.atan2(passageY(b)-passageY(a),b-a);
 const slab=box(tunnel,porcelain,portalX,low-.16,m,8,.32,b-a);slab.rotation.x=slope;
 for(const side of [-1,1]){
  const wall=box(tunnel,timber,portalX+side*4.1,low+1.56,m,.2,3.45,b-a);wall.rotation.x=slope;
 }
 const ceiling=box(tunnel,graphite,portalX,low+3.24,m,8.3,.2,b-a);ceiling.rotation.x=slope;
 const lens=new T.MeshBasicMaterial({color:0xffe0b2});
 for(let z=a+3;z<b;z+=5)box(tunnel,lens,portalX,passageY(z)-datum+3.10,z,5,.06,.15);
 mergeByMaterial(tunnel);return entrances;
}
