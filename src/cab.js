// The driver's cab: what the CAD leaves plain. A fitted desk, trim with a grain, daylight that comes in through the glass, screens that are drawn (two
// small canvases) in place of three live cameras, one wiper that follows the curve of the windscreen, and rain on it.
// Everything is in the front section's own axes (metres, -z ahead, +y up); the rear cab is the same thing turned half round.
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

// ---- The CAD's nose, apart from the rest of its car, without the wiper that is cast into it, in better colours
const TRIM={'125,101,82':[30,31,34],'74,81,88':[46,48,52],'43,46,50':[30,32,35],'169,173,176':[146,143,136],'230,228,222':[26,27,30],'86,93,100':[92,93,94],'138,144,150':[120,122,124]};
export function splitCab(g){
 const P=g.attributes.position,C=g.attributes.aCol,ix=g.index.array,rest=[],front=[],up=new Map(),find=k=>{while(up.get(k)!==k)k=up.get(k);return k;};
 const key=i=>[P.getX(i),P.getY(i),P.getZ(i)].map(v=>Math.round(v*1000)).join();const keys=new Map(),k=i=>{let q=keys.get(i);if(!q){keys.set(i,q=key(i));if(!up.has(q))up.set(q,q);}return q;};
 for(let i=0;i<ix.length;i+=3){const t=[ix[i],ix[i+1],ix[i+2]];if(t.every(v=>P.getZ(v)<-2.6)){front.push(t);const a=find(k(t[0]));up.set(find(k(t[1])),a);up.set(find(k(t[2])),find(a));}else rest.push(...t);}
 const boxes=new Map(),v=new T.Vector3();for(const t of front){const r=find(k(t[0]));let b=boxes.get(r);if(!b)boxes.set(r,b=new T.Box3());for(const i of t)b.expandByPoint(v.fromBufferAttribute(P,i));}
 const wiper=[...boxes].filter(([,b])=>b.min.z<-5.5&&b.max.z>-5.3&&b.max.y>2.15&&b.min.y>1.05&&b.max.x-b.min.x<.6).map(([r])=>r);
 const keep=front.filter(t=>!wiper.includes(find(k(t[0])))).flat(),part=list=>{// only the corners in use
  const at=new Map(),index=list.map(i=>{let n=at.get(i);if(n===undefined)at.set(i,n=at.size);return n;}),from=[...at.keys()],out=new T.BufferGeometry();
  for(const [name,a] of Object.entries(g.attributes)){const s=a.itemSize,to=new a.array.constructor(from.length*s);from.forEach((i,n)=>{for(let j=0;j<s;j++)to[n*s+j]=a.array[i*s+j];});out.setAttribute(name,new T.BufferAttribute(to,s,a.normalized));}
  out.setIndex(new T.BufferAttribute(Uint32Array.from(index),1));return out;};
 const cab=part(keep),c=cab.attributes.aCol;for(let i=0;i<c.count;i++){const to=TRIM[[c.array[i*3],c.array[i*3+1],c.array[i*3+2]].join()];if(to)c.array.set(to,i*3);}
 return {rest:part(rest),cab,wipers:wiper.length};
}

// ---- Fit-out: one mesh in the tram's own paint (aCol, aLook = metalness, roughness, dust, glow code; 8 = a lit legend)
const BLACK=[22,23,25],SATIN=[36,38,41],SOFT=[46,47,50],STEEL=[176,180,184],ORANGE=[232,104,32],WHITE=[222,224,222],RED=[200,34,28],YELLOW=[236,186,40],GREEN=[52,190,104],AMBER=[244,160,40],BLUE=[70,150,220];
function fitOut(){
 const parts=[],V=(x,y,z)=>new T.Vector3(x,y,z);
 const put=(g,col,[metal,rough,glow]=[0,.55,0],m)=>{if(!g.index)g.setIndex([...Array(g.attributes.position.count).keys()]);if(m)g.applyMatrix4(m);g.deleteAttribute('uv');const n=g.attributes.position.count;
  g.setAttribute('aCol',new T.BufferAttribute(Uint8Array.from({length:n*3},(_,i)=>col[i%3]),3,true));g.setAttribute('aLook',new T.BufferAttribute(Uint8Array.from({length:n*4},(_,i)=>[metal*255,rough*255,0,glow][i%4]),4,true));g.setIndex(new T.BufferAttribute(Uint32Array.from(g.index.array),1));parts.push(g);};
 const box=(w,h,d,x,y,z,col,look,m)=>put(new T.BoxGeometry(w,h,d).translate(x,y,z),col,look,m);
 // a slab with eased edges, its top at y = h
 const slab=(w,d,h,col,look,m,r=.02)=>{const s=new T.Shape(),a=w/2,b=d/2;s.moveTo(-a+r,-b);s.lineTo(a-r,-b);s.quadraticCurveTo(a,-b,a,-b+r);s.lineTo(a,b-r);s.quadraticCurveTo(a,b,a-r,b);s.lineTo(-a+r,b);s.quadraticCurveTo(-a,b,-a,b-r);s.lineTo(-a,-b+r);s.quadraticCurveTo(-a,-b,-a+r,-b);
  const e=Math.min(.005,h*.35);put(new T.ExtrudeGeometry(s,{depth:h-e*2,bevelEnabled:true,bevelThickness:e,bevelSize:e,bevelSegments:2,curveSegments:4}).rotateX(-Math.PI/2).translate(0,e,0),col,look,m);};
 const tube=(pts,r,col,look,m,seg=24)=>put(new T.TubeGeometry(new T.CatmullRomCurve3(pts),seg,r,8),col,look,m);
 const cyl=(r,r2,h,x,y,z,col,look,m,n=18)=>put(new T.CylinderGeometry(r,r2,h,n).translate(x,y+h/2,z),col,look,m);
 const metal=[.95,.25,0],satin=[0,.42,0],soft=[0,.72,0],gloss=[0,.18,0],lit=[0,.4,8];
 // The screen wall's surround: [x, y, z, normal, width, height], the same places as the screens
 for(const [x,y,z,nx,w,h] of [[-.357,1.181,-4.74,.31,.27,.196],[0,1.184,-4.801,0,.322,.196],[.357,1.181,-4.74,-.31,.27,.196]]){
  const N=V(nx,.40,.86).normalize(),R=V(0,1,0).cross(N).normalize(),U=N.clone().cross(R),m=new T.Matrix4().makeBasis(R,U,N).setPosition(x+N.x*.012,y+N.y*.012,z+N.z*.012),b=.009;
  box(w+b*2,b,.014,0,h/2+b/2,0,BLACK,gloss,m);box(w+b*2,b,.014,0,-h/2-b/2,0,BLACK,gloss,m);box(b,h,.014,-w/2-b/2,0,0,BLACK,gloss,m);box(b,h,.014,w/2+b/2,0,0,BLACK,gloss,m);
  box(w*.30,.0022,.003,0,-h/2-b-.006,.006,ORANGE,[0,.3,8],m);}
 // Hood over the screens: padded, with a stitched edge
 {const rim=[V(-.56,1.325,-4.72),V(-.34,1.338,-4.83),V(-.12,1.341,-4.893),V(.12,1.341,-4.893),V(.34,1.338,-4.83),V(.56,1.325,-4.72)];tube(rim,.021,SOFT,soft,null,40);tube(rim.map(p=>p.clone().add(V(0,.0195,.011))),.0016,ORANGE,soft,null,40);}
 // Consoles either side of the screens, turned a little towards the seat
 for(const side of [-1,1]){
  const m=new T.Matrix4().makeTranslation(side*.83,1.052,-4.76).multiply(new T.Matrix4().makeRotationFromEuler(new T.Euler(.13,-side*.30,0,'YXZ')));
  slab(.50,.40,.03,SATIN,soft,m,.035);slab(.45,.35,.034,BLACK,satin,m,.025);
  const top=.034;
  // two rows of rocker switches with lit legends
  const legends=side<0?[WHITE,WHITE,AMBER,WHITE,GREEN]:[WHITE,BLUE,WHITE,WHITE,AMBER];
  for(let r=0;r<2;r++)for(let i=0;i<5;i++){const x=(i-2)*.046,z=-.125+r*.062;box(.036,.008,.048,x,top+.003,z,[14,15,16],gloss,m);box(.030,.011,.040,x,top+.006,z,SATIN,satin,new T.Matrix4().multiplyMatrices(m,new T.Matrix4().makeRotationX(r?.05:-.04)));box(.013,.0015,.0035,x,top+.0128,z-.011,legends[(i+r*2)%5],lit,m);}
  if(side<0){// master controller: gate, lever, T-handle
   slab(.085,.17,.040,[18,19,20],gloss,new T.Matrix4().multiplyMatrices(m,new T.Matrix4().makeTranslation(.13,0,.085)),.02);box(.010,.002,.13,.13,top+.0075,.085,[4,4,4],satin,m);
   const lever=new T.Matrix4().multiplyMatrices(m,new T.Matrix4().makeTranslation(.13,top,.085).multiply(new T.Matrix4().makeRotationX(-.35)));cyl(.007,.009,.10,0,0,0,STEEL,metal,lever);put(new T.CapsuleGeometry(.019,.07,5,14).rotateZ(Math.PI/2).translate(0,.112,0),BLACK,soft,lever);cyl(.006,.006,.003,.0,.130,0,ORANGE,[0,.4,0],lever);
   for(let i=0;i<7;i++)box(i===3?.018:.011,.001,.0022,.165,top+.0075,.035+i*.0165,i<3?GREEN:i===3?WHITE:AMBER,lit,m);
   for(const [x,c] of [[-.16,WHITE],[-.09,AMBER],[-.02,WHITE]]){cyl(.021,.023,.006,x,top,.10,STEEL,metal,m);cyl(.015,.017,.016,x,top+.005,.10,BLACK,satin,m);box(.002,.001,.012,x,top+.0215,.094,c,lit,m);}}
  else{// doors, horn, emergency stop
   for(const [x,z,c] of [[-.17,.045,GREEN],[-.17,.115,RED],[-.11,.045,GREEN],[-.11,.115,RED]]){cyl(.0235,.0245,.006,x,top,z,STEEL,metal,m);cyl(.0175,.0185,.012,x,top+.003,z,c,[0,.3,8],m);}
   slab(.078,.078,.038,YELLOW,satin,new T.Matrix4().multiplyMatrices(m,new T.Matrix4().makeTranslation(-.02,0,.08)),.008);cyl(.013,.013,.02,-.02,.038,.08,STEEL,metal,m);put(new T.SphereGeometry(.029,20,8,0,7,0,1.35).scale(1,.62,1).translate(-.02,.050,.08),RED,[0,.25,0],m);
   // radio handset on its rest, with a coiled lead
   box(.058,.016,.19,.13,top+.004,.05,BLACK,satin,m);put(new T.CapsuleGeometry(.0155,.125,5,12).rotateX(Math.PI/2).scale(1.25,1,1).translate(.13,top+.032,.05),[28,29,31],soft,m);for(const z of [-.018,.118])put(new T.CylinderGeometry(.024,.022,.022,16).translate(.13,top+.022,z),[28,29,31],soft,m);
   const coil=[];for(let i=0;i<=150;i++){const a=i*.62,q=i/150;coil.push(V(.165+.035*Math.sin(q*3.1)+.0055*Math.cos(a),top+.008+.0055*Math.sin(a)+.004,.125-.15*q));}tube(coil,.0019,BLACK,soft,m,300);}
  // air outlets between console and window, and the defroster along the foot of the windscreen
  for(let i=0;i<6;i++)box(.11,.0028,.009,side*.64,1.047,-5.06+i*.017,[12,13,14],satin);
  const v=new T.Matrix4().makeTranslation(side*1.165,1.15,-4.98).multiply(new T.Matrix4().makeRotationY(-side*1.30));cyl(.038,.038,.012,0,0,0,SATIN,satin,new T.Matrix4().multiplyMatrices(v,new T.Matrix4().makeRotationX(Math.PI/2)),26);for(let i=-3;i<=3;i++)box(.060-.004*i*i,.0026,.012,0,i*.0088,.013,[10,11,12],satin,new T.Matrix4().multiplyMatrices(v,new T.Matrix4().makeRotationX(.35)));
  // grab rail up the windscreen pillar, on three stand-offs, and a loudspeaker above it
  const rail=[V(side*1.075,1.84,-4.90),V(side*1.063,2.0,-4.845),V(side*1.05,2.16,-4.775),V(side*1.032,2.30,-4.70)];tube(rail,.0125,STEEL,metal,null,26);for(const p of [rail[0],rail[3]])put(new T.SphereGeometry(.019,12,8).translate(p.x,p.y,p.z),SATIN,satin);
 }
 for(let i=0;i<46;i++){const x=(i-22.5)*.0315;box(.022,.004,.030,x,1.209-.06*x*x*.4,-5.475+.165*x*x,[11,12,13],satin);}
 // A tray in the middle of the desk: clipboard with the day's sheet, a pen; and a flask in its ring
 {const m=new T.Matrix4().makeTranslation(-.60,1.046,-5.02).multiply(new T.Matrix4().makeRotationY(.32));box(.17,.005,.235,0,.003,0,[92,62,40],satin,m);box(.152,.0015,.205,0,.0065,.008,[233,232,226],[0,.9,0],m);box(.06,.008,.016,0,.010,-.103,STEEL,metal,m);for(let i=0;i<9;i++)box(i%3?.11:.07,.0005,.0025,i%3?0:-.02,.0076,-.07+i*.017,[120,124,128],soft,m);put(new T.CylinderGeometry(.0038,.0038,.13,8).rotateX(Math.PI/2).translate(.058,.011,.02),[24,60,120],gloss,m);}
 cyl(.045,.045,.018,.60,1.042,-5.03,SATIN,satin);cyl(.033,.031,.155,.60,1.045,-5.03,[206,84,24],[.35,.35,0]);cyl(.030,.033,.032,.60,1.200,-5.03,[20,21,23],satin);
 // Sun blind: its lower bar and tab, and the camera that watches the road
 box(1.50,.016,.014,0,2.163,-4.765,STEEL,metal);box(.07,.030,.006,0,2.140,-4.765,BLACK,soft);
 slab(.15,.075,.05,BLACK,satin,new T.Matrix4().makeTranslation(.30,2.17,-4.98),.02);put(new T.CylinderGeometry(.014,.014,.01,16).rotateX(Math.PI/2).translate(.30,2.195,-5.02),[8,8,10],gloss);
 return mergeGeometries(parts);
}

// ---- Trim with a grain, and daylight through the windows. Added to the tram's paint (kit-tram.js) for the cab alone.
export const cabLight={uCabSky:{value:new T.Color(.9,.94,1)},uCabNight:{value:0},uGrain:{value:null}};
const SKY={morning:[1.66,1.64,1.60],sunset:[1.42,1.12,.84],rain:[.88,.94,1.0],night:[.035,.042,.06],nightrain:[.03,.036,.05]};
export function setCabLight(condition,night){cabLight.uCabSky.value.setRGB(...(SKY[condition]??SKY.morning));cabLight.uCabNight.value=night?1:0;}
// One tile of moulded grain: rg = slope, b = wear in broad patches, a = the weave of cloth.
function grain(n=256){
 const h=new Float32Array(n*n),rnd=(()=>{let s=7;return ()=>(s=(s*16807)%2147483647)/2147483647;})(),pts=Array.from({length:520},()=>[rnd()*n,rnd()*n]),cell=16,grid=new Map();pts.forEach(p=>{const k=Math.floor(p[0]/cell)+','+Math.floor(p[1]/cell);(grid.get(k)??grid.set(k,[]).get(k)).push(p);});const m=n/cell;
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){let a=1e9,b=1e9;for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++)for(const p of grid.get(((Math.floor(x/cell)+i+m)%m)+','+((Math.floor(y/cell)+j+m)%m))??[]){let dx=Math.abs(p[0]-x),dy=Math.abs(p[1]-y);dx=Math.min(dx,n-dx);dy=Math.min(dy,n-dy);const d=dx*dx+dy*dy;if(d<a){b=a;a=d;}else if(d<b)b=d;}h[y*n+x]=Math.min(1,(Math.sqrt(b)-Math.sqrt(a))/5);}// leather: pebbles with creases between
 const data=new Uint8Array(n*n*4),T2=Math.PI*2/n;for(let y=0;y<n;y++)for(let x=0;x<n;x++){const at=(i,j)=>h[((y+j+n)%n)*n+(x+i+n)%n],w=.5+.25*Math.sin(x*T2*2+Math.sin(y*T2*3))+.25*Math.sin(y*T2*2+2*Math.sin(x*T2));data.set([128+60*(at(-1,0)-at(1,0)),128+60*(at(0,-1)-at(0,1)),w*255,127+127*Math.sin(x*T2*64)*Math.sin(y*T2*64)],(y*n+x)*4);}
 const t=new T.DataTexture(data,n,n);t.wrapS=t.wrapT=T.RepeatWrapping;t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=4;t.needsUpdate=true;return t;
}
export function cabPaint(shader){
 cabLight.uGrain.value??=grain();Object.assign(shader.uniforms,cabLight);const swap=(a,b)=>{if(!shader.fragmentShader.includes(a))throw Error('cab paint: '+a.slice(0,40));shader.fragmentShader=shader.fragmentShader.replace(a,b);};
 shader.fragmentShader='uniform vec3 uCabSky;uniform float uCabNight;uniform sampler2D uGrain;vec4 cabGrain;vec3 cabN;float cabIn,cabCloth;\n'+shader.fragmentShader;
 swap('float roughnessFactor=mix(max(vLook.y,.05),.8,grime);',`float roughnessFactor=mix(max(vLook.y,.05),.8,grime);roughnessFactor=mix(roughnessFactor,clamp(roughnessFactor+(cabGrain.b-.5)*.22,.08,1.),cabIn);`);
 swap('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
  cabN=normalize(vRestN)*(dot(normalize(vRestN),normalize(vec3(0.,1.55,-3.7)-vRest))<0.?-1.:1.);cabIn=kitInside*step(vRest.z,-3.9)*step(vLook.w,.035);
  {vec3 a=abs(cabN);vec2 q=a.y>a.x&&a.y>a.z?vRest.xz:a.x>a.z?vRest.zy:vRest.xy;float tone=dot(vCol,vec3(.333));cabCloth=smoothstep(.34,.48,tone)*(1.-vLook.x);cabGrain=texture2D(uGrain,q*(vLook.x>.5?vec2(1.5,40.):vec2(8.5)));
   vec2 slope=(cabGrain.rg-.502)*mix(.36,.16,cabCloth)*(1.-vLook.x)*smoothstep(.14,.4,vLook.y)*cabIn;vec3 up=a.y>.9?vec3(0.,0.,1.):vec3(0.,1.,0.),tx=normalize(cross(up,cabN)),ty=cross(cabN,tx);cabN=normalize(cabN+tx*slope.x+ty*slope.y);
   diffuseColor.rgb*=1.+cabIn*((cabGrain.b-.5)*.07*(1.-cabCloth)+(cabGrain.a-.5)*.07*cabCloth);}`);
 swap('reflectedLight.indirectDiffuse+=diffuseColor.rgb*kitInside*mix(',`if(cabIn>0.){// the windscreen and the two side windows as three soft lamps; the desk shades what is under it
   vec3 eyeV=normalize(vec3(0.,1.74,-3.81)-vRest);float open=0.,shine=0.;
   for(int i=0;i<3;i++){vec3 w=i==0?vec3(clamp(vRest.x,-.7,.7),1.95,-5.45):vec3(i==1?-1.45:1.45,1.9,clamp(vRest.z,-5.,-4.)),l=w-vRest;float d2=dot(l,l),area=i==0?.95:.42;l/=sqrt(d2);open+=area/(area+d2)*max(0.,dot(cabN,l)*.72+.28);
    vec3 hv=normalize(l+eyeV);float p=mix(90.,6.,sqrt(clamp(vLook.y+(cabGrain.b-.5)*.2,0.,1.)));shine+=area/(area+d2*.6)*pow(max(0.,dot(cabN,hv)),p)*(p+8.)*.018*(.25+.75*pow(1.-max(0.,dot(hv,eyeV)),3.)+vLook.x);}
   float shade=smoothstep(.45,1.12,vRest.y)*mix(1.,.62,smoothstep(2.1,2.5,vRest.y)),crease=mix(.72,1.,smoothstep(0.,.10,abs(vRest.y-1.042)))*mix(.80,1.,smoothstep(.0,.07,length(vec2(vRest.y-1.33,vRest.z+4.93))));
   vec3 glow=vec3(.16,.28,.32)*1.1/(.5+dot(vRest-vec3(0.,1.2,-4.3),vRest-vec3(0.,1.2,-4.3))*3.)*max(.15,dot(cabN,normalize(vec3(0.,1.35,-4.25)-vRest)))+vec3(.12,.10,.078)*(.4+.6*max(0.,cabN.y));
   vec3 day=uCabSky*(open*1.15+.07)*shade*crease;reflectedLight.indirectDiffuse=mix(reflectedLight.indirectDiffuse,diffuseColor.rgb*(day+glow*uCabNight),cabIn);reflectedLight.indirectSpecular=mix(reflectedLight.indirectSpecular,mix(vec3(1.),diffuseColor.rgb,vLook.x)*uCabSky*shine*shade,cabIn);
   if(kitGlow==8)totalEmissiveRadiance+=diffuseColor.rgb*mix(.55,1.9,uCabNight);}
  else reflectedLight.indirectDiffuse+=diffuseColor.rgb*kitInside*mix(`);
}

// ---- Screens
const W=512,AREAS={// place on its canvas [canvas, x, y, w, h], then width, height, centre and normal in the cab
 drive:[0,0,0,512,372,.27,.196,[-.357,1.181,-4.740],[.31,.40,.86]],speed:[0,0,372,512,312,.322,.196,[0,1.184,-4.801],[0,.41,.91]],
 doors:[1,0,0,512,372,.27,.196,[.357,1.181,-4.740],[-.31,.40,.86]],
 battery:[1,0,372,256,274,.21,.225,[-.938,1.637,-4.905],[.62,0,.78]],heat:[1,0,646,256,158,.21,.130,[-.938,1.437,-4.905],[.62,0,.78]],
 next:[1,256,372,256,274,.21,.225,[.938,1.637,-4.905],[-.62,0,.78]],load:[1,256,646,256,158,.21,.130,[.938,1.437,-4.905],[-.62,0,.78]]};
const TALL=[684,804],INK='#eef4f5',DIM='#8fa3aa',BG='#0b1216',LINE='#ff8a3c',OK='#5fdc95',WARN='#ffc247',BAD='#ff6b5e';
function pane(name,flat=false){
 const [c,x,y,w,h,pw,ph,at,n]=AREAS[name],g=new T.PlaneGeometry(pw,ph),uv=g.attributes.uv,N=new T.Vector3(...n).normalize(),R=new T.Vector3(0,1,0).cross(N).normalize(),U=N.clone().cross(R);
 if(!flat)for(let i=0;i<4;i++)uv.setXY(i,(x+uv.getX(i)*w)/W,1-(y+(1-uv.getY(i))*h)/TALL[c]);
 return g.applyMatrix4(new T.Matrix4().makeBasis(R,U,N).setPosition(at[0]+N.x*.0155,at[1]+N.y*.0155,at[2]+N.z*.0155));
}
// What the front bumper camera of an electric car's screen shows: the tram from behind and above on the road ahead, and who shares it. Lines and boxes.
const EYE=[0,15,50],LOOK=.235;
function drawDrive(x,w,h,d){
 d={...d,night:true};// a pale screen would glare on the glass
 x.save();x.beginPath();x.rect(0,0,w,h);x.clip();const sky=x.createLinearGradient(0,0,0,h);sky.addColorStop(0,d.night?'#0a1116':'#c3ced3');sky.addColorStop(.36,d.night?'#131d23':'#dbe2e4');sky.addColorStop(1,d.night?'#0e161b':'#b9c4c9');x.fillStyle=sky;x.fillRect(0,0,w,h);
 const cs=Math.cos(LOOK),sn=Math.sin(LOOK),f=h*1.62,px=(X,Y,Z)=>{const a=Y-EYE[1],b=EYE[2]-Z,z=b*cs-a*sn;if(z<1.5)return null;return [w*.5+(X-EYE[0])*f/z,h*.33-(a*cs+b*sn)*f/z,z];};
 const poly=(pts,fill)=>{const q=pts.map(p=>px(...p));if(q.some(p=>!p))return;x.beginPath();q.forEach((p,i)=>i?x.lineTo(p[0],p[1]):x.moveTo(p[0],p[1]));x.closePath();x.fillStyle=fill;x.fill();};
 const ribbon=(a,b,fill)=>{for(let i=1;i<a.length;i++)poly([a[i-1],b[i-1],b[i],a[i]],fill);};
 const road=d.road;if(road){ribbon(road.left,road.right,d.night?'#3b4b53':'#98a4aa');for(const l of road.lines)for(let i=1;i<l.pts.length;i++){if(l.dash&&(i+l.phase)%2)continue;const a=l.pts[i-1],b=l.pts[i],q=.11;poly([[a[0]-q,a[1],a[2]],[a[0]+q,a[1],a[2]],[b[0]+q,b[1],b[2]],[b[0]-q,b[1],b[2]]],l.mine?'#4db4ff':d.night?'#d7e1e4':'#f4f7f8');}}
 if(road?.path)ribbon(road.path.map(p=>[p[0]-1.15,p[1],p[2]]),road.path.map(p=>[p[0]+1.15,p[1],p[2]]),d.braking?'#ff6b5e3c':'#4db4ff42');
 const shade=(c,k)=>'rgb('+c.map(v=>Math.round(v*k))+')',box=({x:X,z:Z,y:Y=0,yaw,l,w:B,h:H,c,top})=>{const cy=Math.cos(yaw),sy=Math.sin(yaw),p=(a,b,y)=>[X+a*cy+b*sy,Y+y,Z-a*sy+b*cy],a=B/2,b=l/2,lo=.28;
  poly([p(-a*1.15,-b*1.03,.01),p(a*1.15,-b*1.03,.01),p(a*1.15,b*1.03,.01),p(-a*1.15,b*1.03,.01)],'#0000002e');
  const faces=[[[-a,-b],[-a,b]],[[a,b],[a,-b]],[[a,-b],[-a,-b]],[[-a,b],[a,b]]].map(([u,v])=>{const m=p((u[0]+v[0])/2,(u[1]+v[1])/2,H/2);return {u,v,far:Math.hypot(m[0]-EYE[0],m[1]-EYE[1],m[2]-EYE[2])};}).sort((m,n)=>n.far-m.far);
  for(const [i,{u,v}] of faces.entries()){if(i<2)continue;const k=Math.abs(u[1]-v[1])<.01?.82:.66;poly([p(...u,lo),p(...v,lo),p(...v,H),p(...u,H)],shade(c,k));poly([p(...u,H*.50),p(...v,H*.50),p(...v,H*.84),p(...u,H*.84)],d.night?'#4f6069':'#2c3940');}
  poly([p(-a,-b,H),p(a,-b,H),p(a,b,H),p(-a,b,H)],shade(top??c,1));};
 const things=[...d.others.map(o=>({...o,c:o.tram?[232,118,48]:d.night?[150,162,168]:[236,240,241]})),...d.tram.map(o=>({...o,l:9.6,w:2.64,h:3.3,c:[236,238,236],top:[240,120,44]}))].sort((a,b)=>a.z-b.z);
 for(const o of things)if(o.person){const q=px(o.x,o.y??0,o.z),t=px(o.x,(o.y??0)+1.7,o.z);if(q&&t){const s=(q[1]-t[1]);x.fillStyle=d.night?'#c6d3d8':'#56707c';x.beginPath();x.roundRect(q[0]-s*.16,t[1]+s*.24,s*.32,s*.76,s*.14);x.fill();x.beginPath();x.arc(q[0],t[1]+s*.11,s*.12,0,7);x.fill();}}else box(o);
 x.restore();
}
export function createCabScreens(scale=1){
 const pages=TALL.map(h=>{const c=document.createElement('canvas');c.width=W*scale;c.height=h*scale;const x=c.getContext('2d');x.scale(scale,scale);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter;t.anisotropy=4;return {x,t};});
 const face='system-ui,"PingFang HK","Noto Sans HK",Arial,sans-serif',names=Object.keys(AREAS),geo=[0,1].map(i=>mergeGeometries(names.filter(n=>AREAS[n][0]===i).map(n=>pane(n))));
 const meshes=()=>geo.map((g,i)=>{const m=new T.Mesh(g,new T.MeshBasicMaterial({map:pages[i].t,toneMapped:false}));m.name='cab_screens_'+i;m.material.userData.kit=true;return m;});
 const on=(name,draw)=>{const [c,X,Y,w,h]=AREAS[name],x=pages[c].x;x.save();x.beginPath();x.rect(X,Y,w,h);x.clip();x.translate(X,Y);x.fillStyle=BG;x.fillRect(0,0,w,h);x.textBaseline='alphabetic';x.textAlign='left';draw(x,w,h);x.restore();pages[c].t.needsUpdate=true;};
 const write=(x,s,px,at,y,col=INK,align='left',weight=600,wide=1e3)=>{x.font=`${weight} ${px}px ${face}`;while(px>16&&x.measureText(s).width>wide)x.font=`${weight} ${--px}px ${face}`;x.textAlign=align;x.fillStyle=col;x.fillText(s,at,y);return x.measureText(s).width;};
 const arc=(x,cx,cy,r,a,b,col,lw)=>{x.strokeStyle=col;x.lineWidth=lw;x.lineCap='round';x.beginPath();x.arc(cx,cy,r,a,b);x.stroke();};
 const was={},fresh=(n,...key)=>{const k=key.join('|');if(was[n]===k)return false;was[n]=k;return true;};
 return {meshes,textures:pages.map(p=>p.t),pane:()=>pane('doors',true),
  // d: see cabData() in experience.js. Everything but the moving picture is drawn only when it says something else.
  update(d,moving){
   const t=d.say;
   if(moving)on('drive',(x,w,h)=>{drawDrive(x,w,h,d.view);const s=d.view.signal;if(s){x.fillStyle='#0b1216d9';x.beginPath();x.roundRect(w-58,14,44,44,12);x.fill();x.fillStyle=s;x.beginPath();x.arc(w-36,36,13,0,7);x.fill();}});
   if(fresh('speed',d.kmh,d.limit,d.set,d.state,d.power,t('e','z')))on('speed',(x,w,h)=>{const a=Math.PI*.80,b=Math.PI*2.20,at=v=>a+(b-a)*Math.min(1,v/80),over=d.kmh>d.limit;arc(x,w/2,168,128,a,b,'#24323a',16);if(d.kmh>0)arc(x,w/2,168,128,a,at(d.kmh),over?BAD:LINE,16);arc(x,w/2,168,128,at(d.limit)-.012,at(d.limit)+.012,BAD,26);
     write(x,d.kmh,128,w/2,206,INK,'center',650);write(x,'km/h',26,w/2,242,DIM,'center',500);write(x,d.state[0],28,w/2,292,d.state[1],'center',650);
     x.strokeStyle=BAD;x.lineWidth=7;x.fillStyle='#fff';x.beginPath();x.arc(w-56,58,33,0,7);x.fill();x.stroke();write(x,d.limit,32,w-56,70,'#111','center',700);
     if(d.set){write(x,t('SET','目標'),20,54,44,DIM,'center');write(x,d.set,40,54,84,WARN,'center',650);}
     const k=Math.max(-1,Math.min(1,d.power));x.fillStyle='#24323a';x.fillRect(w-64,120,14,130);x.fillStyle=k<0?OK:LINE;x.fillRect(w-64,k<0?185:185-65*k,14,65*Math.abs(k));write(x,k<0?t('REGEN','回收'):t('POWER','動力'),19,w-57,276,DIM,'center');});
   if(fresh('battery',d.battery,d.range,t('e','z')))on('battery',(x,w,h)=>{write(x,t('Battery','電量'),27,22,42,DIM);write(x,d.battery+'%',78,22,122,INK,'left',650);x.fillStyle='#24323a';x.beginPath();x.roundRect(22,146,w-56,44,9);x.fill();x.fillRect(w-30,158,8,20);x.fillStyle=d.battery<20?BAD:d.battery<40?WARN:OK;x.beginPath();x.roundRect(26,150,(w-64)*d.battery/100,36,6);x.fill();write(x,t('Range ','可行駛 ')+d.range+' km',27,22,240,INK,'left',550,w-36);});
   if(fresh('heat',d.outside,d.inside,t('e','z')))on('heat',(x,w)=>{for(const [i,[n,v]] of [[t('Outside','車外'),d.outside],[t('Saloon','車廂'),d.inside]].entries()){write(x,n,24,22+i*118,42,DIM);write(x,v+'°',62,22+i*118,112,i?'#8fd3ff':WARN,'left',600);}});
   if(fresh('next',d.station,d.distance,d.here,d.late,t('e','z')))on('next',(x,w)=>{write(x,d.here?t('Now at','本站'):t('Next station','下一站'),26,20,40,d.here?OK:LINE);const words=d.station.split(' '),rows=[''];x.font=`650 42px ${face}`;if(words.length>1)for(const q of words){const s=(rows.at(-1)+' '+q).trim();if(rows.at(-1)&&x.measureText(s).width>w-34)rows.push(q);else rows[rows.length-1]=s;}else rows[0]=d.station;rows.slice(0,3).forEach((r,i)=>write(x,r,rows.length>2?34:42,20,88+i*(rows.length>2?37:46),INK,'left',650,w-32));write(x,d.distance,54,20,232,'#aef3ff','left',600,w-36);write(x,d.late,23,20,264,DIM,'left',550,w-34);});
   if(fresh('load',d.pax,t('e','z')))on('load',(x,w)=>{const full=d.pax/180,word=full<.34?[t('Seats free','尚有座位'),OK]:full<.72?[t('Standing','需站立'),WARN]:[t('Crowded','擠迫'),BAD];write(x,d.pax+t(' aboard',' 人'),30,20,42,INK,'left',650,w-36);for(let i=0;i<3;i++){const k=Math.min(1,full*[.92,1.16,.92][i]),X=20+i*74;x.fillStyle='#24323a';x.beginPath();x.roundRect(X,58,66,44,[i?5:16,i===2?16:5,5,5]);x.fill();x.fillStyle=k<.34?OK:k<.72?WARN:BAD;x.fillRect(X+4,98-36*k,58,36*k);}write(x,word[0],26,20,136,word[1],'left',600,w-36);});
   if(fresh('doors',d.open,d.side,d.ready,t('e','z')))on('doors',(x,w,h)=>{write(x,t('Doors','車門'),34,24,50,DIM);write(x,d.open?t('Open','開啟'):t('Locked','已鎖上'),40,w-24,50,d.open?WARN:OK,'right',650,w-150);x.translate(0,18);for(let i=0;i<3;i++){const X=26+i*157;x.fillStyle='#e9ecea';x.beginPath();x.roundRect(X,142,146,92,[i?8:34,i===2?34:8,i===2?34:8,i?8:34]);x.fill();x.fillStyle='#f07a2c';x.beginPath();x.roundRect(X+10,154,126,68,[i?4:24,i===2?24:4,i===2?24:4,i?4:24]);x.fill();
      for(const k of i===1?[.5]:[.27,.73])for(const s of [-1,1]){const open=d.open&&d.side===s;x.fillStyle=open?WARN:OK;const y=s<0?128:236,X2=X+146*k-20;if(open){x.fillRect(X2-16,y,14,12);x.fillRect(X2+42,y,14,12);}else x.fillRect(X2,y,40,12);}}});
  }};
}

// ---- Glass: where it is, the wiper on it and the rain
const PIVOT=[0,1.165],REACH=[.30,1.09],REST=-1.52,TURN=.95,PERIOD=1.75;// metres from the pivot; the angles it rests and turns at (flat below the view, not across it); seconds for there and back
const SWING=(TURN-REST)/2,MID=(TURN+REST)/2;
function glassFace(g){// z of the windscreen over x, y, on a grid
 const P=g.attributes.position,ix=g.index?.array,nx=43,ny=29,x0=-1.05,y0=1.15,dx=.05,dy=.05,z=new Float32Array(nx*ny).fill(NaN),n=(ix??P).length??P.count;
 for(let i=0;i<(ix?ix.length:P.count);i+=3){const t=[0,1,2].map(k=>{const q=ix?ix[i+k]:i+k;return [P.getX(q),P.getY(q),P.getZ(q)];});if(t.some(p=>Math.abs(p[0])>1.07||p[2]>-4.7))continue;const [a,b,c]=t,D=(b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1]);if(Math.abs(D)<1e-9)continue;
  for(let j=Math.max(0,Math.ceil((Math.min(a[1],b[1],c[1])-y0)/dy));j<=Math.min(ny-1,(Math.max(a[1],b[1],c[1])-y0)/dy);j++)for(let k=Math.max(0,Math.ceil((Math.min(a[0],b[0],c[0])-x0)/dx));k<=Math.min(nx-1,(Math.max(a[0],b[0],c[0])-x0)/dx);k++){const X=x0+k*dx,Y=y0+j*dy,u=((b[1]-c[1])*(X-c[0])+(c[0]-b[0])*(Y-c[1]))/D,v=((c[1]-a[1])*(X-c[0])+(a[0]-c[0])*(Y-c[1]))/D;if(u<-1e-4||v<-1e-4||u+v>1.0001)continue;const Z=u*a[2]+v*b[2]+(1-u-v)*c[2],o=j*nx+k;if(!(z[o]<Z))z[o]=Z;}}
 for(let pass=0;pass<40;pass++){let left=0;const old=z.slice();for(let j=0;j<ny;j++)for(let k=0;k<nx;k++){const o=j*nx+k;if(!Number.isNaN(old[o]))continue;let s=0,c=0;for(const [q,w] of [[j>0?o-nx:-1,1],[j<ny-1?o+nx:-1,1],[k>0?o-1:-1,1],[k<nx-1?o+1:-1,1]])if(q>=0&&!Number.isNaN(old[q])){s+=old[q]+(q===o-nx?-.0235:q===o+nx?.0235:0)*-1;c+=w;}if(c)z[o]=s/c;else left++;}if(!left)break;}
 return (X,Y)=>{const u=Math.min(nx-1.001,Math.max(0,(X-x0)/dx)),v=Math.min(ny-1.001,Math.max(0,(Y-y0)/dy)),i=u|0,j=v|0,a=u-i,b=v-j,o=j*nx+i;return (z[o]*(1-a)+z[o+1]*a)*(1-b)+(z[o+nx]*(1-a)+z[o+nx+1]*a)*b;};
}
const swing=u=>MID-SWING*Math.cos(u*2*Math.PI);
function createWiper(face){// rubber, its spine, and the arm; re-laid on the glass for each angle
 const N=14,sets=[{r0:REACH[0],r1:REACH[1],half:.0045,off:.004,deep:.014},{r0:REACH[0]-.005,r1:REACH[1]+.005,half:.008,off:.018,deep:.008},{r0:0,r1:.72,half:.011,off:.034,deep:.010}],count=sets.length*(N+1)*4+0,pos=new Float32Array(count*3),col=new Uint8Array(count*3),look=new Uint8Array(count*4),index=[];
 sets.forEach((s,k)=>{const base=k*(N+1)*4;for(let i=0;i<=N;i++)for(let c=0;c<4;c++){col.set(k?[24,25,27]:[10,10,11],(base+i*4+c)*3);look.set([k?120:0,k?100:190,0,0],(base+i*4+c)*4);}for(let i=0;i<N;i++)for(let c=0;c<4;c++){const a=base+i*4+c,b=base+i*4+(c+1)%4;index.push(a,b,a+4,b,b+4,a+4);}});
 const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(pos,3).setUsage(T.DynamicDrawUsage));g.setAttribute('normal',new T.BufferAttribute(Float32Array.from({length:count*3},(_,i)=>[0,.45,-.89][i%3]),3));g.setAttribute('aCol',new T.BufferAttribute(col,3,true));g.setAttribute('aLook',new T.BufferAttribute(look,4,true));g.setIndex(index);g.boundingSphere=new T.Sphere(new T.Vector3(0,1.7,-5.3),1.4);
 let last=NaN;const lay=a=>{if(a===last)return;last=a;const s=Math.sin(a),c=Math.cos(a);sets.forEach((q,k)=>{for(let i=0;i<=N;i++){const r=q.r0+(q.r1-q.r0)*i/N,half=q.half*(k===2?1.25-.5*i/N:1),off=q.off+(k===2?.016*Math.sin(Math.PI*i/N):0);for(let j=0;j<4;j++){const e=j===0||j===3?-half:half,X=PIVOT[0]+s*r+c*e,Y=PIVOT[1]+c*r-s*e;pos.set([X,Y,face(X,Y)-off-(j>1?q.deep:0)],(k*(N+1)*4+i*4+j)*3);}}});g.attributes.position.needsUpdate=true;};
 lay(REST);return {g,lay};
}
// Every drop is a cap of water on the outside of the glass. For each pixel of one the ray from the eye is bent on its way into the water and again on its
// way out through the curved side, then followed to the street: the small upside-down picture a real drop shows. What it meets there is read from the
// game's own last picture. Age since the blade last passed decides which drops have landed yet, so nothing has to be stored.
function rainMaterial(layers){
 return new T.ShaderMaterial({name:'cab_rain',transparent:true,depthWrite:false,side:T.DoubleSide,defines:{LAYERS:layers},
  uniforms:{uScene:{value:null},uTurn:{value:0},uWipe:{value:0},uRain:{value:0},uTime:{value:0},uEye:{value:new T.Vector3(0,1.74,-3.81)},uView:{value:new T.Matrix4()},uHaze:{value:new T.Color()},uLinear:{value:0},uNight:{value:0},uSpeed:{value:0}},
  vertexShader:'varying vec3 vP,vN;void main(){vP=position;vN=normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`uniform sampler2D uScene;uniform float uTurn,uWipe,uRain,uTime,uLinear,uNight,uSpeed;uniform vec3 uEye,uHaze;uniform mat4 uView;varying vec3 vP,vN;
  const float PI2=6.2831853,SWING=${SWING.toFixed(4)},MID=${MID.toFixed(4)},PERIOD=${PERIOD.toFixed(3)};const vec2 PIVOT=vec2(${PIVOT.map(v=>v.toFixed(3))}),REACH=vec2(${REACH.map(v=>v.toFixed(3))});
  vec4 hash(vec3 p){vec4 q=fract(vec4(p.xyzx)*vec4(.1031,.1030,.0973,.1099));q+=dot(q,q.wzxy+33.33);return fract((q.xxyz+q.yzzw)*q.zywx);}
  // seconds since the blade went by, and the number of that pass
  vec2 wiped(vec2 p,bool front){
   if(!front)return vec2(60.,0.);vec2 d=p-PIVOT;float r=length(d),a=atan(d.x,d.y);if(r<REACH.x||r>REACH.y||abs(a-MID)>SWING)return vec2(60.,0.);
   float u=acos((MID-a)/SWING)/PI2,x=uTurn-u,y=uTurn-1.+u;vec2 f=vec2(fract(x),floor(x)*2.),g=vec2(fract(y),floor(y)*2.+1.);vec2 k=f.x<g.x?f:g;return vec2(k.x*PERIOD+uWipe,k.y);}
  vec3 scene(vec3 from,vec3 dir){
   float t=dir.z<-.04?36./-dir.z:900.;if(dir.y<-.02)t=min(t,(from.y+.35)/-dir.y*1.6);vec4 q=uView*vec4(from+dir*t,1.);vec2 uv=q.xy/max(q.w,.01)*.5+.5;vec3 sky=uHaze;
   float off=max(max(-uv.x,uv.x-1.),max(.40-uv.y,uv.y-.97));uv=clamp(uv,vec2(.01,.42),vec2(.99,.96));vec2 e=vec2(.0042,0.),g=vec2(0.,.0088);vec3 c=(texture2D(uScene,uv+e).rgb+texture2D(uScene,uv-e).rgb+texture2D(uScene,uv+g).rgb+texture2D(uScene,uv-g).rgb)*.25;/* shrunk this far, single points would sparkle */c=mix(c,dir.y>0.?sky:c*.45,smoothstep(0.,.5,q.w<=0.?1.:off));return c;}
  // xy: where in the drop, in radii; z: radius in metres, 0 if none
  vec3 drops(vec2 p,float cell,float seed,float most,bool front){
   vec2 id=floor(p/cell);vec4 h=hash(vec3(id,seed));vec2 c=(id+.5+(h.xy-.5)*.42)*cell;vec2 w=wiped(front?c:vec2(9.),front);vec4 k=hash(vec3(id,seed+w.y*3.7+11.));c=(id+.5+(k.xy-.5)*.42)*cell;
   float land=k.z*(4.2-1.2*uRain),grown=smoothstep(land,land+.22,w.x);if(k.w>most||grown<=0.)return vec3(0.);float r=cell*(.13+.22*h.w*h.w)*mix(.6,1.,grown);
   vec2 q=(p-c)/r;q.y*=.86+.12*h.z;q.x*=1.+.16*sin(q.y*2.+h.z*6.);return dot(q,q)<1.?vec3(q,r):vec3(0.);}
  // where no blade comes: beads that let go and run, leaving a trail
  vec3 runs(vec2 p,bool front){
   vec2 cell=vec2(.105,.80);float col=floor(p.x/cell.x);vec4 h=hash(vec3(col,7.,3.));float y=p.y+uTime*(.05+.16*h.x)+h.y*3.,row=floor(y/cell.y);vec4 k=hash(vec3(col,row,5.));if(k.w>.62)return vec3(0.);
   float fy=(fract(y/cell.y)-.18)*cell.y,wob=sin(p.y*34.+h.z*40.)*.006+sin(p.y*13.+h.w*9.)*.009,X=p.x-(col+.5+(k.x-.5)*.45)*cell.x-wob;if(front&&wiped(vec2(p.x,p.y),front).x<20.)return vec3(0.);
   float r=.0095+.0060*k.y;vec2 q=vec2(X,fy*.72)/r;if(dot(q,q)<1.)return vec3(q,r);float bead=fract(p.y/.040+k.z),tr=r*(.52-.16*abs(bead-.5));if(fy>0.&&fy<cell.y*.6*(.4+k.y)&&abs(X)<tr)return vec3(X/tr,(bead-.5)*1.5,tr*.8);return vec3(0.);}
  void main(){
   bool front=abs(vN.z)>.35&&vP.z<-4.6;vec2 p=front?vP.xy:vec2(vP.z*1.2+9.,vP.y);if(uRain<.01)discard;float most=.62*uRain;
   vec3 d=drops(p,.082,1.,most*.62,front);if(d.z==0.)d=runs(p,front);if(d.z==0.)d=drops(p+.37,.050,2.,most*.85,front);
   #if LAYERS>2
   if(d.z==0.)d=drops(p+.71,.027,3.,most,front);
   #endif
   vec3 V=normalize(vP-uEye);
   if(d.z==0.){// the film the blade leaves for a moment
    vec2 w=wiped(p,front);float film=front?smoothstep(.30,.0,w.x)*step(w.x,50.):0.;if(film<.02)discard;float r=length(p-PIVOT);float streak=.5+.5*sin(r*420.+sin(r*90.)*3.);gl_FragColor=vec4(mix(uHaze,vec3(1.),.25)*mix(1.,.5,uNight),film*.14*streak);if(uLinear>.5)gl_FragColor.rgb=pow(gl_FragColor.rgb,vec3(2.2));return;}
   vec3 N=normalize(vN);if(dot(N,V)<0.)N=-N;// out of the cab
   vec3 R=front?normalize(cross(vec3(0.,1.,0.),N)):normalize(cross(vec3(0.,1.,0.),N)),U=cross(N,R);if(dot(R,front?vec3(1.,0.,0.):vec3(0.,0.,1.))<0.)R=-R;if(U.y<0.)U=-U;
   float rr=dot(d.xy,d.xy),h=sqrt(max(0.,1.-rr*.86));vec3 cap=normalize(N*(h+.16)+(R*d.x+U*d.y)*.80);
   vec3 inside=refract(V,-N,1./1.333),out1=refract(inside,-cap,1.333);bool trapped=dot(out1,out1)<.01;vec3 from=vP+(R*d.x+U*d.y)*0.;
   vec3 c=scene(from,trapped?normalize(reflect(inside,-cap)+N*.9):out1);
   float edge=smoothstep(.55,1.,rr);c*=mix(1.08,trapped?.55:.66,edge);
   float top=max(0.,dot(cap,normalize(N*.45+U*.80-R*.35)));c+=uHaze*pow(top,38.)*.75+uHaze*.10*smoothstep(.2,.9,-d.y)*(1.-edge);
   float a=smoothstep(1.,.62,rr)*.97;gl_FragColor=vec4(c,a);if(uLinear>.5)gl_FragColor.rgb=pow(max(gl_FragColor.rgb,0.),vec3(2.2));}`});
}

// Everything that belongs to one end's cab. `glass` is the car's glazing geometry.
let shared=null;
export function createCab(glass,paint,screens,lite){
 if(!shared){const P=glass.attributes.position,ix=glass.index.array,list=[];for(let i=0;i<ix.length;i+=3)if([0,1,2].every(k=>P.getZ(ix[i+k])<-3.75))list.push(ix[i],ix[i+1],ix[i+2]);const pane=new T.BufferGeometry();pane.setAttribute('position',P);pane.setAttribute('normal',glass.attributes.normal);pane.setIndex(list);const face=glassFace(glass);shared={fit:fitOut(),pane,face,rain:rainMaterial(lite?2:3)};}
 const root=new T.Group();root.name='cab';const fit=new T.Mesh(shared.fit,paint);fit.name='cab_fit';fit.receiveShadow=true;const wiper=createWiper(shared.face),blade=new T.Mesh(wiper.g,paint);blade.name='cab_wiper';
 const rain=new T.Mesh(shared.pane,shared.rain);rain.name='cab_rain';rain.renderOrder=6;rain.visible=false;const plates=screens.meshes();for(const m of plates)root.add(m);
 const feed=new T.Mesh(screens.pane(),new T.MeshBasicMaterial({toneMapped:false}));feed.name='cab_display_cctv';feed.material.userData.kit=true;feed.visible=false;root.add(fit,blade,rain,feed);
 return {root,fit,blade,rain,plates,feed,lay:wiper.lay};
}
// Runs the blade and the rain: one for the tram, whichever end is driven.
export function createCabWeather(){
 let turn=0,wet=0,dry=99;const m=new T.Matrix4();
 return {get turn(){return turn;},get wet(){return wet;},
  // falling: rain reaches the glass here (not under a roof)
  update(dt,{cab,inside,falling,raining,camera,haze,night,linear,speed}){
   wet=Math.min(1,Math.max(0,wet+dt*(falling?.45:raining?-.05:-.25)));
   const parked=turn%1<1e-4;if(raining||!parked){const next=turn+dt/PERIOD;turn=!raining&&Math.floor(next)>Math.floor(turn)?Math.floor(next):next;dry=0;}else dry+=dt;
   cab.lay(swing(turn));cab.rain.visible=inside&&wet>.01;if(!cab.rain.visible)return false;
   const u=cab.rain.material.uniforms;u.uTurn.value=turn;u.uWipe.value=raining?0:dry;u.uRain.value=wet;u.uTime.value+=dt*(.6+Math.min(1.4,speed*.08));u.uSpeed.value=speed;u.uHaze.value.copy(haze);u.uNight.value=night?1:0;u.uLinear.value=linear?1:0;
   u.uView.value.multiplyMatrices(camera.projectionMatrix,m.copy(camera.matrixWorldInverse).multiply(cab.rain.matrixWorld));u.uEye.value.copy(camera.position).applyMatrix4(m.copy(cab.rain.matrixWorld).invert());return true;}};
}
export const WIPER={PIVOT,REACH,REST,TURN,PERIOD,swing};
