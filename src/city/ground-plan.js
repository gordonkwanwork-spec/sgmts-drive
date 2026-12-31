// The ground between the buildings and the line (Gordon, 31 December 2026, with street photos): paving grows out of the buildings and joins its
// neighbours and the footway; planters stand behind the footway and as islands in the paving, behind low granite edging, with shrubs in
// layers; under the trees the ground is worn; some premises are fenced. Worked out once, by looking down on the finished scene in a one-metre
// grid, and kept with the other start-up results.
import * as T from 'three';

const TILE=64,PAD=1,REACH=58;
const smooth=(a,b,x)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t);};
const hash=(x,z)=>{const v=Math.sin(x*127.1+z*311.7)*43758.5453;return v-Math.floor(v);};
const noise=(x,z)=>{const i=Math.floor(x),j=Math.floor(z),u=x-i,v=z-j,a=u*u*(3-2*u),b=v*v*(3-2*v);return (hash(i,j)*(1-a)+hash(i+1,j)*a)*(1-b)+(hash(i,j+1)*(1-a)+hash(i+1,j+1)*a)*b;};
const GROUND=1,SLAB=2,STREET=3,BUILT=4,OTHER=5;

// line: points along the route {x,z}; ground: Set of ground materials; slab: the plot paving mesh; trees [{x,z,r}]; plots with poly, group.
// Is there paving or a planting bed at x, z?
export function planned({x0,z0,tw,th,size,across,index,pixels},x,z){const a=Math.round(x-x0),b=Math.round(z-z0),i=Math.floor(a/TILE),j=Math.floor(b/TILE);if(i<0||j<0||i>=tw||j>=th)return false;const t=index[j*tw+i]-1;if(t<0)return false;const S=TILE+2*PAD,q=((Math.floor(t/across)*S+b-j*TILE+PAD)*size+t%across*S+a-i*TILE+PAD)*4;return pixels[q+3]>0&&Math.max(pixels[q],pixels[q+1])>112;}

export function computeGroundPlan({scene,line,ground,slab,trees,plots,stations}){
 const xs=line.map(p=>p.x),zs=line.map(p=>p.z),x0=Math.floor(Math.min(...xs)-REACH-8),z0=Math.floor(Math.min(...zs)-REACH-8),w=Math.ceil(Math.max(...xs)+REACH+8)-x0,h=Math.ceil(Math.max(...zs)+REACH+8)-z0,n=w*h;
 // Distance to the line, and which cells matter at all.
 const near=new Float32Array(n).fill(99),from=new Int32Array(h).fill(w),to=new Int32Array(h).fill(-1);
 for(const p of line){const cx=Math.round(p.x-x0),cz=Math.round(p.z-z0);for(let z=Math.max(0,cz-REACH);z<=Math.min(h-1,cz+REACH);z++){const dz=z-cz,r=Math.floor(Math.sqrt(REACH*REACH-dz*dz)),a=Math.max(0,cx-r),b=Math.min(w-1,cx+r);from[z]=Math.min(from[z],a);to[z]=Math.max(to[z],b);for(let x=a;x<=b;x++){const d=Math.hypot(x-cx,dz),k=z*w+x;if(d<near[k])near[k]=d;}}}
 const kind=new Uint8Array(n),top=new Float32Array(n).fill(-1e4),v=[0,1,2].map(()=>new T.Vector3()),m=new T.Matrix4(),box=new T.Box3(),area=new T.Box3(new T.Vector3(x0,-20,z0),new T.Vector3(x0+w,80,z0+h));
 const draw=(g,M,what)=>{const p=g.attributes.position,ix=g.index,count=ix?ix.count:p.count;
  for(let i=0;i<count;i+=3){for(let k=0;k<3;k++)v[k].fromBufferAttribute(p,ix?ix.getX(i+k):i+k).applyMatrix4(M);
   const [a,b,c]=v,ax=a.x-x0,az=a.z-z0,bx=b.x-x0,bz=b.z-z0,cx=c.x-x0,cz=c.z-z0,lo=Math.max(0,Math.ceil(Math.min(ax,bx,cx)-.01)),hi=Math.min(w-1,Math.floor(Math.max(ax,bx,cx)+.01)),l2=Math.max(0,Math.ceil(Math.min(az,bz,cz)-.01)),h2=Math.min(h-1,Math.floor(Math.max(az,bz,cz)+.01));if(lo>hi||l2>h2)continue;
   const d=(bz-cz)*(ax-cx)+(cx-bx)*(az-cz);if(Math.abs(d)<1e-6)continue;
   for(let z=l2;z<=h2;z++){if(to[z]<0)continue;for(let x=Math.max(lo,from[z]);x<=Math.min(hi,to[z]);x++){const k=z*w+x;if(near[k]>REACH)continue;const s=((bz-cz)*(x-cx)+(cx-bx)*(z-cz))/d,t=((cz-az)*(x-cx)+(ax-cx)*(z-cz))/d,u=1-s-t;if(s<-1e-4||t<-1e-4||u<-1e-4)continue;
    const y=s*a.y+t*b.y+u*c.y;
    if(what===GROUND){if(y>top[k]){top[k]=y;kind[k]=GROUND;}}
    else if(what===BUILT){if(y>top[k]+2)kind[k]=BUILT;}
    else if(y>top[k]-.4&&y<top[k]+1.7&&kind[k]!==BUILT){if(what===SLAB||kind[k]!==SLAB)kind[k]=what;if(what!==SLAB||y>top[k])top[k]=Math.max(top[k],y);}}}}};
 const list=[];scene.traverse(o=>{if(!o.isMesh||o.isSkinnedMesh||!o.visible||!o.geometry.attributes.position)return;for(let a=o;a;a=a.parent)if(/Leaf trees|Lawn blades|Modern Hong Kong/.test(a.name))return;if(/vegetation|leaf|foliage|shadow|marking|guidance|line|sign|light|spill|glow|lamp/i.test(o.name))return;
  const c=o.userData.category,what=o===slab?SLAB:ground.has(o.material)||c==='terrain'||/Phase 2 terrain/.test(o.name)?GROUND:['building','tower','midrise','lowrise','podium'].includes(c)?BUILT:/river|water|channel|rail|ballast|track|pond/i.test(o.name+' '+(o.material?.name||''))&&!/cycle|verge|kerb/i.test(o.name)?OTHER:STREET;// roadside drains and kerb channels are part of the street
  if(o.isInstancedMesh){if(what===STREET&&!/pav|foot|kerb|slab|step/i.test(o.name))return;o.computeBoundingBox();box.copy(o.boundingBox).applyMatrix4(o.matrixWorld);}else box.setFromObject(o);if(box.intersectsBox(area))list.push([what,o]);});
 for(const pass of [[GROUND],[OTHER,STREET],[SLAB],[BUILT]])for(const [what,o] of list)if(pass.includes(what)){if(!o.isInstancedMesh)draw(o.geometry,o.matrixWorld,what);else for(let i=0;i<o.count;i++){o.getMatrixAt(i,m);draw(o.geometry,m.premultiply(o.matrixWorld),what);}}
 // The kit's buildings stand on the slabs as instances: mark them from their plans.
 for(const {poly} of plots){const X=poly.map(p=>p[0]-x0),Z=poly.map(p=>p[1]-z0);for(let z=Math.max(0,Math.ceil(Math.min(...Z)));z<=Math.min(h-1,Math.max(...Z));z++)for(let x=Math.max(0,Math.ceil(Math.min(...X)));x<=Math.min(w-1,Math.max(...X));x++){let odd=false;for(let i=0,j=X.length-1;i<X.length;j=i++)if((Z[i]>z)!==(Z[j]>z)&&x<(X[j]-X[i])*(z-Z[i])/(Z[j]-Z[i])+X[i])odd=!odd;if(odd)kind[z*w+x]=BUILT;}}
 // Two-pass distance (m) to the nearest cell for which `inside` holds.
 const each=f=>{for(let z=0;z<h;z++)for(let x=from[z];x<=to[z];x++){const k=z*w+x;if(near[k]<=REACH)f(k,x,z);}};
 const distance=inside=>{const d=new Float32Array(n).fill(60);each(k=>{if(inside(k))d[k]=0;});const R=Math.SQRT2;
  for(let z=1;z<h-1;z++)for(let x=Math.max(1,from[z]);x<=Math.min(w-2,to[z]);x++){const k=z*w+x;d[k]=Math.min(d[k],d[k-1]+1,d[k-w]+1,d[k-w-1]+R,d[k-w+1]+R);}
  for(let z=h-2;z>0;z--)for(let x=Math.min(w-2,to[z]);x>=Math.max(1,from[z]);x--){const k=z*w+x;d[k]=Math.min(d[k],d[k+1]+1,d[k+w]+1,d[k+w+1]+R,d[k+w-1]+R);}return d;};
 const hard=distance(k=>kind[k]===SLAB||kind[k]===BUILT),house=distance(k=>kind[k]===BUILT),street=distance(k=>kind[k]===STREET),wet=distance(k=>kind[k]===OTHER||kind[k]===0);
 // Closing the gaps: what is left when everything built is grown by nine metres and shrunk again belongs to the premises, not to a lawn.
 const reach=distance(k=>Math.min(hard[k],street[k])>9),filled=k=>reach[k]>8.5&&hard[k]<26;
 const PAVE=1,BED=2,plan=new Uint8Array(n);
 each((k,x,z)=>{const slabbed=kind[k]===SLAB;if(kind[k]!==GROUND&&!slabbed||wet[k]<2.5)return;const X=x+x0,Z=z+z0,big=noise(X/19,Z/19),mid=noise(X/7.3+40,Z/7.3),s=street[k],b=hard[k];
  const apron=b<1.5+10*smooth(.22,.80,big)+3*(mid-.5),town=slabbed||filled(k)||apron;
  // Behind the footway: shrubs, deeper here and shallower there, with ways through to the premises.
  const depth=1.5+3.6*noise(X/23+9,Z/23)+1.1*(mid-.5),way=town&&noise(X/11+70,Z/11+20)>.70;
  const island=noise(X/8.5+130,Z/8.5+7),room=house[k]>(slabbed?2.6:1.6);
  if(s<=depth&&s>0&&!way&&room)plan[k]=BED;
  else if(town)plan[k]=island>.64&&s>3.5&&room?BED:PAVE;
  // In the open: shrubs against whatever stands there, and thickets under the trees.
  else if(b<4&&mid>.35||noise(X/12+210,Z/12+60)*.7+mid*.3>.63)plan[k]=BED;});
 // Lone cells and one-metre slivers go to their neighbours.
 for(let pass=0;pass<2;pass++){const was=plan.slice();each((k,x,z)=>{if(kind[k]!==GROUND&&kind[k]!==SLAB||x<1||z<1||x>w-2||z>h-2)return;const c=[0,0,0];for(let i=-1;i<2;i++)for(let j=-1;j<2;j++)c[was[k+i*w+j]]++;const best=c.indexOf(Math.max(...c));if(c[was[k]]<4&&best!==was[k])plan[k]=best;});}
 const firmly=k=>plan[k]===PAVE||kind[k]===SLAB||kind[k]===BUILT,paveOut=distance(firmly),paveIn=distance(k=>!firmly(k)),bedOut=distance(k=>plan[k]===BED),bedIn=distance(k=>plan[k]!==BED);
 const field=(a,b)=>k=>near[k]>REACH?4:128+Math.max(-4,Math.min(4,(b[k]>0?b[k]-.5:.5-a[k])))*31;const pave=field(paveOut,paveIn),bed=field(bedOut,bedIn);
 const shade=new Float32Array(n);for(const t of trees){const r=Math.min(7,t.r*1.05),cx=t.x-x0,cz=t.z-z0;for(let z=Math.max(0,Math.ceil(cz-r));z<=Math.min(h-1,cz+r);z++)for(let x=Math.max(0,Math.ceil(cx-r));x<=Math.min(w-1,cx+r);x++)shade[z*w+x]=Math.max(shade[z*w+x],1-smooth(r*.45,r,Math.hypot(x-cx,z-cz)));}
 // The picture: tiles of 64 m, only where the corridor runs. R paving, G planting bed (both as distance to the edge), B wear.
 const tw=Math.ceil(w/TILE),th=Math.ceil(h/TILE),index=new Uint16Array(tw*th),tiles=[];
 for(let j=0;j<th;j++)for(let i=0;i<tw;i++){let any=false;for(let z=j*TILE;z<Math.min(h,(j+1)*TILE)&&!any;z+=4)for(let x=i*TILE;x<Math.min(w,(i+1)*TILE);x+=4)if(near[z*w+x]<=REACH){any=true;break;}if(any){tiles.push([i,j]);index[j*tw+i]=tiles.length;}}
 const S=TILE+2*PAD,across=Math.ceil(Math.sqrt(tiles.length)),size=across*S,pixels=new Uint8Array(size*size*4);
 tiles.forEach(([i,j],t)=>{const ox=t%across*S,oz=Math.floor(t/across)*S;for(let b=0;b<S;b++)for(let a=0;a<S;a++){const x=Math.min(w-1,Math.max(0,i*TILE+a-PAD)),z=Math.min(h-1,Math.max(0,j*TILE+b-PAD)),k=z*w+x,X=x+x0,Z=z+z0,edge=1-smooth(REACH-14,REACH-2,near[k]),q=((oz+b)*size+ox+a)*4;
  pixels[q]=pave(k);pixels[q+1]=bed(k);pixels[q+2]=255*Math.min(1,edge*(.75*shade[k]+1.0*smooth(.36,.70,noise(X/13+5,Z/13+90)*.65+noise(X/4.1,Z/4.1)*.35)));pixels[q+3]=255*edge;}});
 // Granite edging along every bed that meets paving or a footway: the outline of the bed field, in one-metre steps.
 const edging=[],G=(x,z)=>bed(z*w+x)-128,Y=(x,z)=>top[z*w+x];
 each((k,x,z)=>{if(x<2||z<2||x>w-3||z>h-3||near[k]>REACH-10)return;const f=[G(x,z),G(x+1,z),G(x+1,z+1),G(x,z+1)],c=[[x,z],[x+1,z],[x+1,z+1],[x,z+1]];const P=[];for(let i=0;i<4;i++){const a=f[i],b=f[(i+1)%4];if(a>0===b>0)continue;const t=a/(a-b),p=c[i],q=c[(i+1)%4];P.push([p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t,Y(...p)+(Y(...q)-Y(...p))*t]);}
  if(P.length!==2)return;const firm=c.some(([a,b],i)=>{const q=b*w+a;return f[i]<=0&&(plan[q]===PAVE||kind[q]===STREET||kind[q]===SLAB);});if(!firm||P.some(p=>p[2]<-1e3))return;
  let [a,b]=P;const mx=(a[0]+b[0])/2,mz=(a[1]+b[1])/2,gx=f[1]+f[2]-f[0]-f[3],gz=f[2]+f[3]-f[0]-f[1];if((b[0]-a[0])*gz-(b[1]-a[1])*gx<0)[a,b]=[b,a];edging.push(a[0]+x0,a[2],a[1]+z0,b[0]+x0,b[2],b[1]+z0);});
 // Shrubs fill the beds in layers from the footway back: low lime ones, a dark hedge, then a band of red or blossom.
 const shrubs=[],s0=k=>street[k];each((k,x,z)=>{if(plan[k]!==BED||near[k]>REACH-14||hard[k]>7&&s0(k)>7&&hash(z*3.1,x)<.62)return;const inside=bedIn[k],lean=inside<1.5?.42:0,gx=Math.sign(bedIn[k+1]-bedIn[k-1]),gz=Math.sign(bedIn[k+w]-bedIn[k-w]),X=x+x0+(hash(x,z)-.5)*.6+gx*lean,Z=z+z0+(hash(z,x)-.5)*.6+gz*lean,s=street[k],r=hash(x*1.7,z*2.3),run=noise(X/17+300,Z/17);if(inside<1&&s>8&&r<.35)return;
  const back=s-1,which=back<1.1?(run>.3?3:5):back<2.6?(run<.62?5:3):run>.60?4:run>.38?5:run>.24?1:2;
  const tall={3:.50,5:.82,4:.95,1:.85,2:1.0}[which]*(.82+.36*r);shrubs.push(X,top[k]-.04,Z,tall,.62+.22*r,which);});
 // Fences round some premises beside the line, a way in left open in the middle of the front.
 const fences=[],at=(x,z)=>{const a=Math.round(x-x0),b=Math.round(z-z0);return a<0||b<0||a>=w||b>=h?-1:b*w+a;};
 for(const p of plots){const style={residential:0,civic:1,industry:2,enterprise:2,utility:2}[p.group],luck=hash(p.c[0]*.13,p.c[1]*.17);if(style===undefined||luck>.62)continue;
  const N=p.poly.length,cx=p.c[0],cz=p.c[1];for(let e=0;e<N;e++){const A=p.poly[e],B=p.poly[(e+1)%N],L=Math.hypot(B[0]-A[0],B[1]-A[1]);if(L<6)continue;const ux=(B[0]-A[0])/L,uz=(B[1]-A[1])/L;let ox=uz,oz=-ux;if((A[0]+B[0]-2*cx)*ox+(A[1]+B[1]-2*cz)*oz<0){ox=-ox;oz=-oz;}
   const off=2.4+1.2*luck,panels=Math.floor((L+2*off)/2.5);for(let i=0;i<panels;i++){const d=-off+((L+2*off)-panels*2.5)/2+i*2.5,mid=d+1.25;if(Math.abs(mid-L/2)<3.4)continue;
    const P=[0,2.5].map(q=>[A[0]+ux*(d+q)+ox*off,A[1]+uz*(d+q)+oz*off]),K=P.map(q=>at(...q));if(K.some(k=>k<0||near[k]>46||kind[k]===STREET||kind[k]===BUILT||kind[k]===OTHER||street[k]<1.4||top[k]<-1e3))continue;const y=K.map(k=>top[k]);if(Math.abs(y[0]-y[1])>.7)continue;
    fences.push(P[0][0],y[0],P[0][1],P[1][0],y[1],P[1][1],style);}}}
 return {x0,z0,tw,th,size,across,index,pixels,edging:Float32Array.from(edging),shrubs:Float32Array.from(shrubs),fences:Float32Array.from(fences)};
}
