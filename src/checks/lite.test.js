import assert from 'node:assert/strict';import * as T from 'three';
import {LITE,simplerLight,nearCopies,createPace,liteReach,restHidden} from '../lite.js';
assert.equal(LITE,false,'a computer plays the full version');
// The shader edits still find their places in this three.js.
const chunks={...T.ShaderChunk};simplerLight(chunks);assert.ok(chunks.shadowmap_pars_fragment.includes('part.x'));
// Near copies only, and all of them again on coming back.
const scene=new T.Scene();scene.matrixAutoUpdate=false;const m=new T.InstancedMesh(new T.BoxGeometry(.5,1,.5),new T.MeshBasicMaterial(),200);
for(let i=0;i<200;i++){m.setMatrixAt(i,new T.Matrix4().makeTranslation(i*10,0,0));m.setColorAt(i,new T.Color(i/200,0,0));}m.matrixAutoUpdate=false;scene.add(m);
const near=nearCopies(scene);assert.equal(near.list.length,1);
const e=new T.Matrix4(),x=()=>Array.from({length:m.count},(_,i)=>(m.getMatrixAt(i,e),e.elements[12]));
near.update(new T.Vector3(1000,0,0));const reach=liteReach(1);assert.ok(m.count>5&&m.count<60);assert.ok(x().every(v=>Math.abs(v-1000)<reach+2));
const c=new T.Color();m.getColorAt(0,c);assert.ok(Math.abs(c.r-x()[0]/10/200)<1e-6,'colours follow their copies');
near.update(new T.Vector3(0,0,0));assert.equal(x()[0],0);assert.ok(m.boundingSphere.radius>990,'bounds are those of the whole row');
// Hidden things are left alone, and right again once shown.
restHidden(scene);const top=new T.Group(),low=new T.Group();top.add(low);scene.add(top);top.visible=false;top.position.x=5;scene.updateMatrixWorld();assert.equal(low.matrixWorld.elements[12],0);low.updateWorldMatrix(true,false);assert.equal(low.matrixWorld.elements[12],5,'asked for by name');top.visible=true;scene.updateMatrixWorld();assert.equal(low.matrixWorld.elements[12],5);
// Pace: a phone that manages 45 a second runs at 40 on a 120 Hz screen and at 30 on a 60 Hz one; one that holds 60 stays there.
const run=(hz,ms,seconds=20)=>{const p=createPace();p.refresh(1000/hz);for(let t=0;t<seconds;t+=.02)p.tick(Math.max(ms,p.ms),.02);return Math.round(1000/p.ms);};
assert.equal(run(120,22),40);assert.equal(run(60,22),30);assert.equal(run(60,16),60);assert.equal(run(120,45),30);
// Slow only at first (the town still loading): back to 60 within a minute. Never able: tries get rarer.
{const p=createPace();p.refresh(1000/60);let changes=0;for(let t=0;t<70;t+=.02)p.tick(t<8?40:Math.max(15,p.ms),.02);assert.equal(Math.round(1000/p.ms),60);
 const q=createPace();q.refresh(1000/60);for(let t=0;t<600;t+=.02)if(q.tick(Math.max(24,q.ms),.02))changes++;assert.ok(changes<14,'pace changes '+changes);}
// Lamp light on the ground: nothing that a lamp reaches is left out.
{const {litPart,pavementLight}=await import('../environment.js'),g=new T.PlaneGeometry(400,400,40,40).rotateX(-Math.PI/2),lamp={x:30,z:-20,y:8,kind:'road',axis:{tx:1,tz:0,lx:0,lz:1}},cells=new Map([['0,-1',[lamp]]]),part=litPart(g,new T.Matrix4(),cells),kept=new Set(part.index.array),p=g.attributes.position,v=new T.Vector3();
 assert.ok(part.index.count<g.index.count/3);for(let i=0;i<p.count;i++)if(pavementLight(v.fromBufferAttribute(p,i),[lamp])>.0001)assert.ok(kept.has(i));assert.equal(litPart(g,new T.Matrix4(),new Map()),null);}
console.log('lite: light, near copies, hidden nodes and pace');
{// The renderer's short list: what moves and what is out, never what is put away or under something hidden; the scene keeps its own children.
 const {shortWalk}=await import('../lite.js');const T=await import('three'),town=new T.Scene(),mk=(name,parent=town)=>{const m=new T.Mesh();m.name=name;m.matrixAutoUpdate=false;parent.add(m);return m;},hall=new T.Group();hall.matrixAutoUpdate=false;town.add(hall);
 mk('kerb',hall);mk('away',hall).layers.mask=1<<30;const shut=new T.Group();shut.matrixAutoUpdate=false;shut.visible=false;hall.add(shut);mk('inside',shut);const tram=new T.Group();tram.name='tram';town.add(tram);mk('wheel',tram);
 let seen;const r={render(s){seen=s.children.map(c=>c.name);}};shortWalk(r,town,2);const cam=new T.PerspectiveCamera();r.render(town,cam);assert.deepEqual(seen,['kerb','tram']);assert.equal(town.children.length,2);
 shut.visible=true;r.render(town,cam);r.render(town,cam);assert(seen.includes('inside'));}
{// Someone behind the camera is not placed or drawn; someone ahead is.
 const {shortWalk}=await import('../lite.js');const T=await import('three'),town=new T.Scene(),man=(name,z)=>{const g=new T.Group();g.name=name;g.position.z=z;g.add(new T.Bone());town.add(g);};man('ahead',-20);man('behind',20);let seen;shortWalk({render(s){}},town);
 const r={render(s){seen=s.children.map(c=>c.name);}};shortWalk(r,town);const cam=new T.PerspectiveCamera();r.render(town,cam);assert.deepEqual(seen,['ahead']);r.render(town,cam);assert.deepEqual(seen,['ahead']);assert.equal(town.children.length,2);}
