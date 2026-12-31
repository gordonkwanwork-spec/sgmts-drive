import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {untexturedGLB} from './glb-geometry.js';
import {webpSize} from './webp-size.js';
import {TRAM_CAMPAIGNS,tramCampaign,applyTramAdvert,tramWindowRange} from '../tram-adverts.js';

for(const count of [6,17,18,23]){
 const selected=Array.from({length:count},(_,i)=>tramCampaign(i));
 assert.equal(selected.filter(Boolean).length,Math.floor(count/2));
 for(let i=0;i<count;i++)assert.equal(!!selected[i],i%2===1);
}
assert.equal(new Set(Array.from({length:12},(_,i)=>tramCampaign(i)?.id).filter(Boolean)).size,4);
for(const c of TRAM_CAMPAIGNS){
 const image=readFileSync(`public/assets/tram-adverts/${c.id}.webp`);
 assert.equal(webpSize(image).width/webpSize(image).height,3);
}
const bytes=readFileSync('public/assets/art.glb');
const model=await new GLTFLoader().parseAsync(untexturedGLB(bytes),'');
for(const campaign of TRAM_CAMPAIGNS){
 const root=model.scene.clone(true),original=new Map();
 root.traverse(n=>{if(n.isMesh)original.set(n,{material:n.material,geometry:n.geometry});});
 const sections=['section_front','section_mid','section_rear'].map(name=>root.getObjectByName(name));
 sections.forEach((section,i)=>section.name=`depot-vehicle-1-section-${i}`);
 const tram={sections};applyTramAdvert(tram,{...campaign,map:new T.Texture()});
 assert.equal(tram.advert,campaign.id);
 let glazing=0,doors=0,painted=0;
 for(const [mesh,before] of original){
  assert.equal(mesh.geometry,before.geometry,'Wraps leave geometry and openings unchanged');
  // 25 Sep 2026: the print runs across the windows as a see-through film; each glass pane gets its own clone.
  if(before.material.name==='glass'&&mesh.parent.parent!==null){
   glazing++;if(mesh.userData.tramAdvert){assert.notEqual(mesh.material,before.material,'Wrapped glass is a per-tram clone');assert.equal(mesh.material.transparent,before.material.transparent,'Wrapped glazing keeps its transparency');assert.equal(mesh.material.opacity,before.material.opacity);}
  }
  if(mesh.userData.tramAdvert){
   painted++;assert.notEqual(mesh.material,before.material,'Unwrapped fleet shares no modified material');
   const shader={uniforms:{},vertexShader:T.ShaderLib.standard.vertexShader,fragmentShader:T.ShaderLib.standard.fragmentShader};
   mesh.material.onBeforeCompile(shader);
   const section=sections.find(s=>{for(let n=mesh.parent;n;n=n.parent)if(n===s)return true;}),index=sections.indexOf(section);
   assert.equal(shader.uniforms.tramHero.value,1,'Every car prints the hero, including renamed depot vehicles');
   assert.deepEqual(shader.uniforms.tramWindowRange.value.toArray(),tramWindowRange(['section_front','section_mid','section_rear'][index]));
   assert(shader.fragmentShader.includes('vTramPosition.y<=2.70')&&shader.fragmentShader.includes('vTramPosition.y<=3.13'),'Film covers the full passenger glazing and the print meets the roof');
   if(before.material.name!=='glass')assert(!mesh.material.transparent,'Body panels stay opaque');
   else{
    const film=mesh.children.find(n=>n.userData.tramAdvertFilm);
    assert(film,'Each wrapped glass mesh has a dedicated print surface');
    assert.equal(film.geometry,mesh.geometry,'The print follows its original pane, including sliding doors');
    assert.equal(film.material.side,T.FrontSide);
    assert.equal(film.material.transparent,false);
    assert.equal(film.material.depthWrite,true);
    assert.equal(film.material.opacity,1);
    assert(shader.fragmentShader.includes('if(true && !false && windowFilm && tramInside<.5)discard'));
    const printShader={uniforms:{},vertexShader:T.ShaderLib.standard.vertexShader,fragmentShader:T.ShaderLib.standard.fragmentShader};
    film.material.onBeforeCompile(printShader);
    assert(printShader.fragmentShader.includes('if(true && (!windowFilm || tramInside>.5))discard'));
    assert(printShader.fragmentShader.includes('texture2D(tramPrint,printUV).rgb'));
    assert.equal(printShader.uniforms.tramInside,tram.insideUniform);
   }
   if(/_door_(left|right)_[01](_leaf_[ab])?$/.test(mesh.parent.name)){
    if(before.material.name==='body_white')doors++;else assert.match(before.material.name,/^(livery_|glass$|body_black$)/,'Only door panels, frames and glass carry the print');
   }
  }
 }
 assert(glazing>=15);assert.equal(doors,24);assert(painted>18);
 const plain=model.scene.clone(true),plainTram={sections:[plain]};applyTramAdvert(plainTram,null);
 assert(!plainTram.advert);plain.traverse(n=>assert(!n.userData.tramAdvert));
}
console.log('Tram wraps: half of the fleet, four campaigns, hero on every car, full-height passenger window film; shared originals unchanged.');

assert.deepEqual(tramWindowRange('section_front'),[-2.15,4.85]);
assert.deepEqual(tramWindowRange('section_mid'),[-4.85,4.85]);
assert.deepEqual(tramWindowRange('section_rear'),[-4.85,2.15]);
