// The banyan, flame tree, bauhinia and golden trumpet beside the line: whole trees made in advance by scripts/bake-feature-trees.mjs
// (TreeGen Studio, MIT; public/trees/). leaf-trees.js draws them close to the camera, a lighter version in the middle
// distance and its own painted trees beyond.
import * as T from 'three';
import {FX,FX_LIB,FX_LEAF} from '../look-trial.js';

const FORMATS={position:[Int16Array,4,true],normal:[Int8Array,4,true],uv:[Float32Array,2,false],color:[Uint8Array,4,true]};
function geometry(bin,part){
 const g=new T.BufferGeometry();
 for(const [name,[Type,size,normalized]] of Object.entries(FORMATS))g.setAttribute(name,new T.BufferAttribute(new Type(bin,...part[name]),size,normalized));
 g.setIndex(new T.BufferAttribute(new (part.wide?Uint32Array:Uint16Array)(bin,...part.index),1));g.boundingSphere=new T.Sphere(new T.Vector3(0,.5,0),1);return g;// stated, not computed: walking the packed vertices here slows the street build that follows
}
function leafMaterial(map,breeze,night){
 const m=new T.MeshStandardMaterial({map,vertexColors:true,color:new T.Color(2,2,2),side:T.DoubleSide,alphaTest:.43,roughness:.82});// 2: colours are stored at half strength
 m.name='feature leaves';
 m.onBeforeCompile=s=>{
  T.Material.prototype.onBeforeCompile.call(m,s);// shared fog and sun uniforms
  s.uniforms.breeze11=breeze;s.uniforms.treeNight=night;Object.assign(s.uniforms,FX);
  s.vertexShader='uniform float breeze11;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
   vec3 root=instanceMatrix[3].xyz;
   transformed.xz+=vec2(sin(breeze11+root.z*.61+position.y*9.1),cos(breeze11*.83+root.x*.57+position.x*7.4))*.045/max(1.,length(instanceMatrix[0].xyz));`);
  // As the painted trees: light wraps the crown, and no leaf mirrors the sky.
  s.fragmentShader='uniform float treeNight;\n'+s.fragmentShader.replace('#include <fog_pars_fragment>','#include <fog_pars_fragment>\n'+FX_LIB).replace('#include <lights_fragment_end>','#include <lights_fragment_end>\n'+FX_LEAF).replace('#include <normal_fragment_begin>',`#include <normal_fragment_begin>
   normal=normalize(vNormal);`).replace('#include <lights_physical_fragment>',`#include <lights_physical_fragment>
   material.specularColor=vec3(0.);material.specularF90=0.;`).replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
   totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.86,.62)*treeNight*.11;`);
 };
 m.customProgramCacheKey=()=>'feature-leaves';
 return m;
}
// → Map: species id → [{r,leaf,bark,leafMaterial,barkMaterial,mid} ×2], mid the lighter version. Empty if the files are missing: every tree is then a painted one.
export async function loadFeatureTrees(base,breeze,night){
 try{
  const get=async(file,as)=>{const r=await fetch(base+'trees/'+file);if(!r.ok)throw Error(file+' '+r.status);return r[as]();},load=new T.TextureLoader();
  const texture=async(id,wrap)=>{const t=await load.loadAsync(base+'trees/'+id+'.webp');t.flipY=false;t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=wrap;t.anisotropy=4;return t;};
  const [{trees},bin]=await Promise.all([get('feature-trees.json','json'),get('feature-trees.bin','arrayBuffer')]);
  return new Map(await Promise.all(Object.entries(trees).map(async([kind,{id,shapes}])=>{
   const [leaves,bark]=await Promise.all([texture(id+'-leaf',T.ClampToEdgeWrapping),texture(id+'-bark',T.RepeatWrapping)]);
   const leaf=leafMaterial(leaves,breeze,night),wood=new T.MeshStandardMaterial({map:bark,vertexColors:true,color:new T.Color(2,2,2),roughness:.95});wood.name='feature bark';
   const shape=(s,r)=>({r,leaf:geometry(bin,s.leaf),bark:geometry(bin,s.bark),leafMaterial:leaf,barkMaterial:wood});
   return [kind,shapes.map(s=>({...shape(s,s.r),mid:shape(s.mid,s.r)}))];
  })));
 }catch(e){console.warn('Feature trees not loaded; painted ones stand in.',e);return new Map();}
}
