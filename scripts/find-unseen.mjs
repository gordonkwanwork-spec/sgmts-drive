// What can never be seen from the tram. Renders the running game as flat ids from the cab, the chase view and the bird's-eye height
// every 25 m of the line, all round, and writes the static meshes and plots that never appear to src/city/unseen.json. Trees do not
// count as cover. Needs the dev server on 5232 (npx vite --port 5232) and is run after any change to streets or plots:   node scripts/find-unseen.mjs
import {createRequire} from 'node:module';import os from 'node:os';import fs from 'node:fs';
const {chromium}=createRequire(os.homedir()+'/.npm-global/lib/node_modules/@playwright/cli/package.json')('playwright-core');
const out=new URL('../src/city/unseen.json',import.meta.url);
fs.writeFileSync(out,JSON.stringify({plots:[],meshes:[]}));// start from the whole city
const parts=2;
const look=async part=>{
 const b=await chromium.launch({channel:'chrome',args:['--use-angle=metal','--ignore-gpu-blocklist']}),p=await b.newPage({viewport:{width:640,height:360}});
 p.on('pageerror',e=>console.log('error:',e.message));
 await p.goto('http://localhost:5232/');await p.waitForFunction(()=>window.__sgmts?.ready,null,{timeout:150000});await p.waitForTimeout(1500);
 const r=await p.evaluate(async([part,parts])=>{
  const g=__sgmts,T=g.THREE,{scene,renderer}=g;g.state.screen='paused';
  const target=new T.WebGLRenderTarget(384,384,{type:T.UnsignedByteType,minFilter:T.NearestFilter,magFilter:T.NearestFilter}),px=new Uint8Array(384*384*4);
  const flat=id=>new T.ShaderMaterial({side:T.DoubleSide,uniforms:{c:{value:new T.Vector3((id&255)/255,(id>>8&255)/255,(id>>16&255)/255)}},
   vertexShader:'void main(){vec4 p=vec4(position,1.);\n#ifdef USE_INSTANCING\np=instanceMatrix*p;\n#endif\ngl_Position=projectionMatrix*modelViewMatrix*p;}',fragmentShader:'uniform vec3 c;void main(){gl_FragColor=vec4(c,1.);}'});
  const items=[null],restore=[],view=new T.Scene();view.matrixAutoUpdate=false;
  const kit=scene.getObjectByName('Modern Hong Kong buildings'),box=new T.Box3(),c=new T.Vector3();
  const actors=new Set([g.vehicle,...g.ai,...g.depotVehicles].flatMap(t=>t.sections).concat(g.railway.trains.map(t=>t.group),g.traffic.map(t=>t.group)));
  const skip=o=>{for(let p=o;p&&p!==scene;p=p.parent)if(p===kit||p.matrixAutoUpdate||actors.has(p)||p.name==='Leaf trees'||p.name==='player')return true;return false;};
  scene.updateMatrixWorld(true);
  scene.traverse(o=>{
   if(!o.isMesh||o.isSkinnedMesh||skip(o)||o.material?.transparent||Array.isArray(o.material)||/vegetation|illumination|spill|Cloud|sky/i.test(o.name))return;
   if(o.matrixAutoUpdate)return;// moving things stay
   const copy=o.isInstancedMesh?new T.InstancedMesh(o.geometry,flat(items.length),o.count):new T.Mesh(o.geometry,flat(items.length));
   if(o.isInstancedMesh)copy.instanceMatrix=o.instanceMatrix;
   copy.matrixAutoUpdate=false;copy.matrixWorldAutoUpdate=false;copy.matrixWorld.copy(o.matrixWorld);copy.frustumCulled=!o.isInstancedMesh;
   if(o.isInstancedMesh){o.computeBoundingBox();box.copy(o.boundingBox).applyMatrix4(o.matrixWorld);}else box.setFromObject(o);box.getCenter(c);
   // The platform camera and the night lights get close to these.
   if(/lens|led|lamp|light|sign|plate/i.test(o.name)||g.STOPS.some(st=>{const q=g.sample(st.s);return Math.hypot(q.x-c.x,q.z-c.z)<75;}))c.set(1e6,0,1e6);
   items.push({key:c.x===1e6?null:[o.name,Math.round(c.x),Math.round(c.z)].join('|')});view.add(copy);
  });
  const tops=new Map();for(const r of kit.userData.recs)for(const p of g.plots)if(Math.hypot(p.c[0]-r.x,p.c[1]-r.z)<Math.hypot(p.w,p.d)/2)tops.set(p.id,Math.max(tops.get(p.id)??0,r.top));
  for(const p of g.plots){const y0=p.y-3,h=Math.max(6,(tops.get(p.id)??p.y+30)-y0),m=new T.Mesh(new T.BoxGeometry(p.w+p.gap,h,p.d+p.gap*.5),flat(items.length));
   m.position.set(p.c[0],y0+h/2,p.c[1]);m.rotation.y=Math.atan2(-p.u[1],p.u[0]);m.updateMatrixWorld();items.push({plot:p.id});view.add(m);}
  const seen=new Uint32Array(items.length),cam=new T.PerspectiveCamera(96,1,.5,1500),old=renderer.getRenderTarget(),clear=renderer.getClearAlpha();
  renderer.shadowMap.autoUpdate=false;renderer.setRenderTarget(target);renderer.setClearColor(0,0);
  let k=0;for(let s=6;s<g.LENGTH;s+=25){if(k++%parts!==part)continue;const q=g.sample(s);
   for(const [h,dy] of [[2.6,0],[9.5,-.18],[26,-.5]]){if(q.covered&&h>4)continue;cam.position.set(q.x,q.y+h,q.z);
    for(let a=0;a<4;a++){const t=q.heading+a*Math.PI/2;cam.lookAt(q.x+Math.sin(t)*10,q.y+h+dy*10,q.z+Math.cos(t)*10);cam.updateMatrixWorld();renderer.clear();renderer.render(view,cam);
     renderer.readRenderTargetPixels(target,0,0,384,384,px);for(let i=0;i<px.length;i+=4){const id=px[i]|px[i+1]<<8|px[i+2]<<16;if(id)seen[id]++;}}}
   if(k%12===0)await new Promise(r=>setTimeout(r));}
  renderer.setRenderTarget(old);
  return items.slice(1).map((it,i)=>({...it,n:seen[i+1]}));
 },[part,parts]);
 await b.close();return r;};
const [a,b]=await Promise.all([look(0),look(1)]),n=new Map();
for(const it of [...a,...b]){if(!it.plot&&!it.key)continue;const k=it.plot?'plot:'+it.plot:'mesh:'+it.key;n.set(k,(n.get(k)??0)+it.n);}
const gone=[...n].filter(([k,v])=>v<(k.startsWith('plot:')?6:60)).map(([k])=>k);// a few pixels in all 800 views of the line together
fs.writeFileSync(out,JSON.stringify({plots:gone.filter(k=>k.startsWith('plot:')).map(k=>k.slice(5)),meshes:gone.filter(k=>k.startsWith('mesh:')).map(k=>k.slice(5))}));
console.log(`${gone.filter(k=>k.startsWith('plot:')).length} of ${[...n.keys()].filter(k=>k.startsWith('plot:')).length} plots and ${gone.filter(k=>k.startsWith('mesh:')).length} of ${[...n.keys()].filter(k=>k.startsWith('mesh:')).length} meshes are never seen`);
