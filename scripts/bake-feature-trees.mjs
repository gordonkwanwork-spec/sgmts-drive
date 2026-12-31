// Makes the four feature trees (banyan, flame tree, bauhinia, golden trumpet) in advance with TreeGen Studio (MIT), two shapes each,
// and writes public/trees/. The game only reads the result: TreeGen is not one of its dependencies.
//   curl -LO https://github.com/SamG-Coder/ProcThreeTree/releases/download/v2.33.0/threejs-tree-gen-2.33.0.tgz && tar xzf threejs-tree-gen-2.33.0.tgz
//   (sha256 d6a410f168bc891411dc2a7af4732668f30a33eab719c694dd2ea2ce6ea833f2)
//   node scripts/bake-feature-trees.mjs <the unpacked "package" folder>
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import {pathToFileURL} from 'node:url';
import {build} from 'esbuild';import sharp from 'sharp';import * as T from 'three';import {MeshoptSimplifier} from 'meshoptimizer';
const root=path.resolve(import.meta.dirname,'..'),out=path.join(root,'public/trees'),source=path.resolve(process.argv[2]??'');
if(!fs.existsSync(path.join(source,'src/index.js')))throw Error('Give the folder of the unpacked TreeGen package.');
const temp=fs.mkdtempSync(path.join(root,'node_modules/.treegen-'));let G;
try{
 const file=path.join(temp,'treegen.mjs');
 await build({entryPoints:[path.join(source,'src/index.js')],bundle:true,format:'esm',platform:'node',outfile:file,external:['three'],alias:{'three/addons':path.join(root,'node_modules/three/examples/jsm')},logLevel:'error'});
 G=await import(pathToFileURL(file));
}finally{fs.rmSync(temp,{recursive:true,force:true});}
await MeshoptSimplifier.ready;

// r: the crown radius over height that src/street/leaf-trees.js plants for each shape. leaf, mid: share of TreeGen's leaves kept close by and in the middle distance.
// lift: brightness that sits the leaves beside the painted ones. warm: how far the green leans to yellow. bloom: flower amount.
// petals: recolours the flowers, which fill the lower half of the leaf picture (Hong Kong's bauhinia is magenta; TreeGen's is the pale orchid tree).
const TREES=[
 {kind:'chinese banyan',species:'Indian Banyan',height:10,spread:.62,leafSize:.165,leaf:.16,mid:.008,wood:4600,lift:1.55,warm:.9,shapes:[{seed:11,r:.60},{seed:48,r:.54}]},
 {kind:'flame tree',species:'Royal Poinciana',height:8,spread:.8,leaf:.14,mid:.008,wood:3200,lift:1.45,warm:.6,petals:[1,1.7,1],shapes:[{seed:11,r:.64},{seed:48,r:.58,bloom:.35}]},
 {kind:'bauhinia',species:'Orchid Tree',height:6,spread:.55,leafSize:.26,leaf:.34,mid:.02,wood:2600,lift:1.15,warm:.2,petals:[.90,.44,.68],shapes:[{seed:11,r:.42},{seed:48,r:.38,bloom:.5}]},
 {kind:'golden trumpet',species:'Golden Trumpet Tree',height:5.7,spread:.5,leaf:.3,mid:.02,wood:2600,lift:1.05,warm:.3,shapes:[{seed:11,r:.36},{seed:48,r:.33,bloom:.6}]},
];
const chunks=[];let offset=0;
const store=array=>{const b=Buffer.from(array.buffer,array.byteOffset,array.byteLength),at=offset,pad=(4-b.length%4)%4;chunks.push(b,Buffer.alloc(pad));offset+=b.length+pad;return [at,array.length];};
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
// Keep only the vertices that the index uses.
function compact(index){const map=new Map(),used=[];const idx=index.map(i=>{let j=map.get(i);if(j===undefined){j=used.length;map.set(i,j);used.push(i);}return j;});return {used,index:used.length<65536?Uint16Array.from(idx):Uint32Array.from(idx)};}
function pack(geometry,{index=geometry.index.array,fit,shade}){
 const {used,index:idx}=compact(index),n=used.length,g=geometry.attributes,p=new T.Vector3(),v=new T.Vector3(),c=new T.Color();
 const pos=new Int16Array(n*4),nor=new Int8Array(n*4),uv=new Float32Array(n*2),col=new Uint8Array(n*4);
 used.forEach((i,j)=>{
  fit(p.fromBufferAttribute(g.position,i));v.fromBufferAttribute(g.normal,i);c.setRGB(g.color?.getX(i)??1,g.color?.getY(i)??1,g.color?.getZ(i)??1);shade?.(p,v,c);
  pos.set([p.x,p.y,p.z].map(x=>Math.round(clamp(x,-1,1)*32767)),j*4);nor.set([v.x,v.y,v.z].map(x=>Math.round(clamp(x,-1,1)*127)),j*4);
  uv.set([g.uv.getX(i),g.uv.getY(i)],j*2);col.set([...[c.r,c.g,c.b].map(x=>Math.round(clamp(x/2,0,1)*255)),255],j*4);// colours are stored at half strength: lifted leaves go past 1
 });
 return {triangles:idx.length/3,wide:idx instanceof Uint32Array,position:store(pos),normal:store(nor),uv:store(uv),color:store(col),index:store(idx)};
}
fs.mkdirSync(out,{recursive:true});const manifest={trees:{}};
for(const t of TREES){
 const id=t.kind.replace(/ /g,'-'),shapes=[];
 for(const s of t.shapes){
  const base=G.rules({species:t.species}),tree=G.createTree({species:t.species,height:t.height,seed:s.seed,spread:t.spread,resolution:512,...(t.leafSize&&{leafSize:t.leafSize}),...(s.bloom&&{organDensity:base.organDensity*s.bloom})});
  const mesh=(from,name)=>from.children.find(m=>m.name===name).geometry,leaf=mesh(G.createMeshLOD(tree,t.leaf),'leaf'),wood=mesh(G.createMeshLOD(tree,.05),'bark');
  // One metre tall, crown radius s.r. Stray shoots past the crown are drawn in, so that the tree stays in the room it was planted for.
  const q=leaf.attributes.position,reach=[];let top=0;for(let i=0;i<q.count;i++){top=Math.max(top,q.getY(i));reach.push(Math.hypot(q.getX(i),q.getZ(i)));}
  reach.sort((a,b)=>a-b);const wide=s.r/(reach[reach.length*.88|0]/top);
  const fit=p=>{p.multiplyScalar(1/top);p.x*=wide;p.z*=wide;const r=Math.hypot(p.x,p.z),soft=s.r;if(r>soft){const k=(soft+s.r*.22*(1-Math.exp(-(r-soft)/(s.r*.22))))/r;p.x*=k;p.z*=k;}return p;};
  const box=new T.Box3();for(let i=0,p=new T.Vector3();i<q.count;i++)box.expandByPoint(fit(p.fromBufferAttribute(q,i)));
  const mid=box.getCenter(new T.Vector3()),half=box.getSize(new T.Vector3()).multiplyScalar(.5),a=new T.Vector3();
  // The Bridge's leaf light: normals lean out of the crown so that it is lit as one mass; inner leaves are darker.
  const shade=(p,n,c)=>{a.copy(p).sub(mid);a.y+=half.y*.35;a.set(a.x/half.x,a.y/(half.y*1.35),a.z/half.z);const k=t.lift*(.42+.78*Math.min(1,a.length()));a.normalize();if(n.dot(a)<0)n.negate();n.multiplyScalar(.3).addScaledVector(a,.8).normalize();c.r*=k*(1+.12*t.warm);c.g*=k;c.b*=k*(1-.2*t.warm);};
  const flat=new Float32Array(wood.attributes.position.array),[index]=MeshoptSimplifier.simplify(Uint32Array.from(wood.index.array),flat,3,t.wood*3,.02);
  // The same tree again at about a tenth of the weight, for the middle distance.
  const light=mesh(G.createMeshLOD(tree,t.mid),'leaf'),[few]=MeshoptSimplifier.simplify(index,flat,3,t.wood*.12*3,.2);
  shapes.push({r:s.r,leaf:pack(leaf,{fit,shade}),bark:pack(wood,{index:[...index],fit}),mid:{leaf:pack(light,{fit,shade}),bark:pack(wood,{index:[...few],fit})}});
  if(shapes.length===1)for(const kind of ['leaf','bark']){const {data,width,height}=tree.maps[kind].albedo.image,size=kind==='leaf'?512:256;
   if(kind==='leaf'&&t.petals)for(let i=width*(height>>1)*4;i<data.length;i+=4)for(let c=0;c<3;c++)data[i+c]=Math.min(255,data[i+c]*t.petals[c]);
   await sharp(Buffer.from(data.buffer,data.byteOffset,data.byteLength),{raw:{width,height,channels:4}}).resize(size,size).webp({quality:86,alphaQuality:100,exact:true}).toFile(path.join(out,`${id}-${kind}.webp`));}
  console.log(t.kind,s.seed,...[shapes.at(-1),shapes.at(-1).mid].map(x=>x.leaf.triangles+' + '+x.bark.triangles),'widened',wide.toFixed(2),'flowers',base.organDensity);
 }
 manifest.trees[t.kind]={id,shapes};
}
fs.writeFileSync(path.join(out,'feature-trees.bin'),Buffer.concat(chunks));fs.writeFileSync(path.join(out,'feature-trees.json'),JSON.stringify(manifest));
fs.copyFileSync(path.join(source,'LICENSE'),path.join(out,'LICENSE-TreeGen.txt'));
console.log((offset/1e6).toFixed(2)+' MB');
