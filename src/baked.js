// Slow start-up results that never change between visits (graded land, village layouts, sign places, planting), worked out once by
// scripts/build-game.mjs and read back here. The file carries a hash of the sources it came from: the dev server and any stale file
// fall back to the live calculation, so a missing bake only costs time.
const sources=typeof __SOURCES__==='undefined'?'':__SOURCES__;
const query=typeof location==='undefined'?'':location.search;
const recording=/[?&]bake\b/.test(query)?new Map():null;
const calls=new Map();
let store=null;
export async function loadBaked(base){
 if(!sources||recording||/[?&]live\b/.test(query))return;
 try{
  const [text,bin]=await Promise.all(['startup.json','startup.bin'].map(f=>fetch(base+'baked/'+f)).map(async(p,i)=>{const r=await p;if(!r.ok)throw Error(r.status);return i?r.arrayBuffer():r.text();}));
  if(!text.startsWith('{"sources":"'+sources+'"'))return;
  store=JSON.parse(text,(_,v)=>v?.$?new ({f:Float32Array,d:Float64Array,u:Uint32Array,s:Uint16Array,b:Uint8Array}[v.$])(bin,v.o,v.n):v).results;
 }catch{store=null;}
}
// Same key, same order of calls: the n-th call for a key returns the n-th recorded result.
export function baked(key,compute){
 const n=calls.get(key)||0,id=key+'#'+n;calls.set(key,n+1);
 if(store&&id in store){const v=store[id];delete store[id];return v;}
 const v=compute();recording?.set(id,v);return v;
}
// A counted random source, so a remembered layout leaves the sequence where the real one would have.
export function countedRandom(rnd){let n=0;const next=()=>{n++;return rnd();};next.count=()=>n;return next;}
export function skipRandom(rnd,n){while(n-->0)rnd();}
export function takeRecording(){
 const parts=[];let size=0;const letter=a=>a instanceof Float32Array?'f':a instanceof Float64Array?'d':a instanceof Uint32Array?'u':a instanceof Uint8Array?'b':'s';
 const json=JSON.stringify({sources,results:Object.fromEntries(recording)},(_,v)=>{
  if(!ArrayBuffer.isView(v))return v;
  size=Math.ceil(size/8)*8;const o=size;parts.push([o,new Uint8Array(v.buffer,v.byteOffset,v.byteLength)]);size+=v.byteLength;return {$:letter(v),o,n:v.length};
 });
 const bin=new Uint8Array(size);for(const [o,b] of parts)bin.set(b,o);
 return {json,bin};
}
