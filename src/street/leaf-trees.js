// Trees and shrubs drawn the way The Bridge (Victoria Road footbridge game, public/garden.js and grove.js) draws them: forked limbs
// carrying sprays of painted leaf cards. Card normals point out of the crown, so light wraps around the mass while the cards
// break its outline. Every tree in the city goes through here. Close trees are whole; far ones are a few leaf clusters.
import * as T from 'three';
import {LITE} from '../lite.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {FX,FX_LIB,FX_LEAF} from '../look-trial.js';

export const breeze={value:0},treeNight={value:0};
const random=seed=>()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);

// Leaf sprays painted once, side by side: broad leaves (fig, camphor), slender ones (acacia, paperbark), the same with pink, red or
// yellow blossom over them, and a palm frond. Transparent texels keep a leaf colour so that distant mip levels never pull a dark
// rim into the edges.
const BROAD=0,FINE=1,PINK=2,RED=3,YELLOW=4,FROND=5,COLUMNS=6,PETALS={[PINK]:[214,92,168],[RED]:[226,66,30],[YELLOW]:[240,192,34]};
function leaves(){
 const S=384,canvas=document.createElement('canvas');canvas.width=S*COLUMNS;canvas.height=S;
 const g=canvas.getContext('2d',{willReadFrequently:true}),k=S/512,rnd=random(524);
 function leaf(x,y,a,l,w,v,warm){
  const c=Math.cos(a),s=Math.sin(a),at=(u,h)=>[x+c*u*l-s*h*w,y+s*u*l+c*h*w];
  for(const side of [-1,1]){
   const b=v*(side<0?.80:1.09);
   g.fillStyle='rgb('+[b*(.80+warm*.24),b,b*(.62-warm*.17)].map(n=>Math.min(255,n|0))+')';
   g.beginPath();g.moveTo(...at(0,0));g.quadraticCurveTo(...at(.38,side*1.15),...at(1,0));g.closePath();g.fill();
  }
 }
 for(let column=0;column<FROND;column++){
  const fine=column===FINE||column===RED?1:0,petals=PETALS[column],cx=S*(column+.5),cy=S*.5,count=fine?210:190;
  for(let i=0;i<count;i++){
   // Dark inner twigs first, bright outer ones last. The rim is uneven.
   const depth=i/count,a=i*2.39996+rnd()*.5;
   const reach=S*(.10+.30*Math.sqrt(rnd()))*(.80+.26*Math.sin(3*a+fine*2)+.10*Math.sin(7*a));
   const x=cx+Math.cos(a)*reach*.82,y=cy+Math.sin(a)*reach*.82;
   const dir=a+(rnd()-.5)*1.5,n=fine?9:6,len=(fine?40:34)*k*(.7+.6*rnd());
   const tone=44+150*depth*depth+40*rnd(),warm=rnd()*depth;
   g.strokeStyle='rgb(88,80,56)';g.lineWidth=1.7*k;
   g.beginPath();g.moveTo(x,y);g.lineTo(x+Math.cos(dir)*len,y+Math.sin(dir)*len);g.stroke();
   for(let j=0;j<n;j++){
    const t=(j+.5)/n,s=j%2?1:-1,turn=dir+s*(fine?.62:.95)*(1-.45*t)+(rnd()-.5)*.4;
    leaf(x+Math.cos(dir)*len*t,y+Math.sin(dir)*len*t,turn,(fine?22:21)*k*(.7+.6*rnd()),(fine?3.4:7.6)*k,tone*(.86+.28*rnd()),warm);
   }
   leaf(x+Math.cos(dir)*len,y+Math.sin(dir)*len,dir,(fine?22:23)*k,(fine?3.4:8)*k,tone,warm);
   // Blossom in loose bunches, on the outer twigs only.
   if(petals&&depth>.30&&rnd()<.82)for(let j=0;j<5;j++){
    const u=x+Math.cos(dir)*len+(rnd()-.5)*24*k,v=y+Math.sin(dir)*len+(rnd()-.5)*24*k,b=.62+.5*rnd();
    g.fillStyle='rgb('+petals.map(n=>Math.min(255,n*b|0))+')';
    for(let q=0;q<5;q++){const t=q*1.257+rnd();g.beginPath();g.ellipse(u+Math.cos(t)*4*k,v+Math.sin(t)*4*k,5.2*k,3.2*k,t,0,7);g.fill();}
   }
  }
 }
 // The frond runs up its column: a pale rib with leaflets swept towards the tip.
 g.strokeStyle='rgb(150,150,84)';g.lineWidth=5*k;g.beginPath();g.moveTo(S*(FROND+.5),S);g.lineTo(S*(FROND+.5),S*.03);g.stroke();
 for(let i=0;i<86;i++){const t=i/86,l=S*.44*Math.sin(Math.PI*Math.min(1,.16+t*.86))**.7;
  for(const side of [-1,1])leaf(S*(FROND+.5),S*(1-t*.96),side>0?-.62-.5*t:-Math.PI+.62+.5*t,l*(.86+.2*rnd()),5.4*k,86+92*rnd(),rnd()*.6);}
 const d=g.getImageData(0,0,S*COLUMNS,S).data;
 for(let i=0;i<d.length;i+=4)if(d[i+3]<24){d[i]=104;d[i+1]=132;d[i+2]=72;}
 const map=new T.DataTexture(new Uint8Array(d.buffer),S*COLUMNS,S);
 map.colorSpace=T.SRGBColorSpace;map.generateMipmaps=true;map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter;
 map.anisotropy=4;map.needsUpdate=true;
 return map;
}

// Leaf cards over a crown of radii `size3` at `at`, with a dark core filling the gaps when `core` is set.
function sprays(out,{cards,size,shell,core=0,at=[0,0,0],scale=[1,1,1],seed=8713,tone=1,heart=null,column=BROAD,dark=.16}){
 const rnd=random(seed),p=new T.Vector3(),c=new T.Vector3(),n=new T.Vector3(),q3=new T.Vector3();
 const put=(p,n,u,v,shade)=>{
  q3.set(p.x*scale[0]+at[0],p.y*scale[1]+at[1],p.z*scale[2]+at[2]);out.pos.push(q3.x,q3.y,q3.z);
  // Lean each spray's normals towards the whole crown, so a tree is lit as one mass.
  if(heart){n.multiplyScalar(.55).addScaledVector(q3.sub(heart).normalize(),.6).normalize();}
  out.nor.push(n.x,n.y,n.z);out.uv.push(u,v);out.shade.push(shade);
 };
 for(let i=0;i<cards;i++){
  const y=1-2*(i+.5)/cards,r=Math.sqrt(1-y*y),a=i*2.39996+seed;
  c.set(Math.cos(a)*r,y,Math.sin(a)*r).multiplyScalar(shell*(.80+.34*rnd()));
  const face=c.clone().normalize().add(new T.Vector3(rnd()-.5,rnd()*.8-.1,rnd()-.5).multiplyScalar(1.25)).normalize();
  const u=new T.Vector3(-face.z,(rnd()-.5)*.8,face.x).normalize(),v=face.clone().cross(u).normalize();
  u.crossVectors(v,face);
  const turn=rnd()*6.283,s=size*(.78+.44*rnd()),o=out.pos.length/3;
  for(const [q,w] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
   const e=q*Math.cos(turn)-w*Math.sin(turn),f=q*Math.sin(turn)+w*Math.cos(turn);
   p.copy(c).addScaledVector(u,e*s).addScaledVector(v,f*s);
   n.copy(p).normalize().multiplyScalar(.8).addScaledVector(face,.35).normalize();
   put(p,n,(column+.5+q*.5)/COLUMNS,.5+w*.5,tone*Math.min(1.15,.16+.90*p.length())*(.70+.38*p.y));
  }
  out.idx.push(o,o+1,o+2,o,o+2,o+3);
 }
 if(core){
  const body=new T.OctahedronGeometry(core,size<=.5||cards<8||LITE?0:1),b=body.attributes.position,o=out.pos.length/3;
  for(let i=0;i<b.count;i++){p.fromBufferAttribute(b,i);n.copy(p).normalize();put(p,n,.5/COLUMNS,.5,-dark);out.idx.push(o+i);}
  body.dispose();
 }
}
const sink=()=>({pos:[],nor:[],uv:[],shade:[],idx:[]});
function geometry(o){
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(o.pos,3));g.setAttribute('normal',new T.Float32BufferAttribute(o.nor,3));
 g.setAttribute('uv',new T.Float32BufferAttribute(o.uv,2));g.setAttribute('leafShade',new T.Float32BufferAttribute(o.shade,1));g.setIndex(o.idx);
 g.computeBoundingSphere();return g;
}

const UP=new T.Vector3(0,1,0);
const rods=()=>{const bark=[];return {bark,rod(a,b,w,sides,hex,taper=.72){
 const A=new T.Vector3(...a),d=new T.Vector3(...b).sub(A),l=d.length(),g=new T.CylinderGeometry(w*taper,w,l,sides,1,true).translate(0,l/2,0);
 g.applyQuaternion(new T.Quaternion().setFromUnitVectors(UP,d.normalize())).translate(A.x,A.y,A.z);
 const c=new T.Color(hex);g.setAttribute('color',new T.Float32BufferAttribute(Array.from({length:g.attributes.position.count},()=>[c.r,c.g,c.b]).flat(),3));
 bark.push(g);}};};
// Every shape is 1 m tall with a crown radius of `r`; the instance scales it.
// A spreading tree (grove.js spreading): trunk, limbs, forks and twigs. `stems` trunks for a banyan, `flat` for a layered umbrella.
function spreading(seed,{r,fork=.32,rise=1,full=1,leaf=BROAD,bloom=0,blossom=PINK,bark:hex=0x5d5247,trunk:thick=.026,limbs=7,stems=1,flat=.72,lean=.02,spray=1,roots=0}){
 const rnd=random(seed),between=(a,b)=>a+(b-a)*rnd(),{bark,rod}=rods(),out=sink(),heart=new T.Vector3(0,.6,0);
 for(let i=0;i<limbs;i++){
  const stem=i%stems,sa=stem*6.283/stems+seed,away=stems>1?.05:0;
  const trunk=[Math.cos(sa)*away*1.7+lean*(seed%2?1:-1),fork,Math.sin(sa)*away*1.7+lean];
  if(i<stems)rod([Math.cos(sa)*away,-.02,Math.sin(sa)*away],trunk,thick/Math.sqrt(stems)*1.2,6,hex);
  const a=i*2.4+rnd()*.4,dx=Math.cos(a),dz=Math.sin(a),v=[trunk[0]+dx*r*.34,trunk[1]+between(.13,.30)*rise,trunk[2]+dz*r*.36];
  rod(trunk,v,thick*.5,4,hex);
  if(i<roots)rod([v[0]+dx*r*.2,-.02,v[2]+dz*r*.2],[v[0]+dx*r*.16,v[1]+.05,v[2]+dz*r*.16],.006,3,hex,1);
  for(let j=0;j<3;j++){
   const b=a+between(-1,1),p=[v[0]+r*.36*Math.cos(b),v[1]+between(.05,.2)*rise,v[2]+r*.36*Math.sin(b)];
   rod(v,p,thick*.21,3,hex);
   for(let k=0;k<2;k++){
    if(rnd()>full)continue;
    const c=b+(k-.5)*1.5,s=r*between(.27,.44)*spray;
    sprays(out,{cards:3,size:.72,shell:.38,at:[p[0]+Math.cos(c)*r*.30+between(-.05,.05),Math.min(.95,p[1]+between(.02,.15)*rise),p[2]+Math.sin(c)*r*.30+between(-.05,.05)],scale:[s,s*flat,s],seed:1+(rnd()*1e6|0),tone:between(.86,1.14),heart,column:rnd()<bloom?blossom:leaf});
   }
  }
 }
 return {leaf:geometry(out),bark:mergeGeometries(bark)};
}
// A straight stem clothed from `from` to the top, as wide at each height as `wide(t)` says: ovals, columns and tiered cones.
function clothed(seed,{r,from=.24,rings=7,per=5,wide,leaf=BROAD,bloom=0,blossom=PINK,bark:hex=0x5d5247,trunk:thick=.024,flat=.8,gap=0}){
 const rnd=random(seed),{bark,rod}=rods(),out=sink(),heart=new T.Vector3(0,.55,0);
 rod([0,-.02,0],[.01,.5,0],thick,6,hex);rod([.01,.5,0],[0,.95,0],thick*.7,5,hex,.25);
 for(let i=0;i<rings;i++){
  const t=(i+.4)/rings,y=from+(.96-from)*t,w=r*wide(t),n=Math.max(1,Math.round(per*Math.sqrt(wide(t))));
  for(let j=0;j<n;j++){
   const a=j*6.283/n+i*2.1+rnd()*.7,d=w*(j%3?.70:.34)*(.86+.24*rnd())*(n>1?1:0),s=Math.max(r*.26,Math.min(r*.42,w*.60))*(.85+.3*rnd());
   if(j%2===0&&t<.8)rod([0,y-.07,0],[Math.cos(a)*d,y,Math.sin(a)*d],thick*.24,3,hex);
   sprays(out,{cards:4,size:.72,shell:.42,at:[Math.cos(a)*d,y+(rnd()-.5)*.03,Math.sin(a)*d],scale:[s,s*flat*(gap?.45:1),s],seed:1+(rnd()*1e6|0),tone:.84+.32*rnd(),heart,column:rnd()<bloom?blossom:leaf});
  }
 }
 return {leaf:geometry(out),bark:mergeGeometries(bark)};
}
// Royal palm: a pale bottle trunk, a green crownshaft and fronds that arch over and hang.
function fronds(out,{n,parts,length,at,seed,wide=.17}){
 const rnd=random(seed);
 for(let i=0;i<n;i++){
  const a=i*2.39996+rnd()*.3,up=1.15-1.25*(i/n),l=length*(.86+.28*rnd()),dx=Math.cos(a),dz=Math.sin(a);let x=0,y=0,pitch=up;const o=out.pos.length/3;
  for(let k=0;k<=parts;k++){
   const t=k/parts,sag=wide*length*.35;
   for(const side of [-1,1]){const w=side*wide*length*(k?1:.4);
    out.pos.push(at[0]+dx*x-dz*w,at[1]+y-Math.abs(side)*sag*t*.6,at[2]+dz*x+dx*w);out.nor.push(dx*.45,.8,dz*.45);out.uv.push((FROND+.5+side*.5)/COLUMNS,1-t);out.shade.push(.62+.5*t);}
   x+=Math.cos(pitch)*l/parts;y+=Math.sin(pitch)*l/parts;pitch-=(1.5+.5*rnd())/parts;
   if(k){const q=o+k*2;out.idx.push(q-2,q-1,q,q-1,q+1,q);}
  }
 }
}
function palm(seed,{r}){
 const {bark,rod}=rods(),out=sink();
 rod([0,-.02,0],[.004,.30,0],.022,7,0x9a9488,1.12);rod([.004,.30,0],[0,.72,0],.0246,7,0x9a9488,.66);rod([0,.72,0],[0,.82,0],.0165,6,0x5f7d3c,.6);
 fronds(out,{n:15,parts:4,length:r*1.12,at:[0,.81,0],seed});
 return {leaf:geometry(out),bark:mergeGeometries(bark)};
}
// The same shapes for far off: a handful of large sprays, and the trunk as one dark blade pair.
function distant(seed,{r,far=[[0,.63,0,.86,.30],[1,.62,.52,.5,.35]],leaf=BROAD,bloom=0,blossom=PINK,stem=.45,pale=0,palm:isPalm}){
 const rnd=random(seed),out=sink(),heart=new T.Vector3(0,.6,0);
 if(isPalm)fronds(out,{n:9,parts:2,length:r*1.12,at:[0,.81,0],seed,wide:.2});
 else for(const [ring,y,d,w,h] of far){
  if(!ring)sprays(out,{cards:7,size:.62,shell:.62,core:.62,at:[0,y,0],scale:[r*w,h,r*w],seed,heart,dark:.30,column:rnd()<bloom?blossom:leaf});
  else for(let i=0;i<4;i++){const a=i*1.571+rnd()+ring,s=r*w;sprays(out,{cards:4,size:.72,shell:.5,at:[Math.cos(a)*r*d,y+(rnd()-.4)*.2*(h>.2?1:.3),Math.sin(a)*r*d],scale:[s,s*h*2,s],seed:seed+i*37+ring*91,heart,column:rnd()<bloom?blossom:leaf});}
 }
 for(const [x,z] of [[.02,0],[0,.02]]){const o=out.pos.length/3;for(const [u,y] of [[-1,0],[1,0],[1,stem],[-1,stem]]){out.pos.push(x*u,y,z*u);out.nor.push(0,.3,1);out.uv.push(.5/COLUMNS,.5);out.shade.push(pale?-pale:-.13);}out.idx.push(o,o+1,o+2,o,o+2,o+3);}
 return geometry(out);
}

// What grows along a Hong Kong road. h: height in metres, r: crown radius over height, tint: leaf colour over the painted sprays.
// grown: how the far shape changes where the near one is a ready-made tree, so that the two match at the changeover.
const oval=t=>.45+.95*Math.sin(Math.PI*Math.min(1,.18+t*.78))-.32*t,column=t=>.86+.24*Math.sin(t*9)-.45*t*t*t,cone=t=>1.08-.92*t;
export const SPECIES=[
 {id:'chinese banyan',h:[8,12.5],r:.60,tint:[.66,.86,.72],make:spreading,near:[[401,{fork:.22,stems:3,trunk:.036,limbs:9,roots:5,bark:0x6b6459,flat:.8,spray:1.12}],[1571,{r:.54,fork:.26,stems:2,trunk:.034,limbs:8,roots:3,bark:0x6b6459,flat:.8,spray:1.1}]],far:{far:[[0,.60,0,.90,.34],[1,.52,.62,.50,.32]],stem:.4}},
 {id:'camphor',h:[8.5,13],r:.36,tint:[.92,1.0,.74],make:clothed,near:[[913,{wide:oval,rings:8,per:9}],[733,{r:.33,wide:oval,rings:7,per:8,from:.32}]],far:{far:[[0,.60,0,.95,.38],[1,.42,.45,.52,.36],[2,.78,.32,.5,.3]],stem:.4}},
 {id:'flame tree',h:[6.5,9.5],r:.64,tint:[1.02,1.05,.74],make:spreading,near:[[619,{fork:.42,rise:.62,leaf:FINE,bloom:.42,blossom:RED,flat:.38,limbs:8,bark:0x74695c}],[2203,{r:.58,fork:.46,rise:.58,leaf:FINE,bloom:.12,blossom:RED,flat:.38,limbs:8,bark:0x74695c}]],far:{far:[[0,.70,0,.88,.15],[1,.64,.62,.52,.12]],leaf:FINE,bloom:.4,blossom:RED,stem:.6},grown:{bloom:.55}},
 {id:'bauhinia',h:[4.8,7.5],r:.42,tint:[.95,1.02,.86],make:spreading,near:[[571,{fork:.26,bloom:.50,full:.85,bark:0x6e6358}],[827,{r:.38,fork:.30,bloom:.30,full:.78,bark:0x6e6358,lean:.05}]],far:{bloom:.45},grown:{bloom:.85,tint:[1.05,.80,1.0]}},
 {id:'paperbark',h:[9.5,14.5],r:.17,tint:[.76,.88,.90],make:clothed,near:[[1031,{wide:column,rings:9,per:4,leaf:FINE,from:.26,bark:0xb8ad9a,trunk:.022}],[1733,{r:.15,wide:column,rings:10,per:3,leaf:FINE,from:.20,bark:0xb8ad9a,trunk:.022,flat:1}]],far:{far:[[0,.60,0,1.15,.38],[1,.40,.35,.8,.55],[2,.82,.22,.7,.55]],leaf:FINE,stem:.4,pale:.42}},
 {id:'royal palm',h:[9,13.5],r:.24,tint:[.94,1.04,.80],make:palm,near:[[41,{}],[97,{r:.22}]],far:{palm:true,stem:.8,pale:.38}},
 {id:'hoop pine',h:[9,15],r:.20,tint:[.52,.70,.62],make:clothed,near:[[1151,{wide:cone,rings:11,per:6,leaf:FINE,from:.12,gap:1,bark:0x4d443b}],[1907,{r:.23,wide:cone,rings:9,per:6,leaf:FINE,from:.16,gap:1,bark:0x4d443b}]],far:{far:[[1,.24,.42,.85,.14],[2,.46,.32,.68,.14],[3,.68,.2,.5,.16],[0,.80,0,.42,.2]],leaf:FINE,stem:.8}},
 {id:'acacia',h:[6.5,10.5],r:.46,tint:[1.12,1.06,.62],make:spreading,near:[[311,{fork:.30,leaf:FINE,lean:.07,full:.86,bark:0x5a5148}],[1409,{r:.40,fork:.38,rise:1.15,leaf:FINE,lean:.05,full:.74,bark:0x5a5148}]],far:{leaf:FINE}},
 {id:'golden trumpet',h:[4.5,6.8],r:.36,tint:[1.05,1.02,.80],make:spreading,near:[[2017,{fork:.36,bloom:.62,blossom:YELLOW,full:.72}],[2333,{r:.33,fork:.34,bloom:.25,blossom:YELLOW,full:.80}]],far:{bloom:.5,blossom:YELLOW},grown:{bloom:1,tint:[1.25,1.2,.8]}},
 {id:'macaranga',h:[5,8.5],r:.50,tint:[1.10,1.12,.72],make:spreading,near:[[1217,{fork:.18,rise:1.2,limbs:8,spray:1.2,bark:0x7b7264}],[2609,{r:.45,fork:.24,rise:1.15,spray:1.15,bark:0x7b7264}]],far:{far:[[0,.56,0,.92,.38],[1,.46,.52,.5,.36]],stem:.3}},
];
export const speciesOf=Object.fromEntries(SPECIES.map((s,i)=>[s.id,i]));

let foliage,wood;
function leafage(){
 if(foliage)return foliage;
 const m=foliage=new T.MeshStandardMaterial({map:leaves(),side:T.DoubleSide,alphaTest:.42,roughness:.82});
 m.name='leafage';
 m.onBeforeCompile=s=>{
  T.Material.prototype.onBeforeCompile.call(m,s);// shared fog and sun uniforms
  s.uniforms.breeze11=breeze;s.uniforms.treeNight=treeNight;Object.assign(s.uniforms,FX);
  s.vertexShader='uniform float breeze11;attribute float leafShade;varying float vShade;varying vec3 vTint;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
   vec3 root=instanceMatrix[3].xyz;
   vShade=leafShade;vTint=instanceColor;
   float sway=length(instanceMatrix[0].xyz);
   transformed.xz+=vec2(sin(breeze11+root.z*.61+position.y*9.1),cos(breeze11*.83+root.x*.57+position.x*7.4))*.045/max(1.,sway)*step(0.,leafShade);`);
  s.fragmentShader='uniform float treeNight;varying float vShade;varying vec3 vTint;\n'+s.fragmentShader.replace('#include <fog_pars_fragment>','#include <fog_pars_fragment>\n'+FX_LIB).replace('#include <lights_fragment_end>','#include <lights_fragment_end>\n'+FX_LEAF).replace('#include <map_fragment>',`#include <map_fragment>
   // Mip filtering thins small leaves. Give the lost coverage back.
   vec2 fx=dFdx(vMapUv)*vec2(2304.,384.),fy=dFdy(vMapUv)*vec2(2304.,384.);
   float mipLevel=max(0.,.5*log2(max(dot(fx,fx),dot(fy,fy))));
   diffuseColor.a=vShade<0.?1.:min(1.,diffuseColor.a*(1.+.24*mipLevel));
   diffuseColor.rgb=mix(vec3(dot(diffuseColor.rgb,vec3(.3,.6,.1))),diffuseColor.rgb,.98)*vTint*vec3(1.12,1.16,.98)*abs(vShade);`).replace('#include <color_fragment>','')
   .replace('#include <normal_fragment_begin>',`#include <normal_fragment_begin>
   normal=normalize(vNormal);`)
   .replace('#include <lights_physical_fragment>',`#include <lights_physical_fragment>
   // Crown normals can face away from the eye, where Fresnel would glare.
   material.specularColor=vec3(0.);material.specularF90=0.;`)
   .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
   totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.86,.62)*treeNight*.11;`);
 };
 m.customProgramCacheKey=()=>'bridge-leafage-species';
 return m;
}
const barkMaterial=()=>wood??=new T.MeshStandardMaterial({vertexColors:true,roughness:.95});

const NEAR=LITE?40:58,MID=LITE?40:150,FAR=640,SHRUB=LITE?105:170;// MID: ready-made trees only
// items: {x,y,z,h (height m), r (crown radius m), shrub}. features: ready-made shapes by species id (feature-trees.js), drawn in place of the
// painted ones when close. update(camera) refills the visible instances when the view changes.
export function createLeafTrees(items,features=new Map()){
 const root=new T.Group();root.name='Leaf trees';
 const near=SPECIES.map(sp=>features.get(sp.id)??sp.near.map(([seed,o])=>({r:o.r??sp.r,...sp.make(seed,{r:sp.r,...o})}))),far=SPECIES.map((sp,i)=>({r:sp.r,leaf:distant(sp.near[0][0],{r:sp.r,...sp.far,...(features.has(sp.id)&&sp.grown)})}));
 // Hedge plants: a clipped green mound, a flowering one, a loose feathery one.
 // 3 to 5 fill the planters (ground-plan.js): low lime mounds, red cordyline, dark clipped hedge.
 const bushes=[[BROAD,0,.70,[.62,.62,.62]],[BROAD,.5,.72,[.62,.56,.62]],[FINE,0,.80,[.60,.74,.60]],[BROAD,0,.70,[.74,.60,.74]],[FROND,0,.52,[.60,.70,.60]],[BROAD,0,.66,[.76,.68,.76]]].map(([column,bloom,shell,scale],i)=>{const out=sink(),bed=i>2,half=bloom?6:bed?15:12;
  // In a planter the plants run together: more, smaller sprays, and a core as light as the leaves.
  sprays(out,{cards:half,size:bed?.40:.50,shell,core:bed?.52:.56,dark:bed?.46:.30,tone:bed?1.22:1,seed:77+i*13,at:[0,.55,0],scale,column});if(bloom)sprays(out,{cards:6,size:.48,shell:shell+.08,seed:191,at:[0,.55,0],scale,column:PINK});return geometry(out);});
 const list=items.map(t=>{
  const hash=Math.abs(Math.sin(t.x*12.9898+t.z*78.233)*43758.5453)%1,other=hash*97.13%1,kind=t.shrub?t.kind??Math.floor(other*3):t.kind??Math.floor(Math.abs(Math.sin(Math.floor(t.x/34)*7.7+Math.floor(t.z/34)*3.1)*999)%1*SPECIES.length);
  // Every plant has its own green: older leaves darker and bluer, new growth yellower.
  const tint=t.shrub?[[.80,.98,.76],[.95,1.02,.86],[1.02,1.08,.70],[1.42,1.36,.44],[1.38,.25,.40],[.62,.80,.62]][kind]:(features.has(SPECIES[kind].id)&&SPECIES[kind].grown?.tint)||SPECIES[kind].tint,light=.80+.38*other,warm=(hash-.5)*.22;
  return {...t,hash,kind,variant:hash>.5?1:0,colour:[tint[0]*light*(1+warm),tint[1]*light,tint[2]*light*(1-warm)],own:[light*(1+warm*.5),light,light*(1-warm*.5)]};});// own: for ready-made trees, already in their colours
 const trees=list.filter(t=>!t.shrub),shrubs=list.filter(t=>t.shrub),BLOCK=48,blocks=new Map();
 for(const t of shrubs){const k=Math.floor(t.x/BLOCK)+','+Math.floor(t.z/BLOCK);(blocks.get(k)??blocks.set(k,{x:(Math.floor(t.x/BLOCK)+.5)*BLOCK,z:(Math.floor(t.z/BLOCK)+.5)*BLOCK,list:[]}).get(k)).list.push(t);}
 const bucket=(geo,mat,cap,shadow,name)=>{const m=new T.InstancedMesh(geo,mat,Math.max(1,cap));m.count=0;m.frustumCulled=false;m.castShadow=shadow;m.receiveShadow=true;m.name=name;
  if(mat!==wood)m.instanceColor=new T.InstancedBufferAttribute(new Float32Array(Math.max(1,cap)*3),3);root.add(m);return m;};
 const tally=Array(SPECIES.length).fill(0);for(const t of trees)tally[t.kind]++;
 const nearLeaf=near.map(v=>v.map(s=>bucket(s.leaf,s.leafMaterial??leafage(),160,true,'leaf-tree near vegetation'))),nearBark=near.map(v=>v.map(s=>bucket(s.bark,s.barkMaterial??barkMaterial(),160,true,'leaf-tree near wood')));
 const mids=near.map((v,k)=>v.map((s,i)=>s.mid&&[s.mid.leaf,s.mid.bark].map((g,j)=>bucket(g,j?s.barkMaterial:s.leafMaterial,Math.min(400,tally[k]),false,'leaf-tree middle '+(j?'wood':'vegetation')))));
 const farLeaf=far.map((s,i)=>bucket(s.leaf,leafage(),tally[i],false,'leaf-tree far vegetation')),bushMesh=bushes.map((g,i)=>bucket(g,leafage(),shrubs.filter(t=>t.kind===i).length,false,'leaf-shrub vegetation'));
 const M=new T.Matrix4(),Q=new T.Quaternion(),P=new T.Vector3(),S=new T.Vector3(),at=new T.Vector3(1e9,0,0),dir=new T.Vector3(),last=new T.Vector3();
 const place=(mesh,t,r,colour=t.colour)=>{if(mesh.count>=mesh.instanceMatrix.count)return;Q.setFromAxisAngle(UP,t.hash*40);M.compose(P.set(t.x,t.y,t.z),Q,S.set(t.r/r,t.h,t.r/r));mesh.setMatrixAt(mesh.count,M);mesh.instanceColor?.array.set(colour,mesh.count*3);mesh.count++;};
 function update(camera,force=false){
  const p=camera.position;camera.getWorldDirection(dir);
  if(!force&&p.distanceToSquared(at)<16&&dir.dot(last)>.985)return;
  at.copy(p);last.copy(dir);
  for(const m of root.children)m.count=0;
  const l=Math.hypot(dir.x,dir.z)||1,dx=dir.x/l,dz=dir.z/l;
  for(const t of trees){const x=t.x-p.x,z=t.z-p.z,d=Math.hypot(x,z);if(d>FAR||x*dx+z*dz<-40+d*.12)continue;
   const k=t.kind,v=t.variant;
   if(d<NEAR&&nearLeaf[k][v].count<160){const s=near[k][v],c=s.leafMaterial?t.own:t.colour;place(nearLeaf[k][v],t,s.r,c);place(nearBark[k][v],t,s.r,c);}
   else if(d<MID&&mids[k][v]){for(const m of mids[k][v])place(m,t,near[k][v].r,t.own);}
   else place(farLeaf[k],t,far[k].r);}
  for(const b of blocks.values())if(Math.hypot(b.x-p.x,b.z-p.z)<SHRUB+BLOCK*.71)for(const t of b.list){const x=t.x-p.x,z=t.z-p.z,d=Math.hypot(x,z);if(d<SHRUB&&x*dx+z*dz>-14+d*.12)place(bushMesh[t.kind],t,.62);}
  for(const m of root.children){m.visible=m.count>0;m.instanceMatrix.clearUpdateRanges();m.instanceMatrix.addUpdateRange(0,m.count*16);m.instanceMatrix.needsUpdate=true;if(m.instanceColor){m.instanceColor.clearUpdateRanges();m.instanceColor.addUpdateRange(0,m.count*3);m.instanceColor.needsUpdate=true;}}
 }
 root.userData.items=list;
 return {root,update,count:{trees:trees.length,shrubs:shrubs.length}};
}

// Take over every tree and shrub the older builders planted: read their places and sizes, then remove their meshes.
export function harvestTrees(scene){
 const items=[],drop=[],m=new T.Matrix4(),p=new T.Vector3(),q=new T.Quaternion(),s=new T.Vector3();
 scene.updateMatrixWorld(true);
 scene.traverse(o=>{
  if(!o.isInstancedMesh)return;
  const n=o.name,trunk=/(^|-)trunk-|tree trunks$/.test(n),shrub=/^(tree-shrub-leaf|garden-shrub|vegetation-shrub-0|village shrubs)/.test(n);
  const lot=n==='lot vegetation',bark=lot&&!!o.geometry.attributes.color;
  if(!trunk&&!shrub&&!lot&&!/(^|-)foliage-|tree vegetation$|^tree-shrub-|^vegetation-shrub-|^tree_(stakes|guard)/.test(n))return;
  drop.push(o);if(!trunk&&!shrub&&!bark)return;
  o.geometry.computeBoundingBox();const b=o.geometry.boundingBox;
  for(let i=0;i<o.count;i++){
   o.getMatrixAt(i,m);m.premultiply(o.matrixWorld).decompose(p,q,s);
   const h=s.y*(b.max.y-b.min.y),y=p.y+b.min.y*s.y;
   if(!(h>.05))continue;
   if(shrub)items.push({x:p.x,y,z:p.z,h:Math.min(2.2,Math.max(.7,h)),r:Math.min(1.5,Math.max(.6,h*.75)),shrub:true});
   else items.push({x:p.x,y,z:p.z,h:Math.max(4.5,h),r:Math.min(6,Math.max(2.2,h*.42))});
  }
 });
 for(const o of drop)o.removeFromParent();
 return items;
}
