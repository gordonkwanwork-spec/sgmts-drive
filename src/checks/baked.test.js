// The remembered start-up results: what is recorded reads back equal, call by call, and a stale file is ignored.
import assert from 'node:assert/strict';
globalThis.location={search:'?bake'};globalThis.__SOURCES__='abc';
const rec=await import('../baked.js?record');
const first={at:Uint32Array.from([1,70000]),to:Float64Array.from([.1,-2.5]),list:[[1,{x:.25}]],idx:Uint16Array.from([9])};
rec.baked('k',()=>first);rec.baked('k',()=>[2]);
const {json,bin}=rec.takeRecording();
globalThis.fetch=async f=>({ok:true,text:async()=>json,arrayBuffer:async()=>bin.buffer});
globalThis.location={search:''};
const play=await import('../baked.js?play');await play.loadBaked('/');
assert.deepEqual(play.baked('k',()=>assert.fail('computed again')),first);
assert.deepEqual(play.baked('k',()=>assert.fail('computed again')),[2]);
assert.equal(play.baked('k',()=>'live'),'live','an unknown call is worked out');
globalThis.__SOURCES__='changed';
const stale=await import('../baked.js?stale');await stale.loadBaked('/');
assert.equal(stale.baked('k',()=>'live'),'live','results from other sources are ignored');
let n=0;const counted=rec.countedRandom(()=>++n);counted();counted();assert.equal(counted.count(),2);
console.log('Baked start-up results passed.');
