// The cab: the cast-in wiper is gone from the nose and nothing else with it, the moving one rests below the view, and it clears the drops it passes.
import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import * as T from 'three';
globalThis.document??={createElement:()=>({getContext:()=>new Proxy({},{get:(t,k)=>k==='measureText'?()=>({width:10}):k==='createLinearGradient'?()=>({addColorStop(){}}):t[k]??(()=>{}),set:(t,k,v)=>(t[k]=v,true)})})};
const {prepare}=await import('../kit-tram.js'),{WIPER,createCab,createCabScreens,createCabWeather}=await import('../cab.js');
const b=readFileSync('public/assets/tram/art.bin'),kit=prepare(JSON.parse(readFileSync('public/assets/tram/art.json')),b.buffer.slice(b.byteOffset,b.byteOffset+b.length)),{nose,body,glass}=kit.geos;
assert.equal(nose.wipers,1);const all=body[1].index.count,now=nose.rest.index.count+nose.cab.index.count;assert(all-now>=90*3&&all-now<=130*3,'only the wiper went: '+(all-now)/3);
assert(WIPER.PIVOT[1]+Math.cos(WIPER.REST)*WIPER.REACH[1]<1.26,'parked, its tip lies at the foot of the windscreen');
const screens=createCabScreens(1),cab=createCab(glass[1],new T.MeshBasicMaterial(),screens,true),P=cab.blade.geometry.attributes.position;
for(const u of [0,.13,.25,.5]){cab.lay(WIPER.swing(u));for(let i=0;i<P.count;i++)assert(Number.isFinite(P.getX(i)+P.getY(i)+P.getZ(i))&&P.getZ(i)<-4.7&&P.getZ(i)>-6);}
// Stops at rest when the rain does, not half way.
const w=createCabWeather(),cam=new T.PerspectiveCamera(),o={cab,inside:true,falling:true,raining:true,camera:cam,haze:new T.Color(),speed:0};for(let i=0;i<37;i++)w.update(.05,o);assert(w.wet>.8&&w.turn%1>.01);for(let i=0;i<60;i++)w.update(.05,{...o,raining:false,falling:false});assert.equal(w.turn%1,0);assert(Math.abs(WIPER.swing(w.turn)-WIPER.REST)<1e-6);
const say=e=>e,data={say,kmh:30,limit:40,set:30,power:.4,state:['READY','#fff'],battery:80,range:72,inside:24,outside:31,pax:90,open:false,side:1,station:'Hung Shui Kiu',here:false,distance:'300 m',late:'',view:{night:false,road:null,others:[{x:3,z:-20,y:0,yaw:0,l:4,w:2,h:1.5},{x:4,z:-9,person:true}],tram:[{x:0,y:0,z:0,yaw:0}]}};screens.update(data,true);screens.update({...data,open:true,pax:170},true);
console.log('Cab: one wiper, resting out of view; screens draw; rain follows the weather.');
